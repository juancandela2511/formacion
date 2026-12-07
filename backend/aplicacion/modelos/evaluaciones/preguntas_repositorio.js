// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluaciones/preguntas_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia de `preguntas_respondidas` en PostgreSQL 16 y
//   memoria local: inserción de reactivos generados por IA, consulta por
//   sesión o aprendiz y registro de respuestas con tiempo de resolución.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `../evaluacion.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

/**
 * Inserta una nueva pregunta asociada a una sesión de quiz.
 * @param {object} datos - Datos de la pregunta generada por IA.
 * @returns {Promise<object>} Registro de pregunta persistido.
 */
export async function insertarPreguntaQuiz(datos) {
  const dia = Number(datos.dia_organigrama || 1)
  const esFinal = Boolean(datos.es_evaluacion_final)
  const tipo = String(datos.tipo_interaccion || 'seleccion_multiple')
  const contextoJson = String(datos.contexto_interactivo_json || '{}')

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO preguntas_respondidas
       (sesion_id, aprendiz_id, area_id, nombre_area, dia_organigrama, es_evaluacion_final, tipo_interaccion, contexto_interactivo_json, habilidad_evaluada, enunciado_pregunta, opciones_json, indice_correcto, explicacion_refuerzo, respondida)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, FALSE) RETURNING *`,
      [
        datos.sesion_id,
        datos.aprendiz_id,
        datos.area_id,
        datos.nombre_area,
        dia,
        esFinal,
        tipo,
        contextoJson,
        datos.habilidad_evaluada,
        datos.enunciado_pregunta,
        datos.opciones_json,
        datos.indice_correcto,
        datos.explicacion_refuerzo,
      ],
    )
    return res.rows[0]
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.preguntas_respondidas),
    ...datos,
    dia_organigrama: dia,
    es_evaluacion_final: esFinal,
    tipo_interaccion: tipo,
    contexto_interactivo_json: contextoJson,
    respondida: false,
    indice_elegido: null,
    es_correcta: false,
    tiempo_segundos: 0,
    fecha_respuesta: null,
  }
  estadoConexionBd.memoria.preguntas_respondidas.push(nueva)
  return nueva
}

/**
 * Busca una pregunta específica validando que pertenezca al aprendiz indicado.
 * @param {number|string} preguntaId - ID de la pregunta.
 * @param {number|string} aprendizId - ID del aprendiz propietario.
 * @returns {Promise<object|null>} Registro encontrado o `null`.
 */
export async function obtenerPreguntaPorIdYAprendiz(preguntaId, aprendizId) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM preguntas_respondidas WHERE id = $1 AND aprendiz_id = $2 LIMIT 1',
      [Number(preguntaId), Number(aprendizId)],
    )
    return res.rows[0] || null
  }
  return (
    estadoConexionBd.memoria.preguntas_respondidas.find(
      (p) => p.id === Number(preguntaId) && p.aprendiz_id === Number(aprendizId),
    ) || null
  )
}

/**
 * Registra la respuesta elegida, resultado de corrección y tiempo en una pregunta.
 * @param {number|string} preguntaId - ID de la pregunta respondida.
 * @param {number} indiceElegido - Índice de opción seleccionada por el aprendiz.
 * @param {boolean} esCorrecta - Indica si la respuesta coincide con la correcta.
 * @param {number} tiempoSegundos - Tiempo empleado en responder.
 * @returns {Promise<object|null>} Pregunta actualizada o `null` si no existe.
 */
export async function guardarRespuestaDePregunta(
  preguntaId,
  indiceElegido,
  esCorrecta,
  tiempoSegundos,
) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE preguntas_respondidas
       SET respondida = TRUE, indice_elegido = $1, es_correcta = $2, tiempo_segundos = $3, fecha_respuesta = CURRENT_TIMESTAMP
       WHERE id = $4 RETURNING *`,
      [Number(indiceElegido), Boolean(esCorrecta), Number(tiempoSegundos), Number(preguntaId)],
    )
    return res.rows[0]
  }
  const p = estadoConexionBd.memoria.preguntas_respondidas.find(
    (item) => item.id === Number(preguntaId),
  )
  if (!p) return null
  p.respondida = true
  p.indice_elegido = Number(indiceElegido)
  p.es_correcta = Boolean(esCorrecta)
  p.tiempo_segundos = Number(tiempoSegundos)
  p.fecha_respuesta = new Date().toISOString()
  return p
}

/**
 * Lista el historial de preguntas ya respondidas por un aprendiz en orden cronológico.
 * @param {number|string} aprendizId - ID del aprendiz.
 * @returns {Promise<Array<object>>} Lista de respuestas del aprendiz.
 */
export async function listarRespuestasDeAprendiz(aprendizId) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `SELECT * FROM preguntas_respondidas
       WHERE aprendiz_id = $1 AND respondida = TRUE
       ORDER BY fecha_respuesta ASC, id ASC`,
      [Number(aprendizId)],
    )
    return res.rows
  }
  return estadoConexionBd.memoria.preguntas_respondidas.filter(
    (p) => p.aprendiz_id === Number(aprendizId) && p.respondida === true,
  )
}

/**
 * Lista todas las preguntas pertenecientes a una sesión de quiz concreta.
 * @param {number|string} sesionId - ID de la sesión de quiz.
 * @returns {Promise<Array<object>>} Preguntas ordenadas por ID ascendente.
 */
export async function listarPreguntasDeSesion(sesionId) {
  const idNum = Number(sesionId)
  if (!idNum) return []
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM preguntas_respondidas WHERE sesion_id = $1 ORDER BY id ASC',
      [idNum],
    )
    return res.rows
  }
  return estadoConexionBd.memoria.preguntas_respondidas.filter(
    (p) => Number(p.sesion_id) === idNum,
  )
}

/**
 * Lista todas las preguntas respondidas de todos los aprendices para métricas globales.
 * @returns {Promise<Array<object>>} Todas las preguntas con `respondida = true`.
 */
export async function listarTodasLasRespuestasRespondidas() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM preguntas_respondidas WHERE respondida = TRUE ORDER BY id ASC',
    )
    return res.rows
  }
  return estadoConexionBd.memoria.preguntas_respondidas.filter(
    (p) => p.respondida === true,
  )
}
