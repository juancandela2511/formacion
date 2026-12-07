// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/eventos_notificacion_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia de eventos de notificación (`eventos_notificacion`)
//   en PostgreSQL 16 y memoria local, junto con helpers compartidos de
//   normalización de categorías y listas JSON de audiencia.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `./publicaciones_eventos_repositorio.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

/**
 * Normaliza la categoría de una notificación a los valores permitidos por el sistema.
 * @param {string} valor - Categoría recibida.
 * @returns {'incidencia'|'contenido_actualizado'|'publicacion'} Categoría validada.
 */
export function normalizarCategoriaNotificacion(valor) {
  const limpio = String(valor || 'publicacion').trim().toLowerCase()
  if (
    limpio === 'incidencia' ||
    limpio === 'contenido_actualizado' ||
    limpio === 'publicacion'
  ) {
    return limpio
  }
  return 'publicacion'
}

/**
 * Parsea de forma segura un texto JSON que representa una lista.
 * @param {string|null|undefined} texto - Cadena JSON.
 * @returns {Array<*>} Arreglo parseado o arreglo vacío si hay error.
 */
export function parsearListaJson(texto) {
  try {
    const parsed = JSON.parse(texto || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/**
 * Mapea una fila de `eventos_notificacion` a su estructura de dominio.
 * @param {object} f - Registro crudo de PostgreSQL.
 * @param {object} [override] - Listas preprocesadas tras inserción.
 * @returns {object} Evento de notificación normalizado.
 */
function mapearFilaEvento(f, override = {}) {
  return {
    id: Number(f.id),
    categoria_notificacion:
      f.categoria_notificacion || override.categoria_notificacion || 'contenido_actualizado',
    titulo: f.titulo || '',
    texto: f.texto || '',
    tipo_origen: f.tipo_origen || 'material',
    referencia_id: f.referencia_id ? Number(f.referencia_id) : null,
    audiencia_tipo: f.audiencia_tipo || 'todos',
    audiencia_dia: f.audiencia_dia ? Number(f.audiencia_dia) : null,
    audiencia_area: f.audiencia_area || '',
    audiencia_personas:
      override.audiencia_personas !== undefined
        ? override.audiencia_personas
        : parsearListaJson(f.audiencia_personas_json),
    audiencia_roles:
      override.audiencia_roles !== undefined
        ? override.audiencia_roles
        : parsearListaJson(f.audiencia_roles_json),
    creado_por: f.creado_por || 'Formador',
    fecha_creacion: f.fecha_creacion,
  }
}

/**
 * Inserta un nuevo evento de notificación segmentado por audiencia y roles.
 * @param {object} [datos={}] - Propiedades del evento a registrar.
 * @returns {Promise<object>} Evento de notificación creado.
 */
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
    return mapearFilaEvento(res.rows[0], {
      categoria_notificacion: categoria,
      audiencia_personas: personas,
      audiencia_roles: rolesDestino,
    })
  }

  if (!Array.isArray(estadoConexionBd.memoria.eventos_notificacion)) {
    estadoConexionBd.memoria.eventos_notificacion = []
  }
  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.eventos_notificacion),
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

/**
 * Lista todos los eventos de notificación en orden descendente por ID.
 * @returns {Promise<Array<object>>} Eventos de notificación normalizados.
 */
export async function listarEventosNotificacion() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM eventos_notificacion ORDER BY id DESC')
    return res.rows.map((f) => mapearFilaEvento(f))
  }
  const lista = estadoConexionBd.memoria.eventos_notificacion || []
  return [...lista]
    .map((e) => ({
      ...e,
      audiencia_roles: Array.isArray(e.audiencia_roles) ? e.audiencia_roles : [],
    }))
    .sort((a, b) => Number(b.id) - Number(a.id))
}

/**
 * Elimina un evento de notificación por ID junto con sus confirmaciones de lectura.
 * @param {number} idNum - Identificador numérico del evento.
 * @param {string} clave - Clave de confirmación (`evt_<id>`).
 * @returns {Promise<boolean>} `true` si el evento existía y fue borrado.
 */
export async function eliminarEventoNotificacionPorId(idNum, clave) {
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
