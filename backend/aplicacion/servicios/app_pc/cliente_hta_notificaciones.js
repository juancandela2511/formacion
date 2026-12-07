// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/cliente_hta_notificaciones.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte C del script cliente `.hta`: renderizado estético de la cola
//   de anuncios, confirmación obligatoria de lectura, consulta periódica cada
//   6 segundos y arranque inicial verificando compatibilidad de versión.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/app_pc/logica_cliente_hta.js`.
// ==============================================================================

/**
 * Construye el bloque JavaScript de cola de notificaciones, confirmación
 * obligatoria y arranque del cliente local `.hta`.
 */
export function generarBloqueNotificacionesHta() {
  return `
    var modoAlertaAutomatica = false;

    function esModoAlertaAutomatica() {
      return modoAlertaAutomatica;
    }

    function detectarFlagAlerta() {
      try {
        var rutaFlag = appDir ? (appDir + "\\\\modo_alerta.flag") : "";
        if (fso && rutaFlag && fso.FileExists(rutaFlag)) {
          modoAlertaAutomatica = true;
          try { fso.DeleteFile(rutaFlag, true); } catch (eDel) {}
        }
      } catch (e) {}
    }

    function mostrarSiguienteNotificacion() {
      if (notifActiva) return;
      if (!colaNotificaciones || !colaNotificaciones.length) {
        if (esModoAlertaAutomatica()) {
          cerrarAplicacionPermitido();
        } else {
          mostrarEstadoActivo();
        }
        return;
      }
      notifActiva = colaNotificaciones[0];
      bloqueadoCierre = true;
      var cat = String(notifActiva.categoria_notificacion || "publicacion").toLowerCase();
      var cab = document.getElementById("notif-cabecera");
      var etq = document.getElementById("notif-etiqueta");
      var btn = document.getElementById("btn-confirmar");
      var cuerpo = document.getElementById("notif-cuerpo");
      var badgeCola = document.getElementById("notif-cola");

      cab.className = cat === "incidencia" ? "cabecera cabecera-incidencia" : cat === "contenido_actualizado" ? "cabecera cabecera-contenido" : "cabecera";
      btn.className = cat === "incidencia" ? "btn-principal btn-incidencia" : cat === "contenido_actualizado" ? "btn-principal btn-contenido" : "btn-principal";
      cuerpo.className = cat === "incidencia" ? "tarjeta-anuncio tarjeta-anuncio-incidencia" : cat === "contenido_actualizado" ? "tarjeta-anuncio tarjeta-anuncio-contenido" : "tarjeta-anuncio";
      etq.innerText = cat === "incidencia" ? "INCIDENCIA OPERATIVA" : cat === "contenido_actualizado" ? "NUEVO CONTENIDO" : "NUEVA PUBLICACIÓN";

      if (colaNotificaciones.length > 1) {
        badgeCola.innerText = "1 de " + colaNotificaciones.length;
        badgeCola.className = "badge-cola";
      } else {
        badgeCola.className = "badge-cola oculto";
      }

      btn.disabled = false;
      btn.innerHTML = "&#10003; Confirmar Leído";
      document.getElementById("notif-titulo").innerText = notifActiva.titulo || "Aviso importante";
      document.getElementById("notif-autor").innerText = "Enviado por: " + (notifActiva.creado_por || "Formador");
      document.getElementById("notif-fecha").innerText = formatearHoraSimple(notifActiva.fecha);
      document.getElementById("notif-area").innerText = notifActiva.audiencia_area ? ("Área: " + notifActiva.audiencia_area) : "Comunicado oficial";
      cuerpo.innerText = notifActiva.texto || "Tienes una nueva notificación disponible.";

      mostrarVista("vista-notif");
      posicionarEsquinaSuperiorDerecha(430, 445);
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

    function consultarPendientes(manual) {
      if (!sesionActual || notifActiva) return;
      var ruta = "/api/coordinador/notificaciones-pendientes?usuario_id=" + encodeURIComponent(String(sesionActual.id)) +
        "&identificador=" + encodeURIComponent(String(sesionActual.identificador_acceso || "")) +
        "&version_app=" + encodeURIComponent(APP_PC_VERSION);
      peticionJson("GET", ruta, null, function (err, data) {
        var elCon = document.getElementById("est-conexion");
        var elHora = document.getElementById("est-hora");
        if (elHora) elHora.innerText = formatearHoraSimple();
        if (err || !data) {
          if (esModoAlertaAutomatica() && !notifActiva) {
            cerrarAplicacionPermitido();
            return;
          }
          if (!notifActiva && document.getElementById("vista-activo").className.indexOf("oculto") >= 0) {
            mostrarEstadoActivo();
          }
          if (elCon) elCon.innerText = err ? String(err).slice(0, 34) : "Sin conexión con servidor";
          return;
        }
        if (data.compatibilidad && data.compatibilidad.compatible === false) {
          mostrarGuiaActualizacion(data.compatibilidad);
          return;
        }
        if (elCon) elCon.innerText = "En línea";
        if (data.notificaciones && data.notificaciones.length) {
          colaNotificaciones = data.notificaciones;
          mostrarSiguienteNotificacion();
        } else if (esModoAlertaAutomatica()) {
          cerrarAplicacionPermitido();
        } else {
          if (document.getElementById("vista-activo").className.indexOf("oculto") >= 0) {
            mostrarEstadoActivo();
          }
          if (manual && elCon) elCon.innerText = "En línea · Sin pendientes";
        }
      });
    }

    function iniciarEscuchaNotificaciones() {
      if (timerPolling) clearInterval(timerPolling);
      consultarPendientes(false);
      timerPolling = setInterval(function () { consultarPendientes(false); }, 6000);
    }

    function verificarVersionYArrancar() {
      if (sesionActual) {
        iniciarEscuchaNotificaciones();
        return;
      }
      peticionJson("GET", "/api/coordinador/app-pc/version?version_app=" + encodeURIComponent(APP_PC_VERSION), null, function (err, info) {
        if (!err && info && info.compatible === false) {
          mostrarGuiaActualizacion(info);
          return;
        }
        mostrarLogin();
      });
    }

    document.onkeydown = function () {
      if (!bloqueadoCierre || !window.event) return true;
      if (window.event.keyCode === 27 || (window.event.altKey && window.event.keyCode === 115)) {
        window.event.returnValue = false;
        return false;
      }
      return true;
    };

    window.onblur = function () {
      if (bloqueadoCierre && notifActiva) {
        setTimeout(function () {
          if (bloqueadoCierre && notifActiva) {
            try {
              window.focus();
              if (shell) shell.AppActivate("Contigo Notificaciones PC");
            } catch (e) {}
          }
        }, 50);
      }
    };

    window.onbeforeunload = function () {
      if (bloqueadoCierre) return "Debes pulsar Confirmar Leído antes de cerrar.";
    };

    window.onload = function () {
      inicializarSistemaArchivos();
      detectarFlagAlerta();
      var raw = leerTextoArchivo(sessionPath);
      try {
        var obj = raw ? JSON.parse(raw) : null;
        if (obj && obj.usuario && obj.usuario.id) {
          sesionActual = obj.usuario;
          tokenActual = obj.token || "";
        } else if (obj && obj.id && obj.identificador_acceso) {
          sesionActual = obj;
        }
      } catch (e) {}
      verificarVersionYArrancar();
    };
  `
}

export default { generarBloqueNotificacionesHta }
