// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/area_material.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define en Node.js las sentencias SQL de creación de tablas para áreas,
//   solicitudes de personal, materiales de estudio, observaciones e informes de
//   cierre para España, y gestiona la lectura/escritura de `areas_capacitacion`
//   y `materiales_estudio`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `configuracion/base_datos.js`.
//   - Reexporta las funciones de: `modelos/solicitudes_cierre.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ejecutarConsulta, estadoConexionBd } ...`)
// trae el cliente de consultas SQL del backend Node.js.
import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import {
  eliminarSolicitudPersonal,
  guardarInformeCierreEspana,
  insertarObservacionFormador,
  insertarSolicitudPersonal,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  listarTodasLasSolicitudesPersonal,
} from './solicitudes_cierre.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS (ESQUEMA SQL DE TABLAS)]:
// Aquí definimos la estructura SQL de las tablas en PostgreSQL 16.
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

// [BLOQUE 3 - LÓGICA Y FUNCIONES (GESTIÓN DE ÁREAS Y MATERIALES)]:
// Aquí listamos, buscamos, creamos y actualizamos áreas y documentos de estudio.
export async function listarAreasConMateriales() {
  const areasRaw = estadoConexionBd.usandoPostgres
    ? (await ejecutarConsulta('SELECT * FROM areas_capacitacion ORDER BY id ASC')).rows
    : estadoConexionBd.memoria.areas_capacitacion
  const matRaw = estadoConexionBd.usandoPostgres
    ? (await ejecutarConsulta('SELECT * FROM materiales_estudio ORDER BY dia_organigrama ASC, id ASC')).rows
    : estadoConexionBd.memoria.materiales_estudio
  const solRaw = estadoConexionBd.usandoPostgres
    ? (await ejecutarConsulta('SELECT * FROM solicitudes_personal ORDER BY id DESC')).rows
    : [...estadoConexionBd.memoria.solicitudes_personal].sort((a, b) => b.id - a.id)

  return areasRaw.map((area) => {
    const solicitudesArea = solRaw.filter((s) => s.area_id === area.id)
    const sumaSolicitudes = solicitudesArea.reduce((acc, s) => acc + Number(s.cantidad_personal || 0), 0)
    return {
      ...area,
      cupos_requeridos: solicitudesArea.length > 0 ? sumaSolicitudes : Number(area.cupos_requeridos || 0),
      caracteristicas_principales:
        solicitudesArea.length > 0
          ? solicitudesArea.map((s) => s.caracteristicas_personal).join(' | ')
          : area.caracteristicas_principales || area.habilidades_clave,
      solicitudes: solicitudesArea,
      materiales: matRaw
        .filter((m) => m.area_id === area.id)
        .map((m) => {
          let areasAplicacion = Array.isArray(m.areas_aplicacion) ? m.areas_aplicacion : []
          if (!areasAplicacion.length && m.areas_aplicacion_json) {
            try {
              const parsed = JSON.parse(m.areas_aplicacion_json)
              if (Array.isArray(parsed)) areasAplicacion = parsed
            } catch {
              areasAplicacion = []
            }
          }
          const palabrasStr = Array.isArray(m.palabras_clave)
            ? m.palabras_clave.join(', ')
            : String(m.palabras_clave || '')
          return {
            ...m,
            dia_organigrama: Number(m.dia_organigrama || 1),
            es_transversal: Boolean(m.es_transversal),
            areas_aplicacion: areasAplicacion,
            subtema: String(m.subtema || ''),
            palabras_clave: palabrasStr,
            tipo_documento_objetivo: String(m.tipo_documento_objetivo || ''),
          }
        }),
    }
  })
}

export async function buscarAreaPorNombre(nombreArea) {
  const limpio = String(nombreArea || '').trim().toLowerCase()
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM areas_capacitacion WHERE LOWER(nombre_area) = $1 LIMIT 1', [limpio])
    return res.rows[0] || null
  }
  return estadoConexionBd.memoria.areas_capacitacion.find((a) => String(a.nombre_area).toLowerCase() === limpio) || null
}

export async function insertarAreaCapacitacion(datos) {
  const cupos = Math.max(0, Number(datos.cupos_requeridos ?? 0))
  const carac = String(datos.caracteristicas_principales || datos.habilidades_clave || '').trim()
  const perfil = String(datos.perfil_especifico || datos.nombre_area || '').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO areas_capacitacion
       (nombre_area, descripcion, habilidades_clave, caracteristicas_principales, perfil_especifico, cupos_requeridos, alta_demanda_operativa, prioridad_refuerzo, nivel_importancia, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [datos.nombre_area, datos.descripcion || '', datos.habilidades_clave || carac, carac, perfil, cupos, Boolean(datos.alta_demanda_operativa ?? true), Boolean(datos.prioridad_refuerzo ?? true), Number(datos.nivel_importancia || 5), String(datos.creado_por || 'coordinador')],
    )
    return { ...res.rows[0], cupos_requeridos: cupos, solicitudes: [], materiales: [] }
  }
  const nueva = {
    id: estadoConexionBd.memoria.areas_capacitacion.length + 1,
    nombre_area: datos.nombre_area,
    descripcion: datos.descripcion || '',
    habilidades_clave: datos.habilidades_clave || carac,
    caracteristicas_principales: carac,
    perfil_especifico: perfil,
    cupos_requeridos: cupos,
    alta_demanda_operativa: Boolean(datos.alta_demanda_operativa ?? true),
    prioridad_refuerzo: Boolean(datos.prioridad_refuerzo ?? true),
    nivel_importancia: Number(datos.nivel_importancia || 5),
    creado_por: String(datos.creado_por || 'coordinador'),
  }
  estadoConexionBd.memoria.areas_capacitacion.push(nueva)
  return { ...nueva, solicitudes: [], materiales: [] }
}

