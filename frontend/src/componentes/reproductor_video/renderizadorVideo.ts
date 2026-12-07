/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/renderizadorVideo.ts
 * ----------------------------------------------------------------------------
 * Orquestador principal del renderizado sobre Canvas HD (1280×720):
 * - `dibujarFrameVideo`: compone fondo, HUD, escena específica y subtítulos.
 * - `dibujarPosterInfografia`: genera la vista estática descargable en PNG.
 * ============================================================================ */

import type { EscenaVideoCapsula, FormatoSalidaContenido } from '../../tipos/modelos'
import { dibujarIlustracionTematica } from './dibujoIlustraciones'
import { dibujarEscenaAlertaVsBien } from './escenaAlertaVsBien'
import { dibujarEscenaIntroPersonaje } from './escenaIntroPersonaje'
import { dibujarEscenaPasosFlujo } from './escenaPasosFlujo'
import { dibujarEscenaResumenMeta } from './escenaResumenMeta'
import { dibujarFondoYHud, dibujarSubtituloYBarraProgreso } from './escenasBasicasCanvas'
import {
  ALTO_VIDEO,
  ANCHO_VIDEO,
  dibujarRectRedondeado,
  envolverTexto,
  resolverTipoAnimacion,
} from './utilidadesCanvas'

export interface OpcionesFrameVideo {
  canvas: HTMLCanvasElement
  tituloBase: string
  modoFormato: FormatoSalidaContenido
  totalEscenas: number
  escena: EscenaVideoCapsula
  idxEscena: number
  progreso01: number
  tiempoGlobal: number
  mostrarHablando: boolean
}

/** Dibuja un frame completo del video animado o diapositiva en el canvas HD. */
export function dibujarFrameVideo(opciones: OpcionesFrameVideo): void {
  const ctx = opciones.canvas.getContext('2d')
  if (!ctx) return

  const {
    escena,
    idxEscena,
    progreso01,
    tiempoGlobal,
    mostrarHablando,
    modoFormato,
    totalEscenas,
    tituloBase,
  } = opciones
  const tipo = resolverTipoAnimacion(escena, idxEscena)
  const puntos = Array.isArray(escena.puntos_clave) ? escena.puntos_clave.slice(0, 3) : []

  dibujarFondoYHud(
    ctx,
    escena,
    tipo,
    idxEscena,
    totalEscenas,
    modoFormato,
    progreso01,
    tiempoGlobal,
    mostrarHablando,
  )

  if (tipo === 'intro_personaje') {
    dibujarEscenaIntroPersonaje(
      ctx,
      tituloBase,
      escena,
      puntos,
      progreso01,
      tiempoGlobal,
      mostrarHablando,
    )
  } else if (tipo === 'pasos_flujo') {
    dibujarEscenaPasosFlujo(ctx, puntos, progreso01, tiempoGlobal)
  } else if (tipo === 'alerta_vs_bien') {
    dibujarEscenaAlertaVsBien(ctx, escena, puntos, progreso01)
  } else {
    dibujarEscenaResumenMeta(ctx, puntos, progreso01, tiempoGlobal)
  }

  dibujarSubtituloYBarraProgreso(ctx, escena, idxEscena, totalEscenas, progreso01)
}

/** Renderiza el póster de infografía resumida en formato HD para vista y descarga PNG. */
export function dibujarPosterInfografia(
  canvas: HTMLCanvasElement,
  tituloBase: string,
  listaEscenas: EscenaVideoCapsula[],
): void {
  const escena0 = listaEscenas[0]
  if (!escena0) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = ANCHO_VIDEO
  const H = ALTO_VIDEO

  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#131642')
  grad.addColorStop(0.5, '#1e293b')
  grad.addColorStop(1, '#092e2e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#34d399'
  ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('INFOGRAFÍA RESUMIDA', 56, 56)

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 36px "Plus Jakarta Sans", system-ui, sans-serif'
  const lsTit = envolverTexto(ctx, tituloBase || escena0.titulo, W - 120, 1)
  ctx.fillText(lsTit[0] || '', 56, 104)

  dibujarIlustracionTematica(ctx, tituloBase, escena0, 230, 390, 1.2, false)

  const bloquesResumen = listaEscenas.slice(0, 4)
  bloquesResumen.forEach((esc, idx) => {
    const col = idx % 2
    const fila = Math.floor(idx / 2)
    const x = 445 + col * 395
    const y = 155 + fila * 255
    const w = 375
    const h = 232

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    dibujarRectRedondeado(ctx, x, y, w, h, 24)
    ctx.fill()
    ctx.strokeStyle = idx === 3 ? '#34d399' : 'rgba(56, 189, 248, 0.4)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}. ${esc.titulo.slice(0, 30).toUpperCase()}`, x + 22, y + 36)

    ctx.fillStyle = '#f8fafc'
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif'
    const puntos = (esc.puntos_clave || []).slice(0, 3)
    puntos.forEach((p, pi) => {
      const lp = envolverTexto(ctx, `• ${p}`, w - 44, 2)
      lp.forEach((l, li) => ctx.fillText(l, x + 22, y + 72 + pi * 48 + li * 20))
    })
  })
}
