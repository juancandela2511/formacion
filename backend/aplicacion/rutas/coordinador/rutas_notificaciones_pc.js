// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_notificaciones_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express de notificaciones en tiempo real, trazabilidad de
//   lecturas para Formadores/Veladores y descarga de la App de Escritorio PC:
//   - Filtrado por `audiencia_roles` (todos los roles excepto `'formador'`).
//   - Bandeja web (`/mis-notificaciones`), cola App PC (`/notificaciones-pendientes`),
//     confirmación (`/confirmar-lectura`), alertas y borrado.
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa `generarAppPcHta` desde: `../../servicios/generador_app_pc.js`.
// ==============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Router } from 'express'
import {
  eliminarNotificacionPorClave,
  eliminarPublicacionMuroPorId,
  insertarPublicacionMuro,
  listarConfirmacionesLectura,
  listarNotificacionesUnificadas,
  listarPublicacionesMuro,
  registrarConfirmacionLectura,
} from '../../modelos/area_material.js'
import {
  buscarUsuarioPorId,
  buscarUsuarioPorIdentificador,
  listarTodosLosUsuarios,
} from '../../modelos/usuario.js'
import { generarAppPcHta } from '../../servicios/generador_app_pc.js'

export const enrutadorNotificacionesPc = Router()

const DIR_ACTUAL_RUTAS = path.dirname(fileURLToPath(import.meta.url))
const RUTA_EXE_APP_PC = path.resolve(
  DIR_ACTUAL_RUTAS,
  '../../../publico/Contigo_Notificaciones_PC.exe',
)

// [BLOQUE 1 - MOTOR DE COINCIDENCIA DE AUDIENCIA POR ROLES Y ÁREA]:
function usuarioCoincideConAudiencia(notif, usuario, opciones = {}) {
  const { incluirFormador = false } = opciones
  if (!usuario || usuario.activo === false) return false

  const rolesDestino = Array.isArray(notif.audiencia_roles)
    ? notif.audiencia_roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean)
    : []
  if (rolesDestino.includes('ninguno')) return false

  if (usuario.rol === 'formador') {
    return Boolean(incluirFormador)
  }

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
    return areasUsuario.some((a) => String(a || '').trim().toLowerCase() === areaObj) || areaSugerida === areaObj
  }

  return true
}

async function resolverUsuarioNotif(req) {
  const usuarioId = Number(req.query.usuario_id || 0)
  const identificador = String(req.query.identificador || '').trim()
  let usuario = usuarioId > 0 ? await buscarUsuarioPorId(usuarioId) : null
  if (!usuario && identificador) usuario = await buscarUsuarioPorIdentificador(identificador)
  return usuario
}

