// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/cliente_hta_ui.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte B del script cliente `.hta`: manejo de vistas visibles
//   (sin encoger nunca a un punto 1x1), posicionamiento de ventana, inicio de
//   sesión local y pantalla de actualización cuando la versión es incompatible.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/app_pc/logica_cliente_hta.js`.
// ==============================================================================

/**
 * Construye el bloque JavaScript de vistas, ventanas, autenticación y guía de
 * actualización para la App PC local de notificaciones.
 */
export function generarBloqueUiHta() {
  return `
    function mostrarVista(idVista) {
      var vistas = ["vista-login", "vista-activo", "vista-notif", "vista-actualizar"];
      for (var i = 0; i < vistas.length; i++) {
        var el = document.getElementById(vistas[i]);
        if (el) el.className = vistas[i] === idVista ? "marco" : "marco oculto";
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

    function posicionarEsquinaSuperiorDerecha(ancho, alto, fijarTopMost) {
      try {
        window.resizeTo(ancho, alto);
        window.moveTo(Math.max(12, screen.availWidth - ancho - 18), 18);
        window.focus();
        if (shell) { try { shell.AppActivate("Contigo Notificaciones PC"); } catch (eAct) {} }
        if (fijarTopMost !== false && typeof fijarVentanaSiempreEncima === "function") {
          fijarVentanaSiempreEncima();
        }
      } catch (e) {}
    }

    function formatearHoraSimple(iso) {
      try {
        var d = iso ? new Date(iso) : new Date();
        if (isNaN(d.getTime())) return "Reciente";
        var hh = ("0" + d.getHours()).slice(-2);
        var mm = ("0" + d.getMinutes()).slice(-2);
        var dd = ("0" + d.getDate()).slice(-2);
        var mo = ("0" + (d.getMonth() + 1)).slice(-2);
        return dd + "/" + mo + " · " + hh + ":" + mm;
      } catch (e) { return "Reciente"; }
    }

    function detenerRefuerzoFoco() {
      if (timerFoco) { clearInterval(timerFoco); timerFoco = null; }
    }

    function iniciarRefuerzoFoco() {
      detenerRefuerzoFoco();
      timerFoco = setInterval(function () {
        if (bloqueadoCierre && notifActiva) {
          try { window.focus(); } catch (e) {}
        }
      }, 2500);
    }

    function cerrarAplicacionPermitido() {
      if (bloqueadoCierre && notifActiva) return;
      if (sesionActual && typeof instalarYArrancarGuardianVbs === "function") {
        instalarYArrancarGuardianVbs();
      }
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      window.close();
    }

    function alternarConfigServidor() {
      var bloque = document.getElementById("bloque-servidor");
      var inp = document.getElementById("inp-servidor");
      if (!bloque) return;
      if (bloque.className.indexOf("oculto") >= 0) {
        bloque.className = "";
        if (inp) inp.value = serverUrl;
      } else {
        bloque.className = "oculto";
      }
    }

    function mostrarLogin() {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      document.getElementById("badge-ver-login").innerText = "v" + APP_PC_VERSION;
      var inpSrv = document.getElementById("inp-servidor");
      if (inpSrv) inpSrv.value = serverUrl;
      mostrarVista("vista-login");
      posicionarCentro(440, 460);
      try { document.getElementById("inp-usuario").focus(); } catch (e) {}
    }

    function mostrarEstadoActivo() {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      document.getElementById("badge-ver-activo").innerText = "v" + APP_PC_VERSION;
      document.getElementById("txt-nombre-activo").innerText = "Hola, " + (sesionActual.nombre_completo || sesionActual.identificador_acceso);
      document.getElementById("est-usuario").innerText = sesionActual.identificador_acceso || "-";
      document.getElementById("est-hora").innerText = formatearHoraSimple();
      mostrarVista("vista-activo");
      posicionarCentro(440, 410);
    }

    function mostrarGuiaActualizacion(info) {
      bloqueadoCierre = false;
      detenerRefuerzoFoco();
      if (timerPolling) { clearInterval(timerPolling); timerPolling = null; }
      urlDescargaActualizacion = (info && info.url_descarga) ? info.url_descarga : (serverUrl + "/api/coordinador/descargar-app-pc");
      urlWebPlataforma = (info && info.url_web) ? info.url_web : serverUrl;
      var verTxt = "App v" + APP_PC_VERSION + " → Web v" + ((info && info.version_web) ? info.version_web : "nueva");
      document.getElementById("upd-versiones").innerText = verTxt;
      document.getElementById("upd-mensaje").innerText = (info && info.mensaje) ? info.mensaje : "Actualiza tu App PC para mantener compatibilidad con la plataforma web.";
      var ul = document.getElementById("upd-pasos");
      ul.innerHTML = "";
      var pasos = (info && info.pasos_actualizacion && info.pasos_actualizacion.length) ? info.pasos_actualizacion : [
        "1. Haz clic en Descargar nueva versión ahora.",
        "2. Ejecuta el archivo descargado para reemplazar esta versión automáticamente."
      ];
      for (var i = 0; i < pasos.length; i++) {
        var li = document.createElement("li");
        li.innerText = pasos[i];
        ul.appendChild(li);
      }
      mostrarVista("vista-actualizar");
      posicionarCentro(460, 470);
    }

    function abrirDescargaActualizacion() { abrirUrlEnNavegador(urlDescargaActualizacion); }
    function abrirPlataformaWeb() { abrirUrlEnNavegador(urlWebPlataforma); }

    function cambiarCuentaGuardada() {
      try { if (fso && fso.FileExists(sessionPath)) fso.DeleteFile(sessionPath, true); } catch (e) {}
      sesionActual = null; tokenActual = ""; colaNotificaciones = []; notifActiva = null;
      if (timerPolling) { clearInterval(timerPolling); timerPolling = null; }
      mostrarLogin();
    }

    function iniciarSesionPc() {
      var u = (document.getElementById("inp-usuario").value || "").replace(/^\\s+|\\s+$/g, "");
      var c = document.getElementById("inp-clave").value || "";
      var inpSrv = document.getElementById("inp-servidor");
      if (inpSrv && inpSrv.value) {
        var candidata = inpSrv.value.replace(/\\s+/g, "").replace(/\\/+$/, "");
        if (/^https?:\\/\\//i.test(candidata)) {
          serverUrl = candidata;
          guardarTextoArchivo(serverPath, serverUrl);
        }
      }
      var boxErr = document.getElementById("box-error-login"), btn = document.getElementById("btn-entrar");
      if (!u || !c) {
        boxErr.innerText = "Ingresa tu usuario/cédula y contraseña.";
        boxErr.className = "msg-error";
        return;
      }
      boxErr.className = "msg-error oculto";
      btn.disabled = true;
      btn.innerText = "Verificando credenciales...";
      peticionJson("POST", "/api/autenticacion/iniciar-sesion", { identificador: u, clave: c }, function (err, data) {
        btn.disabled = false;
        btn.innerText = "Iniciar Sesión y Activar en PC";
        if (err || !data || !data.usuario) {
          boxErr.innerText = err || "Credenciales incorrectas.";
          boxErr.className = "msg-error";
          return;
        }
        sesionActual = data.usuario;
        tokenActual = data.token || data.token_simulado || "";
        guardarTextoArchivo(sessionPath, JSON.stringify({ usuario: sesionActual, token: tokenActual }));
        if (typeof instalarYArrancarGuardianVbs === "function") {
          instalarYArrancarGuardianVbs();
        }
        mostrarEstadoActivo();
        iniciarEscuchaNotificaciones();
      });
    }
  `
}

export default { generarBloqueUiHta }
