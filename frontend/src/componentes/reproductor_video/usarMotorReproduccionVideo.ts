/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/usarMotorReproduccionVideo.ts
 * ----------------------------------------------------------------------------
 * Sub-composable encargado del motor de reproducción a 60 FPS (RAF), control
 * de síntesis de voz TTS, reinicio, búsqueda en barra y navegación de escenas.
 * ============================================================================ */

import { nextTick, type ComputedRef, type Ref } from 'vue'
import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import { detenerSintesisVoz, narrarEscenaConVoz } from './narracionVoz'
import { calcularTiempoInicioEscena } from './normalizadorEscenas'

export interface OpcionesMotorReproduccion {
  modoFormato: ComputedRef<FormatoSalidaContenido>
  listaEscenas: ComputedRef<EscenaVideoCapsula[]>
  escenaActual: ComputedRef<EscenaVideoCapsula | null>
  duracionTotalSegundos: ComputedRef<number>
  tiempoTranscurridoSegundos: ComputedRef<number>
  preguntaEfectiva: ComputedRef<PreguntaJuegoClasico | null>
  segundoPausaObjetivo: ComputedRef<number>
  indiceEscena: Ref<number>
  reproduciendo: Ref<boolean>
  vozActiva: Ref<boolean>
  progresoEscena: Ref<number>
  hablandoActualmente: Ref<boolean>
  videoTerminado: Ref<boolean>
  grabandoWebm: () => boolean
  pausaPreguntaActiva: () => boolean
  preguntaSuperada: () => boolean
  activarPausaPregunta: () => void
  pintarFrameActual: () => void
  avanzarTiempoGlobal: (deltaSeg: number) => void
  fijarTiempoGlobal: (valor: number) => void
}

