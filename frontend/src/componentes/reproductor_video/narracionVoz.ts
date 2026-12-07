/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/narracionVoz.ts
 * ----------------------------------------------------------------------------
 * Módulo encapsulado de narración por voz (Web Speech API / speechSynthesis)
 * para leer la escena actual sincronizada con la reproducción del video.
 * ============================================================================ */

import type { EscenaVideoCapsula } from '../../tipos/modelos'
import { limpiarAbreviaturasHora } from './utilidadesCanvas'

/** Cancela cualquier narración activa en el navegador. */
export function detenerSintesisVoz(alDetener: () => void): void {
  alDetener()
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

/** Inicia la narración en español de la escena actual usando SpeechSynthesis. */
export function narrarEscenaConVoz(
  escena: EscenaVideoCapsula | null,
  opciones: {
    vozActiva: boolean
    grabandoWebm: boolean
    alCambiarHablando: (hablando: boolean) => void
  },
): void {
  detenerSintesisVoz(() => opciones.alCambiarHablando(false))
  if (!opciones.vozActiva || !escena || opciones.grabandoWebm) return
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return

  const narracionLimpia = limpiarAbreviaturasHora(escena.narracion || '')
  const texto = narracionLimpia || limpiarAbreviaturasHora(escena.titulo || '')
  if (!texto) return

  const utter = new SpeechSynthesisUtterance(texto)
  utter.lang = 'es-ES'
  utter.rate = 0.98
  utter.onstart = () => opciones.alCambiarHablando(true)
  utter.onend = () => opciones.alCambiarHablando(false)
  utter.onerror = () => opciones.alCambiarHablando(false)
  window.speechSynthesis.speak(utter)
}
