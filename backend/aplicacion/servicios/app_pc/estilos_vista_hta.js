// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/estilos_vista_hta.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define la hoja de estilos moderna (100% compatible con MSHTA IE=9 para que
//   Windows respete BORDER="none" y CAPTION="no" sin botones de cerrar ni
//   minimizar) y las 4 vistas HTML de la App PC local de notificaciones.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

// [BLOQUE 1 - ESTILOS CSS CORPORATIVOS COMPATIBLES CON MSHTA IE=9]:
export const ESTILOS_APP_PC_HTA = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: "Segoe UI", Tahoma, Arial, sans-serif;
    background: #ffffff; color: #0f172a;
  }
  .oculto { display: none !important; }
  .marco {
    width: 100%; height: 100%; background: #ffffff;
    border: 2px solid #1e2478; position: relative; overflow: hidden;
  }
  .cabecera {
    background: #282d8c; color: #ffffff; padding: 16px 20px 15px; position: relative;
  }
  .cabecera-incidencia { background: #be123c; }
  .cabecera-contenido  { background: #047857; }
  .cabecera-actualizar { background: #b45309; }
  .fila-badges { width: 100%; overflow: hidden; margin-bottom: 8px; }
  .etiqueta-top {
    float: left; font-size: 10px; font-weight: 700; letter-spacing: 0.6px;
    text-transform: uppercase; padding: 4px 10px; border-radius: 12px;
    background: rgba(255, 255, 255, 0.22); color: #ffffff;
  }
  .badge-cola {
    float: right; font-size: 10px; font-weight: 700; padding: 3px 9px;
    border-radius: 12px; background: rgba(15, 23, 42, 0.32); color: #ffffff;
  }
  .titulo-cab { clear: both; font-size: 18px; font-weight: 700; line-height: 1.25; color: #ffffff; }
  .sub-cab { font-size: 11.5px; color: #e0e7ff; margin-top: 4px; line-height: 1.4; }
  .cuerpo-panel { padding: 16px 20px; overflow-y: auto; background: #ffffff; }
  .cuerpo-con-pie { padding: 14px 20px 88px; background: #ffffff; }
  .campo-label { display: block; font-size: 11.5px; font-weight: 700; color: #334155; margin-bottom: 5px; }
  .campo-input {
    width: 100%; height: 36px; padding: 6px 11px; font-size: 13px;
    border: 1.5px solid #cbd5e1; border-radius: 10px; margin-bottom: 11px;
    color: #0f172a; background: #f8fafc; outline: none;
  }
  .campo-input:focus { border-color: #282d8c; background: #ffffff; }
  .msg-error {
    background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c;
    font-size: 11.5px; font-weight: 600; padding: 8px 11px; border-radius: 10px; margin-bottom: 10px;
  }
  .msg-ok {
    background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46;
    font-size: 12px; font-weight: 600; padding: 10px 12px; border-radius: 10px;
    margin-bottom: 12px; line-height: 1.42;
  }
  .tarjeta-estado {
    background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;
    padding: 10px 13px; margin-bottom: 12px; font-size: 12px; color: #334155;
  }
  .fila-dato { width: 100%; overflow: hidden; padding: 4px 0; border-bottom: 1px solid #e2e8f0; }
  .fila-dato-ultima { border-bottom: none; }
  .etq-dato { float: left; color: #64748b; font-weight: 600; }
  .val-dato { float: right; color: #0f172a; font-weight: 700; }
  .punto-vivo {
    display: inline-block; width: 8px; height: 8px; border-radius: 4px;
    background: #34d399; margin-right: 6px; vertical-align: middle;
  }
  .meta-anuncio {
    width: 100%; overflow: hidden; font-size: 11px; color: #64748b; margin-bottom: 9px;
  }
  .meta-izq { float: left; font-weight: 600; }
  .meta-der { float: right; font-weight: 600; }
  .tarjeta-anuncio {
    clear: both; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #282d8c;
    border-radius: 12px; padding: 13px 15px; height: 175px; overflow-y: auto;
    font-size: 13px; line-height: 1.52; color: #1e293b; white-space: pre-wrap; word-wrap: break-word;
  }
  .tarjeta-anuncio-incidencia { border-left-color: #be123c; background: #fff1f2; }
  .tarjeta-anuncio-contenido  { border-left-color: #047857; background: #f0fdfa; }
  .pie-acciones {
    position: absolute; left: 0; right: 0; bottom: 0;
    background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 11px 20px 14px;
  }
  .aviso-fijo { font-size: 11px; color: #64748b; margin-bottom: 8px; text-align: center; }
  .btn-principal {
    width: 100%; height: 40px; border: none; border-radius: 20px; background: #282d8c;
    color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer;
  }
  .btn-principal:hover { background: #1e2270; }
  .btn-principal:disabled { opacity: 0.55; cursor: default; }
  .btn-incidencia { background: #be123c; }
  .btn-incidencia:hover { background: #9f1239; }
  .btn-contenido  { background: #047857; }
  .btn-contenido:hover { background: #065f46; }
  .btn-actualizar { background: #b45309; }
  .btn-actualizar:hover { background: #92400e; }
  .fila-botones { width: 100%; overflow: hidden; margin-top: 9px; }
  .btn-secundario {
    float: left; width: 48.5%; height: 34px; border: 1px solid #cbd5e1; border-radius: 17px;
    background: #ffffff; color: #334155; font-size: 11.5px; font-weight: 700; cursor: pointer;
  }
  .btn-secundario-der { float: right; }
  .btn-secundario:hover { background: #f1f5f9; }
  .lista-pasos { list-style: none; margin: 4px 0 12px; }
  .lista-pasos li {
    background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px;
    padding: 7px 10px; margin-bottom: 6px; font-size: 11.5px; color: #78350f; line-height: 1.38;
  }
`

// [BLOQUE 2 - MARCADORES HTML DE LAS 4 VISTAS DE ESCRITORIO]:
export const CUERPO_HTML_APP_PC_HTA = `
  <div id="vista-login" class="marco oculto">
    <div class="cabecera">
      <div class="fila-badges">
        <span class="etiqueta-top">Contigo Call Center · App PC</span>
        <span id="badge-ver-login" class="badge-cola">v1.0</span>
      </div>
      <div class="titulo-cab">Activar Notificaciones en Escritorio</div>
      <div class="sub-cab">Inicia sesión una sola vez para recibir anuncios e incidencias al instante.</div>
    </div>
    <div class="cuerpo-panel">
      <label class="campo-label" for="inp-usuario">Correo corporativo, usuario o cédula</label>
      <input id="inp-usuario" class="campo-input" type="text" placeholder="Ej: practicante o correo@ontime.es" />
      <label class="campo-label" for="inp-clave">Contraseña</label>
      <input id="inp-clave" class="campo-input" type="password" placeholder="Tu contraseña" onkeydown="if(event.keyCode===13){iniciarSesionPc();}" />
      <div id="bloque-servidor" class="oculto">
        <label class="campo-label" for="inp-servidor">URL del servidor web</label>
        <input id="inp-servidor" class="campo-input" type="text" placeholder="http://localhost:8000" />
      </div>
      <div id="box-error-login" class="msg-error oculto"></div>
      <button id="btn-entrar" class="btn-principal" type="button" onclick="iniciarSesionPc()">Iniciar Sesión y Activar en PC</button>
      <div class="fila-botones">
        <button class="btn-secundario" type="button" onclick="alternarConfigServidor()">URL servidor</button>
        <button class="btn-secundario btn-secundario-der" type="button" onclick="cerrarAplicacionPermitido()">Cancelar</button>
      </div>
    </div>
  </div>

  <div id="vista-activo" class="marco oculto">
    <div class="cabecera cabecera-contenido">
      <div class="fila-badges">
        <span class="etiqueta-top"><span class="punto-vivo"></span>Conectado · Tiempo real</span>
        <span id="badge-ver-activo" class="badge-cola">v1.0</span>
      </div>
      <div id="txt-nombre-activo" class="titulo-cab">Sesión activa</div>
      <div class="sub-cab">El servicio vigila en segundo plano y abre los anuncios automáticamente.</div>
    </div>
    <div class="cuerpo-panel">
      <div class="tarjeta-estado">
        <div class="fila-dato"><span class="etq-dato">Usuario</span><span id="est-usuario" class="val-dato">-</span></div>
        <div class="fila-dato"><span class="etq-dato">Estado de conexión</span><span id="est-conexion" class="val-dato">En línea</span></div>
        <div class="fila-dato fila-dato-ultima"><span class="etq-dato">Última revisión</span><span id="est-hora" class="val-dato">Ahora</span></div>
      </div>
      <div class="msg-ok">Aunque cierres esta ventana, el servicio seguirá ejecutándose en segundo plano y bloqueará cualquier anuncio nuevo en pantalla hasta confirmar lectura.</div>
      <button class="btn-principal btn-contenido" type="button" onclick="consultarPendientes(true)">Buscar anuncios ahora</button>
      <div class="fila-botones">
        <button class="btn-secundario" type="button" onclick="cambiarCuentaGuardada()">Cambiar cuenta</button>
        <button class="btn-secundario btn-secundario-der" type="button" onclick="cerrarAplicacionPermitido()">Cerrar a segundo plano</button>
      </div>
    </div>
  </div>

  <div id="vista-notif" class="marco oculto">
    <div id="notif-cabecera" class="cabecera">
      <div class="fila-badges">
        <span id="notif-etiqueta" class="etiqueta-top">NUEVA PUBLICACIÓN</span>
        <span id="notif-cola" class="badge-cola oculto">1 de 1</span>
      </div>
      <div id="notif-titulo" class="titulo-cab">Comunicado</div>
      <div id="notif-autor" class="sub-cab">Enviado por Formador</div>
    </div>
    <div class="cuerpo-con-pie">
      <div class="meta-anuncio">
        <span id="notif-fecha" class="meta-izq">Recién publicado</span>
        <span id="notif-area" class="meta-der">Anuncio oficial</span>
      </div>
      <div id="notif-cuerpo" class="tarjeta-anuncio"></div>
    </div>
    <div class="pie-acciones">
      <div class="aviso-fijo">Confirma la lectura para registrar tu trazabilidad y cerrar este anuncio.</div>
      <button id="btn-confirmar" class="btn-principal" type="button" onclick="confirmarNotificacionActual()">&#10003; Confirmar Leído</button>
    </div>
  </div>

  <div id="vista-actualizar" class="marco oculto">
    <div class="cabecera cabecera-actualizar">
      <div class="fila-badges">
        <span class="etiqueta-top">Actualización Requerida</span>
        <span id="upd-versiones" class="badge-cola">v1.0</span>
      </div>
      <div class="titulo-cab">Versión incompatible con la App Web</div>
      <div id="upd-mensaje" class="sub-cab">Debes actualizar esta aplicación para seguir recibiendo anuncios.</div>
    </div>
    <div class="cuerpo-panel">
      <ul id="upd-pasos" class="lista-pasos"></ul>
      <button class="btn-principal btn-actualizar" type="button" onclick="abrirDescargaActualizacion()">Descargar nueva versión ahora</button>
      <div class="fila-botones">
        <button class="btn-secundario" type="button" onclick="abrirPlataformaWeb()">Abrir plataforma web</button>
        <button class="btn-secundario btn-secundario-der" type="button" onclick="verificarVersionYArrancar()">Reintentar</button>
      </div>
    </div>
  </div>
`
