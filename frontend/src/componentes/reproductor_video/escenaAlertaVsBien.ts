/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/escenaAlertaVsBien.ts
 * ----------------------------------------------------------------------------
 * Renderizado de la escena `alerta_vs_bien`: comparativa visual animada
 * "EVITA ESTO" vs "HAZLO ASÍ" con paneles laterales y medallón central VS.
 * ============================================================================ */

import type { EscenaVideoCapsula } from '../../tipos/modelos'
import {
  ANCHO_VIDEO,
  dibujarRectRedondeado,
  easeOutBack,
  easeOutCubic,
  envolverTexto,
} from './utilidadesCanvas'

/** Dibuja uno de los dos paneles de la comparativa (evitar o hacer). */
function dibujarPanelComparativa(
  ctx: CanvasRenderingContext2D,
  opciones: {
    xBase: number
    desplazamientoEntrada: number
    progresoPanel: number
    progreso01: number
    offsetItems: number
    stepItems: number
    colorFondo: string
    colorBorde: string
    colorCirculo: string
    colorTitulo: string
    colorTexto: string
    titulo: string
    icono: 'x' | 'check'
    items: string[]
  },
): void {
  const { progresoPanel, xBase, desplazamientoEntrada } = opciones
  ctx.save()
  ctx.globalAlpha = progresoPanel
  const x = xBase + (1 - progresoPanel) * desplazamientoEntrada

  ctx.fillStyle = opciones.colorFondo
  dibujarRectRedondeado(ctx, x, 210, 530, 355, 30)
  ctx.fill()
  ctx.strokeStyle = opciones.colorBorde
  ctx.lineWidth = 2.5
  ctx.stroke()

  ctx.fillStyle = opciones.colorCirculo
  ctx.beginPath()
  ctx.arc(x + 48, 258, 22, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (opciones.icono === 'x') {
    ctx.moveTo(x + 39, 249)
    ctx.lineTo(x + 57, 267)
    ctx.moveTo(x + 57, 249)
    ctx.lineTo(x + 39, 267)
  } else {
    ctx.moveTo(x + 38, 259)
    ctx.lineTo(x + 45, 266)
    ctx.lineTo(x + 59, 250)
  }
  ctx.stroke()

  ctx.fillStyle = opciones.colorTitulo
  ctx.font = '900 22px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(opciones.titulo, x + 84, 266)

  opciones.items.forEach((item, idx) => {
    const pi = easeOutCubic(
      (opciones.progreso01 - (opciones.offsetItems + idx * opciones.stepItems)) / 0.18,
    )
    if (pi <= 0) return
    ctx.save()
    ctx.globalAlpha = pi
    const iy = 308 + idx * 116
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
    dibujarRectRedondeado(ctx, x + 26, iy, 478, 96, 20)
    ctx.fill()
    ctx.fillStyle = opciones.colorTexto
    ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif'
    const ls = envolverTexto(ctx, item, 434, 2)
    ls.forEach((l, li) => ctx.fillText(l, x + 48, iy + (ls.length > 1 ? 42 : 56) + li * 28))
    ctx.restore()
  })

  ctx.restore()
}

/** Dibuja la comparativa animada completa con ambos paneles y el medallón VS. */
export function dibujarEscenaAlertaVsBien(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  puntos: string[],
  progreso01: number,
): void {
  const listaEvitar =
    escena.evitar && escena.evitar.length > 0
      ? escena.evitar.slice(0, 2)
      : ['Saltarse pasos clave', 'Improvisar sin verificar']
  const listaHacer =
    escena.hacer && escena.hacer.length > 0
      ? escena.hacer.slice(0, 2)
      : puntos.slice(0, 2).length > 0
        ? puntos.slice(0, 2)
        : ['Seguir el orden paso a paso', 'Confirmar el cierre correcto']

  dibujarPanelComparativa(ctx, {
    xBase: 58,
    desplazamientoEntrada: -50,
    progresoPanel: easeOutCubic(Math.min(1, progreso01 / 0.24)),
    progreso01,
    offsetItems: 0.14,
    stepItems: 0.16,
    colorFondo: 'rgba(244, 63, 94, 0.13)',
    colorBorde: 'rgba(251, 113, 133, 0.55)',
    colorCirculo: '#f43f5e',
    colorTitulo: '#fda4af',
    colorTexto: '#ffe4e6',
    titulo: 'EVITA ESTO',
    icono: 'x',
    items: listaEvitar,
  })

  dibujarPanelComparativa(ctx, {
    xBase: 692,
    desplazamientoEntrada: 50,
    progresoPanel: easeOutCubic(Math.min(1, Math.max(0, (progreso01 - 0.18) / 0.24))),
    progreso01,
    offsetItems: 0.32,
    stepItems: 0.18,
    colorFondo: 'rgba(16, 185, 129, 0.15)',
    colorBorde: 'rgba(52, 211, 153, 0.65)',
    colorCirculo: '#10b981',
    colorTitulo: '#6ee7b7',
    colorTexto: '#d1fae5',
    titulo: 'HAZLO ASÍ',
    icono: 'check',
    items: listaHacer,
  })

  // Medallón central animado VS
  const escalaVs = easeOutBack(Math.min(1, progreso01 / 0.25))
  ctx.save()
  ctx.translate(ANCHO_VIDEO / 2, 385)
  ctx.scale(escalaVs, escalaVs)
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(0, 0, 38, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.fillStyle = '#fde047'
  ctx.font = '900 24px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('VS', 0, 9)
  ctx.textAlign = 'left'
  ctx.restore()
}
