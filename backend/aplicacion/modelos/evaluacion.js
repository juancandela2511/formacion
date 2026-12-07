// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia de `sesiones_quiz` (creación, alertas de cámara
//   anti-fraude, cierre de sesión y listado global) y re-exporta el esquema SQL
//   y las operaciones sobre `preguntas_respondidas`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `./usuarios/criptografia_clave.js`.
//   - Re-exporta esquema desde: `./evaluaciones/esquema_evaluacion.js`.
//   - Re-exporta preguntas desde: `./evaluaciones/preguntas_repositorio.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import { SQL_CREAR_TABLAS_EVALUACION } from './evaluaciones/esquema_evaluacion.js'
import {
  guardarRespuestaDePregunta,
  insertarPreguntaQuiz,
  listarPreguntasDeSesion,
  listarRespuestasDeAprendiz,
  listarTodasLasRespuestasRespondidas,
  obtenerPreguntaPorIdYAprendiz,
} from './evaluaciones/preguntas_repositorio.js'
import { siguienteIdMemoria } from './usuarios/criptografia_clave.js'

export {
  SQL_CREAR_TABLAS_EVALUACION,
  guardarRespuestaDePregunta,
  insertarPreguntaQuiz,
  listarPreguntasDeSesion,
  listarRespuestasDeAprendiz,
  listarTodasLasRespuestasRespondidas,
  obtenerPreguntaPorIdYAprendiz,
}

// [BLOQUE 1 - OPERACIONES SOBRE SESIONES DE QUIZ]:

/**
 * Crea una nueva sesión de evaluación diaria o evaluación final para un aprendiz.
 * @param {number|string} aprendizId - ID del aprendiz.
 * @param {number} cantidadPreguntas - Número total de reactivos de la sesión.
 * @param {number} [diaOrganigrama=1] - Día del plan de formación (1 a 14).
 * @param {boolean} [esEvaluacionFinal=false] - Indica si es la evaluación final.
 * @returns {Promise<object>} Sesión creada.
 */
export async function crearSesionQuiz(
  aprendizId,
  cantidadPreguntas,
  diaOrganigrama = 1,
  esEvaluacionFinal = false,
) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO sesiones_quiz (aprendiz_id, cantidad_preguntas, dia_organigrama, es_evaluacion_final, alertas_camara, completado, puntaje_obtenido)
       VALUES ($1, $2, $3, $4, 0, FALSE, 0) RETURNING *`,
      [
        Number(aprendizId),
        Number(cantidadPreguntas),
        Number(diaOrganigrama || 1),
        Boolean(esEvaluacionFinal),
      ],
    )
    return res.rows[0]
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.sesiones_quiz),
    aprendiz_id: Number(aprendizId),
    cantidad_preguntas: Number(cantidadPreguntas),
    dia_organigrama: Number(diaOrganigrama || 1),
    es_evaluacion_final: Boolean(esEvaluacionFinal),
    alertas_camara: 0,
    completado: false,
    puntaje_obtenido: 0,
    fecha_creacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.sesiones_quiz.push(nueva)
  return nueva
}

/**
 * Incrementa en 1 el contador de alertas de cámara (proctoring) de una sesión.
 * @param {number|string} sesionId - ID de la sesión de quiz.
 * @returns {Promise<object|null>} Sesión actualizada o `null` si no existe.
 */
export async function registrarAlertaCamaraEnSesion(sesionId) {
  const idNum = Number(sesionId)
  if (!idNum) return null
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE sesiones_quiz
       SET alertas_camara = alertas_camara + 1
       WHERE id = $1 RETURNING *`,
      [idNum],
    )
    return res.rows[0] || null
  }
  const s = estadoConexionBd.memoria.sesiones_quiz.find((item) => item.id === idNum)
  if (!s) return null
  s.alertas_camara = Number(s.alertas_camara || 0) + 1
  return s
}

/**
 * Marca una sesión de quiz como completada.
 * @param {number|string} sesionId - ID de la sesión a cerrar.
 * @returns {Promise<object|null>} Sesión actualizada o `null` si no existe.
 */
export async function marcarSesionCompletada(sesionId) {
  const idNum = Number(sesionId)
  if (!idNum) return null
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'UPDATE sesiones_quiz SET completado = TRUE WHERE id = $1 RETURNING *',
      [idNum],
    )
    return res.rows[0] || null
  }
  const sesion = estadoConexionBd.memoria.sesiones_quiz.find(
    (s) => Number(s.id) === idNum,
  )
  if (sesion) sesion.completado = true
  return sesion || null
}

/**
 * Lista todas las sesiones de quiz registradas ordenadas por ID ascendente.
 * @returns {Promise<Array<object>>} Arreglo de sesiones de quiz.
 */
export async function listarTodasLasSesionesQuiz() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM sesiones_quiz ORDER BY id ASC')
    return res.rows
  }
  return [...estadoConexionBd.memoria.sesiones_quiz]
}

// [BLOQUE 2 - EXPORTACIÓN POR DEFECTO]:
export default {
  SQL_CREAR_TABLAS_EVALUACION,
  crearSesionQuiz,
  registrarAlertaCamaraEnSesion,
  insertarPreguntaQuiz,
  obtenerPreguntaPorIdYAprendiz,
  guardarRespuestaDePregunta,
  listarRespuestasDeAprendiz,
  listarPreguntasDeSesion,
  marcarSesionCompletada,
  listarTodasLasRespuestasRespondidas,
  listarTodasLasSesionesQuiz,
}
