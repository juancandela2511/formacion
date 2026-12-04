// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/middlewares/autenticacion_jwt.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa la firma y verificación criptográfica nativa de tokens JWT
//   (HMAC-SHA256 mediante `node:crypto` sin dependencias externas), junto con
//   los middlewares de Express para adjuntar la sesión autenticada en cada
//   petición HTTP y validar roles autorizados de forma retrocompatible.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../configuracion/ajustes.js`.
//   - Es utilizado por:
//     * `backend/aplicacion/principal.js`
//     * `backend/aplicacion/rutas/rutas_autenticacion.js`
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Importamos el módulo criptográfico nativo de Node.js y la configuración global.
import crypto from 'node:crypto'
import { ajustes } from '../configuracion/ajustes.js'

// [BLOQUE 2 - VARIABLES Y CONSTANTES]:
// Definimos la duración estándar del token JWT (24 horas en segundos).
const DURACION_TOKEN_SEGUNDOS = 24 * 60 * 60
const CABECERA_JWT_BASE64 = Buffer.from(
  JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
).toString('base64url')

// [BLOQUE 3 - FUNCIONES CRIPTOGRÁFICAS JWT (HMAC-SHA256)]:
// Codifica cargas útiles en Base64URL, firma con la clave secreta y verifica expiración.
function calcularFirmaHmac(contenidoFirmable) {
  return crypto
    .createHmac('sha256', String(ajustes.CLAVE_SECRETA_JWT))
    .update(contenidoFirmable)
    .digest('base64url')
}

export function firmarTokenJwt(usuario, duracionSegundos = DURACION_TOKEN_SEGUNDOS) {
  const ahoraSegundos = Math.floor(Date.now() / 1000)
  const cargaUtil = {
    sub: Number(usuario.id),
    id: Number(usuario.id),
    identificador_acceso: String(usuario.identificador_acceso || ''),
    nombre_completo: String(usuario.nombre_completo || ''),
    rol: String(usuario.rol || ''),
    iat: ahoraSegundos,
    exp: ahoraSegundos + Number(duracionSegundos || DURACION_TOKEN_SEGUNDOS),
  }

  const cuerpoBase64 = Buffer.from(JSON.stringify(cargaUtil)).toString('base64url')
  const contenidoFirmable = `${CABECERA_JWT_BASE64}.${cuerpoBase64}`
  const firma = calcularFirmaHmac(contenidoFirmable)
  return `${contenidoFirmable}.${firma}`
}

export function verificarTokenJwt(token) {
  if (!token || typeof token !== 'string') return null
  const partes = token.trim().split('.')
  if (partes.length !== 3) return null

  const [cabeceraB64, cuerpoB64, firmaRecibida] = partes
  if (!cabeceraB64 || !cuerpoB64 || !firmaRecibida) return null

  const firmaEsperada = calcularFirmaHmac(`${cabeceraB64}.${cuerpoB64}`)
  const bufRecibida = Buffer.from(firmaRecibida)
  const bufEsperada = Buffer.from(firmaEsperada)

  if (
    bufRecibida.length !== bufEsperada.length ||
    !crypto.timingSafeEqual(bufRecibida, bufEsperada)
  ) {
    return null
  }

  try {
    const cargaUtil = JSON.parse(Buffer.from(cuerpoB64, 'base64url').toString('utf8'))
    const ahoraSegundos = Math.floor(Date.now() / 1000)
    if (typeof cargaUtil.exp === 'number' && cargaUtil.exp < ahoraSegundos) {
      return null
    }
    return cargaUtil
  } catch {
    return null
  }
}

// [BLOQUE 4 - MIDDLEWARES DE AUTENTICACIÓN Y AUTORIZACIÓN POR ROLES]:
// Extrae el token Bearer si existe sin bloquear clientes heredados sin cabecera.
export function extraerBearerToken(req) {
  const cabecera = req?.headers?.authorization || req?.headers?.Authorization
  if (!cabecera || typeof cabecera !== 'string') return null
  const coincidencia = cabecera.match(/^Bearer\s+(.+)$/i)
  return coincidencia ? coincidencia[1].trim() : null
}

export function adjuntarUsuarioAutenticado(req, _res, next) {
  const token = extraerBearerToken(req)
  if (token) {
    const datosToken = verificarTokenJwt(token)
    req.usuarioAutenticado = datosToken || null
    req.tokenJwtValido = Boolean(datosToken)
  } else {
    req.usuarioAutenticado = null
    req.tokenJwtValido = false
  }
  next()
}

export function exigirRoles(...argumentos) {
  let estricto = false
  let rolesPermitidos = argumentos.flat()

  if (
    rolesPermitidos.length > 0 &&
    typeof rolesPermitidos[rolesPermitidos.length - 1] === 'object' &&
    rolesPermitidos[rolesPermitidos.length - 1] !== null
  ) {
    const opciones = rolesPermitidos.pop()
    estricto = Boolean(opciones.estricto)
  }

  const conjuntoRoles = new Set(rolesPermitidos.map((r) => String(r).toLowerCase()))

  return (req, res, next) => {
    const tieneCabeceraAuth = Boolean(extraerBearerToken(req))

    if (!tieneCabeceraAuth && !estricto) {
      return next()
    }

    if (!req.usuarioAutenticado) {
      return res.status(401).json({
        detail: 'Sesión inválida o expirada. Inicia sesión nuevamente.',
      })
    }

    const rolActual = String(req.usuarioAutenticado.rol || '').toLowerCase()
    if (conjuntoRoles.size > 0 && !conjuntoRoles.has(rolActual)) {
      return res.status(403).json({
        detail: 'No cuentas con permisos suficientes para realizar esta operación.',
      })
    }

    return next()
  }
}

// [BLOQUE 5 - EXPORTACIÓN POR DEFECTO]:
export default {
  firmarTokenJwt,
  verificarTokenJwt,
  extraerBearerToken,
  adjuntarUsuarioAutenticado,
  exigirRoles,
}
