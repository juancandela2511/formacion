// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/middlewares/seguridad_errores.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Proporciona las capas transversales de endurecimiento HTTP del Backend:
//   1. `cabecerasSeguridadHttp`: Aplica cabeceras defensivas contra MIME-sniffing,
//      clickjacking y fuga de metadatos del motor Express.
//   2. `crearLimitadorTasa`: Limitador ligero de peticiones por IP en memoria
//      con limpieza periódica automática (`unref()`) para mitigar abuso o fuerza bruta.
//   3. `manejadorRutaNoEncontrada` y `manejadorGlobalErrores`: Respuestas JSON
//      uniformes ante rutas inexistentes o excepciones no controladas.
//
// ¿Con qué otros archivos se conecta?
//   - Es utilizado por:
//     * `backend/aplicacion/principal.js`
//     * `backend/aplicacion/rutas/rutas_autenticacion.js`
// ==============================================================================

// [BLOQUE 1 - CABECERAS DE SEGURIDAD HTTP]:
// Establece cabeceras de protección estándar y oculta la firma `X-Powered-By`.
export function cabecerasSeguridadHttp(_req, res, next) {
  res.removeHeader('X-Powered-By')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('X-XSS-Protection', '0')
  next()
}

// [BLOQUE 2 - LIMITADOR DE TASA EN MEMORIA POR IP]:
// Controla la cantidad máxima de solicitudes permitidas dentro de una ventana temporal.
function obtenerIpCliente(req) {
  const reenviada = req.headers?.['x-forwarded-for']
  if (typeof reenviada === 'string' && reenviada.length > 0) {
    return reenviada.split(',')[0].trim()
  }
  return req.ip || req.socket?.remoteAddress || 'ip_desconocida'
}

export function crearLimitadorTasa({
  ventanaMs = 60_000,
  maxPeticiones = 600,
  mensaje = 'Demasiadas solicitudes desde esta dirección IP. Intenta nuevamente en unos segundos.',
} = {}) {
  const registroPorIp = new Map()
  const duracionVentana = Math.max(1000, Number(ventanaMs) || 60_000)
  const limiteMaximo = Math.max(1, Number(maxPeticiones) || 600)

  const temporizadorLimpieza = setInterval(() => {
    const ahora = Date.now()
    for (const [claveIp, entrada] of registroPorIp.entries()) {
      if (ahora >= entrada.reinicioEn) {
        registroPorIp.delete(claveIp)
      }
    }
  }, duracionVentana)

  if (typeof temporizadorLimpieza.unref === 'function') {
    temporizadorLimpieza.unref()
  }

  return (req, res, next) => {
    const ahora = Date.now()
    const ip = obtenerIpCliente(req)
    let entrada = registroPorIp.get(ip)

    if (!entrada || ahora >= entrada.reinicioEn) {
      entrada = { conteo: 0, reinicioEn: ahora + duracionVentana }
      registroPorIp.set(ip, entrada)
    }

    entrada.conteo += 1
    const restantes = Math.max(0, limiteMaximo - entrada.conteo)
    res.setHeader('X-RateLimit-Limit', String(limiteMaximo))
    res.setHeader('X-RateLimit-Remaining', String(restantes))

    if (entrada.conteo > limiteMaximo) {
      const segundosEspera = Math.max(1, Math.ceil((entrada.reinicioEn - ahora) / 1000))
      res.setHeader('Retry-After', String(segundosEspera))
      return res.status(429).json({ detail: mensaje })
    }

    return next()
  }
}

// [BLOQUE 3 - MANEJADORES DE RUTAS INEXISTENTES Y ERRORES GLOBALES]:
// Estandarizan la estructura JSON `{ detail, codigo_estado, timestamp }`.
export function manejadorRutaNoEncontrada(req, res) {
  res.status(404).json({
    detail: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    codigo_estado: 404,
    timestamp: new Date().toISOString(),
  })
}

export function manejadorGlobalErrores(err, _req, res, _next) {
  const codigoEstado =
    Number.isInteger(err?.status) && err.status >= 400 && err.status < 600
      ? err.status
      : Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
        ? err.statusCode
        : 500

  const detalle =
    codigoEstado === 413
      ? 'El archivo o contenido enviado supera el límite máximo permitido (25 MB).'
      : err?.message || 'Error interno inesperado en el servidor.'

  if (codigoEstado >= 500) {
    console.error('[ERROR GLOBAL BACKEND]:', err)
  }

  res.status(codigoEstado).json({
    detail: detalle,
    codigo_estado: codigoEstado,
    timestamp: new Date().toISOString(),
  })
}

// [BLOQUE 4 - EXPORTACIÓN POR DEFECTO]:
export default {
  cabecerasSeguridadHttp,
  crearLimitadorTasa,
  manejadorRutaNoEncontrada,
  manejadorGlobalErrores,
}
