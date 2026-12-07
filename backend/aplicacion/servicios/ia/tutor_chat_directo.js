// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/tutor_chat_directo.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el asistente técnico "Chat con Simon" bajo política estricta de
//   cero invención y respuestas directas al grano (con viñetas estructuradas
//   o definición puntual), utilizando el proveedor IA unificado o el generador
//   local por tarjetas de sección como respaldo.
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
 * Orquesta la conversación directa del tutor IA validando estrictamente las fuentes subidas.
 * @param {object} params - Parámetros de la consulta del usuario y contexto documental.
 * @param {string} params.mensaje_usuario - Pregunta o solicitud del usuario.
 * @param {string} [params.nombre_usuario='Usuario'] - Nombre visible del usuario.
 * @param {string} [params.area_filtro=''] - Filtro opcional por nombre de área.
 * @param {number} [params.dia_filtro=0] - Filtro opcional por día del organigrama.
 * @param {Array<object>} [params.materiales_activos=[]] - Materiales disponibles en el sistema.
 * @param {Array<object>} [params.historial_mensajes=[]] - Historial reciente del chat.
 * @returns {Promise<object>} Respuesta del tutor con motor utilizado y fuentes consultadas.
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
      respuesta: `Hola ${primerNombre}. Indica el procedimiento, área o tema exacto que deseas consultar del material subido.`,
      motor_ia: 'Tutor IA Preciso',
      total_documentos_consultados: materialesContexto.length,
      fuentes: [],
    }
  }

  if (materialesContexto.length === 0) {
    return {
      respuesta: `No hay material subido para este filtro${area_filtro ? ` (Área: ${area_filtro})` : ''}${Number(dia_filtro) > 0 ? ` (Día ${dia_filtro})` : ''}. No puedo inventar información sin documentos cargados.`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  const { palabrasClave, diaPreguntado, evaluados } = puntuarMaterialesPorConsulta(
    preguntaLimpia,
    materialesContexto,
  )
  const relevantes = evaluados.filter((x) => x.puntos > 0).slice(0, 4)

  if (relevantes.length === 0 && (palabrasClave.length > 0 || diaPreguntado > 0)) {
    const temasDisponibles = Array.from(
      new Set(materialesContexto.map((m) => `Día ${m.dia_organigrama}: ${m.tema_especifico}`)),
    )
      .slice(0, 6)
      .join(' · ')
    return {
      respuesta: `No encontré información subida en el sistema sobre «${preguntaLimpia}». No voy a inventar datos que no estén documentados.\n\nTemas actualmente cargados en este filtro: ${temasDisponibles || 'Sin temas coincidentes'}.`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: materialesContexto.length,
      fuentes: [],
    }
  }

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

  const bloqueConocimiento = seleccionFinal
    .map(
      (m) =>
        `FUENTE: ${m.titulo_documento} (Área: ${m.es_transversal ? 'General' : m.nombre_area} · ${Number(m.dia_organigrama || 0) > 0 ? `Día ${m.dia_organigrama}` : 'General'} · Tema: ${m.tema_especifico})\nCONTENIDO EXACTO:\n${String(m.contenido_texto || '').slice(0, 24000)}`,
    )
    .join('\n\n---\n\n')

  const historialTexto = Array.isArray(historial_mensajes)
    ? historial_mensajes
        .slice(-6)
        .map((h) => `${h.emisor === 'ia' ? 'IA' : primerNombre}: ${h.texto}`)
        .join('\n')
    : ''

  const promptChat = `Eres un asistente técnico directo y preciso. Respondes a ${primerNombre}.
REGLAS INQUEBRANTABLES:
1. SÉ 100% DIRECTO: ve de inmediato a la respuesta exacta. CERO saludos, CERO introducciones y CERO frases de cierre.
2. RESPONDE SOLO LO QUE TE PREGUNTAN: usa viñetas claras si piden lista/pasos o 1-2 líneas exactas si preguntan un concepto.
3. CERO INVENCIÓN: usa ÚNICAMENTE las FUENTES VERIFICADAS abajo. Si no aparece, responde: "No hay información subida sobre ese punto."

FUENTES VERIFICADAS DEL SISTEMA:
${bloqueConocimiento}
${historialTexto ? `\nHISTORIAL RECIENTE:\n${historialTexto}` : ''}
PREGUNTA:
${preguntaLimpia}`.trim()

  try {
    const { texto: respIa, motor } = await generarTextoIaUnificado({
      prompt: promptChat,
      temperature: 0.15,
      timeoutMs: 45000,
    })
    const textoRespuesta = String(respIa || '')
      .replace(/\s*\((Formador|Supervisor|Coordinador|Aprendiz|Practicante)\)/gi, '')
      .trim()
    if (!textoRespuesta) throw new Error('Respuesta vacía de IA')

    return {
      respuesta: textoRespuesta,
      motor_ia: `${motor} · Modo Directo`,
      total_documentos_consultados: seleccionFinal.length,
      fuentes: fuentesUsadas,
    }
  } catch {
    return construirRespuestaTutorLocal({
      preguntaLimpia,
      palabrasClave,
      seleccionFinal,
      fuentesUsadas,
      historialMensajes: historial_mensajes,
    })
  }
}
