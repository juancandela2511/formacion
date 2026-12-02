// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_autenticacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define en Node.js + Express los endpoints HTTP para:
//   1. Iniciar sesión (`POST /api/autenticacion/iniciar-sesion`).
//   2. Crear cuentas nuevas de CUALQUIER ROL (`POST /api/autenticacion/usuarios`):
//      - Tanto el **Velador (Supervisor)** como el **Formador** pueden crear
//        usuarios de todo tipo y asignarles permisos.
//      - El **Coordinador** NO crea usuarios (su única función es crear la
//        demanda de personal).
//   3. Actualizar permisos, rol, estado o área sugerida (`PUT /api/autenticacion/usuarios/:id/permisos`).
//   4. Listar todos los usuarios (`GET /api/autenticacion/usuarios`).
// ==============================================================================

import { Router } from 'express'
import {
  formatearRespuestaUsuario,
  validarPeticionCrearUsuario,
  validarPeticionInicioSesion,
} from '../esquemas/autenticacion.js'
import {
  RolUsuario,
  actualizarDatosCompletosUsuario,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorIdentificador,
  eliminarUsuarioPorId,
  insertarNuevoUsuario,
  listarTodosLosUsuarios,
} from '../modelos/usuario.js'

export const enrutadorAutenticacion = Router()

enrutadorAutenticacion.post('/iniciar-sesion', async (req, res) => {
  try {
    const datos = validarPeticionInicioSesion(req.body)
    const usuario = await buscarUsuarioPorIdentificador(datos.identificador_acceso)

    if (!usuario || usuario.clave_acceso !== datos.clave_acceso) {
      return res.status(401).json({
        detail: 'Usuario/cédula o contraseña incorrectos. Verifica tus datos.',
      })
    }

    if (!usuario.activo) {
      return res.status(403).json({
        detail: 'Esta cuenta se encuentra desactivada.',
      })
    }

    return res.json({
      mensaje: `Bienvenido(a), ${usuario.nombre_completo}`,
      token_simulado: `token-rol-${usuario.rol}-id-${usuario.id}`,
      usuario: formatearRespuestaUsuario(usuario),
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.post('/usuarios', async (req, res) => {
  try {
    const datos = validarPeticionCrearUsuario(req.body)

    // Tanto el Velador (supervisor), el Formador como el auto-registro de Aprendiz desde el Login están permitidos
    const esAutoRegistroAprendiz =
      datos.rol_creador === RolUsuario.APRENDIZ &&
      datos.rol === RolUsuario.APRENDIZ

    if (
      datos.rol_creador !== RolUsuario.SUPERVISOR &&
      datos.rol_creador !== RolUsuario.FORMADOR &&
      !esAutoRegistroAprendiz
    ) {
      return res.status(403).json({
        detail:
          'Solo los Veladores, Formadores o el registro directo de Aprendices están autorizados.',
      })
    }

    const existente = await buscarUsuarioPorIdentificador(
      datos.identificador_acceso,
    )
    if (existente) {
      return res.status(400).json({
        detail: `El usuario o cédula '${datos.identificador_acceso}' ya está registrado.`,
      })
    }

    const creado = await insertarNuevoUsuario(datos)
    return res.status(201).json(formatearRespuestaUsuario(creado))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.put('/usuarios/:id/permisos', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const actualizado = await actualizarPermisosYRolUsuario(req.params.id, {
      rol: cuerpo.rol,
      activo: cuerpo.activo,
      permisos: cuerpo.permisos,
      areas_asignadas: cuerpo.areas_asignadas,
      area_sugerida_formador: cuerpo.area_sugerida_formador,
      tomar_en_cuenta_quiz_diario: cuerpo.tomar_en_cuenta_quiz_diario,
    })
    if (!actualizado) {
      return res.status(404).json({ detail: 'El usuario solicitado no existe.' })
    }
    return res.json(formatearRespuestaUsuario(actualizado))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.put('/usuarios/:id', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const actualizado = await actualizarDatosCompletosUsuario(req.params.id, {
      identificador_acceso: cuerpo.identificador_acceso,
      nombre_completo: cuerpo.nombre_completo,
      clave_acceso: cuerpo.clave_acceso,
      rol: cuerpo.rol,
      activo: cuerpo.activo,
      permisos: cuerpo.permisos,
      areas_asignadas: cuerpo.areas_asignadas,
      area_sugerida_formador: cuerpo.area_sugerida_formador,
      tomar_en_cuenta_quiz_diario: cuerpo.tomar_en_cuenta_quiz_diario,
    })
    if (!actualizado) {
      return res.status(404).json({ detail: 'El usuario solicitado no existe.' })
    }
    return res.json(formatearRespuestaUsuario(actualizado, true))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.delete('/usuarios/:id', async (req, res) => {
  try {
    const ok = await eliminarUsuarioPorId(req.params.id)
    if (!ok) {
      return res.status(404).json({ detail: 'El usuario solicitado no existe.' })
    }
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.get('/usuarios', async (req, res) => {
  try {
    const incluirClaves = String(req.query.incluir_claves || '') === 'true'
    const usuarios = await listarTodosLosUsuarios()
    return res.json(usuarios.map((u) => formatearRespuestaUsuario(u, incluirClaves)))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

export default enrutadorAutenticacion
