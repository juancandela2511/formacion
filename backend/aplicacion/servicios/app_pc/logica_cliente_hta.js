// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/logica_cliente_hta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Construye el bloque `<script>` compatible con Internet Explorer 9 / MSHTA
//   para autoinstalar la aplicación en `%LOCALAPPDATA%\ContigoNotificaciones`,
//   registrar arranque automático en `HKCU\...\Run`, consultar notificaciones
//   cada 6 segundos y exigir confirmación obligatoria de lectura.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

// [BLOQUE 1 - PARTE A: SISTEMA DE ARCHIVOS, REGISTRO Y HTTP DE LA APP PC]:
function bloqueSistemaArchivosYHttp(urlLimpiaJson) {
  return `
    var SERVER_URL_DEFAULT = ${urlLimpiaJson};
    var serverUrl = SERVER_URL_DEFAULT;
    var fso = null, shell = null, appDir = "", sessionPath = "", serverPath = "", htaInstaladoPath = "";
    var sesionActual = null, colaNotificaciones = [], notifActiva = null, bloqueadoCierre = false;
    var timerPolling = null, timerFoco = null;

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
        if (!localAppData || localAppData === "%LOCALAPPDATA%") localAppData = shell.ExpandEnvironmentStrings("%APPDATA%");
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
          try { shell.RegWrite("HKCU\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run\\\\ContigoNotificaciones", 'mshta.exe "' + rutaRun + '"', "REG_SZ"); } catch (eReg) {}
          try {
            var programsDir = shell.SpecialFolders("Programs");
            if (programsDir) {
              var lnk = shell.CreateShortcut(programsDir + "\\\\Contigo Notificaciones PC.lnk");
              lnk.TargetPath = "mshta.exe"; lnk.Arguments = '"' + rutaRun + '"';
              lnk.WorkingDirectory = appDir; lnk.Description = "Alertas - Contigo Call Center"; lnk.Save();
            }
          } catch (eLnk) {}
        }
      } catch (eInit) {}
    }

    function crearObjetoHttp() {
      var candidatos = ["MSXML2.XMLHTTP.6.0", "MSXML2.XMLHTTP.3.0", "MSXML2.XMLHTTP", "Microsoft.XMLHTTP"];
      for (var i = 0; i < candidatos.length; i++) {
        try { return new ActiveXObject(candidatos[i]); } catch (e) {}
      }
      return new XMLHttpRequest();
    }

    function peticionJson(metodo, ruta, cuerpoObj, callback) {
      try {
        var xhr = crearObjetoHttp();
        var sep = ruta.indexOf("?") >= 0 ? "&" : "?";
        var url = serverUrl + ruta + (metodo === "GET" ? (sep + "_t=" + (new Date().getTime())) : "");
        xhr.open(metodo, url, true);
        xhr.setRequestHeader("Accept", "application/json");
        if (metodo === "POST") xhr.setRequestHeader("Content-Type", "application/json; charset=utf-8");
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          var data = null;
          try { data = JSON.parse(xhr.responseText || "{}"); } catch (eP) {}
          if (xhr.status >= 200 && xhr.status < 300) callback(null, data);
          else callback((data && data.detail) ? data.detail : ("Error de conexión (" + xhr.status + ")"), null);
        };
        xhr.send(cuerpoObj ? JSON.stringify(cuerpoObj) : null);
      } catch (eReq) { callback("No se pudo conectar con el servidor.", null); }
    }
`
}

