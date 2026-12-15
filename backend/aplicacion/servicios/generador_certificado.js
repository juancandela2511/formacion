// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/generador_certificado.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Constancia de Capacitación e Inducción de Ingreso (imprimible y
//   descargable en PDF) mostrando ÚNICAMENTE los temas cursados por el aprendiz
//   y la firma cargada del Formador responsable.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../rutas/rutas_progreso.js`.
// ==============================================================================

import crypto from 'node:crypto'

function escaparHtml(txt) {
  return String(txt || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function generarCodigoVerificacion(usuarioId, fechaIso) {
  return crypto
    .createHash('sha256')
    .update(`CONTIGO-IND-${usuarioId}-${fechaIso.slice(0, 10)}`)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase()
}

export function generarCertificadoHtml({
  usuario,
  temasCursados = [],
  firmaFormadorBase64 = '',
  nombreFormadorFirma = 'Formador de Capacitación',
}) {
  const fechaIso = new Date().toISOString()
  const fechaLegible = new Date().toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
  const codigo = generarCodigoVerificacion(usuario.id, fechaIso)
  const nombre = escaparHtml(usuario.nombre_completo || usuario.identificador_acceso)
  const identificacion = escaparHtml(usuario.identificador_acceso || '')
  const nombreFormador = escaparHtml(nombreFormadorFirma || 'Formador de Capacitación')

  const listaTemas = Array.isArray(temasCursados)
    ? temasCursados.map((t) => String(t || '').trim()).filter(Boolean)
    : []

  const bloqueTemasHtml =
    listaTemas.length > 0
      ? `<div class="temas-box">
          <div class="temas-titulo">Temas cursados durante la capacitación e inducción</div>
          <ul class="temas-lista">
            ${listaTemas.map((t) => `<li>${escaparHtml(t)}</li>`).join('')}
          </ul>
        </div>`
      : `<div class="temas-box">
          <div class="temas-titulo">Proceso completado</div>
          <p class="temas-vacio">Capacitación e inducción operativa previa al ingreso a la empresa.</p>
        </div>`

  const firmaLimpia = String(firmaFormadorBase64 || '').trim()
  const esFirmaValida = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(firmaLimpia)
  const bloqueFirmaHtml = esFirmaValida
    ? `<img src="${firmaLimpia.replace(/\s+/g, '')}" alt="Firma del Formador" class="firma-img" />`
    : `<div class="firma-linea"></div>`

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Constancia de Capacitación e Inducción — ${nombre}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; background: #e2e8f0; padding: 28px; color: #0f172a; }
    .acciones { max-width: 920px; margin: 0 auto 16px; text-align: right; }
    .btn { background: #26287A; color: #fff; border: none; border-radius: 999px; padding: 10px 22px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .hoja { max-width: 920px; margin: 0 auto; background: #ffffff; border: 10px solid #26287A; border-radius: 18px; padding: 44px 52px; box-shadow: 0 20px 45px rgba(15,23,42,0.16); }
    .borde-int { border: 2px solid #cbd5e1; border-radius: 12px; padding: 36px 42px; text-align: center; }
    .marca { font-size: 12px; font-weight: 800; letter-spacing: 2.5px; text-transform: uppercase; color: #047857; }
    .titulo { margin-top: 10px; font-size: 30px; font-weight: 900; color: #26287A; letter-spacing: 0.4px; }
    .sub { margin-top: 12px; font-size: 14px; color: #475569; }
    .nombre { margin: 16px 0 6px; font-size: 30px; font-weight: 800; color: #0f172a; border-bottom: 2px solid #e2e8f0; display: inline-block; padding-bottom: 6px; }
    .doc { font-size: 13px; color: #64748b; margin-bottom: 18px; }
    .texto { max-width: 680px; margin: 0 auto; font-size: 15px; line-height: 1.6; color: #334155; }
    .temas-box { max-width: 680px; margin: 22px auto 0; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px 22px; text-align: left; }
    .temas-titulo { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #26287A; margin-bottom: 10px; }
    .temas-lista { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; }
    .temas-lista li { background: #eef2ff; color: #1e2270; border: 1px solid #c7d2fe; border-radius: 999px; padding: 5px 14px; font-size: 12px; font-weight: 700; }
    .temas-vacio { font-size: 13px; color: #475569; }
    .firmas { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; padding-top: 18px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569; gap: 24px; }
    .firma-col { text-align: center; min-width: 240px; }
    .firma-img { max-height: 70px; max-width: 220px; object-fit: contain; display: block; margin: 0 auto 6px; }
    .firma-linea { width: 200px; height: 1px; background: #94a3b8; margin: 36px auto 8px; }
    .codigo { margin-top: 18px; font-size: 11px; color: #94a3b8; font-family: monospace; }
    @media print { body { background: #fff; padding: 0; } .acciones { display: none; } .hoja { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="acciones">
    <button class="btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </div>
  <div class="hoja">
    <div class="borde-int">
      <div class="marca">Contigo Call Center · Capacitación e Inducción de Ingreso</div>
      <div class="titulo">CONSTANCIA DE CAPACITACIÓN E INDUCCIÓN</div>
      <div class="sub">Se hace constar que:</div>
      <div class="nombre">${nombre}</div>
      <div class="doc">Identificación: ${identificacion}</div>
      <p class="texto">
        Culminó satisfactoriamente el proceso de <strong>capacitación e inducción previa al ingreso a la empresa</strong>, cursando los siguientes contenidos:
      </p>
      ${bloqueTemasHtml}
      <div class="firmas">
        <div class="firma-col">
          ${bloqueFirmaHtml}
          <strong>${nombreFormador}</strong><br/>
          Formador de Capacitación e Inducción
        </div>
        <div class="firma-col">
          <strong>Fecha de emisión</strong><br/>
          ${fechaLegible}
        </div>
      </div>
      <div class="codigo">Código de verificación: ${codigo}</div>
    </div>
  </div>
</body>
</html>`
}

export default { generarCertificadoHtml }
