// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/utilidades_video_capsula.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Proporciona constantes HD (1280×720), unificación de guiones para video
//   corto continuo, envoltorio tipográfico para Canvas 2D y detección automática
//   del motivo visual de cada escena (`planeta_conexiones`, `seguridad_alerta`,
//   `atencion_comunicacion`, `proceso_datos` o `general`).
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `./dibujo_ilustraciones_canvas.ts`,
//     `./dibujo_escenas_canvas.ts` y `../ReproductorVideoCapsula.vue`.
// ==============================================================================

import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  TipoAnimacionEscena,
  TipoVisualTema,
} from '../../tipos/modelos'

// [BLOQUE 1 - CONSTANTES Y NORMALIZACIÓN DE TEXTO]:
export const ANCHO_VIDEO = 1280
export const ALTO_VIDEO = 720

export function limpiarAbreviaturasHora(texto: string): string {
  return String(texto || '')
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\s+/g, ' ')
    .trim()
}

export function formatearTiempoSegundos(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

export function unificarEscenasParaFormato(
  base: EscenaVideoCapsula[],
  formato: FormatoSalidaContenido,
  tituloFallback: string,
): EscenaVideoCapsula[] {
  if (base.length === 0) return []
  if (formato !== 'video' || base.length === 1) return base

  const vistas = new Set<string>()
  const narraciones: string[] = []
  const puntos: string[] = []
  let ejemplo = ''
  let visual: TipoVisualTema | undefined
  let etiquetaA = ''
  let etiquetaB = ''

  for (const esc of base) {
    const nar = limpiarAbreviaturasHora(esc.narracion || '')
    if (nar && !vistas.has(nar.toLowerCase())) {
      vistas.add(nar.toLowerCase())
      narraciones.push(/[.!?]$/.test(nar) ? nar : `${nar}.`)
    }
    for (const p of esc.puntos_clave || []) {
      const limpio = limpiarAbreviaturasHora(p)
      if (limpio && !puntos.some((e) => e.toLowerCase() === limpio.toLowerCase()) && puntos.length < 4) {
        puntos.push(limpio)
      }
    }
    if (!ejemplo && esc.ejemplo_simple) ejemplo = limpiarAbreviaturasHora(esc.ejemplo_simple)
    if (!visual && esc.visual_tema && esc.visual_tema !== 'general') {
      visual = esc.visual_tema
      etiquetaA = esc.etiqueta_a || ''
      etiquetaB = esc.etiqueta_b || ''
    }
  }

  const narracionCompleta = narraciones.join(' ')
  const palabras = narracionCompleta.split(/\s+/).filter(Boolean).length
  const duracionCalculada = Math.max(14, Math.min(38, Math.ceil(palabras / 2.25) + 3))

  return [
    {
      numero: 1,
      titulo: limpiarAbreviaturasHora(tituloFallback || base[0].titulo || 'Resumen Clave'),
      narracion: narracionCompleta,
      puntos_clave: puntos.slice(0, 3),
      ejemplo_simple: ejemplo || undefined,
      duracion_segundos: duracionCalculada,
      tipo_animacion: 'intro_personaje',
      visual_tema: visual || base[0].visual_tema || 'general',
      etiqueta_a: etiquetaA || base[0].etiqueta_a,
      etiqueta_b: etiquetaB || base[0].etiqueta_b,
    },
  ]
}

// [BLOQUE 2 - PRIMIGÉNEOS DE CANVAS Y SUBTÍTULOS]:
export function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  return 1 - Math.pow(1 - t, 3)
}

export function easeOutBack(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  const c1 = 1.5
  return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

export function dibujarRectRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radio = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radio, y)
  ctx.arcTo(x + w, y, x + w, y + h, radio)
  ctx.arcTo(x + w, y + h, x, y + h, radio)
  ctx.arcTo(x, y + h, x, y, radio)
  ctx.arcTo(x, y, x + w, y, radio)
  ctx.closePath()
}

