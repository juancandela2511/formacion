// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/generador_quiz_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Analiza el contenido completo del material subido por el Formador y genera
//   lotes de preguntas evaluativas de alta calidad (comprensión, análisis,
//   causa-efecto y casos prácticos) en UNA sola llamada a la IA (Ollama local
//   o escalado híbrido automático a Gemini / API externa para textos extensos).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `validarPreguntaOllamaJSON` desde: `../../esquemas/quiz.js`.
//   - Importa `generarJsonIaUnificado` desde: `../proveedor_ia.js`.
//   - Re-exportado por: `backend/aplicacion/servicios/servicio_ollama.js`.
// ==============================================================================

import { validarPreguntaOllamaJSON } from '../../esquemas/quiz.js'
import { generarJsonIaUnificado } from '../proveedor_ia.js'

const INSTRUCCION_LOTE_EVALUACION = `
Eres un diseñador pedagógico y evaluador experto. Tu misión es ANALIZAR profundamente el «MATERIAL DE ESTUDIO» y crear preguntas de evaluación de ALTA CALIDAD en español.

REGLAS OBLIGATORIAS DE CALIDAD Y ANÁLISIS:
1. ANALIZA EL CONTENIDO, NO COPIES FRAGMENTOS SUELTOS:
   - Comprende ideas principales, relaciones causa-efecto, procedimientos, hechos clave, personajes/roles o decisiones descritas en el texto.
   - Formula preguntas que evalúen comprensión real, análisis o aplicación práctica del material.
2. CERO ALUCINACIONES: Toda respuesta correcta y explicación debe estar sustentada 100% en el material entregado.
3. OPCIONES DE RESPUESTA DE CALIDAD (4 opciones completas):
   - Todas las opciones deben ser frases completas, coherentes y con redacción natural (NO cortes frases a la mitad).
   - Los 3 distractores deben ser PLAUSIBLES y relacionados con el tema del texto (errores comunes, confusiones conceptuales o datos alterados).
   - PROHIBIDO usar distractores genéricos o ridículos como "Responder al azar", "Omitir todo", "Ninguna de las anteriores" o "No hacer nada".
4. SIN REPETICIONES: Cada pregunta del lote debe evaluar un concepto, hecho o sección diferente del material.
5. EXPLICACIÓN DE REFUERZO: Explica brevemente por qué la opción correcta es válida según el material.

Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "preguntas": [
    {
      "enunciado_pregunta": "Pregunta clara y analítica sobre el contenido del material",
      "opciones": [
        "Opción A completa y bien redactada",
        "Opción B plausible relacionada con el texto",
        "Opción C plausible relacionada con el texto",
        "Opción D plausible relacionada con el texto"
      ],
      "indice_correcto": 0,
      "habilidad_evaluada": "Concepto o subtema específico evaluado",
      "explicacion_refuerzo": "Explicación clara basada en el material sobre por qué esta es la respuesta correcta.",
      "pista_breve": "Contexto o referencia breve del tema (sin revelar la respuesta)",
      "tipo_interaccion": "seleccion_multiple"
    }
  ]
}
`.trim()

function elegirModalidadInteractiva(numeroOrden) {
  const modalidades = ['seleccion_multiple', 'correo_corporativo', 'arrastrar_soltar']
  return modalidades[(Number(numeroOrden || 1) - 1) % modalidades.length]
}

function construirContextoInteractivo({
  modalidad,
  nombre_area,
  tema_especifico,
  habilidad,
  pistaBreve,
  dia_organigrama,
}) {
  const pista = String(pistaBreve || habilidad || tema_especifico || '').trim()
  if (modalidad === 'correo_corporativo') {
    return {
      remitente_correo: `operaciones.${String(nombre_area || 'general').toLowerCase().replace(/[^a-z0-9]/g, '')}@ontime.es`,
      destinatario_correo: 'practicante.turno@ontime.es',
      asunto_correo: `[Día ${dia_organigrama} · ${tema_especifico}] Consulta sobre ${habilidad}`,
      cuerpo_correo: `Hola equipo de ${nombre_area},\n\nNecesitamos validar el criterio correcto respecto a "${tema_especifico}" (${pista}). Analiza la situación y selecciona la respuesta adecuada.`,
      firma_sugerida: `Formación ${nombre_area} — Día ${dia_organigrama}`,
    }
  }
  if (modalidad === 'arrastrar_soltar') {
    return {
      instruccion_arrastre: `Arrastra la tarjeta con la respuesta correcta hacia el contenedor de «${tema_especifico}»:`,
      zona_destino_titulo: `${nombre_area} — Día ${dia_organigrama}`,
      pista_operativa: pista ? `Enfoque: ${pista.slice(0, 140)}` : `Tema: ${tema_especifico}`,
    }
  }
  return { escenario_operativo: `Evaluación Día ${dia_organigrama} — ${nombre_area}` }
}