export async function editarNombreAreaCapacitacion(areaId, nuevoNombre) {
  const idNum = Number(areaId)
  const limpio = String(nuevoNombre || '').trim()
  if (!idNum || limpio.length < 2) return null

  if (estadoConexionBd.usandoPostgres) {
    const previoRes = await ejecutarConsulta(
      'SELECT * FROM areas_capacitacion WHERE id = $1 LIMIT 1',
      [idNum],
    )
    const areaPrevia = previoRes.rows[0]
    if (!areaPrevia) return null
    const nombreAnterior = areaPrevia.nombre_area

    const res = await ejecutarConsulta(
      'UPDATE areas_capacitacion SET nombre_area = $1, perfil_especifico = $1 WHERE id = $2 RETURNING *',
      [limpio, idNum],
    )
    await ejecutarConsulta(
      'UPDATE solicitudes_personal SET nombre_area = $1 WHERE area_id = $2',
      [limpio, idNum],
    )
    return { area: res.rows[0], nombre_anterior: nombreAnterior }
  }

  const area = estadoConexionBd.memoria.areas_capacitacion.find((a) => a.id === idNum)
  if (!area) return null
  const nombreAnterior = area.nombre_area
  area.nombre_area = limpio
  area.perfil_especifico = limpio

  for (const sol of estadoConexionBd.memoria.solicitudes_personal) {
    if (Number(sol.area_id) === idNum) {
      sol.nombre_area = limpio
    }
  }

  return { area, nombre_anterior: nombreAnterior }
}

export async function modificarPrioridadArea(areaId, datos) {
  const idNum = Number(areaId)
  const area = estadoConexionBd.memoria.areas_capacitacion.find((a) => a.id === idNum)
  if (!area) return null
  if (datos.alta_demanda_operativa !== undefined) area.alta_demanda_operativa = Boolean(datos.alta_demanda_operativa)
  if (datos.prioridad_refuerzo !== undefined) area.prioridad_refuerzo = Boolean(datos.prioridad_refuerzo)
  if (datos.cupos_requeridos !== undefined) area.cupos_requeridos = Math.max(0, Number(datos.cupos_requeridos))
  return area
}

export async function insertarMaterialEstudio(datos) {
  const areaId = Number(datos.area_id)
  const dia = Math.min(12, Math.max(1, Number(datos.dia_organigrama || 1)))
  const tipoRecurso = datos.tipo_recurso || 'texto'
  const nombreArchivo = datos.nombre_archivo || ''
  const archivoBase64 = datos.archivo_base64 || ''
  const esTransversal = Boolean(datos.es_transversal)
  const areasAplicacion = Array.isArray(datos.areas_aplicacion) ? datos.areas_aplicacion : []
  const subtema = String(datos.subtema || '').trim()
  const palabrasClaveStr = Array.isArray(datos.palabras_clave)
    ? datos.palabras_clave.map((s) => String(s).trim()).filter(Boolean).join(', ')
    : String(datos.palabras_clave || '').trim()
  const tipoDocObjetivo = String(datos.tipo_documento_objetivo || '').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO materiales_estudio (area_id, dia_organigrama, titulo_documento, tema_especifico, contenido_texto, tipo_recurso, nombre_archivo, archivo_base64, es_transversal, areas_aplicacion_json, subtema, palabras_clave, tipo_documento_objetivo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [
        areaId,
        dia,
        datos.titulo_documento,
        datos.tema_especifico,
        datos.contenido_texto,
        tipoRecurso,
        nombreArchivo,
        archivoBase64,
        esTransversal,
        JSON.stringify(areasAplicacion),
        subtema,
        palabrasClaveStr,
        tipoDocObjetivo,
      ],
    )
    return {
      ...res.rows[0],
      areas_aplicacion: areasAplicacion,
    }
  }
  const siguienteId =
    estadoConexionBd.memoria.materiales_estudio.reduce(
      (max, m) => Math.max(max, Number(m.id || 0)),
      0,
    ) + 1
  const nuevo = {
    id: siguienteId,
    area_id: areaId,
    dia_organigrama: dia,
    titulo_documento: datos.titulo_documento,
    tema_especifico: datos.tema_especifico,
    contenido_texto: datos.contenido_texto,
    tipo_recurso: tipoRecurso,
    nombre_archivo: nombreArchivo,
    archivo_base64: archivoBase64,
    es_transversal: esTransversal,
    areas_aplicacion: areasAplicacion,
    subtema,
    palabras_clave: palabrasClaveStr,
    tipo_documento_objetivo: tipoDocObjetivo,
    fecha_carga: new Date().toISOString(),
  }
  estadoConexionBd.memoria.materiales_estudio.push(nuevo)
  return nuevo
}

export async function eliminarMaterialEstudioPorId(materialId) {
  const idNum = Number(materialId)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM materiales_estudio WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rowCount > 0
  }
  const indice = estadoConexionBd.memoria.materiales_estudio.findIndex(
    (m) => Number(m.id) === idNum,
  )
  if (indice === -1) return false
  estadoConexionBd.memoria.materiales_estudio.splice(indice, 1)
  return true
}

