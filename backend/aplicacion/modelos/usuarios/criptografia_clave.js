// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuarios/criptografia_clave.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el cifrado seguro de contraseñas mediante `crypto.scryptSync`
//   (con sal aleatoria de 16 bytes) y la verificación en tiempo constante
//   (`crypto.timingSafeEqual`), manteniendo retrocompatibilidad automática con
//   claves heredadas en texto plano durante la migración progresiva.
//
// ¿Con qué otros archivos se conecta?
//   - Utilizado por: `backend/aplicacion/modelos/usuario.js` y
//     `backend/aplicacion/rutas/rutas_autenticacion.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y CONSTANTES]:
import crypto from 'node:crypto'

const PREFIJO_SCRYPT = 'scrypt$'
const LONGITUD_CLAVE_DERIVADA = 32

// [BLOQUE 2 - HASHING Y VERIFICACIÓN EN TIEMPO CONSTANTE]:
export function esClaveHasheada(clave) {
  return typeof clave === 'string' && clave.startsWith(PREFIJO_SCRYPT)
}

export function hashearClaveAcceso(clavePlana) {
  const texto = String(clavePlana || '')
  if (!texto) return ''
  if (esClaveHasheada(texto)) return texto
  const sal = crypto.randomBytes(16).toString('hex')
  const derivado = crypto
    .scryptSync(texto, sal, LONGITUD_CLAVE_DERIVADA)
    .toString('hex')
  return `${PREFIJO_SCRYPT}${sal}$${derivado}`
}

export function verificarClaveAcceso(clavePlana, claveAlmacenada) {
  const entrada = String(clavePlana || '')
  const guardada = String(claveAlmacenada || '')
  if (!entrada || !guardada) return false

  if (esClaveHasheada(guardada)) {
    const partes = guardada.split('$')
    if (partes.length !== 3) return false
    const [, sal, hashEsperadoHex] = partes
    try {
      const hashCalculado = crypto.scryptSync(
        entrada,
        sal,
        LONGITUD_CLAVE_DERIVADA,
      )
      const hashEsperado = Buffer.from(hashEsperadoHex, 'hex')
      if (hashCalculado.length !== hashEsperado.length) return false
      return crypto.timingSafeEqual(hashCalculado, hashEsperado)
    } catch {
      return false
    }
  }

  // Retrocompatibilidad segura para registros previos sin hash
  const bufEntrada = Buffer.from(entrada, 'utf8')
  const bufGuardada = Buffer.from(guardada, 'utf8')
  if (bufEntrada.length !== bufGuardada.length) return false
  return crypto.timingSafeEqual(bufEntrada, bufGuardada)
}

// [BLOQUE 3 - UTILIDAD DE ID MONOTÓNICO EN MEMORIA]:
export function siguienteIdMemoria(lista) {
  if (!Array.isArray(lista) || lista.length === 0) return 1
  return lista.reduce((max, item) => Math.max(max, Number(item?.id) || 0), 0) + 1
}
