// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/cliente_hta_sistema.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte A del script cliente embebido en el archivo `.hta`:
//   - Autoinstalación en `%LOCALAPPDATA%\ContigoNotificaciones`.
//   - Registro de inicio automático en Windows (`HKCU\...\Run`) y acceso directo.
//   - Persistencia de sesión + token JWT y URL del servidor.
//   - Cliente HTTP JSON con cabecera de versión (`X-App-PC-Version`) y apertura
//     de enlaces en el navegador predeterminado.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

/**
 * Genera el comando PowerShell en Base64 (UTF-16LE) que enumera todas las
 * ventanas pertenecientes a `mshta.exe` (sin depender de `MainWindowHandle`,
 * título ni barra de tareas) y mantiene `HWND_TOPMOST` activo mientras la
 * ventana del anuncio siga abierta.
 */
function generarComandoTopMostBase64() {
  const cs = [
    'using System;using System.Runtime.InteropServices;using System.Diagnostics;',
    'public static class TopPin{',
    'public delegate bool CB(IntPtr h,IntPtr l);',
    '[DllImport("user32.dll")]public static extern bool EnumWindows(CB c,IntPtr l);',
    '[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);',
    '[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);',
    '[DllImport("user32.dll")]public static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int cx,int cy,uint f);',
    'public static int Pin(){int n=0;var ps=Process.GetProcessesByName("mshta");if(ps.Length==0)return 0;',
    'EnumWindows((h,l)=>{if(!IsWindowVisible(h))return true;uint pid;GetWindowThreadProcessId(h,out pid);',
    'foreach(var p in ps){if((uint)p.Id==pid){SetWindowPos(h,new IntPtr(-1),0,0,0,0,0x0053);n++;}}return true;},IntPtr.Zero);return n;}}',
  ].join('')
  const scriptPs = [
    `Add-Type -TypeDefinition '${cs}'`,
    'for($i=0;$i -lt 600;$i++){',
    '  if([TopPin]::Pin() -eq 0 -and $i -gt 4){break}',
    '  Start-Sleep -Milliseconds 500',
    '}',
  ].join('\n')
  return Buffer.from(scriptPs, 'utf16le').toString('base64')
}

/**
 * Construye el bloque JavaScript de sistema de archivos, persistencia y HTTP
 * compatible con MSHTA en Windows 10/11.
 */
