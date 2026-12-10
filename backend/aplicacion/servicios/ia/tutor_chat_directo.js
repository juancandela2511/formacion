// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/tutor_chat_directo.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Pilar 2 de recursos IA: Asistente conversacional "Chat con Simon" con
//   recuperación inteligente de fragmentos relevantes (RAG ligero), soporte
//   para preguntas de comprensión, resumen o detalle sobre archivos subidos y
//   escalado híbrido automático (Ollama local -> Gemini / Groq si el contexto
//   supera la capacidad local).
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades de búsqueda desde: `./buscador_fuentes_ia.js`.
//   - Importa respaldo local desde: `./tutor_respuesta_local.js`.
//   - Importa `generarTextoIaUnificado` desde: `../proveedor_ia.js`.
//   - Re-exportado por: `backend/aplicacion/servicios/servicio_ollama.js`.
// ==============================================================================

import { generarTextoIaUnificado } from '../proveedor_ia.js'
import {
  limpiarNombreHumano,
  normalizarTextoBuscador,
  puntuarMaterialesPorConsulta,
} from './buscador_fuentes_ia.js'
import { construirRespuestaTutorLocal } from './tutor_respuesta_local.js'

/**
 * Extrae los párrafos más relevantes de un documento para la pregunta del usuario
 * sin truncar ni desbordar el contexto de Ollama.
 */
