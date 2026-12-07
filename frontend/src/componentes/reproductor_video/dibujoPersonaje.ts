/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/dibujoPersonaje.ts
 * ----------------------------------------------------------------------------
 * Ilustración vectorial animada del presentador guía con flotación, parpadeo,
 * boca sincronizada al narrar, gestos de brazo y bombillo de idea flotante.
 * ============================================================================ */

import { dibujarRectRedondeado } from './utilidadesCanvas'

/** Dibuja el bombillo de idea luminoso con rayos giratorios sobre el presentador. */
function dibujarBombilloIdea(ctx: CanvasRenderingContext2D, t: number): void {
  const yIdea = -126 + Math.sin(t * 3.5) * 6
  ctx.save()
  ctx.translate(64, yIdea)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)'
  ctx.beginPath()
  ctx.arc(0, 0, 28, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#facc15'
  ctx.beginPath()
  ctx.arc(0, -3, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#94a3b8'
  dibujarRectRedondeado(ctx, -6, 10, 12, 7, 3)
  ctx.fill()

  ctx.strokeStyle = '#fde047'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + t * 0.8
    ctx.beginPath()
    ctx.moveTo(Math.cos(ang) * 19, -3 + Math.sin(ang) * 19)
    ctx.lineTo(Math.cos(ang) * 25, -3 + Math.sin(ang) * 25)
    ctx.stroke()
  }
  ctx.restore()
}

/** Dibuja la cabeza del presentador con parpadeo natural, boca animada y diadema. */
function dibujarCabezaPresentador(
  ctx: CanvasRenderingContext2D,
  t: number,
  hablando: boolean,
): void {
  const inclinacion = Math.sin(t * 1.8) * 0.05
  ctx.save()
  ctx.translate(0, -34)
  ctx.rotate(inclinacion)

  // Cabello y rostro
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(0, -8, 56, Math.PI, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fef3c7'
  ctx.beginPath()
  ctx.arc(0, 0, 50, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(-8, -32, 34, Math.PI * 1.05, Math.PI * 1.92)
  ctx.fill()

  // Ojos con parpadeo periódico cada ~3.6 segundos
  const cicloParpadeo = t % 3.6
  const parpadeando = cicloParpadeo > 3.45 && cicloParpadeo < 3.57
  ctx.fillStyle = '#0f172a'
  if (parpadeando) {
    ctx.lineWidth = 3.5
    ctx.strokeStyle = '#0f172a'
    ctx.beginPath()
    ctx.moveTo(-25, -4)
    ctx.lineTo(-11, -4)
    ctx.moveTo(11, -4)
    ctx.lineTo(25, -4)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(-18, -5, 6.2, 0, Math.PI * 2)
    ctx.arc(18, -5, 6.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(-16, -7, 2.2, 0, Math.PI * 2)
    ctx.arc(20, -7, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Mejillas suaves
  ctx.fillStyle = 'rgba(244, 114, 182, 0.28)'
  ctx.beginPath()
  ctx.ellipse(-30, 8, 8, 5, 0, 0, Math.PI * 2)
  ctx.ellipse(30, 8, 8, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Boca sincronizada al hablar o sonrisa amigable
  if (hablando) {
    const apertura = 4 + Math.abs(Math.sin(t * 14)) * 9
    ctx.fillStyle = '#be123c'
    ctx.beginPath()
    ctx.ellipse(0, 19, 13, apertura, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.strokeStyle = '#9f1239'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 12, 13, 0.18 * Math.PI, 0.82 * Math.PI)
    ctx.stroke()
  }

  // Diadema / micrófono de guía
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(0, -4, 53, Math.PI * 1.08, Math.PI * 1.92)
  ctx.stroke()
  ctx.fillStyle = '#0284c7'
  dibujarRectRedondeado(ctx, -58, -14, 10, 24, 5)
  ctx.fill()
  dibujarRectRedondeado(ctx, 48, -14, 10, 24, 5)
  ctx.fill()

  ctx.restore()
}

/** Renderiza al personaje presentador completo en las coordenadas indicadas. */
export function dibujarPersonajeAnimado(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  escala: number,
  t: number,
  hablando: boolean,
): void {
  ctx.save()
  const flotacion = Math.sin(t * 2.4) * 7
  ctx.translate(cx, cy + flotacion)
  ctx.scale(escala, escala)

  // Halo energético animado detrás del presentador
  const pulsoHalo = 1 + Math.sin(t * 3.2) * 0.05
  const gradHalo = ctx.createRadialGradient(0, -10, 20, 0, -10, 145 * pulsoHalo)
  gradHalo.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradHalo.addColorStop(0.6, 'rgba(99, 102, 241, 0.14)')
  gradHalo.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradHalo
  ctx.beginPath()
  ctx.arc(0, -10, 145 * pulsoHalo, 0, Math.PI * 2)
  ctx.fill()

  // Sombra circular flotante
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'
  ctx.beginPath()
  ctx.ellipse(0, 128 - flotacion * 0.4, 72, 14, 0, 0, Math.PI * 2)
  ctx.fill()

  // Torso, camisa e insignia
  const gradCuerpo = ctx.createLinearGradient(-55, 20, 55, 115)
  gradCuerpo.addColorStop(0, '#38bdf8')
  gradCuerpo.addColorStop(1, '#2563eb')
  ctx.fillStyle = gradCuerpo
  dibujarRectRedondeado(ctx, -58, 22, 116, 94, 42)
  ctx.fill()

  ctx.fillStyle = '#e0f2fe'
  ctx.beginPath()
  ctx.moveTo(-22, 22)
  ctx.lineTo(0, 54)
  ctx.lineTo(22, 22)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#34d399'
  ctx.beginPath()
  ctx.arc(24, 62, 8, 0, Math.PI * 2)
  ctx.fill()

  // Brazos y mano señalando
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 18
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-54, 46)
  ctx.quadraticCurveTo(-82, 74, -68, 102)
  ctx.stroke()

  const gestoBrazo = Math.sin(t * 4.2) * (hablando ? 14 : 4)
  ctx.beginPath()
  ctx.moveTo(54, 46)
  ctx.quadraticCurveTo(96, 36 + gestoBrazo * 0.5, 112, 10 + gestoBrazo)
  ctx.stroke()

  ctx.fillStyle = '#fde68a'
  ctx.beginPath()
  ctx.arc(114, 8 + gestoBrazo, 13, 0, Math.PI * 2)
  ctx.fill()

  dibujarCabezaPresentador(ctx, t, hablando)
  dibujarBombilloIdea(ctx, t)

  ctx.restore()
}