// [BLOQUE 2 - PARTE B: VENTANAS, SESIÓN PERSISTENTE Y COLA DE ALERTAS]:
function bloqueInterfazYNotificaciones() {
  return `
    function mostrarVista(idVista) {
      document.getElementById("vista-login").className = "marco oculto";
      document.getElementById("vista-activo").className = "marco oculto";
      document.getElementById("vista-notif").className = "marco oculto";
      if (idVista) document.getElementById(idVista).className = "marco";
    }
    function posicionarCentro(ancho, alto) {
      try {
        window.resizeTo(ancho, alto);
        window.moveTo(Math.max(20, Math.floor((screen.availWidth - ancho) / 2)), Math.max(20, Math.floor((screen.availHeight - alto) / 2)));
        window.focus();
      } catch (e) {}
    }
    function posicionarEsquinaSuperiorDerecha(ancho, alto) {
      try {
        window.resizeTo(ancho, alto);
        window.moveTo(Math.max(12, screen.availWidth - ancho - 16), 16);
        window.focus();
        if (shell) { try { shell.AppActivate("Contigo Notificaciones PC"); } catch (eAct) {} }
      } catch (e) {}
    }
    function detenerRefuerzoFoco() { if (timerFoco) { clearInterval(timerFoco); timerFoco = null; } }
    function iniciarRefuerzoFoco() {
      detenerRefuerzoFoco();
      timerFoco = setInterval(function () {
        if (bloqueadoCierre && notifActiva) {
          try { window.focus(); if (shell) shell.AppActivate("Contigo Notificaciones PC"); } catch (e) {}
        }
      }, 3000);
    }
    function ocultarEnSegundoPlano() {
      bloqueadoCierre = false; detenerRefuerzoFoco(); mostrarVista("");
      try { window.resizeTo(1, 1); window.moveTo(-32000, -32000); } catch (e) {}
    }
    function cerrarAplicacionPermitido() { bloqueadoCierre = false; window.close(); }
    function mostrarLogin() {
      bloqueadoCierre = false; detenerRefuerzoFoco(); mostrarVista("vista-login"); posicionarCentro(410, 390);
      try { document.getElementById("inp-usuario").focus(); } catch (e) {}
    }
    function mostrarEstadoActivo() {
      bloqueadoCierre = false; detenerRefuerzoFoco();
      document.getElementById("txt-nombre-activo").innerText = "Hola, " + (sesionActual.nombre_completo || sesionActual.identificador_acceso);
      mostrarVista("vista-activo"); posicionarCentro(410, 290);
    }
    function cambiarCuentaGuardada() {
      try { if (fso && fso.FileExists(sessionPath)) fso.DeleteFile(sessionPath, true); } catch (e) {}
      sesionActual = null; colaNotificaciones = []; notifActiva = null; mostrarLogin();
    }
    function iniciarSesionPc() {
      var u = (document.getElementById("inp-usuario").value || "").replace(/^\\s+|\\s+$/g, "");
      var c = document.getElementById("inp-clave").value || "";
      var boxErr = document.getElementById("box-error-login"), btn = document.getElementById("btn-entrar");
      if (!u || !c) { boxErr.innerText = "Ingresa tu usuario/cédula y contraseña."; boxErr.className = "msg-error"; return; }
      boxErr.className = "msg-error oculto"; btn.disabled = true; btn.innerText = "Verificando...";
      peticionJson("POST", "/api/autenticacion/iniciar-sesion", { identificador: u, clave: c }, function (err, data) {
        btn.disabled = false; btn.innerText = "Iniciar Sesión y Activar en PC";
        if (err || !data || !data.usuario) { boxErr.innerText = err || "Credenciales incorrectas."; boxErr.className = "msg-error"; return; }
        sesionActual = data.usuario; guardarTextoArchivo(sessionPath, JSON.stringify(data.usuario));
        mostrarEstadoActivo(); iniciarEscuchaNotificaciones();
      });
    }
    function mostrarSiguienteNotificacion() {
      if (notifActiva) return;
      if (!colaNotificaciones || !colaNotificaciones.length) { ocultarEnSegundoPlano(); return; }
      notifActiva = colaNotificaciones[0]; bloqueadoCierre = true;
      var cat = String(notifActiva.categoria_notificacion || "publicacion").toLowerCase();
      var marco = document.getElementById("vista-notif"), cab = document.getElementById("notif-cabecera");
      var etq = document.getElementById("notif-etiqueta"), btn = document.getElementById("btn-confirmar");
      marco.className = cat === "incidencia" ? "marco marco-incidencia" : cat === "contenido_actualizado" ? "marco marco-contenido" : "marco";
      cab.className = cat === "incidencia" ? "cabecera cabecera-incidencia" : cat === "contenido_actualizado" ? "cabecera cabecera-contenido" : "cabecera";
      etq.className = cat === "incidencia" ? "etiqueta-top etiqueta-incidencia" : cat === "contenido_actualizado" ? "etiqueta-top etiqueta-contenido" : "etiqueta-top";
      btn.className = cat === "incidencia" ? "btn-principal btn-incidencia" : cat === "contenido_actualizado" ? "btn-principal btn-contenido" : "btn-principal";
      etq.innerText = cat === "incidencia" ? "INCIDENCIA OPERATIVA" : cat === "contenido_actualizado" ? "NUEVO CONTENIDO / ACTUALIZADO" : "NUEVA PUBLICACIÓN";
      btn.disabled = false; btn.innerHTML = "&#10003; Confirmar Leído";
      document.getElementById("notif-titulo").innerText = notifActiva.titulo || "Aviso importante";
      document.getElementById("notif-autor").innerText = "Enviado por: " + (notifActiva.creado_por || "Formador");
      document.getElementById("notif-cuerpo").innerText = notifActiva.texto || "Tienes una nueva notificación disponible.";
      document.getElementById("vista-login").className = "marco oculto";
      document.getElementById("vista-activo").className = "marco oculto";
      posicionarEsquinaSuperiorDerecha(405, 365); iniciarRefuerzoFoco();
    }
    function confirmarNotificacionActual() {
      if (!notifActiva || !sesionActual) return;
      var btn = document.getElementById("btn-confirmar");
      btn.disabled = true; btn.innerText = "Registrando confirmación...";
      var ruta = "/api/coordinador/notificaciones/" + encodeURIComponent(notifActiva.clave) + "/confirmar-lectura";
      var payload = { usuario_id: sesionActual.id, identificador_acceso: sesionActual.identificador_acceso, nombre_completo: sesionActual.nombre_completo, rol: sesionActual.rol, origen_confirmacion: "app_pc" };
      peticionJson("POST", ruta, payload, function (err) {
        if (err) { btn.disabled = false; btn.innerText = "Reintentar Confirmar Leído"; return; }
        colaNotificaciones.shift(); notifActiva = null; bloqueadoCierre = false; detenerRefuerzoFoco(); mostrarSiguienteNotificacion();
      });
    }
    function consultarPendientes() {
      if (!sesionActual || notifActiva) return;
      var ruta = "/api/coordinador/notificaciones-pendientes?usuario_id=" + encodeURIComponent(String(sesionActual.id)) + "&identificador=" + encodeURIComponent(String(sesionActual.identificador_acceso || ""));
      peticionJson("GET", ruta, null, function (err, data) {
        if (err || !data || !data.notificaciones || !data.notificaciones.length) return;
        colaNotificaciones = data.notificaciones; mostrarSiguienteNotificacion();
      });
    }
    function iniciarEscuchaNotificaciones() { if (timerPolling) clearInterval(timerPolling); consultarPendientes(); timerPolling = setInterval(consultarPendientes, 6000); }
    document.onkeydown = function () {
      if (!bloqueadoCierre || !window.event) return true;
      if (window.event.keyCode === 27 || (window.event.altKey && window.event.keyCode === 115)) { window.event.returnValue = false; return false; }
      return true;
    };
    window.onbeforeunload = function () { if (bloqueadoCierre) return "Debes pulsar Confirmar Leído antes de cerrar."; };
    window.onload = function () {
      inicializarSistemaArchivos();
      var raw = leerTextoArchivo(sessionPath);
      try { var obj = raw ? JSON.parse(raw) : null; if (obj && obj.id && obj.identificador_acceso) sesionActual = obj; } catch (e) {}
      if (!sesionActual) mostrarLogin(); else { ocultarEnSegundoPlano(); iniciarEscuchaNotificaciones(); }
    };
`
}

// [BLOQUE 3 - COMPOSICIÓN DEL SCRIPT PARA LA PLANTILLA HTA]:
export function generarScriptClienteHta(urlServidorLimpia) {
  const urlJsonSeguro = JSON.stringify(String(urlServidorLimpia || 'http://localhost:8000'))
  return `${bloqueSistemaArchivosYHttp(urlJsonSeguro)}\n${bloqueInterfazYNotificaciones()}`
}
