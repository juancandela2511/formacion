/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/usarReproductorVideo.ts
 * ----------------------------------------------------------------------------
 * Composable Vue principal que integra las propiedades computadas del video,
 * el pintado en Canvas HD, el motor de reproducción a 60 FPS y el sub-composable
 * de pausa obligatoria al 50% y exportación multimedia.
 * ============================================================================ */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import {
  calcularDuracionTotal,
  calcularTiempoInicioEscena,
  resolverEmbedExterno,
  resolverPreguntaEfectiva,
  unificarEscenasVideo,
} from './normalizadorEscenas'
import { dibujarFrameVideo, dibujarPosterInfografia } from './renderizadorVideo'
import { usarMotorReproduccionVideo } from './usarMotorReproduccionVideo'
import { usarPausaYExportacionVideo } from './usarPausaYExportacionVideo'

export interface PropsReproductorVideo {
  titulo: string
  urlVideo?: string
  formatoSalida?: FormatoSalidaContenido
  escenas?: EscenaVideoCapsula[]
  preguntaPausaMitad?: PreguntaJuegoClasico | null
}

/** Composable principal de estado y control del reproductor de video animado. */
export function usarReproductorVideo(props: PropsReproductorVideo) {
  const modoFormato = computed<FormatoSalidaContenido>(() => props.formatoSalida || 'video')

  const canvasRef = ref<HTMLCanvasElement | null>(null)
  const contenedorPlayerRef = ref<HTMLElement | null>(null)
  const videoHtmlRef = ref<HTMLVideoElement | null>(null)

  const indiceEscena = ref(0)
  const reproduciendo = ref(false)
  const vozActiva = ref(true)
  const progresoEscena = ref(0)
  const hablandoActualmente = ref(false)
  const videoTerminado = ref(false)

  let tiempoAnimacionGlobal = 0

  const listaEscenas = computed<EscenaVideoCapsula[]>(() => {
    const base = Array.isArray(props.escenas) ? props.escenas : []
    return unificarEscenasVideo(base, modoFormato.value, props.titulo)
  })
  const escenaActual = computed<EscenaVideoCapsula | null>(
    () => listaEscenas.value[indiceEscena.value] || null,
  )
  const duracionTotalSegundos = computed(() => calcularDuracionTotal(listaEscenas.value))
  const tiempoTranscurridoSegundos = computed(() => {
    const base = calcularTiempoInicioEscena(listaEscenas.value, indiceEscena.value)
    const durAct = Math.max(8, Number(escenaActual.value?.duracion_segundos || 16))
    return Math.min(duracionTotalSegundos.value, base + (progresoEscena.value / 100) * durAct)
  })
  const porcentajeGlobalVideo = computed(() => {
    if (duracionTotalSegundos.value <= 0) return 0
    return Math.max(
      0,
      Math.min(100, (tiempoTranscurridoSegundos.value / duracionTotalSegundos.value) * 100),
    )
  })
  const preguntaEfectiva = computed(() => resolverPreguntaEfectiva(props.preguntaPausaMitad))
  const segundoPausaObjetivo = computed<number>(() => {
    if (!preguntaEfectiva.value) return 0
    const sp = Number(preguntaEfectiva.value.segundo_pausa || 0)
    return sp > 0
      ? Math.min(duracionTotalSegundos.value, sp)
      : Math.max(1, Math.round(duracionTotalSegundos.value * 0.5))
  })
  const porcentajeMarcadorPausa = computed(() => {
    if (!preguntaEfectiva.value || duracionTotalSegundos.value <= 0) return 0
    return Math.max(5, Math.min(95, (segundoPausaObjetivo.value / duracionTotalSegundos.value) * 100))
  })
  const embedExterno = computed(() =>
    resolverEmbedExterno(props.urlVideo, listaEscenas.value.length > 0),
  )

  /** Pinta el frame actual en el canvas según el formato activo. */
  function pintarFrameActual(): void {
    const canvas = canvasRef.value
    if (!canvas) return
    if (modoFormato.value === 'foto') {
      dibujarPosterInfografia(canvas, props.titulo, listaEscenas.value)
      return
    }
    if (!escenaActual.value) return
    const esPortadaInicial =
      modoFormato.value === 'diapositiva' ||
      (!reproduciendo.value && !pausaYExport.grabandoWebm.value && progresoEscena.value === 0)
    dibujarFrameVideo({
      canvas,
      tituloBase: props.titulo,
      modoFormato: modoFormato.value,
      totalEscenas: listaEscenas.value.length,
      escena: escenaActual.value,
      idxEscena: indiceEscena.value,
      progreso01: esPortadaInicial ? 0.92 : progresoEscena.value / 100,
      tiempoGlobal: tiempoAnimacionGlobal,
      mostrarHablando: reproduciendo.value && (hablandoActualmente.value || vozActiva.value),
    })
  }

  const pausaYExport = usarPausaYExportacionVideo({
    titulo: () => props.titulo,
    modoFormato,
    listaEscenas,
    preguntaEfectiva,
    embedExterno,
    canvasRef,
    contenedorPlayerRef,
    videoHtmlRef,
    pausar: () => motor.pausar(),
    pintarFrameActual,
    iniciarReproduccion: () => motor.iniciarReproduccion(),
  })

  const motor = usarMotorReproduccionVideo({
    modoFormato,
    listaEscenas,
    escenaActual,
    duracionTotalSegundos,
    tiempoTranscurridoSegundos,
    preguntaEfectiva,
    segundoPausaObjetivo,
    indiceEscena,
    reproduciendo,
    vozActiva,
    progresoEscena,
    hablandoActualmente,
    videoTerminado,
    grabandoWebm: () => pausaYExport.grabandoWebm.value,
    pausaPreguntaActiva: () => pausaYExport.pausaPreguntaActiva.value,
    preguntaSuperada: () => pausaYExport.preguntaSuperada.value,
    activarPausaPregunta: () => pausaYExport.activarPausaPregunta(),
    pintarFrameActual,
    avanzarTiempoGlobal: (deltaSeg) => {
      tiempoAnimacionGlobal += deltaSeg
    },
    fijarTiempoGlobal: (valor) => {
      tiempoAnimacionGlobal = valor
    },
  })

  watch(
    () => [props.escenas, props.urlVideo],
    () => {
      motor.pausar()
      indiceEscena.value = 0
      progresoEscena.value = 0
      videoTerminado.value = false
      pausaYExport.reiniciarEstadoPregunta()
      tiempoAnimacionGlobal = 0.6
      nextTick(() => pintarFrameActual())
    },
  )

  onMounted(() => {
    tiempoAnimacionGlobal = 0.6
    nextTick(() => pintarFrameActual())
  })
  onBeforeUnmount(() => motor.pausar())

  return {
    modoFormato,
    canvasRef,
    contenedorPlayerRef,
    videoHtmlRef,
    indiceEscena,
    reproduciendo,
    vozActiva,
    videoTerminado,
    listaEscenas,
    escenaActual,
    duracionTotalSegundos,
    tiempoTranscurridoSegundos,
    porcentajeGlobalVideo,
    porcentajeMarcadorPausa,
    preguntaEfectiva,
    segundoPausaObjetivo,
    embedExterno,
    ...motor,
    ...pausaYExport,
  }
}