function limpiarTextoSinMutilar(texto = '', maxLen = 260) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maxLen) return limpio
  const corte = limpio.slice(0, maxLen)
  const ultimoEspacio = corte.lastIndexOf(' ')
  return (ultimoEspacio > Math.floor(maxLen * 0.65) ? corte.slice(0, ultimoEspacio) : corte)
    .replace(/[,;:\-–—\s]+$/, '')
    .trim()
}

/**
 * Limpia prefijos (A), 1.) y mezcla aleatoriamente las opciones SIN mutilar su contenido.
 */
export function equilibrarPreguntaQuiz(pregunta) {
  const enunciado = limpiarTextoSinMutilar(pregunta.enunciado_pregunta, 320)
  const opcionesLimpias = (pregunta.opciones || []).map((o) =>
    limpiarTextoSinMutilar(
      String(o || '').replace(/^[A-D1-4][\)\.\-:]\s*/i, '').trim(),
      220,
    ),
  )

  const pares = opcionesLimpias.map((texto, idx) => ({
    texto,
    esCorrecta: idx === Number(pregunta.indice_correcto),
  }))
  for (let i = pares.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pares[i], pares[j]] = [pares[j], pares[i]]
  }

  return {
    ...pregunta,
    enunciado_pregunta: enunciado,
    opciones: pares.map((p) => p.texto),
    indice_correcto: Math.max(0, pares.findIndex((p) => p.esCorrecta)),
  }
}

/**
 * Selecciona texto representativo cubriendo inicio, centro y final si el documento es muy extenso.
 */
