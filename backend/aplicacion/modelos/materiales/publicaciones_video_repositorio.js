// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/publicaciones_video_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia en PostgreSQL 16 y memoria local de las
//   publicaciones audiovisuales (`publicaciones_video`), incluyendo cápsulas IA,
//   diapositivas y preguntas de pausa intermedia.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `./bloques_videos_repositorio.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

/**
 * Parsea de forma segura una cadena JSON devolviendo un valor por defecto si falla.
 * @param {string|null|undefined} texto - Cadena JSON a interpretar.
 * @param {*} defecto - Valor de respaldo ante error de parseo.
 * @returns {*} Resultado parseado o valor por defecto.
 */
function parsearJsonSeguro(texto, defecto) {
  if (!texto) return defecto
  try {
    return JSON.parse(texto)
  } catch {
    return defecto
  }
}

/**
 * Normaliza una fila de `publicaciones_video` al contrato esperado por el frontend.
 * @param {object} fila - Registro crudo proveniente de PostgreSQL.
 * @param {object} [override] - Campos ya normalizados al insertar.
 * @returns {object} Publicación de video normalizada.
 */
function mapearFilaVideo(fila, override = {}) {
  const escenasRaw =
    override.escenas_video !== undefined
      ? override.escenas_video
      : parsearJsonSeguro(fila.escenas_video_json, [])
  const escenas = Array.isArray(escenasRaw) ? escenasRaw : []
  const preguntaPausa =
    override.pregunta_pausa_mitad !== undefined
      ? override.pregunta_pausa_mitad
      : parsearJsonSeguro(fila.pregunta_pausa_json, null)
  const formatoSalida =
    override.formato_salida ||
    (escenas[0]?.formato_salida ? escenas[0].formato_salida : 'video')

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
    duracion_estimada_segundos:
      override.duracion_estimada_segundos !== undefined
        ? override.duracion_estimada_segundos
        : Number(fila.duracion_estimada_segundos || 45),
    creado_por: fila.creado_por || 'Formador',
    fecha_publicacion: fila.fecha_publicacion,
  }
}

/**
 * Lista todas las publicaciones de video ordenadas de la más reciente a la más antigua.
 * @returns {Promise<Array<object>>} Lista de publicaciones de video normalizadas.
 */
export async function listarPublicacionesVideo() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM publicaciones_video ORDER BY id DESC')
    return res.rows.map((fila) => mapearFilaVideo(fila))
  }
  const lista = estadoConexionBd.memoria.publicaciones_video || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

/**
 * Inserta una nueva publicación de video o cápsula IA en PostgreSQL o memoria local.
 * @param {object} datos - Datos de la publicación audiovisual a guardar.
 * @returns {Promise<object>} Publicación creada con su ID asignado.
 */
export async function insertarPublicacionVideo(datos) {
  const formatoSalida = ['video', 'diapositiva', 'foto'].includes(datos.formato_salida)
    ? datos.formato_salida
    : 'video'
  const escenas = Array.isArray(datos.escenas_video)
    ? datos.escenas_video.map((e, idx) =>
        idx === 0 ? { ...e, formato_salida: formatoSalida } : e,
      )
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
    return mapearFilaVideo(res.rows[0], {
      formato_salida: formatoSalida,
      escenas_video: escenas,
      pregunta_pausa_mitad: preguntaPausa,
      duracion_estimada_segundos: duracion,
    })
  }

  if (!Array.isArray(estadoConexionBd.memoria.publicaciones_video)) {
    estadoConexionBd.memoria.publicaciones_video = []
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.publicaciones_video),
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

/**
 * Elimina una publicación de video por su identificador numérico.
 * @param {number|string} pubId - ID de la publicación a eliminar.
 * @returns {Promise<boolean>} `true` si se eliminó el registro, `false` en caso contrario.
 */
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