export async function listarModulosContenidoBloques() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM modulos_contenido_bloques ORDER BY id DESC',
    )
    return res.rows.map((fila) => {
      let bloques = []
      try {
        bloques = JSON.parse(fila.bloques_json || '[]')
      } catch {
        bloques = []
      }
      return {
        id: Number(fila.id),
        area_id: Number(fila.area_id || 1),
        nombre_area: fila.nombre_area,
        dia_organigrama: Number(fila.dia_organigrama || 1),
        tema: fila.tema,
        titulo: fila.titulo,
        creado_por: fila.creado_por,
        fecha_creacion: fila.fecha_creacion,
        retroalimenta_ia: Boolean(fila.retroalimenta_ia),
        material_ia_id: fila.material_ia_id ? Number(fila.material_ia_id) : null,
        bloques,
      }
    })
  }
  const lista = estadoConexionBd.memoria.modulos_contenido_bloques || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

export async function insertarModuloContenidoBloques(datos) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO modulos_contenido_bloques
       (area_id, nombre_area, dia_organigrama, tema, titulo, creado_por, retroalimenta_ia, material_ia_id, bloques_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        Number(datos.area_id || 0),
        String(datos.nombre_area || 'General'),
        Number(datos.dia_organigrama || 1),
        String(datos.tema || ''),
        String(datos.titulo || ''),
        String(datos.creado_por || 'Formador'),
        datos.retroalimenta_ia !== false,
        datos.material_ia_id ? Number(datos.material_ia_id) : null,
        JSON.stringify(datos.bloques || []),
      ],
    )
    const fila = res.rows[0]
    return {
      id: Number(fila.id),
      area_id: Number(fila.area_id || 1),
      nombre_area: fila.nombre_area,
      dia_organigrama: Number(fila.dia_organigrama || 1),
      tema: fila.tema,
      titulo: fila.titulo,
      creado_por: fila.creado_por,
      fecha_creacion: fila.fecha_creacion,
      retroalimenta_ia: Boolean(fila.retroalimenta_ia),
      material_ia_id: fila.material_ia_id ? Number(fila.material_ia_id) : null,
      bloques: datos.bloques || [],
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.modulos_contenido_bloques)) {
    estadoConexionBd.memoria.modulos_contenido_bloques = []
  }
  const siguienteId =
    estadoConexionBd.memoria.modulos_contenido_bloques.reduce(
      (max, item) => Math.max(max, Number(item.id || 0)),
      0,
    ) + 1
  const nuevo = {
    id: siguienteId,
    area_id: Number(datos.area_id || 1),
    nombre_area: String(datos.nombre_area || 'General'),
    dia_organigrama: Number(datos.dia_organigrama || 1),
    tema: String(datos.tema || ''),
    titulo: String(datos.titulo || ''),
    creado_por: String(datos.creado_por || 'Formador'),
    fecha_creacion: new Date().toISOString(),
    retroalimenta_ia: datos.retroalimenta_ia !== false,
    material_ia_id: datos.material_ia_id ? Number(datos.material_ia_id) : null,
    bloques: datos.bloques || [],
  }
  estadoConexionBd.memoria.modulos_contenido_bloques.push(nuevo)
  return nuevo
}

export async function eliminarModuloContenidoBloquesPorId(moduloId) {
  const idNum = Number(moduloId)
  if (!idNum) return null
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM modulos_contenido_bloques WHERE id = $1 RETURNING *',
      [idNum],
    )
    return res.rows[0] || null
  }
  const lista = estadoConexionBd.memoria.modulos_contenido_bloques || []
  const idx = lista.findIndex((m) => Number(m.id) === idNum)
  if (idx === -1) return null
  const [eliminado] = lista.splice(idx, 1)
  return eliminado
}

export async function listarPublicacionesVideo() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM publicaciones_video ORDER BY id DESC',
    )
    return res.rows.map((fila) => {
      let escenas = []
      let preguntaPausa = null
      try {
        escenas = JSON.parse(fila.escenas_video_json || '[]')
      } catch {
        escenas = []
      }
      try {
        preguntaPausa = fila.pregunta_pausa_json ? JSON.parse(fila.pregunta_pausa_json) : null
      } catch {
        preguntaPausa = null
      }
      return {
        id: Number(fila.id),
        area_id: Number(fila.area_id || 0),
        nombre_area: fila.nombre_area,
        dia_organigrama: Number(fila.dia_organigrama ?? 0),
        titulo: fila.titulo,
        descripcion: fila.descripcion || '',
        prompt_origen: fila.prompt_origen || '',
        url_video: fila.url_video || '',
        origen_video: fila.origen_video || 'capsula_ia',
        formato_salida:
          Array.isArray(escenas) && escenas[0]?.formato_salida
            ? escenas[0].formato_salida
            : 'video',
        escenas_video: Array.isArray(escenas) ? escenas : [],
        pregunta_pausa_mitad: preguntaPausa,
        duracion_estimada_segundos: Number(fila.duracion_estimada_segundos || 45),
        creado_por: fila.creado_por || 'Formador',
        fecha_publicacion: fila.fecha_publicacion,
      }
    })
  }
  const lista = estadoConexionBd.memoria.publicaciones_video || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