function prepararTextoParaAnalisis(contenidoTexto = '', maxCaracteres = 14000) {
  const limpio = String(contenidoTexto || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (limpio.length <= maxCaracteres) return limpio

  // Para textos extensos (historias, manuales largos), tomar 3 bloques representativos (inicio, medio, final)
  const bloque = Math.floor(maxCaracteres / 3)
  const inicio = limpio.slice(0, bloque)
  const centroInicio = Math.max(bloque, Math.floor((limpio.length - bloque) / 2))
  const centro = limpio.slice(centroInicio, centroInicio + bloque)
  const final = limpio.slice(Math.max(centroInicio + bloque, limpio.length - bloque))

  return `[PARTE 1 - INICIO]\n${inicio}\n\n[PARTE 2 - DESARROLLO]\n${centro}\n\n[PARTE 3 - CIERRE]\n${final}`
}

function construirPreguntaRespaldo({
  nombre_area,
  habilidades_clave,
  tema_especifico,
  contenido_texto,
  dia_organigrama = 1,
  numero_orden = 1,
}) {
  const oraciones = String(contenido_texto || '')
    .replace(/\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map((o) => o.trim())
    .filter((o) => o.length > 35)
  const oracionClave =
    oraciones.length > 0
      ? oraciones[(numero_orden - 1) % oraciones.length]
      : String(contenido_texto || '').slice(0, 180).trim()
  const listaHab = String(habilidades_clave || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)
  const habilidad =
    listaHab.length > 0 ? listaHab[(numero_orden - 1) % listaHab.length] : tema_especifico
  const modalidad = elegirModalidadInteractiva(numero_orden)

  const clave = limpiarTextoSinMutilar(oracionClave, 150)
  const temaCorto = limpiarTextoSinMutilar(tema_especifico, 60)

  const opcionesBase = [
    clave,
    `Aplicar un criterio distinto al indicado en el material de ${temaCorto}`,
    `Postergar la validación de ${limpiarTextoSinMutilar(habilidad, 45)} sin revisar el documento`,
    `Sustituir el procedimiento descrito en «${temaCorto}» por una estimación informal`,
  ]

  const enunciado = `Según el material de «${temaCorto}», ¿cuál de las siguientes afirmaciones refleja correctamente lo expuesto?`

  return {
    ...equilibrarPreguntaQuiz({
      enunciado_pregunta: enunciado,
      opciones: opcionesBase,
      indice_correcto: 0,
      habilidad_evaluada: habilidad,
      tipo_interaccion: modalidad,
      contexto_interactivo: construirContextoInteractivo({
        modalidad,
        nombre_area,
        tema_especifico,
        habilidad,
        pistaBreve: temaCorto,
        dia_organigrama,
      }),
      explicacion_refuerzo: `Según el material (${nombre_area} · Día ${dia_organigrama}): ${clave}`,
    }),
    es_respaldo: true,
    motor_generacion: 'respaldo_local',
  }
}

/**
 * Genera un lote completo de N preguntas de calidad en UNA sola llamada a la IA
 * (Ollama local o IA externa en modo híbrido si el documento supera el umbral).
 */
export async function generarLotePreguntasConIa({
  nombre_area,
  habilidades_clave,
  tema_especifico,
  contenido_texto,
  dia_organigrama = 1,
  cantidad = 5,
  ordenInicial = 1,
  enunciadosEvitar = [],
}) {
  const totalSolicitado = Math.max(1, Math.min(12, Number(cantidad || 5)))
  const textoCrudo = String(contenido_texto || '').trim()
  const longitudReal = textoCrudo.length
  const textoAnalizable = prepararTextoParaAnalisis(textoCrudo, 14000)

  const bloqueEvitar =
    Array.isArray(enunciadosEvitar) && enunciadosEvitar.length > 0
      ? `\nEVITA REPETIR ESTAS PREGUNTAS YA EXISTENTES:\n- ${enunciadosEvitar.slice(0, 12).join('\n- ')}\n`
      : ''

  const prompt = [
    INSTRUCCION_LOTE_EVALUACION,
    '',
    `CANTIDAD EXACTA DE PREGUNTAS A GENERAR: ${totalSolicitado}`,
    `ÁREA: ${nombre_area || 'General'}`,
    `DÍA DEL PLAN: ${dia_organigrama || 1}`,
    `TEMA / TÍTULO: ${tema_especifico || 'Material de estudio'}`,
    bloqueEvitar,
    '=== MATERIAL DE ESTUDIO ===',
    textoAnalizable,
    '=== FIN DEL MATERIAL ===',
  ].join('\n')

  try {
    const numPredict = Math.min(1600, Math.max(600, totalSolicitado * 220))
    const { datos: jsonDatos, motor } = await generarJsonIaUnificado({
      prompt,
      temperature: 0.3,
      timeoutMs: 35000,
      longitudDocumento: longitudReal,
      numCtx: 3072,
      numPredict,
    })

    const listaCruda = Array.isArray(jsonDatos)
      ? jsonDatos
      : Array.isArray(jsonDatos?.preguntas)
        ? jsonDatos.preguntas
        : jsonDatos?.enunciado_pregunta
          ? [jsonDatos]
          : []

    const validadas = []
    const vistos = new Set(
      (enunciadosEvitar || []).map((e) => String(e || '').trim().toLowerCase()),
    )

    for (let i = 0; i < listaCruda.length && validadas.length < totalSolicitado; i += 1) {
      try {
        const cruda = listaCruda[i]
        const base = validarPreguntaOllamaJSON(cruda)
        const claveUnica = base.enunciado_pregunta.toLowerCase()
        if (vistos.has(claveUnica)) continue
        vistos.add(claveUnica)

        const numeroOrden = ordenInicial + validadas.length
        const modalidad = elegirModalidadInteractiva(numeroOrden)
        const equilibrada = equilibrarPreguntaQuiz(base)

        validadas.push({
          ...equilibrada,
          tipo_interaccion: modalidad,
          contexto_interactivo: construirContextoInteractivo({
            modalidad,
            nombre_area,
            tema_especifico,
            habilidad: equilibrada.habilidad_evaluada,
            pistaBreve: cruda?.pista_breve || equilibrada.habilidad_evaluada,
            dia_organigrama,
          }),
          es_respaldo: false,
          motor_generacion: motor,
        })
      } catch (errItem) {
        console.warn(
          `[IA Quiz]: Pregunta #${i + 1} descartada por formato incompleto: ${errItem.message}`,
        )
      }
    }

    if (validadas.length === 0) {
      throw new Error('La IA respondió pero ninguna pregunta cumplió el formato válido.')
    }

    // Si faltaron algunas preguntas para completar el lote, rellenar solo las faltantes
    while (validadas.length < totalSolicitado) {
      validadas.push(
        construirPreguntaRespaldo({
          nombre_area,
          habilidades_clave,
          tema_especifico,
          contenido_texto: textoCrudo,
          dia_organigrama,
          numero_orden: ordenInicial + validadas.length,
        }),
      )
    }

    return validadas
  } catch (error) {
    console.warn(
      `[IA Quiz]: Error generando lote para «${tema_especifico}» (${error.message}). Usando respaldo local.`,
    )
    return Array.from({ length: totalSolicitado }, (_, idx) =>
      construirPreguntaRespaldo({
        nombre_area,
        habilidades_clave,
        tema_especifico,
        contenido_texto: textoCrudo,
        dia_organigrama,
        numero_orden: ordenInicial + idx,
      }),
    )
  }
}

export async function generarPreguntaConOllama(datos) {
  const [primera] = await generarLotePreguntasConIa({
    ...datos,
    cantidad: 1,
    ordenInicial: datos.numero_orden || 1,
  })
  return primera
}
