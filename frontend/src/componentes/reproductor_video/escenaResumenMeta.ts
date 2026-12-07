/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/escenaResumenMeta.ts
 * ----------------------------------------------------------------------------
 * Renderizado de la escena `resumen_meta`: anillo animado de porcentaje de
 * dominio con estrella pulsante y lista de verificación a la derecha.
 * ============================================================================ */

import { dibujarRectRedondeado, easeOutCubic, envolverTexto } from './utilidadesCanvas'

/** Dibuja el anillo animado de dominio y el checklist de puntos clave. */
export function dibujarEscenaResumenMeta(
  ctx: CanvasRenderingContext2D,
  puntos: string[],
  progreso01: number,
  t: number,
): void {
  const cxAnillo = 240
  const cyAnillo = 385
  const radioAnillo = 112
  const avanceAnillo = easeOutCubic(Math.min(1, progreso01 / 0.78))

  ctx.save()
  // Pista del anillo
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.arc(cxAnillo, cyAnillo, radioAnillo, 0, Math.PI * 2)
  ctx.stroke()

  // Arco animado llenándose
  const gradAnillo = ctx.createLinearGradient(120, 260, 360, 500)
  gradAnillo.addColorStop(0, '#34d399')
  gradAnillo.addColorStop(1, '#38bdf8')
  ctx.strokeStyle = gradAnillo
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(
    cxAnillo,
    cyAnillo,
    radioAnillo,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * avanceAnillo,
  )
  ctx.stroke()

  // Estrella central con pulso
  const pulsoEstrella = 1 + Math.sin(t * 4) * 0.08
  ctx.save()
  ctx.translate(cxAnillo, cyAnillo - 14)
  ctx.scale(pulsoEstrella, pulsoEstrella)
  ctx.fillStyle = '#facc15'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 34 : 15
    const a = (i * Math.PI) / 5 - Math.PI / 2
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 28px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`${Math.round(avanceAnillo * 100)}%`, cxAnillo, cyAnillo + 56)
  ctx.fillStyle = '#6ee7b7'
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('DOMINIO CLAVE', cxAnillo, cyAnillo + 78)
  ctx.textAlign = 'left'
  ctx.restore()

  // Checklist derecha
  puntos.forEach((punto, idx) => {
    const inicio = 0.08 + idx * 0.22
    const prog = easeOutCubic((progreso01 - inicio) / 0.18)
    if (prog <= 0) return

    const cardX = 430 + (1 - prog) * 45
    const cardY = 225 + idx * 112
    const cardW = 790
    const cardH = 92

    ctx.save()
    ctx.globalAlpha = prog
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)'
    dibujarRectRedondeado(ctx, cardX, cardY, cardW, cardH, 24)
    ctx.fill()
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#10b981'
    ctx.beginPath()
    ctx.arc(cardX + 46, cardY + cardH / 2, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(cardX + 36, cardY + cardH / 2 + 1)
    ctx.lineTo(cardX + 43, cardY + cardH / 2 + 8)
    ctx.lineTo(cardX + 57, cardY + cardH / 2 - 8)
    ctx.stroke()

    ctx.fillStyle = '#f8fafc'
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif'
    const ls = envolverTexto(ctx, punto, cardW - 115, 2)
    ls.forEach((l, li) =>
      ctx.fillText(l, cardX + 88, cardY + (ls.length > 1 ? 39 : 54) + li * 28),
    )
    ctx.restore()
  })
}
