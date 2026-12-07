// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/logica_cliente_hta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fachada que ensambla los 3 bloques del cliente local `.hta` (sistema/red,
//   interfaz/autenticación/actualización y cola de notificaciones) en un único
//   script embebible.
//
// ¿Con qué otros archivos se conecta?
//   - Importa desde: `./cliente_hta_sistema.js`, `./cliente_hta_ui.js` y
//     `./cliente_hta_notificaciones.js`.
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

import { generarBloqueGuardianVbsHta } from './guardian_vbs_hta.js'
import { generarBloqueNotificacionesHta } from './cliente_hta_notificaciones.js'
import { generarBloqueSistemaHta } from './cliente_hta_sistema.js'
import { generarBloqueUiHta } from './cliente_hta_ui.js'

/**
 * Compone el script cliente completo para la aplicación local Windows `.hta`.
 */
export function generarScriptClienteHta(urlServidorLimpia, versionAppPc = '1.0.0') {
  const urlJsonSeguro = JSON.stringify(String(urlServidorLimpia || 'http://localhost:8000'))
  const versionJsonSegura = JSON.stringify(String(versionAppPc || '1.0.0'))
  return [
    generarBloqueSistemaHta(urlJsonSeguro, versionJsonSegura),
    generarBloqueGuardianVbsHta(versionAppPc),
    generarBloqueUiHta(),
    generarBloqueNotificacionesHta(),
  ].join('\n')
}

export default { generarScriptClienteHta }
