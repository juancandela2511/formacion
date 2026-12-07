/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/usarPausaYExportacionVideo.ts
 * ----------------------------------------------------------------------------
 * Sub-composable encargado de la pausa interactiva obligatoria al 50%, la
 * sincronización con `<video>` HTML5, pantalla completa y la exportación a
 * imagen `.png` o video animado `.webm`.
 * ============================================================================ */

import { nextTick, ref, type ComputedRef, type Ref } from 'vue'
import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import { descargarInfografiaPng, grabarYDescargarWebm } from './exportacionMedia'
import type { EmbedExternoInfo } from './normalizadorEscenas'
import { dibujarFrameVideo, dibujarPosterInfografia } from './renderizadorVideo'

export interface OpcionesPausaYExportacion {
  titulo: () => string
  modoFormato: ComputedRef<FormatoSalidaContenido>
  listaEscenas: ComputedRef<EscenaVideoCapsula[]>
  preguntaEfectiva: ComputedRef<PreguntaJuegoClasico | null>
  embedExterno: ComputedRef<EmbedExternoInfo>
  canvasRef: Ref<HTMLCanvasElement | null>
  contenedorPlayerRef: Ref<HTMLElement | null>
  videoHtmlRef: Ref<HTMLVideoElement | null>
  pausar: () => void
  pintarFrameActual: () => void
  iniciarReproduccion: () => void
}

/** Gestiona la pregunta de pausa al 50%, pantalla completa y exportación de medios. */
export function usarPausaYExportacionVideo(opciones: OpcionesPausaYExportacion) {
  const grabandoWebm = ref(false)
  const progresoGrabacion = ref(0)
  const mensajeVideo = ref('')

  const pausaPreguntaActiva = ref(false)
  const preguntaSuperada = ref(false)
  const opcionSeleccionada = ref<number | null>(null)
  const intentoFallido = ref(false)

  /** Restablece el estado de la pregunta interactiva al cambiar de video. */
  function reiniciarEstadoPregunta(): void {
    pausaPreguntaActiva.value = false
    preguntaSuperada.value = false
    opcionSeleccionada.value = null
    intentoFallido.value = false
  }

  /** Pausa el reproductor y muestra la pantalla de pregunta obligatoria al 50%. */
  function activarPausaPregunta(): void {
    opciones.pausar()
    opciones.videoHtmlRef.value?.pause()
    pausaPreguntaActiva.value = true
    opcionSeleccionada.value = null
    intentoFallido.value = false
  }

  /** Evalúa la opción elegida por el estudiante en la pregunta de pausa. */
  function responderPreguntaMitad(opIdx: number): void {
    if (!opciones.preguntaEfectiva.value) return
    opcionSeleccionada.value = opIdx
    if (opIdx === opciones.preguntaEfectiva.value.indice_correcto) {
      intentoFallido.value = false
      preguntaSuperada.value = true
    } else {
      intentoFallido.value = true
    }
  }

  /** Desbloquea y reanuda el video tras responder correctamente la pausa. */
  function continuarDespuesDePregunta(): void {
    if (!preguntaSuperada.value) return
    pausaPreguntaActiva.value = false
    if (opciones.embedExterno.value.tipo === 'video' && opciones.videoHtmlRef.value) {
      opciones.videoHtmlRef.value.play().catch(() => {})
      return
    }
    nextTick(() => opciones.iniciarReproduccion())
  }

  /** Dispara la pausa obligatoria cuando un `<video>` HTML5 alcanza el segundo objetivo. */
  function alActualizarTiempoVideo(): void {
    const v = opciones.videoHtmlRef.value
    const preg = opciones.preguntaEfectiva.value
    if (!v || !preg || preguntaSuperada.value || !v.duration) return
    const objetivo =
      preg.segundo_pausa && preg.segundo_pausa > 0
        ? Math.min(v.duration, preg.segundo_pausa)
        : v.duration * 0.5
    if (v.currentTime >= objetivo) {
      v.currentTime = objetivo
      activarPausaPregunta()
    }
  }

  /** Alterna pantalla completa sobre el contenedor principal del reproductor. */
  function alternarPantallaCompleta(): void {
    const el = opciones.contenedorPlayerRef.value
    if (!el) return
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    } else {
      el.requestFullscreen?.().catch(() => {})
    }
  }

  /** Descarga el póster infográfico en formato `.png`. */
  function descargarFotoPng(): void {
    const canvas = opciones.canvasRef.value
    if (!canvas) return
    mensajeVideo.value = descargarInfografiaPng(canvas, () => {
      dibujarPosterInfografia(canvas, opciones.titulo(), opciones.listaEscenas.value)
    })
  }

  /** Graba el video animado desde el canvas HD y descarga el archivo `.webm`. */
  async function exportarVideoWebm(): Promise<void> {
    const canvas = opciones.canvasRef.value
    if (grabandoWebm.value || !canvas || opciones.listaEscenas.value.length === 0) return

    opciones.pausar()
    pausaPreguntaActiva.value = false
    mensajeVideo.value = ''
    grabandoWebm.value = true
    progresoGrabacion.value = 0

    try {
      mensajeVideo.value = await grabarYDescargarWebm({
        canvas,
        titulo: opciones.titulo(),
        listaEscenas: opciones.listaEscenas.value,
        dibujarFrame: (esc, sIdx, p01, tGrab) => {
          dibujarFrameVideo({
            canvas,
            tituloBase: opciones.titulo(),
            modoFormato: opciones.modoFormato.value,
            totalEscenas: opciones.listaEscenas.value.length,
            escena: esc,
            idxEscena: sIdx,
            progreso01: p01,
            tiempoGlobal: tGrab,
            mostrarHablando: true,
          })
        },
        alProgreso: (pct) => {
          progresoGrabacion.value = pct
        },
      })
    } catch {
      mensajeVideo.value = 'No se pudo exportar el archivo de video en este navegador.'
    } finally {
      grabandoWebm.value = false
      progresoGrabacion.value = 0
      opciones.pintarFrameActual()
    }
  }

  return {
    grabandoWebm,
    progresoGrabacion,
    mensajeVideo,
    pausaPreguntaActiva,
    preguntaSuperada,
    opcionSeleccionada,
    intentoFallido,
    reiniciarEstadoPregunta,
    activarPausaPregunta,
    responderPreguntaMitad,
    continuarDespuesDePregunta,
    alActualizarTiempoVideo,
    alternarPantallaCompleta,
    descargarFotoPng,
    exportarVideoWebm,
  }
}