export async function insertarPublicacionVideo(datos) {
  const formatoSalida = ['video', 'diapositiva', 'foto'].includes(datos.formato_salida)
    ? datos.formato_salida
    : 'video'
  const escenas = Array.isArray(datos.escenas_video)
    ? datos.escenas_video.map((e, idx) => (idx === 0 ? { ...e, formato_salida: formatoSalida } : e))
    : []
  const preguntaPausa = datos.pregunta_pausa_mitad || null
  const duracion =
    Number(datos.duracion_estimada_segundos) ||
    escenas.reduce((acc, e) => acc + Number(e.duracion_segundos || 10), 0) ||
    45

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO publicaciones_video
       (area_id, nombre_area, dia_organigrama, titulo, descripcion, prompt_origen, url_video, origen_video, escenas_video_json, pregunta_pausa_json, duracion_estimada_segundos, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        Number(datos.area_id || 0),
        String(datos.nombre_area || 'General'),
        Math.min(12, Math.max(0, Number(datos.dia_organigrama ?? 0))),
        String(datos.titulo || '').trim(),
        String(datos.descripcion || '').trim(),
        String(datos.prompt_origen || '').trim(),
        String(datos.url_video || '').trim(),
        String(datos.origen_video || 'capsula_ia'),
        JSON.stringify(escenas),
        JSON.stringify(preguntaPausa),
        duracion,
        String(datos.creado_por || 'Formador').trim(),
      ],
    )
    const fila = res.rows[0]
    return {
      id: Number(fila.id),
      area_id: Number(fila.area_id || 0),
      nombre_area: fila.nombre_area,
      dia_organigrama: Number(fila.dia_organigrama ?? 0),
      titulo: fila.titulo,
      descripcion: fila.descripcion || '',
      prompt_origen: fila.prompt_origen || '',
      url_video: fila.url_video || '',
      origen_video: fila.origen_video || 'capsula_ia',
      formato_salida: formatoSalida,
      escenas_video: escenas,
      pregunta_pausa_mitad: preguntaPausa,
      duracion_estimada_segundos: duracion,
      creado_por: fila.creado_por || 'Formador',
      fecha_publicacion: fila.fecha_publicacion,
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.publicaciones_video)) {
    estadoConexionBd.memoria.publicaciones_video = []
  }
  const siguienteId =
    estadoConexionBd.memoria.publicaciones_video.reduce(
      (max, p) => Math.max(max, Number(p.id || 0)),
      0,
    ) + 1
  const nueva = {
    id: siguienteId,
    area_id: Number(datos.area_id || 0),
    nombre_area: String(datos.nombre_area || 'General'),
    dia_organigrama: Math.min(12, Math.max(0, Number(datos.dia_organigrama ?? 0))),
    titulo: String(datos.titulo || '').trim(),
    descripcion: String(datos.descripcion || '').trim(),
    prompt_origen: String(datos.prompt_origen || '').trim(),
    url_video: String(datos.url_video || '').trim(),
    origen_video: String(datos.origen_video || 'capsula_ia'),
    formato_salida: formatoSalida,
    escenas_video: escenas,
    pregunta_pausa_mitad: preguntaPausa,
    duracion_estimada_segundos: duracion,
    creado_por: String(datos.creado_por || 'Formador').trim(),
    fecha_publicacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.publicaciones_video.push(nueva)
  return nueva
}

export async function eliminarPublicacionVideoPorId(pubId) {
  const idNum = Number(pubId)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM publicaciones_video WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rowCount > 0
  }
  const lista = estadoConexionBd.memoria.publicaciones_video || []
  const idx = lista.findIndex((p) => Number(p.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}

export async function obtenerConfiguracionEvaluaciones() {
  const porDefecto = {
    preguntas_por_quiz_diario: Number(
      estadoConexionBd.memoria.configuracion_formacion?.preguntas_por_quiz_diario || 5,
    ),
    evaluaciones_diarias_activas:
      estadoConexionBd.memoria.configuracion_formacion?.evaluaciones_diarias_activas !== false,
    dias_habilitados: Array.isArray(
      estadoConexionBd.memoria.configuracion_formacion?.dias_habilitados,
    )
      ? estadoConexionBd.memoria.configuracion_formacion.dias_habilitados
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    evaluacion_final_disponible: true,
    modo_quiz_diario:
      estadoConexionBd.memoria.configuracion_formacion?.modo_quiz_diario || 'todos_temas_dia',
    material_diario_id:
      estadoConexionBd.memoria.configuracion_formacion?.material_diario_id || null,
  }

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM configuracion_evaluaciones WHERE id = 1 LIMIT 1',
    )
    const fila = res.rows[0]
    if (!fila) return porDefecto
    let dias = porDefecto.dias_habilitados
    try {
      const parsed = JSON.parse(fila.dias_habilitados_json || '[]')
      if (Array.isArray(parsed)) {
        dias = parsed.map(Number).filter((d) => d >= 1 && d <= 12)
      }
    } catch {
      dias = porDefecto.dias_habilitados
    }
    return {
      preguntas_por_quiz_diario: Number(fila.preguntas_por_quiz_diario || 5),
      evaluaciones_diarias_activas: Boolean(fila.evaluaciones_diarias_activas),
      dias_habilitados: dias,
      evaluacion_final_disponible: true,
      modo_quiz_diario: fila.modo_quiz_diario || 'todos_temas_dia',
      material_diario_id: fila.material_diario_id ? Number(fila.material_diario_id) : null,
    }
  }
  return porDefecto
}

