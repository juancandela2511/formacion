// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/generador_app_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera al vuelo una aplicación de escritorio ultraligera para Windows (~13 KB)
//   en formato nativo `.hta` (`Contigo_Notificaciones_PC.hta` ejecutado por
//   `mshta.exe`, incluido en todos los Windows sin instalar nada).
//
//   VENTAJAS CLAVE EN EQUIPOS CORPORATIVOS:
//     - NO usa `powershell.exe`, NO usa `cmd.exe`, NO usa `certutil.exe`.
//     - NO requiere permisos de Administrador (evita "Acceso denegado").
//     - Instancia única nativa (`SINGLEINSTANCE="yes"`).
//     - Se autoinstala en `%LOCALAPPDATA%\ContigoNotificaciones\` y registra su
//       arranque automático al encender el PC en `HKCU\...\Run`.
//     - Inicia sesión una sola vez y la mantiene guardada permanentemente.
//     - Permanece 100% oculta en segundo plano y, apenas llega una publicación,
//       contenido actualizado o incidencia, abre un panel fijo en la esquina
//       superior derecha SIN botón de cierre hasta pulsar "Confirmar Leído".
// ==============================================================================

export function generarAppPcHta(urlServidorBase) {
  const urlLimpia = String(urlServidorBase || 'http://localhost:8000').replace(/\/+$/, '')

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
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: "Segoe UI", Tahoma, Arial, sans-serif;
      background: #ffffff;
      color: #0f172a;
    }
    .oculto { display: none !important; }
    .marco {
      width: 100%;
      height: 100%;
      border: 2px solid #282d8c;
      background: #ffffff;
      overflow: hidden;
      position: relative;
    }
    .marco-incidencia { border-color: #be123c; }
    .marco-contenido  { border-color: #047857; }

    .cabecera {
      background: #282d8c;
      color: #ffffff;
      padding: 16px 20px 14px;
    }
    .cabecera-incidencia { background: #be123c; }
    .cabecera-contenido  { background: #047857; }

    .etiqueta-top {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      padding: 3px 9px;
      border-radius: 10px;
      background: #dbeafe;
      color: #1e3a8a;
      margin-bottom: 7px;
    }
    .etiqueta-incidencia { background: #ffe4e6; color: #9f1239; }
    .etiqueta-contenido  { background: #d1fae5; color: #065f46; }

    .titulo-cab {
      font-size: 17px;
      font-weight: 700;
      line-height: 1.25;
      color: #ffffff;
    }
    .sub-cab {
      font-size: 11px;
      color: #e0e7ff;
      margin-top: 4px;
      line-height: 1.35;
    }

    .cuerpo-form {
      padding: 18px 20px;
    }
    .campo-label {
      display: block;
      font-size: 11.5px;
      font-weight: 700;
      color: #334155;
      margin-bottom: 5px;
    }
    .campo-input {
      width: 100%;
      height: 36px;
      padding: 6px 10px;
      font-size: 13px;
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      margin-bottom: 12px;
      color: #0f172a;
      outline: none;
    }
    .campo-input:focus { border-color: #282d8c; }

    .msg-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
      font-size: 11.5px;
      font-weight: 600;
      padding: 8px 10px;
      border-radius: 8px;
      margin-bottom: 12px;
    }
    .msg-ok {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      font-size: 12px;
      font-weight: 600;
      padding: 10px 12px;
      border-radius: 8px;
      margin-bottom: 12px;
      line-height: 1.4;
    }

    .btn-principal {
      width: 100%;
      height: 39px;
      border: none;
      border-radius: 20px;
      background: #282d8c;
      color: #ffffff;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-principal:hover { background: #1e2270; }
    .btn-principal:disabled { opacity: 0.6; cursor: default; }
    .btn-incidencia { background: #be123c; }
    .btn-incidencia:hover { background: #9f1239; }
    .btn-contenido  { background: #047857; }
    .btn-contenido:hover { background: #065f46; }

    .btn-secundario {
      width: 100%;
      height: 30px;
      margin-top: 8px;
      border: none;
      background: transparent;
      color: #64748b;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .cuerpo-notif {
      padding: 14px 18px;
      height: 155px;
      overflow-y: auto;
      font-size: 13px;
      line-height: 1.48;
      color: #1e293b;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .pie-notif {
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 11px 18px 14px;
    }
    .aviso-fijo {
      font-size: 10.5px;
      color: #64748b;
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
  <!-- VISTA 1: INICIO DE SESIÓN ÚNICO -->
  <div id="vista-login" class="marco oculto">
    <div class="cabecera">
      <span class="etiqueta-top">Contigo Call Center · App PC</span>
      <div class="titulo-cab">Activar Notificaciones en Escritorio</div>
      <div class="sub-cab">Inicia sesión una sola vez. Tu cuenta quedará activa automáticamente al encender el PC.</div>
    </div>
    <div class="cuerpo-form">
      <label class="campo-label" for="inp-usuario">Correo corporativo, usuario o cédula</label>
      <input id="inp-usuario" class="campo-input" type="text" placeholder="Ej: practicante o correo@ontime.es" />

      <label class="campo-label" for="inp-clave">Contraseña</label>
      <input id="inp-clave" class="campo-input" type="password" placeholder="Tu contraseña" onkeydown="if(event.keyCode===13){iniciarSesionPc();}" />

      <div id="box-error-login" class="msg-error oculto"></div>

      <button id="btn-entrar" class="btn-principal" type="button" onclick="iniciarSesionPc()">
        Iniciar Sesión y Activar en PC
      </button>
      <button class="btn-secundario" type="button" onclick="cerrarAplicacionPermitido()">
        Cancelar
      </button>
    </div>
  </div>

  <!-- VISTA 2: CONFIRMACIÓN BREVE DE ACTIVACIÓN -->
  <div id="vista-activo" class="marco oculto">
    <div class="cabecera cabecera-contenido">
      <span class="etiqueta-top etiqueta-contenido">Sesión Guardada · Autoarranque Activo</span>
      <div id="txt-nombre-activo" class="titulo-cab">Sesión activa</div>
      <div class="sub-cab">La app seguirá escuchando en segundo plano incluso al reiniciar el computador.</div>
    </div>
    <div class="cuerpo-form">
      <div class="msg-ok">
        Todo listo. Puedes cerrar esta ventana: apenas llegue una nueva publicación, contenido actualizado o incidencia aparecerá en la esquina superior derecha.
      </div>
      <button class="btn-principal btn-contenido" type="button" onclick="ocultarEnSegundoPlano()">
        Entendido, dejar en segundo plano
      </button>
      <button class="btn-secundario" type="button" onclick="cambiarCuentaGuardada()">
        Cambiar de cuenta
      </button>
    </div>
  </div>

  <!-- VISTA 3: PANEL EMERGENTE FIJO EN ESQUINA SUPERIOR DERECHA -->
  <div id="vista-notif" class="marco oculto">
    <div id="notif-cabecera" class="cabecera">
      <span id="notif-etiqueta" class="etiqueta-top">PUBLICACIÓN NUEVA</span>
      <div id="notif-titulo" class="titulo-cab">Comunicado</div>
      <div id="notif-autor" class="sub-cab">Enviado por Formador</div>
    </div>
    <div id="notif-cuerpo" class="cuerpo-notif"></div>
    <div class="pie-notif">
      <div class="aviso-fijo">Esta alerta no se cerrará hasta que confirmes que la leíste.</div>
      <button id="btn-confirmar" class="btn-principal" type="button" onclick="confirmarNotificacionActual()">
        &#10003; Confirmar Leído
      </button>
    </div>
  </div>

  <script type="text/javascript">
    var SERVER_URL_DEFAULT = "${urlLimpia}";
    var serverUrl = SERVER_URL_DEFAULT;
    var fso = null;
    var shell = null;
    var appDir = "";
    var sessionPath = "";
    var serverPath = "";
    var htaInstaladoPath = "";

    var sesionActual = null;
    var colaNotificaciones = [];
    var notifActiva = null;
    var bloqueadoCierre = false;
    var timerPolling = null;
    var timerFoco = null;

    function inicializarSistemaArchivos() {
      try {
        fso = new ActiveXObject("Scripting.FileSystemObject");
        shell = new ActiveXObject("WScript.Shell");
        var localAppData = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%");
        if (!localAppData || localAppData === "%LOCALAPPDATA%") {
          localAppData = shell.ExpandEnvironmentStrings("%APPDATA%");
        }
        appDir = localAppData + "\\\\ContigoNotificaciones";
        if (!fso.FolderExists(appDir)) {
          fso.CreateFolder(appDir);
        }
        sessionPath = appDir + "\\\\sesion.json";
        serverPath = appDir + "\\\\servidor.txt";
        htaInstaladoPath = appDir + "\\\\Contigo_Notificaciones_PC.hta";

        // Copiar este mismo archivo HTA a %LOCALAPPDATA% para que siga funcionando aunque borren Descargas
        var rutaActual = decodeURIComponent(window.location.pathname || "");
        if (rutaActual.charAt(0) === "/" && rutaActual.charAt(2) === ":") {
          rutaActual = rutaActual.substring(1);
        }
        rutaActual = rutaActual.replace(/\\//g, "\\\\");
        if (rutaActual && fso.FileExists(rutaActual)) {
          if (rutaActual.toLowerCase() !== htaInstaladoPath.toLowerCase()) {
            try { fso.CopyFile(rutaActual, htaInstaladoPath, true); } catch (eCopy) {}
            guardarTextoArchivo(serverPath, SERVER_URL_DEFAULT);
          }
        }

        // Leer servidor configurado si existe
        var srvGuardado = leerTextoArchivo(serverPath);
        if (srvGuardado) {
          serverUrl = srvGuardado.replace(/\\s+/g, "").replace(/\\/+$/, "");
        } else {
          guardarTextoArchivo(serverPath, SERVER_URL_DEFAULT);
        }

        // Registrar arranque automático silencioso al encender Windows (HKCU, sin Admin)
        var rutaRun = fso.FileExists(htaInstaladoPath) ? htaInstaladoPath : rutaActual;
        if (rutaRun) {
          try {
            shell.RegWrite(
              "HKCU\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run\\\\ContigoNotificaciones",
              'mshta.exe "' + rutaRun + '"',
              "REG_SZ"
            );
          } catch (eReg) {}
          // Crear acceso directo en Menú Inicio para encontrar "Contigo Notificaciones PC" desde la barra de tareas de Windows
          try {
            var programsDir = shell.SpecialFolders("Programs");
            if (programsDir) {
              var lnk = shell.CreateShortcut(programsDir + "\\\\Contigo Notificaciones PC.lnk");
              lnk.TargetPath = "mshta.exe";
              lnk.Arguments = '"' + rutaRun + '"';
              lnk.WorkingDirectory = appDir;
              lnk.Description = "Alertas de Publicaciones, Contenido e Incidencias - Contigo Call Center";
              lnk.Save();
            }
          } catch (eLnk) {}
        }
      } catch (eInit) {}
    }

    function guardarTextoArchivo(ruta, contenido) {
      if (!fso || !ruta) return;
      try {
        // Unicode UTF-16LE (param 3 = true) conserva 100% de tildes y ñ sin depender de ADODB
        var archivo = fso.CreateTextFile(ruta, true, true);
        archivo.Write(String(contenido || ""));
        archivo.Close();
      } catch (e) {}
    }

    function leerTextoArchivo(ruta) {
      if (!fso || !ruta || !fso.FileExists(ruta)) return "";
      try {
        // TristateUseDefault (-2) detecta automáticamente UTF-16 o ASCII
        var archivo = fso.OpenTextFile(ruta, 1, false, -2);
        var txt = archivo.AtEndOfStream ? "" : archivo.ReadAll();
        archivo.Close();
        return txt;
      } catch (e) {
        return "";
      }
    }

    function cargarSesionGuardada() {
      var raw = leerTextoArchivo(sessionPath);
      if (!raw) return null;
      try {
        var obj = JSON.parse(raw);
        if (obj && obj.id && obj.identificador_acceso) return obj;
      } catch (e) {}
      return null;
    }

    function guardarSesionEnDisco(usuario) {
      sesionActual = usuario;
      guardarTextoArchivo(sessionPath, JSON.stringify(usuario));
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
        if (metodo === "POST") {
          xhr.setRequestHeader("Content-Type", "application/json; charset=utf-8");
        }
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          var data = null;
          try { data = JSON.parse(xhr.responseText || "{}"); } catch (eP) {}
          if (xhr.status >= 200 && xhr.status < 300) {
            callback(null, data);
          } else {
            var msg = (data && data.detail) ? data.detail : ("Error de conexión (" + xhr.status + ")");
            callback(msg, null);
          }
        };
        xhr.send(cuerpoObj ? JSON.stringify(cuerpoObj) : null);
      } catch (eReq) {
        callback("No se pudo conectar con el servidor.", null);
      }
    }

    function mostrarVista(idVista) {
      document.getElementById("vista-login").className = "marco oculto";
      document.getElementById("vista-activo").className = "marco oculto";
      document.getElementById("vista-notif").className = "marco oculto";
      if (idVista) {
        document.getElementById(idVista).className = "marco";
      }
    }

    function posicionarCentro(ancho, alto) {
      try {
        window.resizeTo(ancho, alto);
        var x = Math.max(20, Math.floor((screen.availWidth - ancho) / 2));
        var y = Math.max(20, Math.floor((screen.availHeight - alto) / 2));
        window.moveTo(x, y);
        window.focus();
      } catch (e) {}
    }

    function posicionarEsquinaSuperiorDerecha(ancho, alto) {
      try {
        window.resizeTo(ancho, alto);
        var x = Math.max(12, screen.availWidth - ancho - 16);
        var y = 16;
        window.moveTo(x, y);
        window.focus();
        if (shell) {
          try { shell.AppActivate("Contigo Notificaciones PC"); } catch (eAct) {}
        }
      } catch (e) {}
    }

    function ocultarEnSegundoPlano() {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      mostrarVista("");
      try {
        window.resizeTo(1, 1);
        window.moveTo(-32000, -32000);
      } catch (e) {}
    }

    function cerrarAplicacionPermitido() {
      bloqueadoCierre = false;
      window.close();
    }

    function iniciarRefuerzoFoco() {
      detenerRefuerzoFoco();
      timerFoco = setInterval(function () {
        if (bloqueadoCierre && notifActiva) {
          try {
            window.focus();
            if (shell) shell.AppActivate("Contigo Notificaciones PC");
          } catch (e) {}
        }
      }, 3000);
    }

    function detenerRefuerzoFoco() {
      if (timerFoco) {
        clearInterval(timerFoco);
        timerFoco = null;
      }
    }

    function mostrarLogin() {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      mostrarVista("vista-login");
      posicionarCentro(410, 390);
      try { document.getElementById("inp-usuario").focus(); } catch (e) {}
    }

    function mostrarEstadoActivo() {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      document.getElementById("txt-nombre-activo").innerText =
        "Hola, " + (sesionActual.nombre_completo || sesionActual.identificador_acceso);
      mostrarVista("vista-activo");
      posicionarCentro(410, 290);
    }

    function cambiarCuentaGuardada() {
      try {
        if (fso && fso.FileExists(sessionPath)) fso.DeleteFile(sessionPath, true);
      } catch (e) {}
      sesionActual = null;
      colaNotificaciones = [];
      notifActiva = null;
      mostrarLogin();
    }

    function iniciarSesionPc() {
      var u = (document.getElementById("inp-usuario").value || "").replace(/^\\s+|\\s+$/g, "");
      var c = document.getElementById("inp-clave").value || "";
      var boxErr = document.getElementById("box-error-login");
      var btn = document.getElementById("btn-entrar");

      if (!u || !c) {
        boxErr.innerText = "Ingresa tu usuario/cédula y contraseña.";
        boxErr.className = "msg-error";
        return;
      }
      boxErr.className = "msg-error oculto";
      btn.disabled = true;
      btn.innerText = "Verificando...";

      peticionJson("POST", "/api/autenticacion/iniciar-sesion", { identificador: u, clave: c }, function (err, data) {
        btn.disabled = false;
        btn.innerText = "Iniciar Sesión y Activar en PC";
        if (err || !data || !data.usuario) {
          boxErr.innerText = err || "Credenciales incorrectas.";
          boxErr.className = "msg-error";
          return;
        }
        guardarSesionEnDisco(data.usuario);
        mostrarEstadoActivo();
        iniciarEscuchaNotificaciones();
      });
    }

    function mostrarSiguienteNotificacion() {
      if (notifActiva) return;
      if (!colaNotificaciones || colaNotificaciones.length === 0) {
        ocultarEnSegundoPlano();
        return;
      }

      notifActiva = colaNotificaciones[0];
      bloqueadoCierre = true;

      var cat = String(notifActiva.categoria_notificacion || "publicacion").toLowerCase();
      var marco = document.getElementById("vista-notif");
      var cab = document.getElementById("notif-cabecera");
      var etq = document.getElementById("notif-etiqueta");
      var btn = document.getElementById("btn-confirmar");

      marco.className = "marco";
      cab.className = "cabecera";
      etq.className = "etiqueta-top";
      btn.className = "btn-principal";
      btn.disabled = false;
      btn.innerHTML = "&#10003; Confirmar Leído";

      if (cat === "incidencia") {
        marco.className = "marco marco-incidencia";
        cab.className = "cabecera cabecera-incidencia";
        etq.className = "etiqueta-top etiqueta-incidencia";
        btn.className = "btn-principal btn-incidencia";
        etq.innerText = "INCIDENCIA OPERATIVA";
      } else if (cat === "contenido_actualizado") {
        marco.className = "marco marco-contenido";
        cab.className = "cabecera cabecera-contenido";
        etq.className = "etiqueta-top etiqueta-contenido";
        btn.className = "btn-principal btn-contenido";
        etq.innerText = "NUEVO CONTENIDO / ACTUALIZADO";
      } else {
        etq.innerText = "NUEVA PUBLICACIÓN";
      }

      document.getElementById("notif-titulo").innerText = notifActiva.titulo || "Aviso importante";
      document.getElementById("notif-autor").innerText = "Enviado por: " + (notifActiva.creado_por || "Formador");
      document.getElementById("notif-cuerpo").innerText =
        notifActiva.texto || "Tienes una nueva notificación disponible en la plataforma de formación.";

      document.getElementById("vista-login").className = "marco oculto";
      document.getElementById("vista-activo").className = "marco oculto";

      posicionarEsquinaSuperiorDerecha(405, 365);
      iniciarRefuerzoFoco();
    }

    function confirmarNotificacionActual() {
      if (!notifActiva || !sesionActual) return;
      var btn = document.getElementById("btn-confirmar");
      btn.disabled = true;
      btn.innerText = "Registrando confirmación...";

      var ruta = "/api/coordinador/notificaciones/" + encodeURIComponent(notifActiva.clave) + "/confirmar-lectura";
      var payload = {
        usuario_id: sesionActual.id,
        identificador_acceso: sesionActual.identificador_acceso,
        nombre_completo: sesionActual.nombre_completo,
        rol: sesionActual.rol,
        origen_confirmacion: "app_pc"
      };

      peticionJson("POST", ruta, payload, function (err) {
        if (err) {
          btn.disabled = false;
          btn.innerText = "Reintentar Confirmar Leído";
          return;
        }
        colaNotificaciones.shift();
        notifActiva = null;
        bloqueadoCierre = false;
        detenerRefuerzoFoco();
        mostrarSiguienteNotificacion();
      });
    }

    function consultarPendientes() {
      if (!sesionActual || notifActiva) return;
      var ruta =
        "/api/coordinador/notificaciones-pendientes?usuario_id=" +
        encodeURIComponent(String(sesionActual.id)) +
        "&identificador=" +
        encodeURIComponent(String(sesionActual.identificador_acceso || ""));

      peticionJson("GET", ruta, null, function (err, data) {
        if (err || !data || !data.notificaciones || !data.notificaciones.length) return;
        colaNotificaciones = data.notificaciones;
        mostrarSiguienteNotificacion();
      });
    }

    function iniciarEscuchaNotificaciones() {
      if (timerPolling) clearInterval(timerPolling);
      consultarPendientes();
      timerPolling = setInterval(consultarPendientes, 6000);
    }

    // Bloquear Alt+F4 y Escape mientras haya una notificación sin confirmar
    document.onkeydown = function () {
      if (!bloqueadoCierre) return true;
      var e = window.event;
      if (!e) return true;
      if (e.keyCode === 27 || (e.altKey && e.keyCode === 115)) {
        e.returnValue = false;
        return false;
      }
      return true;
    };

    window.onbeforeunload = function () {
      if (bloqueadoCierre) {
        return "Debes pulsar Confirmar Leído antes de cerrar esta notificación.";
      }
    };

    window.onload = function () {
      inicializarSistemaArchivos();
      sesionActual = cargarSesionGuardada();
      if (!sesionActual) {
        mostrarLogin();
      } else {
        // Al encender el PC con sesión guardada, arranca oculto y solo se abre cuando existan notificaciones nuevas
        ocultarEnSegundoPlano();
        iniciarEscuchaNotificaciones();
      }
    };
  </script>
</body>
</html>
`
}

export default {
  generarAppPcHta,
}