/** Gestiona el bucle RAF a 60 FPS, voz TTS y controles de reproducción/navegación. */
export function usarMotorReproduccionVideo(op: OpcionesMotorReproduccion) {
  let rafId: number | null = null
  let ultimoTimestamp = 0

  /** Detiene la síntesis de voz activa del navegador. */
  function detenerVoz(): void {
    detenerSintesisVoz(() => {
      op.hablandoActualmente.value = false
    })
  }

  /** Alterna la narración por voz on/off. */
  function alternarVoz(): void {
    op.vozActiva.value = !op.vozActiva.value
    if (!op.vozActiva.value) detenerVoz()
  }

  /** Narra la escena actual usando Web Speech API. */
  function narrarEscenaActual(): void {
    narrarEscenaConVoz(op.escenaActual.value, {
      vozActiva: op.vozActiva.value,
      grabandoWebm: op.grabandoWebm(),
      alCambiarHablando: (activo) => {
        op.hablandoActualmente.value = activo
      },
    })
  }

  /** Cancela cualquier requestAnimationFrame pendiente. */
  function detenerBucleRaf(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  /** Pausa reproducción, animación y voz, repintando el frame quieto. */
  function pausar(): void {
    op.reproduciendo.value = false
    detenerBucleRaf()
    detenerVoz()
    op.pintarFrameActual()
  }

  /** Bucle principal a 60 FPS para avanzar progreso, escenas y pausa obligatoria. */
  function bucleVideo60Fps(timestamp: number): void {
    if (!op.reproduciendo.value || !op.escenaActual.value) {
      detenerBucleRaf()
      return
    }
    if (ultimoTimestamp === 0) ultimoTimestamp = timestamp
    const deltaSeg = Math.min(0.1, (timestamp - ultimoTimestamp) / 1000)
    ultimoTimestamp = timestamp
    op.avanzarTiempoGlobal(deltaSeg)

    const durSeg = Math.max(8, Number(op.escenaActual.value.duracion_segundos || 16))
    op.progresoEscena.value += (deltaSeg / durSeg) * 100

    if (
      !op.grabandoWebm() &&
      op.preguntaEfectiva.value &&
      !op.preguntaSuperada() &&
      op.segundoPausaObjetivo.value > 0 &&
      op.tiempoTranscurridoSegundos.value >= op.segundoPausaObjetivo.value
    ) {
      op.pintarFrameActual()
      op.activarPausaPregunta()
      return
    }

    if (op.progresoEscena.value >= 100) {
      const siguienteIdx = op.indiceEscena.value + 1
      if (siguienteIdx < op.listaEscenas.value.length) {
        op.indiceEscena.value = siguienteIdx
        op.progresoEscena.value = 0
        narrarEscenaActual()
      } else if (op.vozActiva.value && op.hablandoActualmente.value && !op.grabandoWebm()) {
        op.progresoEscena.value = 99
      } else {
        op.progresoEscena.value = 100
        op.videoTerminado.value = true
        op.pintarFrameActual()
        pausar()
        return
      }
    }

    op.pintarFrameActual()
    rafId = requestAnimationFrame(bucleVideo60Fps)
  }

  /** Inicia o pausa la reproducción animada del video. */
  function iniciarReproduccion(): void {
    if (op.listaEscenas.value.length === 0 || op.grabandoWebm()) return
    if (op.pausaPreguntaActiva() && !op.preguntaSuperada()) return
    if (op.reproduciendo.value) {
      pausar()
      return
    }
    if (op.videoTerminado.value) {
      op.indiceEscena.value = 0
      op.progresoEscena.value = 0
      op.videoTerminado.value = false
    } else if (op.progresoEscena.value >= 100) {
      op.progresoEscena.value = 0
    }
    op.reproduciendo.value = true
    ultimoTimestamp = 0
    narrarEscenaActual()
    detenerBucleRaf()
    rafId = requestAnimationFrame(bucleVideo60Fps)
  }

  /** Reinicia el video desde el inicio y comienza a reproducirlo. */
  function reiniciarVideo(): void {
    pausar()
    op.indiceEscena.value = 0
    op.progresoEscena.value = 0
    op.videoTerminado.value = false
    op.fijarTiempoGlobal(0)
    nextTick(() => iniciarReproduccion())
  }

  /** Adelanta o retrocede el video según el porcentaje clicado en la barra. */
  function buscarEnBarraVideo(ratio: number): void {
    if (op.grabandoWebm() || op.listaEscenas.value.length === 0) return
    const ratioClamped = Math.max(0, Math.min(0.99, ratio))
    const segDestino = ratioClamped * op.duracionTotalSegundos.value
    if (
      op.preguntaEfectiva.value &&
      !op.preguntaSuperada() &&
      op.segundoPausaObjetivo.value > 0 &&
      segDestino >= op.segundoPausaObjetivo.value
    ) {
      op.progresoEscena.value =
        (op.segundoPausaObjetivo.value / Math.max(1, op.duracionTotalSegundos.value)) * 100
      op.pintarFrameActual()
      op.activarPausaPregunta()
      return
    }
    op.indiceEscena.value = 0
    op.progresoEscena.value = ratioClamped * 100
    op.videoTerminado.value = false
    op.pintarFrameActual()
  }

  /** Navega directamente a una escena o diapositiva respetando la pausa al 50%. */
  function irAEscena(idx: number): void {
    if (op.grabandoWebm()) return
    const destino = Math.max(0, Math.min(op.listaEscenas.value.length - 1, idx))
    if (
      op.modoFormato.value === 'video' &&
      op.preguntaEfectiva.value &&
      !op.preguntaSuperada() &&
      op.segundoPausaObjetivo.value > 0 &&
      calcularTiempoInicioEscena(op.listaEscenas.value, destino) >= op.segundoPausaObjetivo.value
    ) {
      op.activarPausaPregunta()
      return
    }
    op.indiceEscena.value = destino
    op.progresoEscena.value = 0
    op.videoTerminado.value = false
    op.pintarFrameActual()
    if (op.reproduciendo.value) narrarEscenaActual()
  }

  return {
    pausar,
    alternarVoz,
    iniciarReproduccion,
    reiniciarVideo,
    buscarEnBarraVideo,
    irAEscena,
  }
}
