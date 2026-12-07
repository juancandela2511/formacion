/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/escenasBasicasCanvas.ts
 * ----------------------------------------------------------------------------
 * Renderizado de las capas comunes de cada frame del video HD (1280×720):
 * fondo dinámico, cuadrícula, partículas, HUD superior, título cinético,
 * subtítulos sincronizados y barra de progreso inferior.
 * ============================================================================ */

import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  TipoAnimacionEscena,
} from '../../tipos/modelos'
import {
  ALTO_VIDEO,
  ANCHO_VIDEO,
  dibujarEcualizadorVoz,
  dibujarRectRedondeado,
  easeOutCubic,
  envolverTexto,
  obtenerSubtituloActivo,
} from './utilidadesCanvas'

const PALETAS_FONDO: Record<TipoAnimacionEscena, [string, string, string]> = {
  intro_personaje: ['#171449', '#1e293b', '#0f172a'],
  pasos_flujo: ['#0c353d', '#132a4a', '#0b1326'],
  alerta_vs_bien: ['#1a224d', '#1e293b', '#0f172a'],
  resumen_meta: ['#064034', '#0f2942', '#0b1326'],
}

/** Dibuja el fondo degradado animado, cuadrícula, partículas, HUD y título cinético. */
export function dibujarFondoYHud(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  tipo: TipoAnimacionEscena,
  idxEscena: number,
  totalEscenas: number,
  modoFormato: FormatoSalidaContenido,
  progreso01: number,
  t: number,
  mostrarHablando: boolean,
): void {
  const W = ANCHO_VIDEO
  const H = ALTO_VIDEO
  const entrada = easeOutCubic(Math.min(1, progreso01 / 0.14))

  const [c1, c2, c3] = PALETAS_FONDO[tipo]
  const gradFondo = ctx.createLinearGradient(0, 0, W, H)
  gradFondo.addColorStop(0, c1)
  gradFondo.addColorStop(0.55, c2)
  gradFondo.addColorStop(1, c3)
  ctx.fillStyle = gradFondo
  ctx.fillRect(0, 0, W, H)

  // Cuadrícula sutil en movimiento
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)'
  ctx.lineWidth = 1
  const desplazamientoGrid = (t * 18) % 64
  for (let gx = -64; gx < W + 64; gx += 64) {
    ctx.beginPath()
    ctx.moveTo(gx + desplazamientoGrid, 0)
    ctx.lineTo(gx + desplazamientoGrid, H)
    ctx.stroke()
  }
  for (let gy = 0; gy < H; gy += 64) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(W, gy)
    ctx.stroke()
  }

  // Partículas luminosas flotantes
  for (let i = 0; i < 14; i++) {
    const px = ((i * 197 + t * (16 + (i % 4) * 6)) % (W + 80)) - 40
    const py = 90 + ((i * 89) % (H - 220)) + Math.sin(t * 1.4 + i) * 18
    const r = 4 + (i % 4) * 4
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(52, 211, 153, 0.14)'
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Barra superior HUD
  ctx.save()
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
  dibujarRectRedondeado(ctx, 42, 28, 315, 42, 21)
  ctx.fill()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  const pulsoDot = 0.6 + 0.4 * Math.sin(t * 5)
  ctx.fillStyle = `rgba(52, 211, 153, ${pulsoDot})`
  ctx.beginPath()
  ctx.arc(66, 49, 6, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#e2e8f0'
  ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif'
  const etiquetaHud =
    modoFormato === 'diapositiva'
      ? `DIAPOSITIVA ${idxEscena + 1} / ${totalEscenas}`
      : 'VIDEO CORTO EXPLICATIVO'
  ctx.fillText(etiquetaHud, 84, 55)

  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
  dibujarRectRedondeado(ctx, W - 210, 28, 168, 42, 21)
  ctx.fill()
  dibujarEcualizadorVoz(ctx, W - 190, 49, t, mostrarHablando)
  ctx.fillStyle = mostrarHablando ? '#6ee7b7' : '#94a3b8'
  ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(mostrarHablando ? 'NARRANDO' : 'LISTO', W - 96, 54)
  ctx.restore()

  // Título cinético y línea de acento
  ctx.save()
  ctx.globalAlpha = entrada
  const yTitulo = 122 + (1 - entrada) * 24
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif'
  const lineasTitulo = envolverTexto(ctx, escena.titulo, W - 120, 2)
  lineasTitulo.forEach((lin, i) => ctx.fillText(lin, 56, yTitulo + i * 44))

  const anchoLinea = 220 * easeOutCubic(Math.min(1, progreso01 / 0.22))
  const gradAcento = ctx.createLinearGradient(56, 0, 280, 0)
  gradAcento.addColorStop(0, '#34d399')
  gradAcento.addColorStop(1, '#38bdf8')
  ctx.fillStyle = gradAcento
  dibujarRectRedondeado(ctx, 56, yTitulo + (lineasTitulo.length - 1) * 44 + 14, anchoLinea, 6, 3)
  ctx.fill()
  ctx.restore()
}

/** Dibuja la caja de subtítulos sincronizados y la barra de progreso inferior del canvas. */
export function dibujarSubtituloYBarraProgreso(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  idxEscena: number,
  totalEscenas: number,
  progreso01: number,
): void {
  const W = ANCHO_VIDEO
  const H = ALTO_VIDEO
  const subtituloActual = obtenerSubtituloActivo(escena.narracion, progreso01)

  if (subtituloActual) {
    ctx.save()
    ctx.fillStyle = 'rgba(2, 6, 23, 0.84)'
    dibujarRectRedondeado(ctx, 44, H - 118, W - 88, 94, 22)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    const tamSub = subtituloActual.length > 120 ? 17 : subtituloActual.length > 82 ? 19 : 21
    const interSub = tamSub + 6
    ctx.fillStyle = '#f8fafc'
    ctx.font = `600 ${tamSub}px "Plus Jakarta Sans", system-ui, sans-serif`
    ctx.textAlign = 'center'
    const lineasSub = envolverTexto(ctx, subtituloActual, W - 136, 3)
    const altoSub = (lineasSub.length - 1) * interSub
    const ySub = H - 71 - altoSub / 2 + 6
    lineasSub.forEach((l, i) => ctx.fillText(l, W / 2, ySub + i * interSub))
    ctx.textAlign = 'left'
    ctx.restore()
  }

  const progresoGlobal =
    (idxEscena + Math.max(0, Math.min(1, progreso01))) / Math.max(1, totalEscenas)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.fillRect(0, H - 8, W, 8)
  ctx.fillStyle = '#34d399'
  ctx.fillRect(0, H - 8, W * progresoGlobal, 8)
}
