// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/materiales_estudio_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la normalización, alta y eliminación de documentos de estudio IA
//   (`materiales_estudio`) en PostgreSQL 16 y respaldo en memoria local.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado y consumido por: `./areas_repositorio.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

/**
 * Normaliza un registro de `materiales_estudio` parseando áreas de aplicación y palabras clave.
 * @param {object} m - Registro crudo proveniente de PostgreSQL o memoria.
 * @returns {object} Material de estudio normalizado.
 */
export function normalizarMaterial(m) {
  let areasAplicacion = Array.isArray(m.areas_aplicacion) ? m.areas_aplicacion : []
  if (!areasAplicacion.length && m.areas_aplicacion_json) {
    try {
      const parsed = JSON.parse(m.areas_aplicacion_json)
      if (Array.isArray(parsed)) areasAplicacion = parsed
    } catch {
      areasAplicacion = []
    }
  }
  let temasVinculados = Array.isArray(m.temas_vinculados) ? m.temas_vinculados : []
  if (!temasVinculados.length && m.temas_vinculados_json) {
    try {
      const parsed = JSON.parse(m.temas_vinculados_json)
      if (Array.isArray(parsed)) temasVinculados = parsed.map((t) => String(t).trim()).filter(Boolean)
    } catch {
      temasVinculados = []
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
    temas_vinculados: temasVinculados,
    subtema: String(m.subtema || ''),
    palabras_clave: palabrasStr,
    tipo_documento_objetivo: String(m.tipo_documento_objetivo || ''),
  }
}

/**
 * Inserta un nuevo material de estudio en PostgreSQL o memoria local.
 * @param {object} datos - Datos del documento o recurso a almacenar.
 * @returns {Promise<object>} Material creado con su ID y metadatos normalizados.
 */
export async function insertarMaterialEstudio(datos) {
  const areaId = Number(datos.area_id)
  const dia = Math.min(12, Math.max(1, Number(datos.dia_organigrama || 1)))
  const tipoRecurso = datos.tipo_recurso || 'texto'
  const nombreArchivo = datos.nombre_archivo || ''
  const archivoBase64 = datos.archivo_base64 || ''
  const esTransversal = Boolean(datos.es_transversal)
  const areasAplicacion = Array.isArray(datos.areas_aplicacion) ? datos.areas_aplicacion : []
  const temasVinculados = Array.isArray(datos.temas_vinculados)
    ? Array.from(new Set(datos.temas_vinculados.map((t) => String(t).trim()).filter(Boolean)))
    : []
  const subtema = String(datos.subtema || '').trim()
  const palabrasClaveStr = Array.isArray(datos.palabras_clave)
    ? datos.palabras_clave.map((s) => String(s).trim()).filter(Boolean).join(', ')
    : String(datos.palabras_clave || '').trim()
  const tipoDocObjetivo = String(datos.tipo_documento_objetivo || '').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO materiales_estudio (area_id, dia_organigrama, titulo_documento, tema_especifico, contenido_texto, tipo_recurso, nombre_archivo, archivo_base64, es_transversal, areas_aplicacion_json, subtema, palabras_clave, tipo_documento_objetivo, temas_vinculados_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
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
        JSON.stringify(temasVinculados),
      ],
    )
    return {
      ...res.rows[0],
      areas_aplicacion: areasAplicacion,
      temas_vinculados: temasVinculados,
    }
  }

  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.materiales_estudio),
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
    temas_vinculados: temasVinculados,
    subtema,
    palabras_clave: palabrasClaveStr,
    tipo_documento_objetivo: tipoDocObjetivo,
    fecha_carga: new Date().toISOString(),
  }
  estadoConexionBd.memoria.materiales_estudio.push(nuevo)
  return nuevo
}

/**
 * Elimina un material de estudio por su identificador numérico.
 * @param {number|string} materialId - ID del material a eliminar.
 * @returns {Promise<boolean>} `true` si el material existía y fue eliminado.
 */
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
  const idx = estadoConexionBd.memoria.materiales_estudio.findIndex(
    (m) => Number(m.id) === idNum,
  )
  if (idx === -1) return false
  estadoConexionBd.memoria.materiales_estudio.splice(idx, 1)
  return true
}
