// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/dibujo_escenas_canvas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Renderiza cada fotograma HD (1280×720) del reproductor de video animado
//   (`intro_personaje`, `pasos_flujo`, `alerta_vs_bien`, `resumen_meta`), así
//   como la composición estática descargable de Foto / Infografía.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades e ilustraciones desde `./utilidades_video_capsula.ts`
//     y `./dibujo_ilustraciones_canvas.ts`.
//   - Consumido por: `../ReproductorVideoCapsula.vue` y `./motor_voz_y_webm.ts`.
// ==============================================================================

import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  TipoAnimacionEscena,
} from '../../tipos/modelos'
import {
  dibujarEcualizadorVoz,
  dibujarIlustracionTematica,
} from './dibujo_ilustraciones_canvas'
import {
  ALTO_VIDEO,
  ANCHO_VIDEO,
  dibujarRectRedondeado,
  easeOutBack,
  easeOutCubic,
  envolverTextoCanvas,
  obtenerSubtituloActivoEscena,
  resolverTipoAnimacionEscena,
} from './utilidades_video_capsula'

// [BLOQUE 1 - DIBUJO DE FOTO / INFOGRAFÍA ESTÁTICA]:
export function dibujarPosterInfografiaCanvas(
  ctx: CanvasRenderingContext2D,
  tituloGeneral: string,
  escenas: EscenaVideoCapsula[],
): void {
  const escena0 = escenas[0]
  if (!escena0) return

  const grad = ctx.createLinearGradient(0, 0, ANCHO_VIDEO, ALTO_VIDEO)
  grad.addColorStop(0, '#131642')
  grad.addColorStop(0.5, '#1e293b')
  grad.addColorStop(1, '#092e2e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, ANCHO_VIDEO, ALTO_VIDEO)

  ctx.fillStyle = '#34d399'
  ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('INFOGRAFÍA RESUMIDA', 56, 56)

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 36px "Plus Jakarta Sans", system-ui, sans-serif'
  const lsTit = envolverTextoCanvas(ctx, tituloGeneral || escena0.titulo, ANCHO_VIDEO - 120, 1)
  ctx.fillText(lsTit[0] || '', 56, 104)

  dibujarIlustracionTematica(ctx, escena0, tituloGeneral, 230, 390, 1.2, false)

  escenas.slice(0, 4).forEach((esc, idx) => {
    const x = 445 + (idx % 2) * 395
    const y = 155 + Math.floor(idx / 2) * 255
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    dibujarRectRedondeado(ctx, x, y, 375, 232, 24); ctx.fill()
    ctx.strokeStyle = idx === 3 ? '#34d399' : 'rgba(56, 189, 248, 0.4)'
    ctx.lineWidth = 2; ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}. ${esc.titulo.slice(0, 30).toUpperCase()}`, x + 22, y + 36)

    ctx.fillStyle = '#f8fafc'
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif'
    ;(esc.puntos_clave || []).slice(0, 3).forEach((p, pi) => {
      envolverTextoCanvas(ctx, `• ${p}`, 331, 2).forEach((l, li) => {
        ctx.fillText(l, x + 22, y + 72 + pi * 48 + li * 20)
      })
    })
  })
}

// [BLOQUE 2 - SUBRENDERERS POR TIPO DE ESCENA]:
function dibujarCuerpoIntro(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  tituloGeneral: string,
  puntos: string[],
  progreso01: number,
  entrada: number,
  t: number,
  mostrarHablando: boolean,
): void {
  ctx.save()
  ctx.globalAlpha = entrada
  dibujarIlustracionTematica(ctx, escena, tituloGeneral, 225, 375, t, mostrarHablando)
  ctx.restore()

  puntos.forEach((punto, idx) => {
    const inicio = 0.05 + idx * 0.24
    if (progreso01 < inicio) return
    const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.18)))
    const cardX = 430 + (1 - prog) * 55
    const cardY = 198 + idx * 112
    const esActivo = progreso01 >= inicio && (idx === puntos.length - 1 || progreso01 < inicio + 0.28)

    ctx.save()
    ctx.globalAlpha = Math.min(1, prog)
    ctx.fillStyle = esActivo ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.09)'
    dibujarRectRedondeado(ctx, cardX, cardY, 795, 98, 22); ctx.fill()
    ctx.strokeStyle = esActivo ? '#38bdf8' : 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = esActivo ? 2.5 : 1.5; ctx.stroke()

    ctx.fillStyle = esActivo ? '#34d399' : '#38bdf8'
    ctx.beginPath(); ctx.arc(cardX + 44, cardY + 49, 22, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0f172a'; ctx.font = '900 19px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'; ctx.fillText(`0${idx + 1}`, cardX + 44, cardY + 56); ctx.textAlign = 'left'

    const tam = punto.length > 95 ? 17 : punto.length > 65 ? 19 : 21
    ctx.fillStyle = '#f8fafc'; ctx.font = `700 ${tam}px "Plus Jakarta Sans", system-ui, sans-serif`
    const ls = envolverTextoCanvas(ctx, punto, 687, 3)
    const baseY = cardY + 49 - ((ls.length - 1) * (tam + 6)) / 2 + 6
    ls.forEach((l, li) => ctx.fillText(l, cardX + 84, baseY + li * (tam + 6)))
    ctx.restore()
  })
}

function dibujarCuerpoFlujo(ctx: CanvasRenderingContext2D, puntos: string[], progreso01: number, t: number): void {
  const total = Math.max(1, puntos.length)
  const anchoPaso = 340
  const separacion = 68
  const inicioX = (ANCHO_VIDEO - (total * anchoPaso + (total - 1) * separacion)) / 2
  const cy = 305

  for (let i = 0; i < total - 1; i++) {
    const x1 = inicioX + i * (anchoPaso + separacion) + anchoPaso / 2 + 46
    const x2 = inicioX + (i + 1) * (anchoPaso + separacion) + anchoPaso / 2 - 46
    const p = easeOutCubic((progreso01 - (0.18 + i * 0.28)) / 0.2)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(x1, cy); ctx.lineTo(x2, cy); ctx.stroke()
    if (p > 0) {
      ctx.strokeStyle = '#34d399'
      ctx.beginPath(); ctx.moveTo(x1, cy); ctx.lineTo(x1 + (x2 - x1) * p, cy); ctx.stroke()
    }
  }

  puntos.forEach((paso, idx) => {
    const inicio = idx * 0.28
    const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.2)))
    const activo = progreso01 >= inicio && (idx === total - 1 || progreso01 < inicio + 0.3)
    const px = inicioX + idx * (anchoPaso + separacion)
    const cx = px + anchoPaso / 2

    ctx.save(); ctx.globalAlpha = Math.max(0.25, prog)
    if (activo) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)'
      ctx.beginPath(); ctx.arc(cx, cy, 54 + Math.sin(t * 5) * 6, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = activo ? '#34d399' : '#38bdf8'
    ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0f172a'; ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'; ctx.fillText(String(idx + 1), cx, cy + 11)

    const cardY = 372 + (1 - Math.min(1, prog)) * 30
    ctx.fillStyle = activo ? 'rgba(52, 211, 153, 0.18)' : 'rgba(255, 255, 255, 0.08)'
    dibujarRectRedondeado(ctx, px, cardY, anchoPaso, 178, 26); ctx.fill()
    ctx.fillStyle = '#ffffff'; ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif'
    envolverTextoCanvas(ctx, paso, anchoPaso - 42, 3).forEach((l, li) => ctx.fillText(l, cx, cardY + 74 + li * 30))
    ctx.textAlign = 'left'; ctx.restore()
  })
}

function dibujarCuerpoComparativa(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  puntos: string[],
  progreso01: number,
): void {
  const evitar = (escena.evitar?.length ? escena.evitar : ['Saltarse pasos clave', 'Improvisar sin verificar']).slice(0, 2)
  const hacer = (escena.hacer?.length ? escena.hacer : puntos.length ? puntos : ['Seguir el orden paso a paso', 'Confirmar el cierre']).slice(0, 2)

  const panel = (items: string[], x: number, titulo: string, bg: string, stroke: string, txtCol: string) => {
    ctx.save()
    ctx.fillStyle = bg; dibujarRectRedondeado(ctx, x, 210, 530, 355, 30); ctx.fill()
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke()
    ctx.fillStyle = txtCol; ctx.font = '900 22px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(titulo, x + 36, 266)
    items.forEach((item, idx) => {
      const pi = easeOutCubic((progreso01 - (0.14 + idx * 0.16)) / 0.18)
      if (pi <= 0) return
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
      dibujarRectRedondeado(ctx, x + 26, 308 + idx * 116, 478, 96, 20); ctx.fill()
      ctx.fillStyle = '#ffffff'; ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif'
      envolverTextoCanvas(ctx, item, 434, 2).forEach((l, li) => ctx.fillText(l, x + 48, 350 + idx * 116 + li * 28))
    })
    ctx.restore()
  }
  panel(evitar, 58, 'EVITA ESTO', 'rgba(244, 63, 94, 0.13)', 'rgba(251, 113, 133, 0.55)', '#fda4af')
  panel(hacer, 692, 'HAZLO ASÍ', 'rgba(16, 185, 129, 0.15)', 'rgba(52, 211, 153, 0.65)', '#6ee7b7')
}

// [BLOQUE 3 - FUNCIÓN PRINCIPAL DE RENDERIZADO POR FRAME]:
export function dibujarFrameVideoCanvas(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  tituloGeneral: string,
  idxEscena: number,
  totalEscenas: number,
  formatoSalida: FormatoSalidaContenido,
  progreso01: number,
  t: number,
  mostrarHablando: boolean,
): void {
  const tipo = resolverTipoAnimacionEscena(escena, idxEscena)
  const entrada = easeOutCubic(Math.min(1, progreso01 / 0.14))
  const paletas: Record<TipoAnimacionEscena, [string, string, string]> = {
    intro_personaje: ['#171449', '#1e293b', '#0f172a'],
    pasos_flujo: ['#0c353d', '#132a4a', '#0b1326'],
    alerta_vs_bien: ['#1a224d', '#1e293b', '#0f172a'],
    resumen_meta: ['#064034', '#0f2942', '#0b1326'],
  }
  const grad = ctx.createLinearGradient(0, 0, ANCHO_VIDEO, ALTO_VIDEO)
  grad.addColorStop(0, paletas[tipo][0]); grad.addColorStop(0.55, paletas[tipo][1]); grad.addColorStop(1, paletas[tipo][2])
  ctx.fillStyle = grad; ctx.fillRect(0, 0, ANCHO_VIDEO, ALTO_VIDEO)

  // HUD Superior
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
  dibujarRectRedondeado(ctx, 42, 28, 315, 42, 21); ctx.fill()
  ctx.fillStyle = '#e2e8f0'; ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(formatoSalida === 'diapositiva' ? `DIAPOSITIVA ${idxEscena + 1} / ${totalEscenas}` : 'VIDEO CORTO EXPLICATIVO', 68, 55)

  dibujarRectRedondeado(ctx, ANCHO_VIDEO - 210, 28, 168, 42, 21); ctx.fill()
  dibujarEcualizadorVoz(ctx, ANCHO_VIDEO - 190, 49, t, mostrarHablando)
  ctx.fillStyle = mostrarHablando ? '#6ee7b7' : '#94a3b8'; ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(mostrarHablando ? 'NARRANDO' : 'LISTO', ANCHO_VIDEO - 96, 54)

  // Título
  ctx.fillStyle = '#ffffff'; ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif'
  envolverTextoCanvas(ctx, escena.titulo, ANCHO_VIDEO - 120, 2).forEach((lin, i) => ctx.fillText(lin, 56, 122 + i * 44))

  const puntos = Array.isArray(escena.puntos_clave) ? escena.puntos_clave.slice(0, 3) : []
  if (tipo === 'intro_personaje') dibujarCuerpoIntro(ctx, escena, tituloGeneral, puntos, progreso01, entrada, t, mostrarHablando)
  else if (tipo === 'pasos_flujo') dibujarCuerpoFlujo(ctx, puntos, progreso01, t)
  else dibujarCuerpoComparativa(ctx, escena, puntos, progreso01)

  const sub = obtenerSubtituloActivoEscena(escena.narracion, progreso01)
  if (sub) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.84)'
    dibujarRectRedondeado(ctx, 44, ALTO_VIDEO - 118, ANCHO_VIDEO - 88, 94, 22); ctx.fill()
    ctx.fillStyle = '#f8fafc'; ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif'; ctx.textAlign = 'center'
    envolverTextoCanvas(ctx, sub, ANCHO_VIDEO - 136, 3).forEach((l, i) => ctx.fillText(l, ANCHO_VIDEO / 2, ALTO_VIDEO - 82 + i * 26))
    ctx.textAlign = 'left'
  }

  const pg = (idxEscena + Math.max(0, Math.min(1, progreso01))) / Math.max(1, totalEscenas)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; ctx.fillRect(0, ALTO_VIDEO - 8, ANCHO_VIDEO, 8)
  ctx.fillStyle = '#34d399'; ctx.fillRect(0, ALTO_VIDEO - 8, ANCHO_VIDEO * pg, 8)
}
