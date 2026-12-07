/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/escenaPasosFlujo.ts
 * ----------------------------------------------------------------------------
 * Renderizado de la escena `pasos_flujo`: diagrama animado paso a paso con
 * nodos circulares pulsantes, flechas luminosas progresivas y tarjetas.
 * ============================================================================ */

import {
  ANCHO_VIDEO,
  dibujarRectRedondeado,
  easeOutBack,
  easeOutCubic,
  envolverTexto,
} from './utilidadesCanvas'

/** Dibuja la escena animada de diagrama de flujo paso a paso (1 -> 2 -> 3). */
export function dibujarEscenaPasosFlujo(
  ctx: CanvasRenderingContext2D,
  puntos: string[],
  progreso01: number,
  t: number,
): void {
  const W = ANCHO_VIDEO
  const totalPasos = Math.max(1, puntos.length)
  const anchoPaso = 340
  const separacion = 68
  const anchoTotal = totalPasos * anchoPaso + (totalPasos - 1) * separacion
  const inicioX = (W - anchoTotal) / 2
  const centroY = 305

  // Flechas animadas conectando los círculos
  for (let i = 0; i < totalPasos - 1; i++) {
    const x1 = inicioX + i * (anchoPaso + separacion) + anchoPaso / 2 + 46
    const x2 = inicioX + (i + 1) * (anchoPaso + separacion) + anchoPaso / 2 - 46
    const progFlecha = easeOutCubic((progreso01 - (0.18 + i * 0.28)) / 0.2)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(x1, centroY)
    ctx.lineTo(x2, centroY)
    ctx.stroke()

    if (progFlecha > 0) {
      const xActual = x1 + (x2 - x1) * progFlecha
      ctx.strokeStyle = '#34d399'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(x1, centroY)
      ctx.lineTo(xActual, centroY)
      ctx.stroke()

      ctx.fillStyle = '#a7f3d0'
      ctx.beginPath()
      ctx.arc(xActual, centroY, 8, 0, Math.PI * 2)
      ctx.fill()

      if (progFlecha > 0.92) {
        ctx.fillStyle = '#34d399'
        ctx.beginPath()
        ctx.moveTo(x2 + 6, centroY)
        ctx.lineTo(x2 - 12, centroY - 11)
        ctx.lineTo(x2 - 12, centroY + 11)
        ctx.closePath()
        ctx.fill()
      }
    }
  }

  // Tarjetas y nodos de cada paso
  puntos.forEach((paso, idx) => {
    const inicio = idx * 0.28
    const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.2)))
    const activo = progreso01 >= inicio && (idx === totalPasos - 1 || progreso01 < inicio + 0.3)
    const px = inicioX + idx * (anchoPaso + separacion)
    const cx = px + anchoPaso / 2

    ctx.save()
    ctx.globalAlpha = Math.max(0.25, prog)

    if (activo) {
      const rHalo = 54 + Math.sin(t * 5) * 6
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)'
      ctx.beginPath()
      ctx.arc(cx, centroY, rHalo, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = activo ? '#34d399' : '#38bdf8'
    ctx.beginPath()
    ctx.arc(cx, centroY, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0f172a'
    ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(String(idx + 1), cx, centroY + 11)

    const cardY = 372 + (1 - Math.min(1, prog)) * 30
    ctx.fillStyle = activo ? 'rgba(52, 211, 153, 0.18)' : 'rgba(255, 255, 255, 0.08)'
    dibujarRectRedondeado(ctx, px, cardY, anchoPaso, 178, 26)
    ctx.fill()
    ctx.strokeStyle = activo ? '#34d399' : 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = activo ? 3 : 1.5
    ctx.stroke()

    ctx.fillStyle = activo ? '#6ee7b7' : '#7dd3fc'
    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(`PASO ${idx + 1}`, cx, cardY + 34)

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif'
    const lineasPaso = envolverTexto(ctx, paso, anchoPaso - 42, 3)
    lineasPaso.forEach((l, li) => {
      ctx.fillText(l, cx, cardY + 74 + li * 30)
    })
    ctx.textAlign = 'left'
    ctx.restore()
  })
}
