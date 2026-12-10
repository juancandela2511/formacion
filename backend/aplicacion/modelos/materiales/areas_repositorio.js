// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/areas_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona operaciones CRUD para `areas_capacitacion` en PostgreSQL 16 y
//   respaldo en memoria local, integrando solicitudes y materiales de estudio
//   normalizados y re-exportando el alta/eliminación de materiales.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Importa y re-exporta materiales desde: `./materiales_estudio_repositorio.js`.
//   - Re-exportado por: `backend/aplicacion/modelos/area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'
import {
  eliminarMaterialEstudioPorId,
  insertarMaterialEstudio,
  normalizarMaterial,
} from './materiales_estudio_repositorio.js'

export { eliminarMaterialEstudioPorId, insertarMaterialEstudio }

// [BLOQUE 1 - CONSULTA CONSOLIDADA DE ÁREAS, CUPOS Y MATERIALES IA]:

/**
 * Lista todas las áreas de capacitación enriquecidas con sus solicitudes y materiales.
 * @returns {Promise<Array<object>>} Áreas con cupos consolidados, solicitudes y materiales.
 */
export async function listarAreasConMateriales({ incluirBase64 = true } = {}) {
  const columnasMaterial = incluirBase64
    ? '*'
    : 'id, area_id, dia_organigrama, titulo_documento, tema_especifico, contenido_texto, tipo_recurso, nombre_archivo, fecha_carga, es_transversal, areas_aplicacion_json, subtema, palabras_clave, tipo_documento_objetivo, temas_vinculados_json'

  const [areasRaw, matRaw, solRaw] = estadoConexionBd.usandoPostgres
    ? [
        (await ejecutarConsulta('SELECT * FROM areas_capacitacion ORDER BY id ASC')).rows,
        (
          await ejecutarConsulta(
            `SELECT ${columnasMaterial} FROM materiales_estudio ORDER BY dia_organigrama ASC, id ASC`,
          )
        ).rows,
        (await ejecutarConsulta('SELECT * FROM solicitudes_personal ORDER BY id DESC')).rows,
      ]
    : [
        estadoConexionBd.memoria.areas_capacitacion,
        incluirBase64
          ? estadoConexionBd.memoria.materiales_estudio
          : estadoConexionBd.memoria.materiales_estudio.map((m) => ({ ...m, archivo_base64: '' })),
        [...estadoConexionBd.memoria.solicitudes_personal].sort((a, b) => b.id - a.id),
      ]

  return areasRaw.map((area) => {
    const solicitudesArea = solRaw.filter((s) => Number(s.area_id) === Number(area.id))
    const sumaSolicitudes = solicitudesArea.reduce(
      (acc, s) => acc + Number(s.cantidad_personal || 0),
      0,
    )
    return {
      ...area,
      cupos_requeridos:
        solicitudesArea.length > 0
          ? sumaSolicitudes
          : Number(area.cupos_requeridos || 0),
      caracteristicas_principales:
        solicitudesArea.length > 0
          ? solicitudesArea.map((s) => s.caracteristicas_personal).join(' | ')
          : area.caracteristicas_principales || area.habilidades_clave,
      solicitudes: solicitudesArea,
      materiales: matRaw
        .filter((m) => Number(m.area_id) === Number(area.id))
        .map(normalizarMaterial),
    }
  })
}

/**
 * Busca un área de capacitación por su nombre exacto sin distinguir mayúsculas.
 * @param {string} nombreArea - Nombre del área a buscar.
 * @returns {Promise<object|null>} Registro del área o `null` si no existe.
 */
export async function buscarAreaPorNombre(nombreArea) {
  const limpio = String(nombreArea || '').trim().toLowerCase()
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM areas_capacitacion WHERE LOWER(nombre_area) = $1 LIMIT 1',
      [limpio],
    )
    return res.rows[0] || null
  }
  return (
    estadoConexionBd.memoria.areas_capacitacion.find(
      (a) => String(a.nombre_area).toLowerCase() === limpio,
    ) || null
  )
}

// [BLOQUE 2 - CREACIÓN Y EDICIÓN DE ÁREAS DE CAPACITACIÓN]:

/**
 * Inserta una nueva área de capacitación en PostgreSQL o memoria local.
 * @param {object} datos - Configuración inicial del área a crear.
 * @returns {Promise<object>} Área creada con colecciones vacías de solicitudes y materiales.
 */
