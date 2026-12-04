// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/generador_app_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Ensambla la aplicación de escritorio ultraligera para Windows (`.hta`, ~12 KB)
//   combinando estilos corporativos, vistas y cliente de notificaciones en tiempo
//   real con persistencia local y autoarranque por usuario (`HKCU\...\Run`).
//
// ¿Con qué otros archivos se conecta?
//   - Importa plantillas desde: `./app_pc/estilos_vista_hta.js`.
//   - Importa lógica JS desde: `./app_pc/logica_cliente_hta.js`.
//   - Expuesto en: `GET /api/coordinador/descargar-app-pc`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import {
  CUERPO_HTML_APP_PC_HTA,
  ESTILOS_APP_PC_HTA,
} from './app_pc/estilos_vista_hta.js'
import { generarScriptClienteHta } from './app_pc/logica_cliente_hta.js'

// [BLOQUE 2 - ENSAMBLAJE Y SANITIZACIÓN DE URL BASE]:
function sanitizarUrlBaseServidor(urlCruda) {
  const candidata = String(urlCruda || 'http://localhost:8000')
    .replace(/["'<>\\]/g, '')
    .replace(/\/+$/, '')
  return /^https?:\/\//i.test(candidata) ? candidata : 'http://localhost:8000'
}

export function generarAppPcHta(urlServidorBase) {
  const urlLimpia = sanitizarUrlBaseServidor(urlServidorBase)
  const scriptCliente = generarScriptClienteHta(urlLimpia)

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="x-ua-compatible" content="IE=9" />
  <title>Contigo Notificaciones PC</title>
  <HTA:APPLICATION
    ID="ContigoNotifApp"
    APPLICATIONNAME="ContigoNotificacionesPC"
    BORDER="none"
    CAPTION="no"
    SHOWINTASKBAR="yes"
    SINGLEINSTANCE="yes"
    SYSMENU="no"
    SCROLL="no"
    CONTEXTMENU="no"
    MAXIMIZEBUTTON="no"
    MINIMIZEBUTTON="no"
    WINDOWSTATE="normal"
  />
  <style>${ESTILOS_APP_PC_HTA}</style>
</head>
<body>
${CUERPO_HTML_APP_PC_HTA}
  <script type="text/javascript">${scriptCliente}</script>
</body>
</html>`
}

// [BLOQUE 3 - EXPORTACIÓN POR DEFECTO]:
export default { generarAppPcHta }
