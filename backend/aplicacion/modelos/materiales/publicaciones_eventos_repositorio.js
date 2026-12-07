// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/publicaciones_eventos_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia de publicaciones/avisos (`publicaciones_muro`),
//   re-exporta las operaciones de eventos de notificación y expone el borrado
//   unificado por clave (`muro_<id>` / `evt_<id>`).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Importa y re-exporta eventos desde: `./eventos_notificacion_repositorio.js`.
//   - Consumido por: `./lecturas_notificaciones_repositorio.js` y `area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'
import {
  eliminarEventoNotificacionPorId,
  insertarEventoNotificacion,
  listarEventosNotificacion,
  normalizarCategoriaNotificacion,
  parsearListaJson,
} from './eventos_notificacion_repositorio.js'

export {
  insertarEventoNotificacion,
  listarEventosNotificacion,
  normalizarCategoriaNotificacion,
}

// [BLOQUE 1 - MAPEO Y CRUD DE PUBLICACIONES DE MURO]:

/**
 * Normaliza una fila de `publicaciones_muro` al formato de respuesta del sistema.
 * @param {object} f - Registro crudo proveniente de PostgreSQL.
 * @param {object} [override] - Campos ya normalizados tras inserción.
 * @returns {object} Publicación de muro normalizada.
 */
function mapearFilaPublicacion(f, override = {}) {
  return {
    id: Number(f.id),
    titulo: f.titulo || '',
    texto: f.texto || '',
    categoria_notificacion:
      f.categoria_notificacion || override.categoria_notificacion || 'publicacion',
    imagen_base64: f.imagen_base64 || '',
    nombre_imagen: f.nombre_imagen || '',
    tipo_adjunto: f.tipo_adjunto || 'solo_texto',
    referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
    referencia_titulo: f.referencia_titulo || '',
    audiencia_tipo: f.audiencia_tipo || 'todos',
    audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
    audiencia_area: f.audiencia_area || '',
    audiencia_tema: f.audiencia_tema || '',
    audiencia_personas:
      override.audiencia_personas !== undefined
        ? override.audiencia_personas
        : parsearListaJson(f.audiencia_personas_json),
    audiencia_roles:
      override.audiencia_roles !== undefined
        ? override.audiencia_roles
        : parsearListaJson(f.audiencia_roles_json),
    creado_por: f.creado_por || 'Formador',
    fecha_publicacion: f.fecha_publicacion,
  }
}

/**
 * Lista todas las publicaciones del muro en orden descendente por ID.
 * @returns {Promise<Array<object>>} Arreglo de publicaciones normalizadas.
 */
export async function listarPublicacionesMuro() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM publicaciones_muro ORDER BY id DESC')
    return res.rows.map((f) => mapearFilaPublicacion(f))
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

/**
 * Inserta una nueva publicación o aviso en el muro con segmentación por audiencia.
 * @param {object} [datos={}] - Datos de la publicación a crear.
 * @returns {Promise<object>} Publicación creada.
 */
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
    return mapearFilaPublicacion(res.rows[0], {
      categoria_notificacion: categoriaNotif,
      audiencia_personas: personas,
      audiencia_roles: rolesDestino,
    })
  }

  if (!Array.isArray(estadoConexionBd.memoria.publicaciones_muro)) {
    estadoConexionBd.memoria.publicaciones_muro = []
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.publicaciones_muro),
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

/**
 * Elimina una publicación del muro por ID y sus confirmaciones de lectura asociadas.
 * @param {number|string} pubId - ID de la publicación a eliminar.
 * @returns {Promise<boolean>} `true` si se eliminó el registro.
 */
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

// [BLOQUE 2 - BORRADO UNIFICADO POR CLAVE]:

/**
 * Elimina una notificación (publicación de muro o evento) a partir de su clave compuesta.
 * @param {string} [claveRaw=''] - Clave con prefijo `muro_` o `evt_`.
 * @returns {Promise<boolean>} `true` si se eliminó correctamente.
 */
export async function eliminarNotificacionPorClave(claveRaw = '') {
  const clave = String(claveRaw || '').trim()
  if (!clave) return false
  if (clave.startsWith('muro_')) {
    const idNum = Number(clave.slice(5))
    return idNum ? eliminarPublicacionMuroPorId(idNum) : false
  }
  if (clave.startsWith('evt_')) {
    const idNum = Number(clave.slice(4))
    return idNum ? eliminarEventoNotificacionPorId(idNum, clave) : false
  }
  return false
}
