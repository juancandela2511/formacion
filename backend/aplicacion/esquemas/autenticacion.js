// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/esquemas/autenticacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Valida los datos de inicio de sesión y creación de usuarios, e incluye en
//   la respuesta pública la lista de `areas_asignadas` de cada Coordinador de
//   Ontime.
// ==============================================================================

import { PERMISOS_POR_DEFECTO, RolUsuario } from '../modelos/usuario.js'

const ROLES_VALIDOS = Object.values(RolUsuario)

export function validarPeticionInicioSesion(cuerpo = {}) {
  let datos = cuerpo
  if (typeof datos === 'string') {
    try {
      datos = JSON.parse(datos)
    } catch {
      datos = {}
    }
  }
  datos = datos && typeof datos === 'object' ? datos : {}

  const identificador = String(
    datos.identificador_acceso ||
      datos.identificador ||
      datos.usuario ||
      datos.correo ||
      datos.email ||
      datos.cedula ||
      '',
  ).trim()
  const clave = String(
    datos.clave_acceso ||
      datos.clave ||
      datos.contrasena ||
      datos['contraseña'] ||
      datos.password ||
      '',
  )

  if (identificador.length < 2) {
    throw new Error('Debes ingresar un correo, usuario o número de cédula válido.')
  }
  if (!clave) {
    throw new Error('Debes ingresar la contraseña.')
  }
  return { identificador_acceso: identificador, clave_acceso: clave }
}

export function validarPeticionCrearUsuario(cuerpo = {}) {
  const identificador = String(cuerpo.identificador_acceso || '').trim()
  const nombre = String(cuerpo.nombre_completo || '').trim()
  const clave = String(cuerpo.clave_acceso || '123')
  const rol = String(cuerpo.rol || RolUsuario.APRENDIZ)
  const rolCreador = String(cuerpo.rol_creador || '')
  const permisos = Array.isArray(cuerpo.permisos)
    ? cuerpo.permisos.map((p) => String(p).trim()).filter(Boolean)
    : PERMISOS_POR_DEFECTO[rol] || []
  const areasAsignadas = Array.isArray(cuerpo.areas_asignadas)
    ? cuerpo.areas_asignadas.map((a) => String(a).trim()).filter(Boolean)
    : []

  if (identificador.length < 2) {
    throw new Error('El correo o número de cédula debe tener al menos 2 caracteres.')
  }
  if (nombre.length < 3) {
    throw new Error('El nombre completo debe tener al menos 3 caracteres.')
  }
  if (!ROLES_VALIDOS.includes(rol)) {
    throw new Error(`El rol '${rol}' no es válido.`)
  }
  return {
    identificador_acceso: identificador,
    nombre_completo: nombre,
    clave_acceso: clave,
    rol,
    rol_creador: rolCreador,
    permisos,
    areas_asignadas: areasAsignadas,
    tomar_en_cuenta_quiz_diario:
      cuerpo.tomar_en_cuenta_quiz_diario !== undefined
        ? Boolean(cuerpo.tomar_en_cuenta_quiz_diario)
        : rol === RolUsuario.APRENDIZ,
  }
}

export function formatearRespuestaUsuario(filaUsuario, incluirClave = false) {
  let permisos = filaUsuario.permisos
  if (!Array.isArray(permisos)) {
    try {
      permisos = filaUsuario.permisos_json ? JSON.parse(filaUsuario.permisos_json) : []
    } catch {
      permisos = PERMISOS_POR_DEFECTO[filaUsuario.rol] || []
    }
  }
  if (!Array.isArray(permisos) || permisos.length === 0) {
    permisos = PERMISOS_POR_DEFECTO[filaUsuario.rol] || []
  }

  let areasAsignadas = filaUsuario.areas_asignadas
  if (!Array.isArray(areasAsignadas)) {
    try {
      areasAsignadas = filaUsuario.areas_asignadas_json
        ? JSON.parse(filaUsuario.areas_asignadas_json)
        : []
    } catch {
      areasAsignadas = []
    }
  }

  const respuesta = {
    id: Number(filaUsuario.id),
    identificador_acceso: filaUsuario.identificador_acceso,
    nombre_completo: filaUsuario.nombre_completo,
    rol: filaUsuario.rol,
    activo: Boolean(filaUsuario.activo),
    permisos,
    areas_asignadas: Array.isArray(areasAsignadas) ? areasAsignadas : [],
    area_sugerida_formador: filaUsuario.area_sugerida_formador || '',
    tomar_en_cuenta_quiz_diario: Boolean(filaUsuario.tomar_en_cuenta_quiz_diario),
    fecha_registro: filaUsuario.fecha_registro,
  }
  if (incluirClave) {
    respuesta.clave_acceso = filaUsuario.clave_acceso || ''
  }
  return respuesta
}

export default {
  validarPeticionInicioSesion,
  validarPeticionCrearUsuario,
  formatearRespuestaUsuario,
}
