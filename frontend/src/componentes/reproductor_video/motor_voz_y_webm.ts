// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/motor_voz_y_webm.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la narración de voz sintetizada por escena (`speechSynthesis`) y
//   la exportación directa del Canvas HD a archivo descargable `.webm` mediante
//   `MediaRecorder`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `dibujarFrameVideoCanvas` desde: `./dibujo_escenas_canvas.ts`.
//   - Consumido por: `../ReproductorVideoCapsula.vue`.
// ==============================================================================

import type { EscenaVideoCapsula, FormatoSalidaContenido } from '../../tipos/modelos'
import { dibujarFrameVideoCanvas } from './dibujo_escenas_canvas'
import { limpiarAbreviaturasHora } from './utilidades_video_capsula'

// [BLOQUE 1 - NARRACIÓN SINTETIZADA]:
export function detenerVozCapsula(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function narrarEscenaCapsula(
  escena: EscenaVideoCapsula | null,
  callbacks: { onAlIniciar: () => void; onAlTerminar: () => void },
): void {
  detenerVozCapsula()
  if (!escena || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const texto =
    limpiarAbreviaturasHora(escena.narracion || '') ||
    limpiarAbreviaturasHora(escena.titulo || '')
  if (!texto) return

  const utter = new SpeechSynthesisUtterance(texto)
  utter.lang = 'es-ES'
  utter.rate = 0.98
  utter.onstart = () => callbacks.onAlIniciar()
  utter.onend = () => callbacks.onAlTerminar()
  utter.onerror = () => callbacks.onAlTerminar()
  window.speechSynthesis.speak(utter)
}

// [BLOQUE 2 - GRABACIÓN Y DESCARGA EN FORMATO .WEBM]:
export async function exportarCapsulaAWebm(
  canvas: HTMLCanvasElement,
  escenas: EscenaVideoCapsula[],
  titulo: string,
  formato: FormatoSalidaContenido,
  onProgreso: (porcentaje: number) => void,
): Promise<boolean> {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) return false
  const ctx = canvas.getContext('2d')
  if (!ctx) return false

  const stream = canvas.captureStream(30)
  const mimeElegido =
    ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
      MediaRecorder.isTypeSupported(t),
    ) || ''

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
  let tGrab = 0

  for (let sIdx = 0; sIdx < escenas.length; sIdx++) {
    const esc = escenas[sIdx]
    const durExport = Math.min(4.8, Math.max(3.5, (esc.duracion_segundos || 10) * 0.45))
    const frames = Math.round(durExport * fps)
    for (let f = 0; f < frames; f++) {
      const p01 = f / Math.max(1, frames - 1)
      tGrab += 1 / fps
      dibujarFrameVideoCanvas(ctx, esc, titulo, sIdx, escenas.length, formato, p01, tGrab, true)
      onProgreso(Math.round(((sIdx + p01) / escenas.length) * 100))
      await new Promise((r) => setTimeout(r, msFrame))
    }
  }

  recorder.stop()
  const blob = await finGrabacion
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  const slug = String(titulo || 'video-animado')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42)
  enlace.href = url
  enlace.download = `${slug || 'video-animado'}.webm`
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return true
}
