// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_autenticacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Expone los endpoints HTTP de autenticación con firma JWT real (HMAC-SHA256),
//   verificación segura de contraseñas (scrypt + compatibilidad heredada),
//   limitador de tasa contra fuerza bruta y gestión integral de cuentas/roles.
//
// ¿Con qué otros archivos se conecta?
//   - Middlewares: `../middlewares/autenticacion_jwt.js` y `../middlewares/seguridad_errores.js`.
//   - Esquemas y modelos: `../esquemas/autenticacion.js` y `../modelos/usuario.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y LIMITADOR DE ACCESO]:
import { Router } from 'express'
import {
  formatearRespuestaUsuario,
  validarPeticionCrearUsuario,
  validarPeticionInicioSesion,
} from '../esquemas/autenticacion.js'
import { exigirRoles, firmarTokenJwt } from '../middlewares/autenticacion_jwt.js'
import { crearLimitadorTasa } from '../middlewares/seguridad_errores.js'
import {
  RolUsuario,
  actualizarDatosCompletosUsuario,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorIdentificador,
  eliminarUsuarioPorId,
  insertarNuevoUsuario,
  listarTodosLosUsuarios,
} from '../modelos/usuario.js'
import {
  esClaveHasheada,
  verificarClaveAcceso,
} from '../modelos/usuarios/criptografia_clave.js'

export const enrutadorAutenticacion = Router()

const limitadorLogin = crearLimitadorTasa({
  ventanaMs: 60_000,
  maxPeticiones: 30,
  mensaje: 'Demasiados intentos de inicio de sesión. Espera un minuto.',
})

function serializarUsuarioSeguro(usuario, incluirClave) {
  const formateado = formatearRespuestaUsuario(usuario, incluirClave)
  if (incluirClave && esClaveHasheada(formateado.clave_acceso)) {
    formateado.clave_acceso = '••••••••'
  }
  return formateado
}

// [BLOQUE 2 - INICIO DE SESIÓN Y REGISTRO DE USUARIOS]:
enrutadorAutenticacion.post('/iniciar-sesion', limitadorLogin, async (req, res) => {
  try {
    const datos = validarPeticionInicioSesion(req.body)
    const usuario = await buscarUsuarioPorIdentificador(datos.identificador_acceso)

    if (!usuario || !verificarClaveAcceso(datos.clave_acceso, usuario.clave_acceso)) {
      return res.status(401).json({
        detail: 'Usuario/cédula o contraseña incorrectos. Verifica tus datos.',
      })
    }

    if (!usuario.activo) {
      return res.status(403).json({
        detail: 'Esta cuenta se encuentra desactivada.',
      })
    }

    const tokenJwt = firmarTokenJwt(usuario)
    return res.json({
      mensaje: `Bienvenido(a), ${usuario.nombre_completo}`,
      token: tokenJwt,
      token_simulado: tokenJwt,
      usuario: serializarUsuarioSeguro(usuario, false),
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.post('/usuarios', async (req, res) => {
  try {
    const datos = validarPeticionCrearUsuario(req.body)
    const rolesPermitidos = [RolUsuario.FORMADOR, RolUsuario.APRENDIZ, RolUsuario.COLABORADOR]
    if (!rolesPermitidos.includes(datos.rol)) {
      return res.status(400).json({
        detail: 'Solo se permiten cuentas de Formador o Personal en Formación.',
      })
    }

    const esAutoRegistroAprendiz =
      datos.rol_creador === RolUsuario.APRENDIZ && datos.rol === RolUsuario.APRENDIZ

    if (
      datos.rol_creador !== RolUsuario.FORMADOR &&
      !esAutoRegistroAprendiz
    ) {
      return res.status(403).json({
        detail:
          'Solo los Formadores o el registro directo de Personal en Formación están autorizados.',
      })
    }

    const existente = await buscarUsuarioPorIdentificador(datos.identificador_acceso)
    if (existente) {
      return res.status(400).json({
        detail: `El usuario o cédula '${datos.identificador_acceso}' ya está registrado.`,
      })
    }

    const creado = await insertarNuevoUsuario(datos)
    return res.status(201).json(serializarUsuarioSeguro(creado, false))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 3 - ACTUALIZACIÓN, ELIMINACIÓN Y LISTADO DE USUARIOS]:
const soloGestores = exigirRoles(RolUsuario.FORMADOR)

enrutadorAutenticacion.put('/usuarios/:id/permisos', soloGestores, async (req, res) => {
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
    return res.json(serializarUsuarioSeguro(actualizado, false))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.put('/usuarios/:id', soloGestores, async (req, res) => {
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
    return res.json(serializarUsuarioSeguro(actualizado, true))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAutenticacion.delete('/usuarios/:id', soloGestores, async (req, res) => {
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
    const solicitaClaves = String(req.query.incluir_claves || '') === 'true'
    const rolToken = String(req.usuarioAutenticado?.rol || '').toLowerCase()
    const puedeVerClaves =
      Boolean(req.tokenJwtValido) &&
      (rolToken === RolUsuario.SUPERVISOR || rolToken === RolUsuario.FORMADOR)
    const incluirClaves = solicitaClaves && puedeVerClaves

    const usuarios = (await listarTodosLosUsuarios()).filter(
      (u) => u.rol !== RolUsuario.COORDINADOR && u.rol !== RolUsuario.SUPERVISOR,
    )
    return res.json(usuarios.map((u) => serializarUsuarioSeguro(u, incluirClaves)))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

export default enrutadorAutenticacion