export async function guardarConfiguracionEvaluaciones(datos = {}) {
  const actual = await obtenerConfiguracionEvaluaciones()
  const preguntas =
    datos.preguntas_por_quiz_diario !== undefined
      ? Math.min(20, Math.max(3, Number(datos.preguntas_por_quiz_diario)))
      : actual.preguntas_por_quiz_diario
  const diariasActivas =
    datos.evaluaciones_diarias_activas !== undefined
      ? Boolean(datos.evaluaciones_diarias_activas)
      : actual.evaluaciones_diarias_activas
  const diasHabilitados = Array.isArray(datos.dias_habilitados)
    ? Array.from(
        new Set(
          datos.dias_habilitados
            .map(Number)
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 12),
        ),
      ).sort((a, b) => a - b)
    : actual.dias_habilitados
  const modoQuizDiario =
    datos.modo_quiz_diario === 'tema_especifico' ? 'tema_especifico' : 'todos_temas_dia'
  const materialDiarioId =
    modoQuizDiario === 'tema_especifico' && datos.material_diario_id
      ? Number(datos.material_diario_id)
      : null

  estadoConexionBd.memoria.configuracion_formacion = {
    preguntas_por_quiz_diario: preguntas,
    evaluaciones_diarias_activas: diariasActivas,
    dias_habilitados: diasHabilitados,
    evaluacion_final_disponible: true,
    modo_quiz_diario: modoQuizDiario,
    material_diario_id: materialDiarioId,
  }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO configuracion_evaluaciones
       (id, preguntas_por_quiz_diario, evaluaciones_diarias_activas, dias_habilitados_json, evaluacion_final_disponible, modo_quiz_diario, material_diario_id, fecha_actualizacion)
       VALUES (1, $1, $2, $3, TRUE, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         preguntas_por_quiz_diario = EXCLUDED.preguntas_por_quiz_diario,
         evaluaciones_diarias_activas = EXCLUDED.evaluaciones_diarias_activas,
         dias_habilitados_json = EXCLUDED.dias_habilitados_json,
         evaluacion_final_disponible = TRUE,
         modo_quiz_diario = EXCLUDED.modo_quiz_diario,
         material_diario_id = EXCLUDED.material_diario_id,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [preguntas, diariasActivas, JSON.stringify(diasHabilitados), modoQuizDiario, materialDiarioId],
    )
  }

  return {
    preguntas_por_quiz_diario: preguntas,
    evaluaciones_diarias_activas: diariasActivas,
    dias_habilitados: diasHabilitados,
    evaluacion_final_disponible: true,
    modo_quiz_diario: modoQuizDiario,
    material_diario_id: materialDiarioId,
  }
}

export async function listarPublicacionesMuro() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM publicaciones_muro ORDER BY id DESC',
    )
    return res.rows.map((f) => {
      let personas = []
      try {
        personas = JSON.parse(f.audiencia_personas_json || '[]')
      } catch {
        personas = []
      }
      let rolesDestino = []
      try {
        rolesDestino = JSON.parse(f.audiencia_roles_json || '[]')
      } catch {
        rolesDestino = []
      }
      return {
        id: Number(f.id),
        titulo: f.titulo || '',
        texto: f.texto || '',
        categoria_notificacion: f.categoria_notificacion || 'publicacion',
        imagen_base64: f.imagen_base64 || '',
        nombre_imagen: f.nombre_imagen || '',
        tipo_adjunto: f.tipo_adjunto || 'solo_texto',
        referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
        referencia_titulo: f.referencia_titulo || '',
        audiencia_tipo: f.audiencia_tipo || 'todos',
        audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
        audiencia_area: f.audiencia_area || '',
        audiencia_tema: f.audiencia_tema || '',
        audiencia_personas: Array.isArray(personas) ? personas : [],
        audiencia_roles: Array.isArray(rolesDestino) ? rolesDestino : [],
        creado_por: f.creado_por || 'Formador',
        fecha_publicacion: f.fecha_publicacion,
      }
    })
  }
  const lista = estadoConexionBd.memoria.publicaciones_muro || []
  return [...lista]
    .map((p) => ({
      ...p,
      categoria_notificacion: p.categoria_notificacion || 'publicacion',
      audiencia_roles: Array.isArray(p.audiencia_roles) ? p.audiencia_roles : [],
    }))
    .sort((a, b) => Number(b.id) - Number(a.id))
}

function normalizarCategoriaNotificacion(valor) {
  const limpio = String(valor || 'publicacion').trim().toLowerCase()
  if (limpio === 'incidencia' || limpio === 'contenido_actualizado' || limpio === 'publicacion') {
    return limpio
  }
  return 'publicacion'
}