function extraerFragmentosRelevantes(contenidoTexto = '', palabrasClave = [], presupuestoChars = 4200) {
  const limpio = String(contenidoTexto || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (limpio.length <= presupuestoChars) return limpio

  const parrafos = limpio
    .split(/\n{1,2}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 15)

  if (parrafos.length <= 2) {
    const mitad = Math.floor(presupuestoChars / 2)
    return `${limpio.slice(0, mitad)}\n...\n${limpio.slice(-mitad)}`
  }

  // Siempre incluir el primer párrafo (contexto/introducción) y puntuar el resto por relevancia
  const puntuados = parrafos.map((texto, idx) => {
    const norm = normalizarTextoBuscador(texto)
    let score = idx === 0 ? 3 : 0
    for (const kw of palabrasClave) {
      if (kw.length >= 3 && norm.includes(kw)) score += 4
    }
    return { idx, texto, score }
  })

  const ordenadosPorRelevancia = [...puntuados].sort((a, b) => b.score - a.score || a.idx - b.idx)
  const elegidos = []
  let acumulado = 0

  for (const item of ordenadosPorRelevancia) {
    if (acumulado + item.texto.length + 2 > presupuestoChars && elegidos.length > 0) continue
    elegidos.push(item)
    acumulado += item.texto.length + 2
    if (acumulado >= presupuestoChars) break
  }

  // Reordenar cronológicamente para preservar coherencia narrativa/procedimental
  return elegidos
    .sort((a, b) => a.idx - b.idx)
    .map((e) => e.texto)
    .join('\n\n')
}

/**
 * Orquesta la conversación del tutor IA usando recuperación inteligente sobre los
 * archivos cargados y el motor híbrido (Ollama local + IA externa).
 */
export async function conversarConTutorIaOllama({
  mensaje_usuario,
  nombre_usuario = 'Usuario',
  area_filtro = '',
  dia_filtro = 0,
  materiales_activos = [],
  historial_mensajes = [],
}) {
  const preguntaLimpia = String(mensaje_usuario || '').trim()
  if (!preguntaLimpia) throw new Error('Escribe una pregunta o consulta para la IA.')

  const primerNombre = limpiarNombreHumano(nombre_usuario).split(' ')[0] || 'compañero'
  let materialesContexto = Array.isArray(materiales_activos) ? materiales_activos : []

  if (area_filtro) {
    materialesContexto = materialesContexto.filter(
      (m) =>
        String(m.nombre_area || '').toLowerCase() === String(area_filtro).toLowerCase() ||
        Boolean(m.es_transversal),
    )
  }
  if (Number(dia_filtro) > 0) {
    materialesContexto = materialesContexto.filter(
      (m) => Number(m.dia_organigrama || 1) === Number(dia_filtro),
    )
  }

  const normSaludo = normalizarTextoBuscador(preguntaLimpia)
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)$/.test(normSaludo)) {
    return {
      respuesta: `Hola ${primerNombre}. Pregúntame lo que necesites sobre los archivos o temas cargados (resúmenes, pasos, conceptos o dudas específicas).`,
      motor_ia: 'Tutor IA Activo',
      total_documentos_consultados: materialesContexto.length,
      fuentes: [],
    }
  }

  if (materialesContexto.length === 0) {
    return {
      respuesta: `No hay material subido para este filtro${area_filtro ? ` (Área: ${area_filtro})` : ''}${Number(dia_filtro) > 0 ? ` (Día ${dia_filtro})` : ''}. Sube un documento para que pueda analizarlo y responder tus preguntas.`,
      motor_ia: 'Control de Fuentes',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  // Enriquecer búsqueda con la última pregunta del historial si es un seguimiento corto ("¿y qué más?", "explícalo mejor")
  const consultaAmpliada =
    preguntaLimpia.length < 32 && Array.isArray(historial_mensajes) && historial_mensajes.length > 0
      ? `${historial_mensajes.slice(-2).map((h) => h.texto).join(' ')} ${preguntaLimpia}`
      : preguntaLimpia

  const { palabrasClave, evaluados } = puntuarMaterialesPorConsulta(
    consultaAmpliada,
    materialesContexto,
  )

  const relevantes = evaluados.filter((x) => x.puntos > 0).slice(0, 3)
  // Si no hubo coincidencia literal de palabras (ej. "¿de qué trata la historia?", "resúmeme el archivo"),
  // igualmente entregamos los documentos disponibles para que la IA los lea y responda con criterio real.
  const seleccionFinal = (relevantes.length > 0 ? relevantes : evaluados.slice(0, 3)).map(
    (x) => x.material,
  )

  const fuentesUsadas = seleccionFinal.map((m) => ({
    id: m.id,
    nombre_area: m.nombre_area,
    dia_organigrama: m.dia_organigrama,
    titulo_documento: m.titulo_documento,
    tema_especifico: m.tema_especifico,
    tipo_recurso: m.tipo_recurso || 'texto',
  }))

  const presupuestoPorDoc = Math.floor(11000 / Math.max(1, seleccionFinal.length))
  const bloqueConocimiento = seleccionFinal
    .map((m) => {
      const extracto = extraerFragmentosRelevantes(
        m.contenido_texto,
        palabrasClave,
        presupuestoPorDoc,
      )
      return `FUENTE: ${m.titulo_documento} (Área: ${m.es_transversal ? 'General' : m.nombre_area} · ${Number(m.dia_organigrama || 0) > 0 ? `Día ${m.dia_organigrama}` : 'General'} · Tema: ${m.tema_especifico})\nCONTENIDO:\n${extracto}`
    })
    .join('\n\n---\n\n')

  const longitudTotalDocumentos = seleccionFinal.reduce(
    (acc, m) => acc + String(m.contenido_texto || '').length,
    0,
  )

  const historialTexto = Array.isArray(historial_mensajes)
    ? historial_mensajes
        .slice(-6)
        .map((h) => `${h.emisor === 'ia' ? 'Tutor IA' : primerNombre}: ${h.texto}`)
        .join('\n')
    : ''

  const promptChat = `Eres Simon, un tutor experto en analizar los documentos cargados y responder dudas con claridad y precisión en español. Estás respondiendo a ${primerNombre}.

REGLAS DE RESPUESTA:
1. FIDELIDAD AL MATERIAL: Basa tu respuesta ÚNICAMENTE en las FUENTES VERIFICADAS de abajo. No inventes datos, cifras ni hechos externos.
2. COMPRENSIÓN REAL: Analiza, sintetiza y explica claramente lo que pregunta el usuario (si pide un resumen, resume; si pide pasos, usa viñetas ordenadas; si pregunta un dato puntual, respóndelo directo y claro).
3. HONESTIDAD: Si el tema preguntado realmente no aparece en las fuentes entregadas, dilo claramente en 1 frase e indica qué temas sí están disponibles en las fuentes.
4. ESTILO: Claro, natural, directo y bien estructurado, sin saludos innecesarios ni relleno.

=== FUENTES VERIFICADAS ===
${bloqueConocimiento}
=== FIN DE FUENTES ===
${historialTexto ? `\nHISTORIAL DE CONVERSACIÓN:\n${historialTexto}` : ''}
PREGUNTA DE ${primerNombre.toUpperCase()}:
${preguntaLimpia}`.trim()

  try {
    const { texto: respIa, motor } = await generarTextoIaUnificado({
      prompt: promptChat,
      temperature: 0.2,
      timeoutMs: 45000,
      longitudDocumento: longitudTotalDocumentos,
      numCtx: 6144,
      numPredict: 1000,
    })
    const textoRespuesta = String(respIa || '')
      .replace(/\s*\((Formador|Supervisor|Coordinador|Aprendiz|Practicante)\)/gi, '')
      .trim()
    if (!textoRespuesta) throw new Error('Respuesta vacía de IA')

    return {
      respuesta: textoRespuesta,
      motor_ia: motor,
      total_documentos_consultados: seleccionFinal.length,
      fuentes: fuentesUsadas,
    }
  } catch (err) {
    console.warn(`[IA Chat]: Fallo en motor IA (${err.message}). Usando respaldo local.`)
    return construirRespuestaTutorLocal({
      preguntaLimpia,
      palabrasClave,
      seleccionFinal,
      fuentesUsadas,
      historialMensajes: historial_mensajes,
    })
  }
}