export function envolverTextoCanvas(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxAncho: number,
  maxLineas = 3,
): string[] {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return []
  const lineas: string[] = []
  let lineaActual = palabras[0]

  for (let i = 1; i < palabras.length; i++) {
    const prueba = `${lineaActual} ${palabras[i]}`
    if (ctx.measureText(prueba).width <= maxAncho) {
      lineaActual = prueba
    } else {
      lineas.push(lineaActual)
      lineaActual = palabras[i]
      if (lineas.length === maxLineas - 1) {
        const resto = [lineaActual, ...palabras.slice(i + 1)].join(' ')
        let finalLinea = resto
        while (ctx.measureText(finalLinea).width > maxAncho && finalLinea.length > 6) {
          finalLinea = finalLinea.slice(0, -1)
        }
        if (finalLinea.length < resto.length) {
          finalLinea = `${finalLinea.replace(/\s+\S*$/, '').trim()}...`
        }
        lineas.push(finalLinea)
        return lineas
      }
    }
  }
  lineas.push(lineaActual)
  return lineas
}

export function resolverVisualTemaEscena(
  escena: EscenaVideoCapsula,
  tituloGeneral: string,
): { visual: TipoVisualTema; etiquetaA: string; etiquetaB: string; esHorario: boolean } {
  const texto = `${tituloGeneral} ${escena.titulo || ''} ${escena.narracion || ''} ${(escena.puntos_clave || []).join(' ')}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const esHorario = /(franja horaria|zona horaria|horario|hora|utc|diferencia)/.test(texto)

  if (
    escena.visual_tema === 'planeta_conexiones' ||
    /(planeta|mundo|tierra|franja horaria|zona horaria|colombia|espana|pais|internacional|utc|global)/.test(texto)
  ) {
    return {
      visual: 'planeta_conexiones',
      etiquetaA: escena.etiqueta_a || (/\bcolombia\b/.test(texto) ? 'Colombia' : 'Origen'),
      etiquetaB: escena.etiqueta_b || (/\bespana\b/.test(texto) ? 'España' : 'Destino'),
      esHorario,
    }
  }
  if (escena.visual_tema === 'seguridad_alerta' || /(phishing|seguridad|fraude|contrasena|alerta|riesgo|estafa)/.test(texto)) {
    return { visual: 'seguridad_alerta', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (escena.visual_tema === 'atencion_comunicacion' || /(cliente|llamada|atencion|soporte|correo|chat|comunicacion|venta)/.test(texto)) {
    return { visual: 'atencion_comunicacion', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (escena.visual_tema === 'proceso_datos' || /(excel|tabla|dato|datos|metrica|sistema|reporte|grafico|formula)/.test(texto)) {
    return { visual: 'proceso_datos', etiquetaA: '', etiquetaB: '', esHorario }
  }
  return { visual: 'general', etiquetaA: '', etiquetaB: '', esHorario }
}

export function resolverTipoAnimacionEscena(
  escena: EscenaVideoCapsula,
  idx: number,
): TipoAnimacionEscena {
  if (
    escena.tipo_animacion === 'intro_personaje' ||
    escena.tipo_animacion === 'pasos_flujo' ||
    escena.tipo_animacion === 'alerta_vs_bien' ||
    escena.tipo_animacion === 'resumen_meta'
  ) {
    return escena.tipo_animacion
  }
  const orden: TipoAnimacionEscena[] = ['intro_personaje', 'pasos_flujo', 'alerta_vs_bien', 'resumen_meta']
  return orden[idx % orden.length]
}

export function obtenerSubtituloActivoEscena(narracion: string, progreso01: number): string {
  const texto = limpiarAbreviaturasHora(narracion)
  if (!texto) return ''
  const oraciones = texto
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/)
    .map((f) => f.trim())
    .filter(Boolean)
  if (oraciones.length <= 1) return texto
  const pesos = oraciones.map((o) => Math.max(4, o.split(/\s+/).length))
  const total = pesos.reduce((a, b) => a + b, 0)
  const objetivo = Math.max(0, Math.min(0.999, progreso01)) * total
  let acum = 0
  for (let i = 0; i < oraciones.length; i++) {
    acum += pesos[i]
    if (objetivo <= acum) return oraciones[i]
  }
  return oraciones[oraciones.length - 1]
}
