// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/bloques_videos_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia en PostgreSQL 16 y memoria local para módulos de
//   contenido interactivo por bloques y re-exporta las operaciones de
//   publicaciones de video y configuración global de evaluaciones.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exporta desde: `./publicaciones_video_repositorio.js` y `./configuracion_evaluaciones_repositorio.js`.
//   - Re-exportado por: `backend/aplicacion/modelos/area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

export {
  eliminarPublicacionVideoPorId,
  insertarPublicacionVideo,
  listarPublicacionesVideo,
} from './publicaciones_video_repositorio.js'
export {
  guardarConfiguracionEvaluaciones,
  obtenerConfiguracionEvaluaciones,
} from './configuracion_evaluaciones_repositorio.js'

// [BLOQUE 1 - MÓDULOS DE CONTENIDO INTERACTIVO POR BLOQUES]:

/**
 * Mapea una fila de `modulos_contenido_bloques` parseando el JSON de bloques.
 * @param {object} fila - Registro proveniente de PostgreSQL.
 * @param {Array<object>} [bloquesRespaldo] - Arreglo de bloques ya disponible en memoria.
 * @returns {object} Módulo de contenido normalizado.
 */
function mapearFilaModulo(fila, bloquesRespaldo) {
  let bloques = Array.isArray(bloquesRespaldo) ? bloquesRespaldo : []
  if (!bloques.length && fila.bloques_json) {
    try {
      bloques = JSON.parse(fila.bloques_json)
    } catch {
      bloques = []
    }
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
}

/**
 * Lista todos los módulos de contenido por bloques en orden descendente por ID.
 * @returns {Promise<Array<object>>} Lista de módulos interactivos.
 */
export async function listarModulosContenidoBloques() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM modulos_contenido_bloques ORDER BY id DESC',
    )
    return res.rows.map((fila) => mapearFilaModulo(fila))
  }
  const lista = estadoConexionBd.memoria.modulos_contenido_bloques || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

/**
 * Inserta un nuevo módulo de contenido por bloques en PostgreSQL o memoria local.
 * @param {object} datos - Metadatos y arreglo `bloques` del módulo.
 * @returns {Promise<object>} Módulo recién persistido.
 */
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
    return mapearFilaModulo(res.rows[0], datos.bloques || [])
  }

  if (!Array.isArray(estadoConexionBd.memoria.modulos_contenido_bloques)) {
    estadoConexionBd.memoria.modulos_contenido_bloques = []
  }
  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.modulos_contenido_bloques),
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

/**
 * Elimina un módulo de contenido por bloques según su ID.
 * @param {number|string} moduloId - Identificador del módulo a borrar.
 * @returns {Promise<object|null>} Registro eliminado o `null` si no existe.
 */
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
  return lista.splice(idx, 1)[0]
}
