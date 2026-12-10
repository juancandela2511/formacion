// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluaciones/esquema_evaluacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define el DDL SQL de PostgreSQL 16 para las tablas `sesiones_quiz` y
//   `preguntas_respondidas`, incluyendo columnas de modalidad interactiva,
//   evaluación final y alertas de cámara anti-fraude (proctoring).
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `../evaluacion.js`.
//   - Ejecutado durante el arranque de esquema en `base_datos.js` / `principal.js`.
// ==============================================================================

/**
 * Sentencias DDL idempotentes para crear y migrar las tablas de evaluación.
 * @type {string}
 */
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

ALTER TABLE sesiones_quiz
  ADD COLUMN IF NOT EXISTS quiz_publicado_id INTEGER;

ALTER TABLE sesiones_quiz
  ADD COLUMN IF NOT EXISTS numero_intento INTEGER NOT NULL DEFAULT 1;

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