export function generarBloqueSistemaHta(urlServidorJson, versionAppPcJson) {
  const cmdTopMostB64 = JSON.stringify(generarComandoTopMostBase64())
  return `
    var SERVER_URL_DEFAULT = ${urlServidorJson};
    var APP_PC_VERSION = ${versionAppPcJson};
    var CMD_TOPMOST_B64 = ${cmdTopMostB64};
    var serverUrl = SERVER_URL_DEFAULT;
    var urlDescargaActualizacion = SERVER_URL_DEFAULT + "/api/coordinador/descargar-app-pc";
    var urlWebPlataforma = SERVER_URL_DEFAULT;
    var fso = null, shell = null, appDir = "", sessionPath = "", serverPath = "", htaInstaladoPath = "";
    var sesionActual = null, tokenActual = "", colaNotificaciones = [], notifActiva = null;
    var bloqueadoCierre = false, timerPolling = null, timerFoco = null;

    function guardarTextoArchivo(ruta, contenido) {
      if (!fso || !ruta) return;
      try {
        var archivo = fso.CreateTextFile(ruta, true, true);
        archivo.Write(String(contenido || ""));
        archivo.Close();
      } catch (e) {}
    }

    function leerTextoArchivo(ruta) {
      if (!fso || !ruta || !fso.FileExists(ruta)) return "";
      try {
        var archivo = fso.OpenTextFile(ruta, 1, false, -1);
        var txt = archivo.AtEndOfStream ? "" : archivo.ReadAll();
        archivo.Close();
        return String(txt || "").replace(/^\\uFEFF/, "");
      } catch (e) {
        try {
          var archivoAnsi = fso.OpenTextFile(ruta, 1, false, 0);
          var txtAnsi = archivoAnsi.AtEndOfStream ? "" : archivoAnsi.ReadAll();
          archivoAnsi.Close();
          return String(txtAnsi || "").replace(/^\\uFEFF/, "");
        } catch (e2) {
          return "";
        }
      }
    }

    function inicializarSistemaArchivos() {
      try {
        fso = new ActiveXObject("Scripting.FileSystemObject");
        shell = new ActiveXObject("WScript.Shell");
        var localAppData = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%");
        if (!localAppData || localAppData === "%LOCALAPPDATA%") {
          localAppData = shell.ExpandEnvironmentStrings("%APPDATA%");
        }
        appDir = localAppData + "\\\\ContigoNotificaciones";
        if (!fso.FolderExists(appDir)) fso.CreateFolder(appDir);
        sessionPath = appDir + "\\\\sesion.json";
        serverPath = appDir + "\\\\servidor.txt";
        htaInstaladoPath = appDir + "\\\\Contigo_Notificaciones_PC.hta";

        var rutaActual = decodeURIComponent(window.location.pathname || "");
        if (rutaActual.charAt(0) === "/" && rutaActual.charAt(2) === ":") rutaActual = rutaActual.substring(1);
        rutaActual = rutaActual.replace(/\\//g, "\\\\");
        var esDescargaNueva = rutaActual && fso.FileExists(rutaActual) && rutaActual.toLowerCase() !== htaInstaladoPath.toLowerCase();

        if (esDescargaNueva) {
          try { fso.CopyFile(rutaActual, htaInstaladoPath, true); } catch (eCopy) {}
          serverUrl = SERVER_URL_DEFAULT;
          guardarTextoArchivo(serverPath, SERVER_URL_DEFAULT);
        } else {
          var srvGuardado = leerTextoArchivo(serverPath).replace(/\\s+/g, "").replace(/\\/+$/, "");
          if (srvGuardado && /^https?:\\/\\/[a-zA-Z0-9.:_-]+$/i.test(srvGuardado)) {
            serverUrl = srvGuardado;
          } else {
            serverUrl = SERVER_URL_DEFAULT;
            guardarTextoArchivo(serverPath, SERVER_URL_DEFAULT);
          }
        }

        var rutaRun = fso.FileExists(htaInstaladoPath) ? htaInstaladoPath : rutaActual;
        if (rutaRun) {
          try {
            var programsDir = shell.SpecialFolders("Programs");
            if (programsDir) {
              var lnk = shell.CreateShortcut(programsDir + "\\\\Contigo Notificaciones PC.lnk");
              lnk.TargetPath = "mshta.exe";
              lnk.Arguments = '"' + rutaRun + '"';
              lnk.WorkingDirectory = appDir;
              lnk.Description = "Alertas - Contigo Call Center";
              lnk.Save();
            }
          } catch (eLnk) {}
        }
        var hayFlagAlerta = fso.FileExists(appDir + "\\\\modo_alerta.flag");
        if (!hayFlagAlerta && typeof instalarYArrancarGuardianVbs === "function") {
          instalarYArrancarGuardianVbs();
        }
      } catch (eInit) {}
    }

    function crearObjetoHttp() {
      var candidatos = [
        "MSXML2.ServerXMLHTTP.6.0",
        "MSXML2.ServerXMLHTTP.3.0",
        "MSXML2.XMLHTTP.6.0",
        "MSXML2.XMLHTTP.3.0",
        "MSXML2.XMLHTTP",
        "Microsoft.XMLHTTP"
      ];
      for (var i = 0; i < candidatos.length; i++) {
        try { return new ActiveXObject(candidatos[i]); } catch (e) {}
      }
      return new XMLHttpRequest();
    }

    function normalizarUrlLocal(u) {
      return String(u || "").replace(/^http:\\/\\/localhost:/i, "http://127.0.0.1:");
    }

    function peticionJson(metodo, ruta, cuerpoObj, callback) {
      setTimeout(function () {
        try {
          var xhr = crearObjetoHttp();
          var sep = ruta.indexOf("?") >= 0 ? "&" : "?";
          var baseUrl = normalizarUrlLocal(serverUrl);
          var url = baseUrl + ruta + (metodo === "GET" ? (sep + "_t=" + (new Date().getTime())) : "");
          xhr.open(metodo, url, false);
          xhr.setRequestHeader("Accept", "application/json");
          xhr.setRequestHeader("X-App-PC-Version", APP_PC_VERSION);
          if (tokenActual) xhr.setRequestHeader("Authorization", "Bearer " + tokenActual);
          if (metodo === "POST") xhr.setRequestHeader("Content-Type", "application/json; charset=utf-8");
          xhr.send(cuerpoObj ? JSON.stringify(cuerpoObj) : null);
          var data = null;
          try { data = JSON.parse(xhr.responseText || "{}"); } catch (eP) {}
          if (xhr.status >= 200 && xhr.status < 300) {
            callback(null, data, xhr.status);
          } else {
            var msg = (data && data.detail) ? data.detail : ("Error HTTP " + xhr.status + " en " + baseUrl);
            callback(msg, data, xhr.status);
          }
        } catch (eReq) {
          callback("Sin conexión con " + serverUrl + " (" + (eReq.message || "error") + ")", null, 0);
        }
      }, 15);
    }

    function fijarVentanaSiempreEncima() {
      if (!shell || !CMD_TOPMOST_B64) return;
      try {
        shell.Run("powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand " + CMD_TOPMOST_B64, 0, false);
      } catch (eTop) {}
    }

    function abrirUrlEnNavegador(url) {
      if (!url) return;
      try {
        if (shell) { shell.Run(url, 1, false); return; }
      } catch (eRun) {}
      try { window.open(url, "_blank"); } catch (eOpen) {}
    }
  `
}

export default { generarBloqueSistemaHta }