export async function insertarPublicacionMuro(datos = {}) {
  const personas = Array.isArray(datos.audiencia_personas)
    ? datos.audiencia_personas.map((p) => String(p).trim()).filter(Boolean)
    : []
  const rolesDestino = Array.isArray(datos.audiencia_roles)
    ? datos.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
    : []
  const audienciaDia = datos.audiencia_dia ? Number(datos.audiencia_dia) : null
  const refId = datos.referencia_id ? Number(datos.referencia_id) : null
  const categoriaNotif = normalizarCategoriaNotificacion(datos.categoria_notificacion)

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO publicaciones_muro
       (titulo, texto, categoria_notificacion, imagen_base64, nombre_imagen, tipo_adjunto, referencia_id, referencia_titulo, audiencia_tipo, audiencia_dia, audiencia_area, audiencia_tema, audiencia_personas_json, audiencia_roles_json, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
      [
        String(datos.titulo || '').trim(),
        String(datos.texto || '').trim(),
        categoriaNotif,
        String(datos.imagen_base64 || ''),
        String(datos.nombre_imagen || '').trim(),
        String(datos.tipo_adjunto || 'solo_texto').trim(),
        refId,
        String(datos.referencia_titulo || '').trim(),
        String(datos.audiencia_tipo || 'todos').trim(),
        audienciaDia,
        String(datos.audiencia_area || '').trim(),
        String(datos.audiencia_tema || '').trim(),
        JSON.stringify(personas),
        JSON.stringify(rolesDestino),
        String(datos.creado_por || 'Formador').trim(),
      ],
    )
    const f = res.rows[0]
    return {
      id: Number(f.id),
      titulo: f.titulo || '',
      texto: f.texto || '',
      categoria_notificacion: f.categoria_notificacion || categoriaNotif,
      imagen_base64: f.imagen_base64 || '',
      nombre_imagen: f.nombre_imagen || '',
      tipo_adjunto: f.tipo_adjunto || 'solo_texto',
      referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
      referencia_titulo: f.referencia_titulo || '',
      audiencia_tipo: f.audiencia_tipo || 'todos',
      audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
      audiencia_area: f.audiencia_area || '',
      audiencia_tema: f.audiencia_tema || '',
      audiencia_personas: personas,
      audiencia_roles: rolesDestino,
      creado_por: f.creado_por || 'Formador',
      fecha_publicacion: f.fecha_publicacion,
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.publicaciones_muro)) {
    estadoConexionBd.memoria.publicaciones_muro = []
  }
  const siguienteId =
    estadoConexionBd.memoria.publicaciones_muro.reduce(
      (max, p) => Math.max(max, Number(p.id || 0)),
      0,
    ) + 1
  const nueva = {
    id: siguienteId,
    titulo: String(datos.titulo || '').trim(),
    texto: String(datos.texto || '').trim(),
    categoria_notificacion: categoriaNotif,
    imagen_base64: String(datos.imagen_base64 || ''),
    nombre_imagen: String(datos.nombre_imagen || '').trim(),
    tipo_adjunto: String(datos.tipo_adjunto || 'solo_texto').trim(),
    referencia_id: refId,
    referencia_titulo: String(datos.referencia_titulo || '').trim(),
    audiencia_tipo: String(datos.audiencia_tipo || 'todos').trim(),
    audiencia_dia: audienciaDia,
    audiencia_area: String(datos.audiencia_area || '').trim(),
    audiencia_tema: String(datos.audiencia_tema || '').trim(),
    audiencia_personas: personas,
    audiencia_roles: rolesDestino,
    creado_por: String(datos.creado_por || 'Formador').trim(),
    fecha_publicacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.publicaciones_muro.push(nueva)
  return nueva
}

