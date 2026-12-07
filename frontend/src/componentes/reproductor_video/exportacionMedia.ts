/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/exportacionMedia.ts
 * ----------------------------------------------------------------------------
 * Utilidades de exportación multimedia desde el Canvas HD:
 * - Descarga directa de póster infográfico como imagen `.png`.
 * - Grabación y exportación de video animado real `.webm` con `MediaRecorder`.
 * ============================================================================ */

import type { EscenaVideoCapsula } from '../../tipos/modelos'

/** Genera y descarga la infografía actual del canvas como archivo `.png`. */
export function descargarInfografiaPng(
  canvas: HTMLCanvasElement,
  dibujarPoster: () => void,
): string {
  dibujarPoster()
  const enlace = document.createElement('a')
  enlace.href = canvas.toDataURL('image/png')
  enlace.download = 'infografia-formacion.png'
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  return 'Imagen infográfica (.png) descargada.'
}

/** Construye un nombre de archivo seguro (slug) a partir del título del video. */
function construirSlugArchivo(titulo: string): string {
  return String(titulo || 'video-animado')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42)
}

export interface OpcionesExportacionWebm {
  canvas: HTMLCanvasElement
  titulo: string
  listaEscenas: EscenaVideoCapsula[]
  dibujarFrame: (escena: EscenaVideoCapsula, idx: number, p01: number, tGrab: number) => void
  alProgreso: (porcentaje: number) => void
}

/** Captura el canvas a 30 FPS con MediaRecorder y descarga el video `.webm`. */
export async function grabarYDescargarWebm(opciones: OpcionesExportacionWebm): Promise<string> {
  const { canvas, titulo, listaEscenas, dibujarFrame, alProgreso } = opciones
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    return 'Tu navegador no soporta grabación directa de video .webm.'
  }

  const stream = canvas.captureStream(30)
  const tiposMime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  const mimeElegido = tiposMime.find((t) => MediaRecorder.isTypeSupported(t)) || ''
  const recorder = new MediaRecorder(
    stream,
    mimeElegido ? { mimeType: mimeElegido, videoBitsPerSecond: 3_500_000 } : undefined,
  )

  const chunks: BlobPart[] = []
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data)
  }

  const finGrabacion = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeElegido || 'video/webm' }))
  })

  recorder.start(200)

  const fps = 30
  const msFrame = 1000 / fps
  const totalEscenas = listaEscenas.length
  let tGrab = 0

  for (let sIdx = 0; sIdx < totalEscenas; sIdx++) {
    const esc = listaEscenas[sIdx]
    const durExportSeg = Math.min(4.8, Math.max(3.5, (esc.duracion_segundos || 10) * 0.45))
    const frames = Math.round(durExportSeg * fps)
    for (let f = 0; f < frames; f++) {
      const p01 = f / Math.max(1, frames - 1)
      tGrab += 1 / fps
      dibujarFrame(esc, sIdx, p01, tGrab)
      alProgreso(Math.round(((sIdx + p01) / totalEscenas) * 100))
      await new Promise((r) => setTimeout(r, msFrame))
    }
  }

  recorder.stop()
  const blob = await finGrabacion
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = `${construirSlugArchivo(titulo) || 'video-animado'}.webm`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'Video animado (.webm) descargado correctamente.'
}
