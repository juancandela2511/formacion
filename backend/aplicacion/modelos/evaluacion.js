// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define en Node.js las tablas `sesiones_quiz` y `preguntas_respondidas` en
//   PostgreSQL 16. Guarda cada quiz unitario diario (Días 1 a 14) o evaluación
//   final, incluyendo la modalidad interactiva (`tipo_interaccion` y
//   `contexto_interactivo_json`, como simulador de bandeja de correo corporativo,
//   ejercicio de arrastrar y soltar elementos de la operación o caso táctico),
//   además del registro de incidentes de cámara anti-fraude (proctoring).
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import { siguienteIdMemoria } from './usuarios/criptografia_clave.js'

export const SQL_CREAR_TABLAS_EVALUACION = `
CREATE TABLE IF NOT EXISTS sesiones_quiz (
  id SERIAL PRIMARY KEY,
  aprendiz_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  cantidad_preguntas INTEGER NOT NULL,
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  es_evaluacion_final BOOLEAN NOT NULL DEFAULT FALSE,
  alertas_camara INTEGER NOT NULL DEFAULT 0,
  completado BOOLEAN NOT NULL DEFAULT FALSE,
  puntaje_obtenido INTEGER NOT NULL DEFAULT 0,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE sesiones_quiz
  ADD COLUMN IF NOT EXISTS dia_organigrama INTEGER NOT NULL DEFAULT 1;

ALTER TABLE sesiones_quiz
  ADD COLUMN IF NOT EXISTS es_evaluacion_final BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE sesiones_quiz
  ADD COLUMN IF NOT EXISTS alertas_camara INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS preguntas_respondidas (
  id SERIAL PRIMARY KEY,
  sesion_id INTEGER NOT NULL REFERENCES sesiones_quiz(id) ON DELETE CASCADE,
  aprendiz_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  area_id INTEGER NOT NULL REFERENCES areas_capacitacion(id) ON DELETE CASCADE,
  nombre_area VARCHAR(100) NOT NULL,
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  es_evaluacion_final BOOLEAN NOT NULL DEFAULT FALSE,
  tipo_interaccion VARCHAR(40) NOT NULL DEFAULT 'seleccion_multiple',
  contexto_interactivo_json TEXT NOT NULL DEFAULT '{}',
  habilidad_evaluada VARCHAR(120) NOT NULL,
  enunciado_pregunta TEXT NOT NULL,
  opciones_json TEXT NOT NULL,
  indice_correcto INTEGER NOT NULL,
  explicacion_refuerzo TEXT NOT NULL,
  respondida BOOLEAN NOT NULL DEFAULT FALSE,
  indice_elegido INTEGER,
  es_correcta BOOLEAN NOT NULL DEFAULT FALSE,
  tiempo_segundos REAL NOT NULL DEFAULT 0.0,
  fecha_respuesta TIMESTAMP
);

ALTER TABLE preguntas_respondidas
  ADD COLUMN IF NOT EXISTS dia_organigrama INTEGER NOT NULL DEFAULT 1;

ALTER TABLE preguntas_respondidas
  ADD COLUMN IF NOT EXISTS es_evaluacion_final BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE preguntas_respondidas
  ADD COLUMN IF NOT EXISTS tipo_interaccion VARCHAR(40) NOT NULL DEFAULT 'seleccion_multiple';

ALTER TABLE preguntas_respondidas
  ADD COLUMN IF NOT EXISTS contexto_interactivo_json TEXT NOT NULL DEFAULT '{}';
`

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

export async function listarTodasLasSesionesQuiz() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM sesiones_quiz ORDER BY id ASC')
    return res.rows
  }
  return [...estadoConexionBd.memoria.sesiones_quiz]
}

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
