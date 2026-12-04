// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/dibujo_ilustraciones_canvas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Contiene las ilustraciones vectoriales animadas en Canvas 2D para las
//   cápsulas HD: Planeta con enlaces globales, Escudo de Seguridad, Gráficos
//   de Datos, Ondas de Atención al Cliente, Presentador Animado y Ecualizador.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades desde: `./utilidades_video_capsula.ts`.
//   - Consumido por: `./dibujo_escenas_canvas.ts`.
// ==============================================================================

import type { EscenaVideoCapsula } from '../../tipos/modelos'
import {
  dibujarRectRedondeado,
  resolverVisualTemaEscena,
} from './utilidades_video_capsula'

// [BLOQUE 1 - PLANETA CON CONEXIONES Y RELOJ HORARIO]:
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
  const gradAtm = ctx.createRadialGradient(cx, cy, radio * 0.75, cx, cy, radio * 1.4)
  gradAtm.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradAtm.addColorStop(0.6, 'rgba(14, 165, 233, 0.14)')
  gradAtm.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradAtm
  ctx.beginPath()
  ctx.arc(cx, cy, radio * 1.4, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radio, 0, Math.PI * 2)
  ctx.clip()

  const gradMar = ctx.createRadialGradient(cx - radio * 0.35, cy - radio * 0.35, radio * 0.15, cx, cy, radio)
  gradMar.addColorStop(0, '#38bdf8')
  gradMar.addColorStop(0.55, '#0284c7')
  gradMar.addColorStop(1, '#0f172a')
  ctx.fillStyle = gradMar
  ctx.fillRect(cx - radio, cy - radio, radio * 2, radio * 2)

  const giro = Math.sin(t * 0.7) * 14
  ctx.fillStyle = '#34d399'
  ctx.globalAlpha = 0.85
  ctx.beginPath(); ctx.ellipse(cx - 56 + giro * 0.5, cy - 36, 28, 34, -0.3, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(cx - 42 + giro * 0.5, cy + 36, 22, 42, 0.25, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(cx + 46 + giro * 0.5, cy - 42, 30, 22, 0.2, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(cx + 50 + giro * 0.5, cy + 26, 28, 44, -0.1, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(cx, cy, radio, 0, Math.PI * 2); ctx.stroke()

  const pAx = cx - radio * 0.36
  const pAy = cy + radio * 0.14
  const pBx = cx + radio * 0.36
  const pBy = cy - radio * 0.32
  const ctrlX = cx
  const ctrlY = cy - radio * 0.95

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.4)'
  ctx.lineWidth = 3
  ctx.setLineDash([7, 6])
  ctx.beginPath(); ctx.moveTo(pAx, pAy); ctx.quadraticCurveTo(ctrlX, ctrlY, pBx, pBy); ctx.stroke()
  ctx.setLineDash([])

  const u = (t * 0.55) % 1
  const inv = 1 - u
  const pulseX = inv * inv * pAx + 2 * inv * u * ctrlX + u * u * pBx
  const pulseY = inv * inv * pAy + 2 * inv * u * ctrlY + u * u * pBy
  ctx.fillStyle = '#fde047'
  ctx.beginPath(); ctx.arc(pulseX, pulseY, 7, 0, Math.PI * 2); ctx.fill()

  const pin = (px: number, py: number, txt: string, col: string, arriba: boolean) => {
    ctx.fillStyle = col
    ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke()
    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif'
    const w = Math.max(78, ctx.measureText(txt).width + 22)
    const tx = px - w / 2
    const ty = arriba ? py - 38 : py + 14
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
    dibujarRectRedondeado(ctx, tx, ty, w, 26, 13); ctx.fill()
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(txt, px, ty + 18); ctx.textAlign = 'left'
  }
  pin(pAx, pAy, etiquetaA, '#34d399', false)
  pin(pBx, pBy, etiquetaB, '#facc15', true)

  if (esHorario) {
    const rx = cx
    const ry = cy + radio + 32
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'
    dibujarRectRedondeado(ctx, rx - 122, ry - 20, 244, 40, 20); ctx.fill()
    ctx.fillStyle = '#e0f2fe'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText('DIFERENCIA HORARIA ACTIVA', rx - 94, ry + 5)
  }
  ctx.restore()
}

// [BLOQUE 2 - PRESENTADOR ANIMADO Y SELECTOR DE ILUSTRACIÓN TEMÁTICA]:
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

  const pulsoHalo = 1 + Math.sin(t * 3.2) * 0.05
  const gradHalo = ctx.createRadialGradient(0, -10, 20, 0, -10, 145 * pulsoHalo)
  gradHalo.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradHalo.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradHalo
  ctx.beginPath(); ctx.arc(0, -10, 145 * pulsoHalo, 0, Math.PI * 2); ctx.fill()

  const gradCuerpo = ctx.createLinearGradient(-55, 20, 55, 115)
  gradCuerpo.addColorStop(0, '#38bdf8')
  gradCuerpo.addColorStop(1, '#2563eb')
  ctx.fillStyle = gradCuerpo
  dibujarRectRedondeado(ctx, -58, 22, 116, 94, 42); ctx.fill()

  ctx.fillStyle = '#e0f2fe'
  ctx.beginPath(); ctx.moveTo(-22, 22); ctx.lineTo(0, 54); ctx.lineTo(22, 22); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#34d399'
  ctx.beginPath(); ctx.arc(24, 62, 8, 0, Math.PI * 2); ctx.fill()

  const gesto = Math.sin(t * 4.2) * (hablando ? 14 : 4)
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 18; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-54, 46); ctx.quadraticCurveTo(-82, 74, -68, 102); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(54, 46); ctx.quadraticCurveTo(96, 36 + gesto * 0.5, 112, 10 + gesto); ctx.stroke()
  ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(114, 8 + gesto, 13, 0, Math.PI * 2); ctx.fill()

  ctx.save()
  ctx.translate(0, -34)
  ctx.rotate(Math.sin(t * 1.8) * 0.05)
  ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(0, -8, 56, Math.PI, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill()

  const parpadeando = t % 3.6 > 3.45 && t % 3.6 < 3.57
  ctx.fillStyle = '#0f172a'
  if (parpadeando) {
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#0f172a'
    ctx.beginPath(); ctx.moveTo(-25, -4); ctx.lineTo(-11, -4); ctx.moveTo(11, -4); ctx.lineTo(25, -4); ctx.stroke()
  } else {
    ctx.beginPath(); ctx.arc(-18, -5, 6, 0, Math.PI * 2); ctx.arc(18, -5, 6, 0, Math.PI * 2); ctx.fill()
  }

  if (hablando) {
    ctx.fillStyle = '#be123c'
    ctx.beginPath(); ctx.ellipse(0, 19, 13, 4 + Math.abs(Math.sin(t * 14)) * 9, 0, 0, Math.PI * 2); ctx.fill()
  } else {
    ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(0, 12, 13, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke()
  }
  ctx.restore()
  ctx.restore()
}

export function dibujarIlustracionTematica(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  tituloGeneral: string,
  cx: number,
  cy: number,
  t: number,
  hablando: boolean,
): void {
  const info = resolverVisualTemaEscena(escena, tituloGeneral)
  if (info.visual === 'planeta_conexiones') {
    dibujarPlanetaConexiones(ctx, cx, cy - 12, 128, t, info.etiquetaA, info.etiquetaB, info.esHorario)
    return
  }
  if (info.visual === 'seguridad_alerta') {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1 + Math.sin(t * 3.5) * 0.04, 1 + Math.sin(t * 3.5) * 0.04)
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#34d399'; ctx.lineWidth = 6
    ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(74, -52); ctx.quadraticCurveTo(72, 34, 0, 86); ctx.quadraticCurveTo(-72, 34, -74, -52); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(-26, 2); ctx.lineTo(-6, 22); ctx.lineTo(30, -20); ctx.stroke()
    ctx.restore()
    return
  }
  if (info.visual === 'proceso_datos') {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
    dibujarRectRedondeado(ctx, -135, -100, 270, 200, 26); ctx.fill()
    const colores = ['#38bdf8', '#34d399', '#818cf8', '#facc15']
    ;[65, 110, 85, 132].forEach((h, i) => {
      const animH = h * (0.75 + 0.25 * Math.sin(t * 3 + i))
      ctx.fillStyle = colores[i]
      dibujarRectRedondeado(ctx, -98 + i * 54, 66 - animH, 34, animH, 10); ctx.fill()
    })
    ctx.restore()
    return
  }
  if (info.visual === 'atencion_comunicacion') {
    ctx.save()
    ctx.translate(cx, cy)
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 - i * 0.1})`; ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(0, 0, 72 + i * 26 + Math.sin(t * 4 - i) * 5, 0, Math.PI * 2); ctx.stroke()
    }
    ctx.fillStyle = '#0284c7'; dibujarRectRedondeado(ctx, -84, -46, 168, 92, 26); ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(-34 + i * 34, Math.sin(t * 6 + i * 0.9) * 6, 9, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
    return
  }
  dibujarPersonajeAnimado(ctx, cx, cy, 1.05, t, hablando)
}

export function dibujarEcualizadorVoz(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  activo: boolean,
): void {
  for (let i = 0; i < 9; i++) {
    const altura = activo ? 6 + Math.abs(Math.sin(t * 9 + i * 0.85)) * 22 : 5
    ctx.fillStyle = activo ? '#34d399' : 'rgba(148, 163, 184, 0.4)'
    dibujarRectRedondeado(ctx, x + i * 10, y - altura / 2, 5, altura, 3)
    ctx.fill()
  }
}