export async function insertarAreaCapacitacion(datos) {
  const cupos = Math.max(0, Number(datos.cupos_requeridos ?? 0))
  const carac = String(
    datos.caracteristicas_principales || datos.habilidades_clave || '',
  ).trim()
  const perfil = String(datos.perfil_especifico || datos.nombre_area || '').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO areas_capacitacion
       (nombre_area, descripcion, habilidades_clave, caracteristicas_principales, perfil_especifico, cupos_requeridos, alta_demanda_operativa, prioridad_refuerzo, nivel_importancia, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        datos.nombre_area,
        datos.descripcion || '',
        datos.habilidades_clave || carac,
        carac,
        perfil,
        cupos,
        Boolean(datos.alta_demanda_operativa ?? true),
        Boolean(datos.prioridad_refuerzo ?? true),
        Number(datos.nivel_importancia || 5),
        String(datos.creado_por || 'coordinador'),
      ],
    )
    return { ...res.rows[0], cupos_requeridos: cupos, solicitudes: [], materiales: [] }
  }

  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.areas_capacitacion),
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

/**
 * Renombra un área de capacitación y sincroniza el nombre en sus solicitudes asociadas.
 * @param {number|string} areaId - ID del área a renombrar.
 * @param {string} nuevoNombre - Nuevo nombre del área (mínimo 2 caracteres).
 * @returns {Promise<{area: object, nombre_anterior: string}|null>} Resultado o `null`.
 */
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
    const res = await ejecutarConsulta(
      'UPDATE areas_capacitacion SET nombre_area = $1, perfil_especifico = $1 WHERE id = $2 RETURNING *',
      [limpio, idNum],
    )
    await ejecutarConsulta(
      'UPDATE solicitudes_personal SET nombre_area = $1 WHERE area_id = $2',
      [limpio, idNum],
    )
    return { area: res.rows[0], nombre_anterior: areaPrevia.nombre_area }
  }

  const area = estadoConexionBd.memoria.areas_capacitacion.find((a) => a.id === idNum)
  if (!area) return null
  const nombreAnterior = area.nombre_area
  area.nombre_area = limpio
  area.perfil_especifico = limpio
  for (const sol of estadoConexionBd.memoria.solicitudes_personal) {
    if (Number(sol.area_id) === idNum) sol.nombre_area = limpio
  }
  return { area, nombre_anterior: nombreAnterior }
}

/**
 * Actualiza demanda operativa, prioridad de refuerzo y cupos requeridos de un área.
 * @param {number|string} areaId - ID del área a actualizar.
 * @param {object} [datos={}] - Campos de prioridad a modificar.
 * @returns {Promise<object|null>} Área actualizada o `null` si no existe.
 */
export async function modificarPrioridadArea(areaId, datos = {}) {
  const idNum = Number(areaId)
  if (!idNum) return null

  if (estadoConexionBd.usandoPostgres) {
    const actualRes = await ejecutarConsulta(
      'SELECT * FROM areas_capacitacion WHERE id = $1 LIMIT 1',
      [idNum],
    )
    const actual = actualRes.rows[0]
    if (!actual) return null
    const alta =
      datos.alta_demanda_operativa !== undefined
        ? Boolean(datos.alta_demanda_operativa)
        : Boolean(actual.alta_demanda_operativa)
    const prio =
      datos.prioridad_refuerzo !== undefined
        ? Boolean(datos.prioridad_refuerzo)
        : Boolean(actual.prioridad_refuerzo)
    const cupos =
      datos.cupos_requeridos !== undefined
        ? Math.max(0, Number(datos.cupos_requeridos))
        : Number(actual.cupos_requeridos || 0)
    const res = await ejecutarConsulta(
      `UPDATE areas_capacitacion
       SET alta_demanda_operativa = $1, prioridad_refuerzo = $2, cupos_requeridos = $3
       WHERE id = $4 RETURNING *`,
      [alta, prio, cupos, idNum],
    )
    return res.rows[0] || null
  }

  const area = estadoConexionBd.memoria.areas_capacitacion.find(
    (a) => Number(a.id) === idNum,
  )
  if (!area) return null
  if (datos.alta_demanda_operativa !== undefined) {
    area.alta_demanda_operativa = Boolean(datos.alta_demanda_operativa)
  }
  if (datos.prioridad_refuerzo !== undefined) {
    area.prioridad_refuerzo = Boolean(datos.prioridad_refuerzo)
  }
  if (datos.cupos_requeridos !== undefined) {
    area.cupos_requeridos = Math.max(0, Number(datos.cupos_requeridos))
  }
  return area
}
