// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/tutor_respuesta_local.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Construye respuestas directas y estructuradas a partir de tarjetas/bloques
//   del material documental subido cuando el proveedor LLM externo u Ollama no
//   está disponible, manteniendo la política estricta de cero invención.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `normalizarTextoBuscador` desde: `./buscador_fuentes_ia.js`.
//   - Consumido por: `./tutor_chat_directo.js`.
// ==============================================================================

import { normalizarTextoBuscador } from './buscador_fuentes_ia.js'

/**
 * Determina si un bloque corto de líneas corresponde a un encabezado de sección.
 * @param {Array<string>} arrLineas - Líneas limpias del bloque evaluado.
 * @returns {boolean} `true` si el bloque luce como título de sección.
 */
function esEncabezadoSeccion(arrLineas) {
  const unido = arrLineas.join(' ').trim()
  return (
    arrLineas.length <= 2 &&
    unido.length <= 45 &&
    !/[.!?]$/.test(unido) &&
    (/^(estados|seccion|sección|modulo|módulo|paso|fase|tipo|tipos|categor)/i.test(unido) ||
      arrLineas.length === 2)
  )
}

/**
 * Formatea un bloque de líneas como una viñeta compacta.
 * @param {Array<string>} arrLineas - Líneas que componen el bloque.
 * @returns {string} Viñeta formateada.
 */
function formatearBloque(arrLineas) {
  return arrLineas.length === 1
    ? `• ${arrLineas[0]}`
    : `• ${arrLineas[0]}: ${arrLineas.slice(1).join(' ')}`
}

/**
 * Localiza el índice del bloque con mayor afinidad respecto a las palabras clave.
 * @param {Array<Array<string>>} bloques - Bloques de líneas del documento principal.
 * @param {Array<string>} palabrasPrioritarias - Palabras clave específicas fuera del título.
 * @param {Array<string>} palabrasClave - Todas las palabras clave de la consulta.
 * @returns {number} Índice del mejor bloque o `-1` si ninguno puntúa.
 */
function buscarIndiceMejorBloque(bloques, palabrasPrioritarias, palabrasClave) {
  let indiceBloqueMejor = -1
  let mejorPuntajeBloque = 0
  for (let i = 0; i < bloques.length; i += 1) {
    const primeraLineaNorm = normalizarTextoBuscador(bloques[i][0] || '')
    const todoBloqueNorm = normalizarTextoBuscador(bloques[i].join(' '))
    let pts = 0
    for (const pal of palabrasPrioritarias) {
      if (primeraLineaNorm.includes(pal)) pts += 6
      else if (todoBloqueNorm.includes(pal)) pts += 3
    }
    for (const pal of palabrasClave) {
      if (todoBloqueNorm.includes(pal)) pts += 1
    }
    if (pts > mejorPuntajeBloque) {
      mejorPuntajeBloque = pts
      indiceBloqueMejor = i
    }
  }
  return indiceBloqueMejor
}

/**
 * Construye una respuesta local estructurada desde las tarjetas del documento seleccionado.
 * @param {object} params - Contexto de búsqueda, fuentes e historial reciente.
 * @param {string} params.preguntaLimpia - Consulta original del usuario.
 * @param {Array<string>} [params.palabrasClave=[]] - Palabras clave extraídas.
 * @param {Array<object>} [params.seleccionFinal=[]] - Materiales más relevantes.
 * @param {Array<object>} [params.fuentesUsadas=[]] - Metadatos de fuentes citables.
 * @param {Array<object>} [params.historialMensajes=[]] - Mensajes recientes del chat.
 * @returns {object} Respuesta estructurada con `respuesta`, `motor_ia` y `fuentes`.
 */
export function construirRespuestaTutorLocal({
  preguntaLimpia,
  palabrasClave = [],
  seleccionFinal = [],
  fuentesUsadas = [],
  historialMensajes = [],
}) {
  if (!seleccionFinal.length) {
    return {
      respuesta: `No hay información subida sobre «${preguntaLimpia}».`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  const textoHistorial = Array.isArray(historialMensajes)
    ? historialMensajes.slice(-2).map((h) => String(h.texto || '')).join(' ')
    : ''

  const mat = seleccionFinal[0]
  const textoLimpio = String(mat.contenido_texto || '')
    .replace(/^\[[^\]]+\]:\s*/g, '')
    .trim()

  const bloques = textoLimpio
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.split(/\r?\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean))
    .filter((b) => b.length > 0)

  const tituloNorm = normalizarTextoBuscador(mat.titulo_documento || '')
  const palabrasEspecificas = palabrasClave.filter((p) => !tituloNorm.includes(p))
  const palabrasPrioritarias =
    palabrasEspecificas.length > 0 ? palabrasEspecificas : palabrasClave

  const indiceBloqueMejor = buscarIndiceMejorBloque(bloques, palabrasPrioritarias, palabrasClave)

  let salidaLineas = []
  if (indiceBloqueMejor >= 0) {
    const bloqueHit = bloques[indiceBloqueMejor]
    const pareceSeccion =
      esEncabezadoSeccion(bloqueHit) ||
      /cuales|cuáles|lista|todos|menciona|dime los|que estados|qué estados/i.test(preguntaLimpia)

    if (pareceSeccion && indiceBloqueMejor < bloques.length - 1) {
      salidaLineas.push(bloqueHit.join(' '))
      for (let j = indiceBloqueMejor + 1; j < bloques.length; j += 1) {
        const textoB = bloques[j].join(' ')
        if (
          /^(estados\s+(iniciales|transitorios|finales)|¡ya conoces)/i.test(textoB) &&
          !palabrasPrioritarias.some((p) => normalizarTextoBuscador(textoB).includes(p))
        ) {
          break
        }
        salidaLineas.push(formatearBloque(bloques[j]))
        if (salidaLineas.length >= 40) break
      }
    } else {
      salidaLineas.push(formatearBloque(bloqueHit))
    }
  } else if (textoHistorial) {
    const palsHist = normalizarTextoBuscador(textoHistorial)
      .split(/\s+/)
      .filter((p) => p.length >= 4)
    salidaLineas = bloques
      .filter((b) => palsHist.some((p) => normalizarTextoBuscador(b.join(' ')).includes(p)))
      .slice(0, 20)
      .map(formatearBloque)
  }

  if (salidaLineas.length === 0) {
    salidaLineas = bloques.slice(0, 25).map(formatearBloque)
  }

  return {
    respuesta: salidaLineas.join('\n'),
    motor_ia: 'Tutor IA Directo (Sin Relleno)',
    total_documentos_consultados: seleccionFinal.length,
    fuentes: fuentesUsadas,
  }
}