export async function eliminarPublicacionMuroPorId(pubId) {
  const idNum = Number(pubId)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM publicaciones_muro WHERE id = $1 RETURNING id',
      [idNum],
    )
    await ejecutarConsulta(
      'DELETE FROM confirmaciones_lectura_publicacion WHERE notificacion_clave = $1',
      [`muro_${idNum}`],
    )
    return res.rowCount > 0
  }
  const lista = estadoConexionBd.memoria.publicaciones_muro || []
  const idx = lista.findIndex((p) => Number(p.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  if (Array.isArray(estadoConexionBd.memoria.confirmaciones_lectura_publicacion)) {
    estadoConexionBd.memoria.confirmaciones_lectura_publicacion =
      estadoConexionBd.memoria.confirmaciones_lectura_publicacion.filter(
        (c) => c.notificacion_clave !== `muro_${idNum}`,
      )
  }
  return true
}

export async function eliminarNotificacionPorClave(claveRaw = '') {
  const clave = String(claveRaw || '').trim()
  if (!clave) return false

  if (clave.startsWith('muro_')) {
    const idNum = Number(clave.slice(5))
    if (!idNum) return false
    return eliminarPublicacionMuroPorId(idNum)
  }

  if (clave.startsWith('evt_')) {
    const idNum = Number(clave.slice(4))
    if (!idNum) return false
    if (estadoConexionBd.usandoPostgres) {
      const res = await ejecutarConsulta(
        'DELETE FROM eventos_notificacion WHERE id = $1 RETURNING id',
        [idNum],
      )
      await ejecutarConsulta(
        'DELETE FROM confirmaciones_lectura_publicacion WHERE notificacion_clave = $1',
        [clave],
      )
      return res.rowCount > 0
    }
    const lista = estadoConexionBd.memoria.eventos_notificacion || []
    const idx = lista.findIndex((e) => Number(e.id) === idNum)
    if (idx === -1) return false
    lista.splice(idx, 1)
    if (Array.isArray(estadoConexionBd.memoria.confirmaciones_lectura_publicacion)) {
      estadoConexionBd.memoria.confirmaciones_lectura_publicacion =
        estadoConexionBd.memoria.confirmaciones_lectura_publicacion.filter(
          (c) => c.notificacion_clave !== clave,
        )
    }
    return true
  }

  return false
}

// ==============================================================================
// SISTEMA DE NOTIFICACIONES PARA PC Y CONFIRMACIÓN DE LECTURA ("VISUALIZACIÓN")
// ==============================================================================
export async function insertarEventoNotificacion(datos = {}) {
  const categoria = normalizarCategoriaNotificacion(
    datos.categoria_notificacion || 'contenido_actualizado',
  )
  const personas = Array.isArray(datos.audiencia_personas)
    ? datos.audiencia_personas.map((p) => String(p).trim()).filter(Boolean)
    : []
  const rolesDestino = Array.isArray(datos.audiencia_roles)
    ? datos.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
    : []
  const audienciaDia = datos.audiencia_dia ? Number(datos.audiencia_dia) : null
  const refId = datos.referencia_id ? Number(datos.referencia_id) : null

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO eventos_notificacion
       (categoria_notificacion, titulo, texto, tipo_origen, referencia_id, audiencia_tipo, audiencia_dia, audiencia_area, audiencia_personas_json, audiencia_roles_json, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        categoria,
        String(datos.titulo || 'Nuevo contenido actualizado').trim(),
        String(datos.texto || '').trim(),
        String(datos.tipo_origen || 'material').trim(),
        refId,
        String(datos.audiencia_tipo || 'todos').trim(),
        audienciaDia,
        String(datos.audiencia_area || '').trim(),
        JSON.stringify(personas),
        JSON.stringify(rolesDestino),
        String(datos.creado_por || 'Formador').trim(),
      ],
    )
    const f = res.rows[0]
    return {
      id: Number(f.id),
      categoria_notificacion: f.categoria_notificacion || categoria,
      titulo: f.titulo || '',
      texto: f.texto || '',
      tipo_origen: f.tipo_origen || 'material',
      referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
      audiencia_tipo: f.audiencia_tipo || 'todos',
      audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
      audiencia_area: f.audiencia_area || '',
      audiencia_personas: personas,
      audiencia_roles: rolesDestino,
      creado_por: f.creado_por || 'Formador',
      fecha_creacion: f.fecha_creacion,
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.eventos_notificacion)) {
    estadoConexionBd.memoria.eventos_notificacion = []
  }
  const siguienteId =
    estadoConexionBd.memoria.eventos_notificacion.reduce(
      (max, e) => Math.max(max, Number(e.id || 0)),
      0,
    ) + 1
  const nuevo = {
    id: siguienteId,
    categoria_notificacion: categoria,
    titulo: String(datos.titulo || 'Nuevo contenido actualizado').trim(),
    texto: String(datos.texto || '').trim(),
    tipo_origen: String(datos.tipo_origen || 'material').trim(),
    referencia_id: refId,
    audiencia_tipo: String(datos.audiencia_tipo || 'todos').trim(),
    audiencia_dia: audienciaDia,
    audiencia_area: String(datos.audiencia_area || '').trim(),
    audiencia_personas: personas,
    audiencia_roles: rolesDestino,
    creado_por: String(datos.creado_por || 'Formador').trim(),
    fecha_creacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.eventos_notificacion.push(nuevo)
  return nuevo
}

export async function listarEventosNotificacion() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM eventos_notificacion ORDER BY id DESC')
    return res.rows.map((f) => {
      let personas = []
      try {
        personas = JSON.parse(f.audiencia_personas_json || '[]')
      } catch {
        personas = []
      }
      let rolesDestino = []
      try {
        rolesDestino = JSON.parse(f.audiencia_roles_json || '[]')
      } catch {
        rolesDestino = []
      }
      return {
        id: Number(f.id),
        categoria_notificacion: f.categoria_notificacion || 'contenido_actualizado',
        titulo: f.titulo || '',
        texto: f.texto || '',
        tipo_origen: f.tipo_origen || 'material',
        referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
        audiencia_tipo: f.audiencia_tipo || 'todos',
        audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
        audiencia_area: f.audiencia_area || '',
        audiencia_personas: Array.isArray(personas) ? personas : [],
        audiencia_roles: Array.isArray(rolesDestino) ? rolesDestino : [],
        creado_por: f.creado_por || 'Formador',
        fecha_creacion: f.fecha_creacion,
      }
    })
  }
  const lista = estadoConexionBd.memoria.eventos_notificacion || []
  return [...lista]
    .map((e) => ({
      ...e,
      audiencia_roles: Array.isArray(e.audiencia_roles) ? e.audiencia_roles : [],
    }))
    .sort((a, b) => Number(b.id) - Number(a.id))
}

