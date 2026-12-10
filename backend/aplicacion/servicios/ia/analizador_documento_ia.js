// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/analizador_documento_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Pilar 1 de recursos IA: Analiza a profundidad cualquier documento subido
//   (PDF, Word, texto o historia extensa) usando el motor híbrido (Ollama local
//   o escalado automático a Gemini / Groq si el documento supera el umbral) y
//   genera resumen ejecutivo, ideas/reglas clave, niveles progresivos de
//   lectura y preguntas analíticas de alta calidad.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `generarJsonIaUnificado` desde: `../proveedor_ia.js`.
//   - Importa `extraerTextoDePdfBase64` desde: `../extractor_pdf.js`.
//   - Importa utilidades desde: `./procesador_texto_ia.js`.
//   - Consumido por: `../../rutas/coordinador/rutas_analisis_ia.js`.
// ==============================================================================

import { extraerTextoDePdfBase64 } from '../extractor_pdf.js'
import { generarJsonIaUnificado } from '../proveedor_ia.js'
import { dividirEnOracionesLimpias, recortarEnPalabra } from './procesador_texto_ia.js'

/** Prepara un texto limpio cubriendo inicio, desarrollo y cierre si es muy extenso. */
function prepararTextoAnalisisProfundo(texto = '', maxChars = 16000) {
  const limpio = String(texto || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (limpio.length <= maxChars) return limpio

  const bloque = Math.floor(maxChars / 3)
  const inicio = limpio.slice(0, bloque)
  const centroInicio = Math.max(bloque, Math.floor((limpio.length - bloque) / 2))
  const centro = limpio.slice(centroInicio, centroInicio + bloque)
  const final = limpio.slice(Math.max(centroInicio + bloque, limpio.length - bloque))

  return `[PARTE 1 - INICIO]\n${inicio}\n\n[PARTE 2 - DESARROLLO]\n${centro}\n\n[PARTE 3 - CIERRE]\n${final}`
}

/** Divide un texto largo en bloques equilibrados como respaldo determinista. */
function dividirTextoRespaldo(texto, titulo) {
  const limpio = String(texto || '').trim()
  if (limpio.length <= 850) {
    return [{ titulo: `Nivel 1 · ${recortarEnPalabra(titulo, 45)}`, contenido: limpio }]
  }
  const cantidad = limpio.length >= 3600 ? 4 : limpio.length >= 1800 ? 3 : 2
  const paso = Math.ceil(limpio.length / cantidad)
  const niveles = []
  for (let i = 0; i < cantidad; i += 1) {
    const frag = limpio.slice(i * paso, (i + 1) * paso).trim()
    if (frag) {
      niveles.push({
        titulo: `Nivel ${i + 1} de ${cantidad} · ${recortarEnPalabra(titulo, 36)}`,
        contenido: frag,
      })
    }
  }
  return niveles
}

/** Construye un análisis estructurado local cuando el motor LLM no responde. */
function construirAnalisisRespaldo(texto, titulo) {
  const oraciones = dividirEnOracionesLimpias(texto)
  const resumen = oraciones.slice(0, 2).join(' ') || `Material operativo sobre ${titulo}.`
  const reglas = oraciones.slice(0, 5).map((o) => recortarEnPalabra(o, 150))
  const niveles = dividirTextoRespaldo(texto, titulo)
  const dificultad = texto.length >= 3000 ? 'avanzada' : texto.length >= 1200 ? 'intermedia' : 'básica'
  const preguntas = oraciones.slice(0, 3).map((o, i) => ({
    pregunta: `Según el contenido de «${recortarEnPalabra(titulo, 48)}», ¿cuál afirmación es correcta (#${i + 1})?`,
    opciones: [
      recortarEnPalabra(o, 140),
      `Aplicar un criterio diferente al establecido en «${recortarEnPalabra(titulo, 40)}»`,
      'Omitir los pasos descritos en el documento sin validar la información',
    ],
    indice_correcto: 0,
    explicacion: recortarEnPalabra(o, 180),
  }))
  return {
    motor: 'Analizador Local de Respaldo',
    resumen_ejecutivo: resumen,
    reglas_clave: reglas.length > 0 ? reglas : [`Revisar y aplicar el contenido de ${titulo}.`],
    dificultad,
    niveles_sugeridos: niveles,
    preguntas_practica: preguntas,
  }
}

/**
 * Analiza un documento a profundidad con IA híbrida (Ollama local / Gemini / Groq)
 * y devuelve diagnóstico pedagógico completo y preguntas bien redactadas.
 */
export async function analizarDocumentoConIa({
  titulo = 'Documento de Formación',
  contenido_texto = '',
  archivo_base64 = '',
}) {
  let texto = String(contenido_texto || '').trim()
  if (texto.length < 120 && archivo_base64) {
    const extraido = extraerTextoDePdfBase64(archivo_base64)
    if (extraido.length > texto.length) texto = extraido
  }
  if (texto.length < 25) {
    throw new Error('No se detectó suficiente texto legible para analizar con IA.')
  }

  const longitudReal = texto.length
  const textoAnalizable = prepararTextoAnalisisProfundo(texto, 16000)

  const prompt = `Eres un experto en análisis documental, comprensión lectora y diseño pedagógico en español.
Analiza profundamente el siguiente documento titulado «${titulo}» (puede ser un manual técnico, procedimiento o una historia/caso) y responde ÚNICAMENTE con JSON válido:
{
  "resumen_ejecutivo": "Resumen completo y claro en 2 a 4 frases explicando de qué trata el documento y su propósito principal.",
  "reglas_clave": [
    "Idea principal, hecho clave o regla operativa 1 (frase completa)",
    "Idea principal, hecho clave o regla operativa 2 (frase completa)",
    "Idea principal, hecho clave o regla operativa 3 (frase completa)",
    "Idea principal, hecho clave o regla operativa 4 (frase completa)"
  ],
  "dificultad": "básica | intermedia | avanzada",
  "niveles_sugeridos": [
    { "titulo": "Nivel 1 · Título descriptivo", "contenido": "Síntesis clara y bien redactada de esta sección del documento." }
  ],
  "preguntas_practica": [
    {
      "pregunta": "Pregunta analítica o de comprensión bien redactada sobre el contenido real",
      "opciones": [
        "Opción A completa y coherente",
        "Opción B distractor plausible basado en el tema",
        "Opción C distractor plausible basado en el tema"
      ],
      "indice_correcto": 1,
      "explicacion": "Explicación pedagógica clara de por qué esta opción es la correcta según el documento."
    }
  ]
}

REGLAS ESTRICTAS DE CALIDAD:
1. ANALIZA EL TEXTO COMPLETO, no copies fragmentos cortados.
2. Divide en 2 a 4 niveles progresivos si el documento es extenso.
3. Crea 4 a 5 preguntas de comprensión real (causa-efecto, hechos clave, aplicación práctica), variando "indice_correcto" (0, 1 o 2).
4. PROHIBIDO usar distractores genéricos como "Ninguna de las anteriores", "Responder al azar" u "Omitir todo".

=== DOCUMENTO ===
${textoAnalizable}
=== FIN DEL DOCUMENTO ===`

  try {
    const { datos, motor } = await generarJsonIaUnificado({
      prompt,
      temperature: 0.25,
      timeoutMs: 65000,
      longitudDocumento: longitudReal,
      numCtx: 6144,
      numPredict: 2200,
    })
    const respaldo = construirAnalisisRespaldo(texto, titulo)
    return {
      motor,
      resumen_ejecutivo: String(datos?.resumen_ejecutivo || respaldo.resumen_ejecutivo).trim(),
      reglas_clave:
        Array.isArray(datos?.reglas_clave) && datos.reglas_clave.length > 0
          ? datos.reglas_clave.map((r) => String(r || '').trim()).filter(Boolean).slice(0, 6)
          : respaldo.reglas_clave,
      dificultad: String(datos?.dificultad || respaldo.dificultad).toLowerCase(),
      niveles_sugeridos:
        Array.isArray(datos?.niveles_sugeridos) && datos.niveles_sugeridos.length > 0
          ? datos.niveles_sugeridos
              .slice(0, 5)
              .map((n, idx) => ({
                titulo: String(n?.titulo || `Nivel ${idx + 1}`).trim(),
                contenido: String(n?.contenido || '').trim(),
              }))
              .filter((n) => n.contenido.length > 10)
          : respaldo.niveles_sugeridos,
      preguntas_practica:
        Array.isArray(datos?.preguntas_practica) && datos.preguntas_practica.length > 0
          ? datos.preguntas_practica
              .filter(
                (p) =>
                  p &&
                  String(p.pregunta || '').trim().length > 8 &&
                  Array.isArray(p.opciones) &&
                  p.opciones.length >= 3,
              )
              .slice(0, 6)
          : respaldo.preguntas_practica,
    }
  } catch (err) {
    console.warn(
      `[IA Análisis]: Error analizando «${titulo}» (${err.message}). Usando respaldo local.`,
    )
    return construirAnalisisRespaldo(texto, titulo)
  }
}

export default { analizarDocumentoConIa }