// [BLOQUE 2 - MURO COMPATIBILIDAD Y DESCARGA APP PC]:
enrutadorNotificacionesPc.get('/publicaciones-muro', async (_req, res) => {
  try {
    return res.json(await listarPublicacionesMuro())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.post('/publicaciones-muro', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const tieneTexto = String(cuerpo.texto || '').trim().length > 0
    const tieneImagen = String(cuerpo.imagen_base64 || '').trim().length > 0
    const tieneAdjunto =
      cuerpo.tipo_adjunto && cuerpo.tipo_adjunto !== 'solo_texto' && Number(cuerpo.referencia_id || 0) > 0
    if (!tieneTexto && !tieneImagen && !tieneAdjunto) {
      return res.status(400).json({
        detail: 'Agrega texto, imagen o adjunta un recurso antes de publicar.',
      })
    }
    return res.status(201).json(await insertarPublicacionMuro(cuerpo))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.delete('/publicaciones-muro/:id', async (req, res) => {
  try {
    const ok = await eliminarPublicacionMuroPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'La publicación no existe.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.get('/descargar-app-pc', (req, res) => {
  try {
    if (fs.existsSync(RUTA_EXE_APP_PC)) {
      res.setHeader('Content-Type', 'application/octet-stream')
      res.setHeader('Content-Disposition', 'attachment; filename="Contigo_Notificaciones_PC.exe"')
      return res.sendFile(RUTA_EXE_APP_PC)
    }
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim()
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:8000').split(',')[0].trim()
    const contenidoHta = generarAppPcHta(`${proto}://${host}`)
    res.setHeader('Content-Type', 'application/hta; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="Contigo_Notificaciones_PC.hta"')
    return res.send(Buffer.from(contenidoHta, 'utf8'))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

// [BLOQUE 3 - BANDEJA DE NOTIFICACIONES, CONFIRMACIÓN Y VISUALIZACIÓN]:
enrutadorNotificacionesPc.get('/notificaciones-pendientes', async (req, res) => {
  try {
    const usuario = await resolverUsuarioNotif(req)
    if (!usuario || usuario.activo === false) return res.json({ notificaciones: [] })

    const [todas, confirmaciones] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
    ])
    const clavesConfirmadas = new Set(
      confirmaciones.filter((c) => Number(c.usuario_id) === Number(usuario.id)).map((c) => c.notificacion_clave),
    )
    const pendientes = todas
      .filter((n) => !clavesConfirmadas.has(n.clave) && usuarioCoincideConAudiencia(n, usuario, { incluirFormador: true }))
      .sort((a, b) => new Date(a.fecha || 0).getTime() - new Date(b.fecha || 0).getTime())

    return res.json({ usuario_id: usuario.id, nombre_completo: usuario.nombre_completo, notificaciones: pendientes })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.get('/mis-notificaciones', async (req, res) => {
  try {
    const usuario = await resolverUsuarioNotif(req)
    if (!usuario || usuario.activo === false || usuario.rol === 'formador') {
      return res.json({
        usuario_id: usuario?.id || 0,
        nombre_completo: usuario?.nombre_completo || '',
        total_pendientes: 0,
        total_confirmadas: 0,
        notificaciones: [],
      })
    }

    const [todas, confirmaciones] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
    ])
    const mapaConf = new Map(
      confirmaciones.filter((c) => Number(c.usuario_id) === Number(usuario.id)).map((c) => [c.notificacion_clave, c]),
    )
    const aplicables = todas
      .filter((n) => usuarioCoincideConAudiencia(n, usuario))
      .map((n) => {
        const conf = mapaConf.get(n.clave) || null
        return { ...n, confirmada: Boolean(conf), fecha_confirmacion: conf?.fecha_confirmacion || null }
      })
      .sort((a, b) => (a.confirmada !== b.confirmada ? (a.confirmada ? 1 : -1) : new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime()))

    const totalPendientes = aplicables.filter((n) => !n.confirmada).length
    return res.json({
      usuario_id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      total_pendientes: totalPendientes,
      total_confirmadas: aplicables.length - totalPendientes,
      notificaciones: aplicables,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.post('/notificaciones/:clave/confirmar-lectura', async (req, res) => {
  try {
    const clave = String(req.params.clave || '').trim()
    const cuerpo = req.body || {}
    let usuarioId = Number(cuerpo.usuario_id || 0)
    let nombre = String(cuerpo.nombre_completo || '').trim()
    let identificador = String(cuerpo.identificador_acceso || '').trim()
    let rol = String(cuerpo.rol || 'aprendiz').trim()

    const usuarioBd =
      usuarioId > 0 ? await buscarUsuarioPorId(usuarioId) : identificador ? await buscarUsuarioPorIdentificador(identificador) : null
    if (usuarioBd) {
      usuarioId = Number(usuarioBd.id)
      nombre = usuarioBd.nombre_completo || nombre
      identificador = usuarioBd.identificador_acceso || identificador
      rol = usuarioBd.rol || rol
    }
    if (!clave || !usuarioId) {
      return res.status(400).json({ detail: 'Faltan datos del usuario o de la notificación para confirmar lectura.' })
    }

    const confirmacion = await registrarConfirmacionLectura({
      notificacion_clave: clave,
      usuario_id: usuarioId,
      identificador_acceso: identificador,
      nombre_completo: nombre || 'Usuario',
      rol,
      origen_confirmacion: String(cuerpo.origen_confirmacion || 'app_pc').trim(),
    })
    return res.status(201).json({ confirmado: true, confirmacion })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.delete('/notificaciones/:clave', async (req, res) => {
  try {
    const clave = String(req.params.clave || '').trim()
    const ok = await eliminarNotificacionPorClave(clave)
    if (!ok) return res.status(404).json({ detail: 'La notificación no existe o ya fue eliminada.' })
    return res.json({ eliminado: true, clave })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.post('/notificaciones-alerta', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const titulo = String(cuerpo.titulo || '').trim()
    const texto = String(cuerpo.texto || '').trim()
    if (titulo.length < 3 && texto.length < 3) {
      return res.status(400).json({ detail: 'Escribe un título o mensaje para enviar la notificación.' })
    }
    const creada = await insertarPublicacionMuro({
      titulo: titulo || 'Aviso Operativo',
      texto,
      categoria_notificacion: cuerpo.categoria_notificacion || 'publicacion',
      tipo_adjunto: 'solo_texto',
      audiencia_tipo: cuerpo.audiencia_tipo || 'todos',
      audiencia_area: cuerpo.audiencia_area || '',
      audiencia_dia: cuerpo.audiencia_dia ? Number(cuerpo.audiencia_dia) : null,
      audiencia_personas: Array.isArray(cuerpo.audiencia_personas) ? cuerpo.audiencia_personas : [],
      audiencia_roles: Array.isArray(cuerpo.audiencia_roles) ? cuerpo.audiencia_roles : [],
      creado_por: cuerpo.creado_por || 'Formador',
    })
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorNotificacionesPc.get('/visualizacion-publicaciones', async (_req, res) => {
  try {
    const [notificaciones, confirmaciones, todosUsuarios] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
      listarTodosLosUsuarios(),
    ])
    const baseDestinatarios = todosUsuarios.filter((u) => u.activo !== false && u.rol !== 'formador')

    const confirmacionesDestinatarios = confirmaciones.filter(
      (c) => String(c.rol || '').toLowerCase() !== 'formador',
    )

    const detalle = notificaciones.map((n) => {
      const confs = confirmacionesDestinatarios.filter((c) => c.notificacion_clave === n.clave)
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
      const extraConfirmados = confs.filter((c) => !esperados.some((d) => Number(d.id) === Number(c.usuario_id))).length
      const totalEsperados = Math.max(confs.length, esperados.length + extraConfirmados)
      return {
        ...n,
        confirmados: confs,
        pendientes,
        total_confirmados: confs.length,
        total_destinatarios: totalEsperados,
        porcentaje_lectura: totalEsperados > 0 ? Math.min(100, Math.round((confs.length / totalEsperados) * 100)) : 0,
      }
    })

    return res.json({
      total_publicaciones: detalle.length,
      total_confirmaciones_globales: confirmacionesDestinatarios.length,
      publicaciones: detalle,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})
