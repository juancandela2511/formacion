/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/dibujoPlaneta.ts
 * ----------------------------------------------------------------------------
 * Ilustración vectorial animada del planeta Tierra con conexiones entre dos
 * ubicaciones, pulso viajero y reloj analógico opcional para temas horarios.
 * ============================================================================ */

import { dibujarRectRedondeado } from './utilidadesCanvas'

/** Dibuja un pin pulsante con etiqueta flotante sobre el planeta. */
function dibujarPinUbicacion(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  texto: string,
  color: string,
  arriba: boolean,
  t: number,
): void {
  const pulso = 10 + Math.sin(t * 4.5) * 4
  ctx.fillStyle = `${color}44`
  ctx.beginPath()
  ctx.arc(px, py, pulso, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(px, py, 6.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif'
  const anchoTag = Math.max(78, ctx.measureText(texto).width + 22)
  const tx = px - anchoTag / 2
  const ty = arriba ? py - 38 : py + 14
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
  dibujarRectRedondeado(ctx, tx, ty, anchoTag, 26, 13)
  ctx.fill()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText(texto, px, ty + 18)
  ctx.textAlign = 'left'
}

/** Dibuja el mini reloj analógico animado para escenas de diferencia horaria. */
function dibujarRelojHorario(
  ctx: CanvasRenderingContext2D,
  cx: number,
  ry: number,
  t: number,
): void {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'
  dibujarRectRedondeado(ctx, cx - 122, ry - 20, 244, 40, 20)
  ctx.fill()
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  const rcx = cx - 94
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(rcx, ry, 11, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(rcx, ry)
  ctx.lineTo(rcx + Math.cos(t * 2.5 - Math.PI / 2) * 7, ry + Math.sin(t * 2.5 - Math.PI / 2) * 7)
  ctx.moveTo(rcx, ry)
  ctx.lineTo(rcx + Math.cos(t * 0.6 - Math.PI / 2) * 5, ry + Math.sin(t * 0.6 - Math.PI / 2) * 5)
  ctx.stroke()

  ctx.fillStyle = '#e0f2fe'
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('DIFERENCIA HORARIA ACTIVA', cx - 74, ry + 5)
}

/** Renderiza el planeta giratorio con arco de conexión animado entre dos puntos. */
export function dibujarPlanetaConexiones(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radio: number,
  t: number,
  etiquetaA: string,
  etiquetaB: string,
  esHorario: boolean,
): void {
  ctx.save()

  // Halo atmosférico brillante
  const gradAtm = ctx.createRadialGradient(cx, cy, radio * 0.75, cx, cy, radio * 1.4)
  gradAtm.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradAtm.addColorStop(0.6, 'rgba(14, 165, 233, 0.14)')
  gradAtm.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradAtm
  ctx.beginPath()
  ctx.arc(cx, cy, radio * 1.4, 0, Math.PI * 2)
  ctx.fill()

  // Esfera del planeta (océano y continentes recortados)
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radio, 0, Math.PI * 2)
  ctx.clip()

  const gradMar = ctx.createRadialGradient(
    cx - radio * 0.35,
    cy - radio * 0.35,
    radio * 0.15,
    cx,
    cy,
    radio,
  )
  gradMar.addColorStop(0, '#38bdf8')
  gradMar.addColorStop(0.55, '#0284c7')
  gradMar.addColorStop(1, '#0f172a')
  ctx.fillStyle = gradMar
  ctx.fillRect(cx - radio, cy - radio, radio * 2, radio * 2)

  const giro = Math.sin(t * 0.7) * 14
  ctx.fillStyle = '#34d399'
  ctx.globalAlpha = 0.85

  ctx.beginPath()
  ctx.ellipse(cx - 56 + giro * 0.5, cy - 36, 28, 34, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx - 42 + giro * 0.5, cy + 36, 22, 42, 0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx + 46 + giro * 0.5, cy - 42, 30, 22, 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx + 50 + giro * 0.5, cy + 26, 28, 44, -0.1, 0, Math.PI * 2)
  ctx.fill()

  // Meridianos y ecuador sutiles
  ctx.globalAlpha = 0.22
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineWidth = 1.5
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath()
    ctx.ellipse(cx, cy, Math.max(12, Math.abs(i * 34 + giro * 0.4)), radio, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(cx - radio, cy)
  ctx.lineTo(cx + radio, cy)
  ctx.stroke()
  ctx.restore()

  // Borde del planeta
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, radio, 0, Math.PI * 2)
  ctx.stroke()

  // Arco de conexión y pulso viajero
  const pAx = cx - radio * 0.36
  const pAy = cy + radio * 0.14
  const pBx = cx + radio * 0.36
  const pBy = cy - radio * 0.32
  const ctrlX = cx
  const ctrlY = cy - radio * 0.95

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.4)'
  ctx.lineWidth = 3
  ctx.setLineDash([7, 6])
  ctx.beginPath()
  ctx.moveTo(pAx, pAy)
  ctx.quadraticCurveTo(ctrlX, ctrlY, pBx, pBy)
  ctx.stroke()
  ctx.setLineDash([])

  const u = (t * 0.55) % 1
  const inv = 1 - u
  const pulseX = inv * inv * pAx + 2 * inv * u * ctrlX + u * u * pBx
  const pulseY = inv * inv * pAy + 2 * inv * u * ctrlY + u * u * pBy

  ctx.fillStyle = '#fde047'
  ctx.beginPath()
  ctx.arc(pulseX, pulseY, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(253, 224, 71, 0.35)'
  ctx.beginPath()
  ctx.arc(pulseX, pulseY, 14, 0, Math.PI * 2)
  ctx.fill()

  dibujarPinUbicacion(ctx, pAx, pAy, etiquetaA, '#34d399', false, t)
  dibujarPinUbicacion(ctx, pBx, pBy, etiquetaB, '#facc15', true, t)

  if (esHorario) {
    dibujarRelojHorario(ctx, cx, cy + radio + 32, t)
  }

  ctx.restore()
}
