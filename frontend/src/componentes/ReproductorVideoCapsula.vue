<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ReproductorVideoCapsula.vue
---------------------------------------------------------------------------------
Reproductor principal de Videos Animados Explicativos (Canvas HD 1280×720 a
60 FPS + exportación `.webm` / `.png`) y videos externos MP4/iframe, con pausa
interactiva obligatoria al 50% en flujo completo sin recortes.
Delega el renderizado, estado y controles a la carpeta `./reproductor_video/`.
============================================================================= -->

<script setup lang="ts">
import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../tipos/modelos'
import ControlesReproductorVideo from './reproductor_video/ControlesReproductorVideo.vue'
import PausaPreguntaVideo from './reproductor_video/PausaPreguntaVideo.vue'
import { usarReproductorVideo } from './reproductor_video/usarReproductorVideo'
import { ALTO_VIDEO, ANCHO_VIDEO } from './reproductor_video/utilidadesCanvas'

const props = defineProps<{
  titulo: string
  urlVideo?: string
  formatoSalida?: FormatoSalidaContenido
  escenas?: EscenaVideoCapsula[]
  preguntaPausaMitad?: PreguntaJuegoClasico | null
}>()

const {
  modoFormato,
  canvasRef,
  contenedorPlayerRef,
  videoHtmlRef,
  indiceEscena,
  reproduciendo,
  vozActiva,
  videoTerminado,
  grabandoWebm,
  progresoGrabacion,
  mensajeVideo,
  pausaPreguntaActiva,
  preguntaSuperada,
  opcionSeleccionada,
  intentoFallido,
  listaEscenas,
  escenaActual,
  duracionTotalSegundos,
  tiempoTranscurridoSegundos,
  porcentajeGlobalVideo,
  porcentajeMarcadorPausa,
  preguntaEfectiva,
  segundoPausaObjetivo,
  embedExterno,
  iniciarReproduccion,
  reiniciarVideo,
  buscarEnBarraVideo,
  irAEscena,
  responderPreguntaMitad,
  continuarDespuesDePregunta,
  alActualizarTiempoVideo,
  alternarPantallaCompleta,
  alternarVoz,
  descargarFotoPng,
  exportarVideoWebm,
} = usarReproductorVideo(props)
</script>

<template>
  <div
    ref="contenedorPlayerRef"
    class="rounded-[1.75rem] border border-slate-200 bg-slate-950 text-white shadow-lg"
  >
    <!-- Pausa interactiva obligatoria al 50% (en flujo normal — cero recortes) -->
    <PausaPreguntaVideo
      v-if="pausaPreguntaActiva && preguntaEfectiva"
      :pregunta="preguntaEfectiva"
      :pregunta-superada="preguntaSuperada"
      :opcion-seleccionada="opcionSeleccionada"
      :intento-fallido="intentoFallido"
      @responder="responderPreguntaMitad"
      @continuar="continuarDespuesDePregunta"
    />

    <!-- Modo 1: Video externo MP4/WebM -->
    <div
      v-if="embedExterno.tipo === 'video'"
      v-show="!pausaPreguntaActiva"
      class="aspect-video w-full overflow-hidden rounded-[1.75rem] bg-black"
    >
      <video
        ref="videoHtmlRef"
        :src="embedExterno.src"
        controls
        @timeupdate="alActualizarTiempoVideo"
        @seeking="alActualizarTiempoVideo"
        class="h-full w-full"
      ></video>
    </div>

    <!-- Modo 1b: Video externo en iframe (YouTube / Vimeo / externo) -->
    <div
      v-else-if="embedExterno.tipo === 'iframe'"
      v-show="!pausaPreguntaActiva"
      class="aspect-video w-full overflow-hidden rounded-[1.75rem] bg-black"
    >
      <iframe
        :src="embedExterno.src"
        class="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowfullscreen
      ></iframe>
    </div>

    <!-- Modo 2: Video animado HD (Canvas 1280×720 a 60 FPS + exportación .webm/.png) -->
    <div
      v-else-if="escenaActual"
      v-show="!pausaPreguntaActiva"
      class="flex flex-col overflow-hidden rounded-[1.75rem]"
    >
      <div class="relative aspect-video w-full bg-slate-950">
        <canvas
          ref="canvasRef"
          :width="ANCHO_VIDEO"
          :height="ALTO_VIDEO"
          @click="iniciarReproduccion"
          class="h-full w-full cursor-pointer object-contain"
        ></canvas>

        <!-- Botón central de Play cuando el video está pausado -->
        <button
          v-if="modoFormato === 'video' && !reproduciendo && !grabandoWebm"
          type="button"
          @click="iniciarReproduccion"
          class="btn-sin-capsula absolute inset-0 flex flex-col items-center justify-center bg-slate-950/35 transition hover:bg-slate-950/20"
        >
          <span class="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-2xl ring-8 ring-emerald-400/25 transition hover:scale-105">
            <svg class="ml-1 h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          </span>
          <span class="mt-3 rounded-full bg-slate-950/80 px-4 py-1 text-xs font-black text-white">
            {{ videoTerminado ? 'Ver video animado de nuevo' : 'Reproducir Video Animado' }}
          </span>
        </button>

        <!-- Indicador durante exportación a .webm -->
        <div
          v-if="grabandoWebm"
          class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-xs"
        >
          <div class="rounded-2xl border border-emerald-400/50 bg-slate-900 px-6 py-4 text-center shadow-2xl">
            <p class="text-xs font-black text-emerald-300">
              Renderizando video animado (.webm)... {{ progresoGrabacion }}%
            </p>
            <div class="mt-2.5 h-2 w-56 overflow-hidden rounded-full bg-slate-700">
              <div
                class="h-full bg-emerald-400 transition-all duration-150"
                :style="{ width: `${progresoGrabacion}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <ControlesReproductorVideo
        :modo-formato="modoFormato"
        :indice-escena="indiceEscena"
        :total-escenas="listaEscenas.length"
        :reproduciendo="reproduciendo"
        :grabando-webm="grabandoWebm"
        :progreso-grabacion="progresoGrabacion"
        :voz-activa="vozActiva"
        :porcentaje-global-video="porcentajeGlobalVideo"
        :porcentaje-marcador-pausa="porcentajeMarcadorPausa"
        :tiempo-transcurrido-segundos="tiempoTranscurridoSegundos"
        :duracion-total-segundos="duracionTotalSegundos"
        :tiene-pregunta="Boolean(preguntaEfectiva)"
        :pregunta-superada="preguntaSuperada"
        :segundo-pausa-objetivo="segundoPausaObjetivo"
        :mensaje-video="mensajeVideo"
        @descargar-png="descargarFotoPng"
        @pantalla-completa="alternarPantallaCompleta"
        @ir-escena="irAEscena"
        @buscar-barra="buscarEnBarraVideo"
        @reproducir-pausar="iniciarReproduccion"
        @reiniciar="reiniciarVideo"
        @alternar-voz="alternarVoz"
        @exportar-webm="exportarVideoWebm"
      />
    </div>
  </div>
</template>