export async function listarNotificacionesUnificadas() {
  const [muro, eventos] = await Promise.all([
    listarPublicacionesMuro(),
    listarEventosNotificacion(),
  ])

  const refsCubiertasPorMuro = new Set()
  const itemsMuro = muro.map((p) => {
    if (p.tipo_adjunto && p.referencia_id) {
      refsCubiertasPorMuro.add(`${p.tipo_adjunto}_${p.referencia_id}`)
    }
    const tituloFinal =
      String(p.titulo || '').trim() ||
      String(p.referencia_titulo || '').trim() ||
      String(p.texto || '').trim().slice(0, 80) ||
      'Comunicado en el Muro'
    return {
      clave: `muro_${p.id}`,
      origen_tabla: 'muro',
      origen_id: Number(p.id),
      categoria_notificacion: normalizarCategoriaNotificacion(p.categoria_notificacion),
      titulo: tituloFinal,
      texto:
        String(p.texto || '').trim() ||
        (p.referencia_titulo ? `Recurso publicado: ${p.referencia_titulo}` : ''),
      audiencia_tipo: p.audiencia_tipo || 'todos',
      audiencia_dia: p.audiencia_dia ? Number(p.audiencia_dia) : null,
      audiencia_area: p.audiencia_area || '',
      audiencia_personas: Array.isArray(p.audiencia_personas) ? p.audiencia_personas : [],
      audiencia_roles: Array.isArray(p.audiencia_roles) ? p.audiencia_roles : [],
      creado_por: p.creado_por || 'Formador',
      fecha: p.fecha_publicacion,
    }
  })

  const itemsEventos = eventos
    .filter((e) => {
      if (e.tipo_origen && e.referencia_id && refsCubiertasPorMuro.has(`${e.tipo_origen}_${e.referencia_id}`)) {
        return false
      }
      return true
    })
    .map((e) => ({
      clave: `evt_${e.id}`,
      origen_tabla: 'evento',
      origen_id: Number(e.id),
      categoria_notificacion: normalizarCategoriaNotificacion(e.categoria_notificacion),
      titulo: e.titulo || 'Nuevo contenido actualizado',
      texto: e.texto || '',
      audiencia_tipo: e.audiencia_tipo || 'todos',
      audiencia_dia: e.audiencia_dia ? Number(e.audiencia_dia) : null,
      audiencia_area: e.audiencia_area || '',
      audiencia_personas: Array.isArray(e.audiencia_personas) ? e.audiencia_personas : [],
      audiencia_roles: Array.isArray(e.audiencia_roles) ? e.audiencia_roles : [],
      creado_por: e.creado_por || 'Formador',
      fecha: e.fecha_creacion,
    }))

  return [...itemsMuro, ...itemsEventos].sort(
    (a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime(),
  )
}

export async function listarConfirmacionesLectura() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM confirmaciones_lectura_publicacion ORDER BY fecha_confirmacion DESC, id DESC',
    )
    return res.rows.map((f) => ({
      id: Number(f.id),
      notificacion_clave: String(f.notificacion_clave || ''),
      usuario_id: Number(f.usuario_id),
      identificador_acceso: f.identificador_acceso || '',
      nombre_completo: f.nombre_completo || '',
      rol: f.rol || 'aprendiz',
      origen_confirmacion: f.origen_confirmacion || 'app_pc',
      fecha_confirmacion: f.fecha_confirmacion,
    }))
  }
  const lista = estadoConexionBd.memoria.confirmaciones_lectura_publicacion || []
  return [...lista].sort(
    (a, b) => new Date(b.fecha_confirmacion || 0).getTime() - new Date(a.fecha_confirmacion || 0).getTime(),
  )
}

export async function registrarConfirmacionLectura(datos = {}) {
  const clave = String(datos.notificacion_clave || '').trim()
  const usuarioId = Number(datos.usuario_id || 0)
  if (!clave || !usuarioId) {
    throw new Error('Se requiere la clave de notificación y el usuario para confirmar lectura.')
  }
  const identificador = String(datos.identificador_acceso || '').trim()
  const nombre = String(datos.nombre_completo || 'Usuario').trim()
  const rol = String(datos.rol || 'aprendiz').trim()
  const origen = String(datos.origen_confirmacion || 'app_pc').trim()

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO confirmaciones_lectura_publicacion
       (notificacion_clave, usuario_id, identificador_acceso, nombre_completo, rol, origen_confirmacion)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (notificacion_clave, usuario_id) DO NOTHING`,
      [clave, usuarioId, identificador, nombre, rol, origen],
    )
    const res = await ejecutarConsulta(
      'SELECT * FROM confirmaciones_lectura_publicacion WHERE notificacion_clave = $1 AND usuario_id = $2',
      [clave, usuarioId],
    )
    const f = res.rows[0]
    return {
      id: Number(f?.id || 0),
      notificacion_clave: clave,
      usuario_id: usuarioId,
      identificador_acceso: f?.identificador_acceso || identificador,
      nombre_completo: f?.nombre_completo || nombre,
      rol: f?.rol || rol,
      origen_confirmacion: f?.origen_confirmacion || origen,
      fecha_confirmacion: f?.fecha_confirmacion || new Date().toISOString(),
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.confirmaciones_lectura_publicacion)) {
    estadoConexionBd.memoria.confirmaciones_lectura_publicacion = []
  }
  const yaExiste = estadoConexionBd.memoria.confirmaciones_lectura_publicacion.find(
    (c) => c.notificacion_clave === clave && Number(c.usuario_id) === usuarioId,
  )
  if (yaExiste) return yaExiste

  const siguienteId =
    estadoConexionBd.memoria.confirmaciones_lectura_publicacion.reduce(
      (max, c) => Math.max(max, Number(c.id || 0)),
      0,
    ) + 1
  const nueva = {
    id: siguienteId,
    notificacion_clave: clave,
    usuario_id: usuarioId,
    identificador_acceso: identificador,
    nombre_completo: nombre,
    rol,
    origen_confirmacion: origen,
    fecha_confirmacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.confirmaciones_lectura_publicacion.push(nueva)
  return nueva
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos y reexportamos todas las utilidades de áreas, materiales y cierre.
export {
  eliminarSolicitudPersonal,
  guardarInformeCierreEspana,
  insertarObservacionFormador,
  insertarSolicitudPersonal,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  listarTodasLasSolicitudesPersonal,
}
export default {
  SQL_CREAR_TABLAS_AREAS_MATERIALES,
  listarAreasConMateriales,
  buscarAreaPorNombre,
  insertarAreaCapacitacion,
  editarNombreAreaCapacitacion,
  modificarPrioridadArea,
  insertarMaterialEstudio,
  eliminarMaterialEstudioPorId,
}
