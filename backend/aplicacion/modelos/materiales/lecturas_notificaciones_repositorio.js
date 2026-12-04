// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/lecturas_notificaciones_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Unifica avisos de muro y eventos en un flujo cronológico único de
//   notificaciones y administra el registro idempotente de confirmaciones de
//   lectura desde web o App PC.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `./publicaciones_eventos_repositorio.js` y `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `backend/aplicacion/modelos/area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'
import {
  listarEventosNotificacion,
  listarPublicacionesMuro,
  normalizarCategoriaNotificacion,
} from './publicaciones_eventos_repositorio.js'

// [BLOQUE 1 - LISTADO UNIFICADO DE NOTIFICACIONES ACTIVAS]:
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
      if (
        e.tipo_origen &&
        e.referencia_id &&
        refsCubiertasPorMuro.has(`${e.tipo_origen}_${e.referencia_id}`)
      ) {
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

// [BLOQUE 2 - CONFIRMACIONES DE LECTURA POR USUARIO]:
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
    (a, b) =>
      new Date(b.fecha_confirmacion || 0).getTime() -
      new Date(a.fecha_confirmacion || 0).getTime(),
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

  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.confirmaciones_lectura_publicacion),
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
