// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/version_app_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la comparación semántica de versiones entre la App de Escritorio PC
//   y la aplicación web, devolviendo metadatos de compatibilidad y los pasos
//   claros para actualizar cuando la versión instalada sea obsoleta.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../../configuracion/ajustes.js`.
//   - Consumido por: `../../rutas/coordinador/rutas_notificaciones_pc.js` y
//     `../generador_app_pc.js`.
// ==============================================================================

import { ajustes } from '../../configuracion/ajustes.js'

/**
 * Convierte una cadena de versión (ej. "1.0", "1.2.3") en una tupla numérica
 * [mayor, menor, parche] para comparaciones semánticas seguras.
 */
export function parsearVersionSemver(version) {
  const limpia = String(version || '0.0.0')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
  const partes = limpia.split('.').map((n) => {
    const num = Number.parseInt(n, 10)
    return Number.isFinite(num) && num >= 0 ? num : 0
  })
  return [partes[0] || 0, partes[1] || 0, partes[2] || 0]
}

/**
 * Compara dos versiones semánticas.
 * Retorna -1 si `vA < vB`, 0 si son iguales, y 1 si `vA > vB`.
 */
export function compararVersionesSemver(vA, vB) {
  const a = parsearVersionSemver(vA)
  const b = parsearVersionSemver(vB)
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return -1
    if (a[i] > b[i]) return 1
  }
  return 0
}

/**
 * Extrae de forma segura la URL base del servidor a partir de la petición HTTP.
 */
export function construirUrlServidorDesdeReq(req) {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim()
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${ajustes.PUERTO_BACKEND}`)
    .split(',')[0]
    .trim()
  return `${proto}://${host}`
}

/**
 * Evalúa si la versión reportada por la App PC es compatible con la app web
 * actual y construye la guía paso a paso de actualización en caso contrario.
 */
export function evaluarCompatibilidadAppPc(versionClienteCruda, urlServidorBase) {
  const versionActual = ajustes.VERSION_APP_PC_ACTUAL || '1.0.0'
  const versionMinima = ajustes.VERSION_APP_PC_MINIMA || versionActual
  const versionWeb = ajustes.VERSION_APP_WEB || '1.0.0'
  const versionCliente = String(versionClienteCruda || '').trim()

  const compatible = versionCliente
    ? compararVersionesSemver(versionCliente, versionMinima) >= 0
    : true

  const baseLimpia = String(urlServidorBase || `http://localhost:${ajustes.PUERTO_BACKEND}`).replace(/\/+$/, '')

  return {
    version_web: versionWeb,
    version_app_pc_actual: versionActual,
    version_app_pc_minima: versionMinima,
    version_cliente: versionCliente || null,
    compatible,
    requiere_actualizacion: !compatible,
    url_descarga: `${baseLimpia}/api/coordinador/descargar-app-pc`,
    url_web: ajustes.URL_FRONTEND,
    mensaje: compatible
      ? `Tu App PC (v${versionCliente || versionActual}) es compatible con la plataforma web v${versionWeb}.`
      : `Tu App PC (v${versionCliente}) ya no es compatible con la plataforma web v${versionWeb}. Actualiza a la versión v${versionActual} para seguir recibiendo notificaciones.`,
    pasos_actualizacion: [
      '1. Haz clic en el botón "Descargar nueva versión" de esta ventana (o ingresa a la plataforma web).',
      '2. Si usas la web, abre "Instalar App PC" en la barra superior o en la pantalla de inicio de sesión.',
      '3. Pulsa "Descargar App de Notificaciones" para bajar la versión más reciente de Contigo_Notificaciones_PC.cmd.',
      '4. Ejecuta el archivo descargado: reemplazará automáticamente tu versión anterior y mantendrá el inicio automático.',
    ],
  }
}

export default {
  parsearVersionSemver,
  compararVersionesSemver,
  construirUrlServidorDesdeReq,
  evaluarCompatibilidadAppPc,
}
