// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/esquema_materiales_sql.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define las sentencias DDL en PostgreSQL 16 para todas las tablas operativas:
//   `areas_capacitacion`, `solicitudes_personal`, `materiales_estudio`,
//   `observaciones_formador`, `ciclos_cerrados_espana`, `modulos_contenido_bloques`,
//   `publicaciones_video`, `configuracion_evaluaciones`, `publicaciones_muro`,
//   `eventos_notificacion` y `confirmaciones_lectura_publicacion`.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `backend/aplicacion/modelos/area_material.js`.
//   - Ejecutado al arranque por: `backend/aplicacion/configuracion/base_datos.js`.
// ==============================================================================

// [BLOQUE 1 - ESQUEMA SQL DE TABLAS Y MIGRACIONES IDEMPOTENTES]:
export const SQL_CREAR_TABLAS_AREAS_MATERIALES = `
CREATE TABLE IF NOT EXISTS areas_capacitacion (
  id SERIAL PRIMARY KEY,
  nombre_area VARCHAR(120) UNIQUE NOT NULL,
  descripcion VARCHAR(300) NOT NULL DEFAULT '',
  habilidades_clave VARCHAR(250) NOT NULL DEFAULT '',
  caracteristicas_principales TEXT DEFAULT '',
  perfil_especifico VARCHAR(150) DEFAULT '',
  cupos_requeridos INTEGER NOT NULL DEFAULT 0,
  alta_demanda_operativa BOOLEAN NOT NULL DEFAULT TRUE,
  prioridad_refuerzo BOOLEAN NOT NULL DEFAULT TRUE,
  nivel_importancia INTEGER NOT NULL DEFAULT 5,
  creado_por VARCHAR(80) DEFAULT 'ontime'
);

CREATE TABLE IF NOT EXISTS solicitudes_personal (
  id SERIAL PRIMARY KEY,
  area_id INTEGER NOT NULL REFERENCES areas_capacitacion(id) ON DELETE CASCADE,
  nombre_area VARCHAR(120) NOT NULL,
  coordinador_correo VARCHAR(100) NOT NULL,
  coordinador_nombre VARCHAR(120) NOT NULL,
  cantidad_personal INTEGER NOT NULL DEFAULT 1,
  caracteristicas_personal TEXT NOT NULL,
  fecha_solicitud TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS materiales_estudio (
  id SERIAL PRIMARY KEY,
  area_id INTEGER NOT NULL REFERENCES areas_capacitacion(id) ON DELETE CASCADE,
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  titulo_documento VARCHAR(150) NOT NULL,
  tema_especifico VARCHAR(120) NOT NULL,
  contenido_texto TEXT NOT NULL,
  tipo_recurso VARCHAR(30) NOT NULL DEFAULT 'texto',
  nombre_archivo VARCHAR(200) DEFAULT '',
  archivo_base64 TEXT DEFAULT '',
  fecha_carga TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS tipo_recurso VARCHAR(30) NOT NULL DEFAULT 'texto';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS nombre_archivo VARCHAR(200) DEFAULT '';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS archivo_base64 TEXT DEFAULT '';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS es_transversal BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS areas_aplicacion_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS subtema VARCHAR(160) NOT NULL DEFAULT '';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS palabras_clave TEXT NOT NULL DEFAULT '';
ALTER TABLE materiales_estudio ADD COLUMN IF NOT EXISTS tipo_documento_objetivo VARCHAR(120) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS observaciones_formador (
  id SERIAL PRIMARY KEY,
  aprendiz_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  formador_nombre VARCHAR(120) NOT NULL DEFAULT 'Formador',
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  fortalezas_detectadas TEXT NOT NULL,
  habilidades_a_reforzar TEXT NOT NULL,
  area_sugerida VARCHAR(120) NOT NULL,
  observacion_detallada TEXT NOT NULL,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ciclos_cerrados_espana (
  id SERIAL PRIMARY KEY,
  nombre_grupo VARCHAR(150) NOT NULL,
  formador_responsable VARCHAR(120) NOT NULL,
  total_evaluados INTEGER NOT NULL DEFAULT 0,
  total_aprobados INTEGER NOT NULL DEFAULT 0,
  promedio_general_porcentaje REAL NOT NULL DEFAULT 0,
  resumen_personal_json TEXT NOT NULL DEFAULT '[]',
  entregas_por_coordinador_json TEXT NOT NULL DEFAULT '[]',
  observacion_calidad_espana TEXT NOT NULL DEFAULT '',
  fecha_cierre TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS modulos_contenido_bloques (
  id SERIAL PRIMARY KEY,
  area_id INTEGER NOT NULL DEFAULT 1,
  nombre_area VARCHAR(120) NOT NULL DEFAULT 'General',
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  tema VARCHAR(180) NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  creado_por VARCHAR(120) NOT NULL DEFAULT 'Formador',
  retroalimenta_ia BOOLEAN NOT NULL DEFAULT TRUE,
  material_ia_id INTEGER,
  bloques_json TEXT NOT NULL DEFAULT '[]',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS publicaciones_video (
  id SERIAL PRIMARY KEY,
  area_id INTEGER NOT NULL DEFAULT 1,
  nombre_area VARCHAR(120) NOT NULL DEFAULT 'General',
  dia_organigrama INTEGER NOT NULL DEFAULT 1,
  titulo VARCHAR(200) NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  prompt_origen TEXT NOT NULL DEFAULT '',
  url_video TEXT NOT NULL DEFAULT '',
  origen_video VARCHAR(40) NOT NULL DEFAULT 'capsula_ia',
  escenas_video_json TEXT NOT NULL DEFAULT '[]',
  pregunta_pausa_json TEXT NOT NULL DEFAULT 'null',
  duracion_estimada_segundos INTEGER NOT NULL DEFAULT 45,
  creado_por VARCHAR(120) NOT NULL DEFAULT 'Formador',
  fecha_publicacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE publicaciones_video ADD COLUMN IF NOT EXISTS pregunta_pausa_json TEXT NOT NULL DEFAULT 'null';

CREATE TABLE IF NOT EXISTS configuracion_evaluaciones (
  id INTEGER PRIMARY KEY DEFAULT 1,
  preguntas_por_quiz_diario INTEGER NOT NULL DEFAULT 5,
  evaluaciones_diarias_activas BOOLEAN NOT NULL DEFAULT TRUE,
  dias_habilitados_json TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7,8,9,10,11,12]',
  evaluacion_final_disponible BOOLEAN NOT NULL DEFAULT TRUE,
  modo_quiz_diario VARCHAR(40) NOT NULL DEFAULT 'todos_temas_dia',
  material_diario_id INTEGER,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE configuracion_evaluaciones ADD COLUMN IF NOT EXISTS modo_quiz_diario VARCHAR(40) NOT NULL DEFAULT 'todos_temas_dia';
ALTER TABLE configuracion_evaluaciones ADD COLUMN IF NOT EXISTS material_diario_id INTEGER;

CREATE TABLE IF NOT EXISTS publicaciones_muro (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL DEFAULT '',
  texto TEXT NOT NULL DEFAULT '',
  categoria_notificacion VARCHAR(40) NOT NULL DEFAULT 'publicacion',
  imagen_base64 TEXT NOT NULL DEFAULT '',
  nombre_imagen VARCHAR(200) NOT NULL DEFAULT '',
  tipo_adjunto VARCHAR(40) NOT NULL DEFAULT 'solo_texto',
  referencia_id INTEGER,
  referencia_titulo VARCHAR(220) NOT NULL DEFAULT '',
  audiencia_tipo VARCHAR(30) NOT NULL DEFAULT 'todos',
  audiencia_dia INTEGER,
  audiencia_area VARCHAR(120) NOT NULL DEFAULT '',
  audiencia_tema VARCHAR(180) NOT NULL DEFAULT '',
  audiencia_personas_json TEXT NOT NULL DEFAULT '[]',
  audiencia_roles_json TEXT NOT NULL DEFAULT '[]',
  creado_por VARCHAR(120) NOT NULL DEFAULT 'Formador',
  fecha_publicacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE publicaciones_muro ADD COLUMN IF NOT EXISTS categoria_notificacion VARCHAR(40) NOT NULL DEFAULT 'publicacion';
ALTER TABLE publicaciones_muro ADD COLUMN IF NOT EXISTS audiencia_roles_json TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS eventos_notificacion (
  id SERIAL PRIMARY KEY,
  categoria_notificacion VARCHAR(40) NOT NULL DEFAULT 'contenido_actualizado',
  titulo VARCHAR(220) NOT NULL,
  texto TEXT NOT NULL DEFAULT '',
  tipo_origen VARCHAR(40) NOT NULL DEFAULT 'material',
  referencia_id INTEGER,
  audiencia_tipo VARCHAR(30) NOT NULL DEFAULT 'todos',
  audiencia_dia INTEGER,
  audiencia_area VARCHAR(120) NOT NULL DEFAULT '',
  audiencia_personas_json TEXT NOT NULL DEFAULT '[]',
  audiencia_roles_json TEXT NOT NULL DEFAULT '[]',
  creado_por VARCHAR(120) NOT NULL DEFAULT 'Formador',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE eventos_notificacion ADD COLUMN IF NOT EXISTS audiencia_roles_json TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS confirmaciones_lectura_publicacion (
  id SERIAL PRIMARY KEY,
  notificacion_clave VARCHAR(80) NOT NULL,
  usuario_id INTEGER NOT NULL,
  identificador_acceso VARCHAR(100) NOT NULL DEFAULT '',
  nombre_completo VARCHAR(150) NOT NULL DEFAULT '',
  rol VARCHAR(40) NOT NULL DEFAULT 'aprendiz',
  origen_confirmacion VARCHAR(30) NOT NULL DEFAULT 'app_pc',
  fecha_confirmacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(notificacion_clave, usuario_id)
);
`
