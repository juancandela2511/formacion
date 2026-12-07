/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/escenaIntroPersonaje.ts
 * ----------------------------------------------------------------------------
 * Renderizado de la escena `intro_personaje`: ilustración temática animada a la
 * izquierda, tarjetas secuenciales de puntos clave y nota adicional inferior.
 * ============================================================================ */

import type { EscenaVideoCapsula } from '../../tipos/modelos'
import { dibujarIlustracionTematica } from './dibujoIlustraciones'
import {
  dibujarRectRedondeado,
  easeOutBack,
  easeOutCubic,
  envolverTexto,
} from './utilidadesCanvas'

/** Dibuja la escena `intro_personaje` con ilustración temática y tarjetas secuenciales. */
export function dibujarEscenaIntroPersonaje(
  ctx: CanvasRenderingContext2D,
  tituloBase: string,
  escena: EscenaVideoCapsula,
  puntos: string[],
  progreso01: number,
  t: number,
  mostrarHablando: boolean,
): void {
  const entrada = easeOutCubic(Math.min(1, progreso01 / 0.14))
  ctx.save()
  ctx.globalAlpha = entrada
  dibujarIlustracionTematica(ctx, tituloBase, escena, 225, 375, t, mostrarHablando)
  ctx.restore()

  puntos.forEach((punto, idx) => {
    const inicio = 0.05 + idx * 0.24
    const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.18)))
    if (progreso01 < inicio) return

    const cardX = 430 + (1 - prog) * 55
    const cardY = 198 + idx * 112
    const cardW = 795
    const cardH = 98
    const esActivo =
      progreso01 >= inicio && (idx === puntos.length - 1 || progreso01 < inicio + 0.28)

    ctx.save()
    ctx.globalAlpha = Math.min(1, prog)
    ctx.fillStyle = esActivo ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.09)'
    dibujarRectRedondeado(ctx, cardX, cardY, cardW, cardH, 22)
    ctx.fill()
    ctx.strokeStyle = esActivo ? '#38bdf8' : 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = esActivo ? 2.5 : 1.5
    ctx.stroke()

    ctx.fillStyle = esActivo ? '#34d399' : '#38bdf8'
    ctx.beginPath()
    ctx.arc(cardX + 44, cardY + cardH / 2, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0f172a'
    ctx.font = '900 19px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`0${idx + 1}`, cardX + 44, cardY + cardH / 2 + 7)
    ctx.textAlign = 'left'

    const tamFuente = punto.length > 95 ? 17 : punto.length > 65 ? 19 : 21
    const interlineado = tamFuente + 6
    ctx.fillStyle = '#f8fafc'
    ctx.font = `700 ${tamFuente}px "Plus Jakarta Sans", system-ui, sans-serif`
    const lineasP = envolverTexto(ctx, punto, cardW - 108, 3)
    const altoBloqueTexto = (lineasP.length - 1) * interlineado
    const baseTextY = cardY + cardH / 2 - altoBloqueTexto / 2 + 6
    lineasP.forEach((l, li) => ctx.fillText(l, cardX + 84, baseTextY + li * interlineado))
    ctx.restore()
  })

  if (escena.ejemplo_simple && puntos.length <= 2 && progreso01 > 0.58) {
    const progEj = easeOutCubic((progreso01 - 0.58) / 0.16)
    ctx.save()
    ctx.globalAlpha = progEj
    ctx.fillStyle = 'rgba(52, 211, 153, 0.16)'
    dibujarRectRedondeado(ctx, 430, 442, 795, 76, 18)
    ctx.fill()
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#6ee7b7'
    ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif'
    const lsEj = envolverTexto(ctx, `CLAVE: ${escena.ejemplo_simple}`, 748, 2)
    lsEj.forEach((l, li) => ctx.fillText(l, 454, (lsEj.length > 1 ? 474 : 486) + li * 23))
    ctx.restore()
  }
}
