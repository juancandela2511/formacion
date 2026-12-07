/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/utilidadesCanvas.ts
 * ----------------------------------------------------------------------------
 * Utilidades puras de formato, curvas de animación (easing) y primitivas
 * vectoriales para el renderizado en Canvas HD (1280×720) del reproductor.
 * ============================================================================ */

import type { EscenaVideoCapsula, TipoAnimacionEscena } from '../../tipos/modelos'

export const ANCHO_VIDEO = 1280
export const ALTO_VIDEO = 720

/** Normaliza abreviaturas de hora (a.m./p.m.) y espacios duplicados. */
export function limpiarAbreviaturasHora(texto: string): string {
  return String(texto || '')
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Formatea una cantidad de segundos en formato mm:ss. */
export function formatearTiempo(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

/** Curva cúbica suave de salida para entradas de elementos. */
export function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  return 1 - Math.pow(1 - t, 3)
}

/** Curva con ligero rebote elástico al entrar tarjetas o medallas. */
export function easeOutBack(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  const c1 = 1.5
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

/** Traza un rectángulo con esquinas redondeadas en el contexto 2D. */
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

/** Divide un texto en múltiples líneas ajustadas al ancho máximo permitido. */
export function envolverTexto(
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

/** Resuelve el tipo de animación de una escena con fallback cíclico por índice. */
export function resolverTipoAnimacion(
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
  const orden: TipoAnimacionEscena[] = [
    'intro_personaje',
    'pasos_flujo',
    'alerta_vs_bien',
    'resumen_meta',
  ]
  return orden[idx % orden.length]
}

/** Selecciona la oración completa de subtítulo proporcional al progreso actual. */
export function obtenerSubtituloActivo(narracion: string, progreso01: number): string {
  const texto = limpiarAbreviaturasHora(narracion)
  if (!texto) return ''
  const oraciones = texto
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/)
    .map((f) => f.trim())
    .filter(Boolean)
  if (oraciones.length <= 1) return texto

  const pesos = oraciones.map((o) => Math.max(4, o.split(/\s+/).length))
  const pesoTotal = pesos.reduce((a, b) => a + b, 0)
  const objetivo = Math.max(0, Math.min(0.999, progreso01)) * pesoTotal
  let acumulado = 0
  for (let i = 0; i < oraciones.length; i++) {
    acumulado += pesos[i]
    if (objetivo <= acumulado) return oraciones[i]
  }
  return oraciones[oraciones.length - 1]
}

/** Dibuja las barras animadas del ecualizador de voz en el HUD superior. */
export function dibujarEcualizadorVoz(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  activo: boolean,
): void {
  const barras = 9
  const anchoBarra = 5
  const espacio = 5
  for (let i = 0; i < barras; i++) {
    const altura = activo ? 6 + Math.abs(Math.sin(t * 9 + i * 0.85)) * 22 : 5
    ctx.fillStyle = activo ? '#34d399' : 'rgba(148, 163, 184, 0.4)'
    dibujarRectRedondeado(ctx, x + i * (anchoBarra + espacio), y - altura / 2, anchoBarra, altura, 3)
    ctx.fill()
  }
}
