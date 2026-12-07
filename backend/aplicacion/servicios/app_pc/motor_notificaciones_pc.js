// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/motor_notificaciones_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la lógica de negocio de notificaciones PC/Web:
//   - Coincidencia de audiencia por rol, área y destinatarios específicos.
//   - Resolución de usuario y cálculo de bandejas (`pendientes` y `mis-notificaciones`).
//   - Construcción del tablero de visualización y métricas de confirmación.
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos desde: `../../modelos/usuario.js` y `../../modelos/area_material.js`.
//   - Consumido por: `../../rutas/coordinador/rutas_notificaciones_pc.js`.
// ==============================================================================

import {
  listarConfirmacionesLectura,
  listarNotificacionesUnificadas,
} from '../../modelos/area_material.js'
import {
  buscarUsuarioPorId,
  buscarUsuarioPorIdentificador,
  listarTodosLosUsuarios,
} from '../../modelos/usuario.js'

/** Determina si una notificación aplica al usuario según rol, área o personas. */
export function usuarioCoincideConAudiencia(notif, usuario, opciones = {}) {
  const { incluirFormador = false } = opciones
  if (!usuario || usuario.activo === false) return false

  const rolesDestino = Array.isArray(notif.audiencia_roles)
    ? notif.audiencia_roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean)
    : []
  if (rolesDestino.includes('ninguno')) return false
  if (usuario.rol === 'formador') return Boolean(incluirFormador)
  if (rolesDestino.length > 0 && !rolesDestino.includes(String(usuario.rol || '').toLowerCase())) {
    return false
  }

  const tipo = String(notif.audiencia_tipo || 'todos').toLowerCase()
  if (tipo === 'todos' || tipo === 'dia' || tipo === 'tema') return true

  if (tipo === 'personas') {
    const personas = Array.isArray(notif.audiencia_personas) ? notif.audiencia_personas : []
    if (personas.length === 0) return true
    const nom = String(usuario.nombre_completo || '').trim().toLowerCase()
    const ident = String(usuario.identificador_acceso || '').trim().toLowerCase()
    return personas.some((p) => {
      const pl = String(p || '').trim().toLowerCase()
      return pl && (pl === nom || pl === ident || nom.includes(pl))
    })
  }

  if (tipo === 'area') {
    const areaObj = String(notif.audiencia_area || '').trim().toLowerCase()
    if (!areaObj || areaObj === 'general' || usuario.rol === 'supervisor') return true
    const areasUsuario = Array.isArray(usuario.areas_asignadas) ? usuario.areas_asignadas : []
    const areaSugerida = String(usuario.area_sugerida_formador || '').trim().toLowerCase()
    if (areasUsuario.length === 0 && !areaSugerida) return true
    return (
      areasUsuario.some((a) => String(a || '').trim().toLowerCase() === areaObj) ||
      areaSugerida === areaObj
    )
  }

  return true
}

/** Resuelve el usuario destinatario a partir de `usuario_id` o `identificador`. */
export async function resolverUsuarioNotif(req) {
  const usuarioId = Number(req.query.usuario_id || 0)
  const identificador = String(req.query.identificador || '').trim()
  let usuario = usuarioId > 0 ? await buscarUsuarioPorId(usuarioId) : null
  if (!usuario && identificador) usuario = await buscarUsuarioPorIdentificador(identificador)
  return usuario
}

/** Obtiene las notificaciones pendientes de lectura para un usuario concreto. */
export async function obtenerPendientesUsuario(usuario) {
  const [todas, confirmaciones] = await Promise.all([
    listarNotificacionesUnificadas(),
    listarConfirmacionesLectura(),
  ])
  const clavesConfirmadas = new Set(
    confirmaciones
      .filter((c) => Number(c.usuario_id) === Number(usuario.id))
      .map((c) => c.notificacion_clave),
  )
  return todas
    .filter((n) => !clavesConfirmadas.has(n.clave) && usuarioCoincideConAudiencia(n, usuario, { incluirFormador: true }))
    .sort((a, b) => new Date(a.fecha || 0).getTime() - new Date(b.fecha || 0).getTime())
}

/** Construye la bandeja completa (pendientes + confirmadas) para la campana web. */
export async function obtenerBandejaWebUsuario(usuario) {
  const [todas, confirmaciones] = await Promise.all([
    listarNotificacionesUnificadas(),
    listarConfirmacionesLectura(),
  ])
  const mapaConf = new Map(
    confirmaciones
      .filter((c) => Number(c.usuario_id) === Number(usuario.id))
      .map((c) => [c.notificacion_clave, c]),
  )
  const aplicables = todas
    .filter((n) => usuarioCoincideConAudiencia(n, usuario))
    .map((n) => {
      const conf = mapaConf.get(n.clave) || null
      return { ...n, confirmada: Boolean(conf), fecha_confirmacion: conf?.fecha_confirmacion || null }
    })
    .sort((a, b) =>
      a.confirmada !== b.confirmada
        ? a.confirmada ? 1 : -1
        : new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime(),
    )
  const totalPendientes = aplicables.filter((n) => !n.confirmada).length
  return {
    usuario_id: usuario.id,
    nombre_completo: usuario.nombre_completo,
    total_pendientes: totalPendientes,
    total_confirmadas: aplicables.length - totalPendientes,
    notificaciones: aplicables,
  }
}

/** Construye el reporte de trazabilidad y porcentaje de lectura para Formadores. */
export async function construirReporteVisualizacionPublicaciones() {
  const [notificaciones, confirmaciones, todosUsuarios] = await Promise.all([
    listarNotificacionesUnificadas(),
    listarConfirmacionesLectura(),
    listarTodosLosUsuarios(),
  ])
  const baseDestinatarios = todosUsuarios.filter((u) => u.activo !== false && u.rol !== 'formador')
  const confirmacionesDest = confirmaciones.filter((c) => String(c.rol || '').toLowerCase() !== 'formador')

  const detalle = notificaciones.map((n) => {
    const confs = confirmacionesDest.filter((c) => c.notificacion_clave === n.clave)
    const idsConf = new Set(confs.map((c) => Number(c.usuario_id)))
    const esperados = baseDestinatarios.filter((u) => usuarioCoincideConAudiencia(n, u))
    const pendientes = esperados
      .filter((u) => !idsConf.has(Number(u.id)))
      .map((u) => ({
        usuario_id: Number(u.id),
        identificador_acceso: u.identificador_acceso,
        nombre_completo: u.nombre_completo,
        rol: u.rol,
        area: u.area_sugerida_formador || (Array.isArray(u.areas_asignadas) && u.areas_asignadas[0]) || 'General',
      }))
    const extraConf = confs.filter((c) => !esperados.some((d) => Number(d.id) === Number(c.usuario_id))).length
    const totalEsperados = Math.max(confs.length, esperados.length + extraConf)
    return {
      ...n,
      confirmados: confs,
      pendientes,
      total_confirmados: confs.length,
      total_destinatarios: totalEsperados,
      porcentaje_lectura: totalEsperados > 0 ? Math.min(100, Math.round((confs.length / totalEsperados) * 100)) : 0,
    }
  })

  return {
    total_publicaciones: detalle.length,
    total_confirmaciones_globales: confirmacionesDest.length,
    publicaciones: detalle,
  }
}
