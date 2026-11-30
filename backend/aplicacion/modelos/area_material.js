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
        .map((m) => ({ ...m, dia_organigrama: Number(m.dia_organigrama || 1) })),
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

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO materiales_estudio (area_id, dia_organigrama, titulo_documento, tema_especifico, contenido_texto, tipo_recurso, nombre_archivo, archivo_base64)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        areaId,
        dia,
        datos.titulo_documento,
        datos.tema_especifico,
        datos.contenido_texto,
        tipoRecurso,
        nombreArchivo,
        archivoBase64,
      ],
    )
    return res.rows[0]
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
  modificarPrioridadArea,
  insertarMaterialEstudio,
  eliminarMaterialEstudioPorId,
}
