// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/estilos_vista_hta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Provee las hojas de estilo CSS embebidas y las 3 vistas HTML (Inicio de
//   sesión, Confirmación activa y Alerta fija en esquina superior derecha)
//   para la aplicación ultraligera de escritorio Windows `.hta`.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

// [BLOQUE 1 - ESTILOS CSS CORPORATIVOS PARA VENTANA HTA]:
export const ESTILOS_APP_PC_HTA = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      font-family: "Segoe UI", Tahoma, Arial, sans-serif;
      background: #ffffff; color: #0f172a;
    }
    .oculto { display: none !important; }
    .marco { width: 100%; height: 100%; border: 2px solid #282d8c; background: #ffffff; overflow: hidden; position: relative; }
    .marco-incidencia { border-color: #be123c; }
    .marco-contenido  { border-color: #047857; }
    .cabecera { background: #282d8c; color: #ffffff; padding: 16px 20px 14px; }
    .cabecera-incidencia { background: #be123c; }
    .cabecera-contenido  { background: #047857; }
    .etiqueta-top {
      display: inline-block; font-size: 10px; font-weight: 700; letter-spacing: 0.6px;
      text-transform: uppercase; padding: 3px 9px; border-radius: 10px;
      background: #dbeafe; color: #1e3a8a; margin-bottom: 7px;
    }
    .etiqueta-incidencia { background: #ffe4e6; color: #9f1239; }
    .etiqueta-contenido  { background: #d1fae5; color: #065f46; }
    .titulo-cab { font-size: 17px; font-weight: 700; line-height: 1.25; color: #ffffff; }
    .sub-cab { font-size: 11px; color: #e0e7ff; margin-top: 4px; line-height: 1.35; }
    .cuerpo-form { padding: 18px 20px; }
    .campo-label { display: block; font-size: 11.5px; font-weight: 700; color: #334155; margin-bottom: 5px; }
    .campo-input {
      width: 100%; height: 36px; padding: 6px 10px; font-size: 13px;
      border: 1.5px solid #cbd5e1; border-radius: 8px; margin-bottom: 12px; color: #0f172a; outline: none;
    }
    .campo-input:focus { border-color: #282d8c; }
    .msg-error {
      background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c;
      font-size: 11.5px; font-weight: 600; padding: 8px 10px; border-radius: 8px; margin-bottom: 12px;
    }
    .msg-ok {
      background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46;
      font-size: 12px; font-weight: 600; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; line-height: 1.4;
    }
    .btn-principal {
      width: 100%; height: 39px; border: none; border-radius: 20px; background: #282d8c;
      color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer;
    }
    .btn-principal:hover { background: #1e2270; }
    .btn-principal:disabled { opacity: 0.6; cursor: default; }
    .btn-incidencia { background: #be123c; }
    .btn-incidencia:hover { background: #9f1239; }
    .btn-contenido  { background: #047857; }
    .btn-contenido:hover { background: #065f46; }
    .btn-secundario {
      width: 100%; height: 30px; margin-top: 8px; border: none; background: transparent;
      color: #64748b; font-size: 11.5px; font-weight: 600; cursor: pointer;
    }
    .cuerpo-notif {
      padding: 14px 18px; height: 155px; overflow-y: auto; font-size: 13px;
      line-height: 1.48; color: #1e293b; white-space: pre-wrap; word-wrap: break-word;
    }
    .pie-notif { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 11px 18px 14px; }
    .aviso-fijo { font-size: 10.5px; color: #64748b; margin-bottom: 8px; }
`

// [BLOQUE 2 - MARCADORES HTML DE LAS 3 VISTAS DE ESCRITORIO]:
export const CUERPO_HTML_APP_PC_HTA = `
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
      <button id="btn-entrar" class="btn-principal" type="button" onclick="iniciarSesionPc()">Iniciar Sesión y Activar en PC</button>
      <button class="btn-secundario" type="button" onclick="cerrarAplicacionPermitido()">Cancelar</button>
    </div>
  </div>

  <div id="vista-activo" class="marco oculto">
    <div class="cabecera cabecera-contenido">
      <span class="etiqueta-top etiqueta-contenido">Sesión Guardada · Autoarranque Activo</span>
      <div id="txt-nombre-activo" class="titulo-cab">Sesión activa</div>
      <div class="sub-cab">La app seguirá escuchando en segundo plano incluso al reiniciar el computador.</div>
    </div>
    <div class="cuerpo-form">
      <div class="msg-ok">Todo listo. Puedes ocultar esta ventana: apenas llegue una nueva publicación o incidencia aparecerá arriba a la derecha.</div>
      <button class="btn-principal btn-contenido" type="button" onclick="ocultarEnSegundoPlano()">Entendido, dejar en segundo plano</button>
      <button class="btn-secundario" type="button" onclick="cambiarCuentaGuardada()">Cambiar de cuenta</button>
    </div>
  </div>

  <div id="vista-notif" class="marco oculto">
    <div id="notif-cabecera" class="cabecera">
      <span id="notif-etiqueta" class="etiqueta-top">PUBLICACIÓN NUEVA</span>
      <div id="notif-titulo" class="titulo-cab">Comunicado</div>
      <div id="notif-autor" class="sub-cab">Enviado por Formador</div>
    </div>
    <div id="notif-cuerpo" class="cuerpo-notif"></div>
    <div class="pie-notif">
      <div class="aviso-fijo">Esta alerta no se cerrará hasta que confirmes que la leíste.</div>
      <button id="btn-confirmar" class="btn-principal" type="button" onclick="confirmarNotificacionActual()">&#10003; Confirmar Leído</button>
    </div>
  </div>
`
