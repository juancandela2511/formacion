// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_notificaciones_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para notificaciones en tiempo real, trazabilidad de
//   lectura, verificación de compatibilidad de versión y descarga de la App PC
//   local (`Contigo_Notificaciones_PC.hta`).
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa servicios desde: `../../servicios/generador_app_pc.js`,
//     `../../servicios/app_pc/version_app_pc.js` y
//     `../../servicios/app_pc/motor_notificaciones_pc.js`.
// ==============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Router } from 'express'
import {
  eliminarNotificacionPorClave,
  eliminarPublicacionMuroPorId,
  insertarPublicacionMuro,
  listarPublicacionesMuro,
  registrarConfirmacionLectura,
} from '../../modelos/area_material.js'
import { buscarUsuarioPorId, buscarUsuarioPorIdentificador } from '../../modelos/usuario.js'
import {
  construirReporteVisualizacionPublicaciones,
  obtenerBandejaWebUsuario,
  obtenerPendientesUsuario,
  resolverUsuarioNotif,
} from '../../servicios/app_pc/motor_notificaciones_pc.js'
import {
  construirUrlServidorDesdeReq,
  evaluarCompatibilidadAppPc,
} from '../../servicios/app_pc/version_app_pc.js'
import { generarAppPcCmd } from '../../servicios/generador_app_pc.js'

export const enrutadorNotificacionesPc = Router()

// [BLOQUE 1 - MURO, DESCARGA APP PC LOCAL Y COMPATIBILIDAD DE VERSIÓN]:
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
      return res.status(400).json({ detail: 'Agrega texto, imagen o adjunta un recurso antes de publicar.' })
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

const DIR_ACTUAL_RUTAS = path.dirname(fileURLToPath(import.meta.url))
const RUTA_EXE_APP_PC = path.resolve(
  DIR_ACTUAL_RUTAS,
  '../../../publico/Contigo_Notificaciones_PC.exe',
)

// Entrega el ejecutable nativo compilado `.exe` (TopMost real) si existe; sino respaldo `.cmd`.
enrutadorNotificacionesPc.get('/descargar-app-pc', (req, res) => {
  try {
    if (fs.existsSync(RUTA_EXE_APP_PC)) {
      res.setHeader('Content-Type', 'application/octet-stream')
      res.setHeader('Content-Disposition', 'attachment; filename="Contigo_Notificaciones_PC.exe"')
      res.setHeader('Cache-Control', 'no-store')
      return res.sendFile(RUTA_EXE_APP_PC)
    }
    const contenidoCmd = generarAppPcCmd(construirUrlServidorDesdeReq(req))
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="Contigo_Notificaciones_PC.cmd"')
    res.setHeader('Cache-Control', 'no-store')
    return res.send(Buffer.from(contenidoCmd, 'utf8'))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

// Verifica compatibilidad de versión entre la App PC local y la plataforma web.
enrutadorNotificacionesPc.get('/app-pc/version', (req, res) => {
  try {
    const versionCliente = req.query.version_app || req.headers['x-app-pc-version'] || ''
    return res.json(evaluarCompatibilidadAppPc(versionCliente, construirUrlServidorDesdeReq(req)))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

// [BLOQUE 2 - BANDEJA DE NOTIFICACIONES, CONFIRMACIÓN Y VISUALIZACIÓN]:
enrutadorNotificacionesPc.get('/notificaciones-pendientes', async (req, res) => {
  try {
    const versionCliente = req.query.version_app || req.headers['x-app-pc-version'] || ''
    const compatibilidad = evaluarCompatibilidadAppPc(versionCliente, construirUrlServidorDesdeReq(req))
    const usuario = await resolverUsuarioNotif(req)
    if (!usuario || usuario.activo === false) return res.json({ compatibilidad, notificaciones: [] })

    const pendientes = await obtenerPendientesUsuario(usuario)
    return res.json({
      usuario_id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      compatibilidad,
      notificaciones: pendientes,
    })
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
    return res.json(await obtenerBandejaWebUsuario(usuario))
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
    return res.json(await construirReporteVisualizacionPublicaciones())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})
