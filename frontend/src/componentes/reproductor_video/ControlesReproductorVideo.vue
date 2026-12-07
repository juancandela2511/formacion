<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/ControlesReproductorVideo.vue
---------------------------------------------------------------------------------
Barra inferior de controles adaptada al formato activo (`foto`, `diapositiva`
o `video`): descarga PNG, navegación de diapositivas, barra de progreso continua
con marcador de pausa al 50%, play/pausa, reinicio, voz, exportación `.webm` y
pantalla completa.
============================================================================= -->

<script setup lang="ts">
import type { FormatoSalidaContenido } from '../../tipos/modelos'
import { formatearTiempo } from './utilidadesCanvas'

defineProps<{
  modoFormato: FormatoSalidaContenido
  indiceEscena: number
  totalEscenas: number
  reproduciendo: boolean
  grabandoWebm: boolean
  progresoGrabacion: number
  vozActiva: boolean
  porcentajeGlobalVideo: number
  porcentajeMarcadorPausa: number
  tiempoTranscurridoSegundos: number
  duracionTotalSegundos: number
  tienePregunta: boolean
  preguntaSuperada: boolean
  segundoPausaObjetivo: number
  mensajeVideo: string
}>()

const emit = defineEmits<{
  descargarPng: []
  pantallaCompleta: []
  irEscena: [idx: number]
  buscarBarra: [ratio: number]
  reproducirPausar: []
  reiniciar: []
  alternarVoz: []
  exportarWebm: []
}>()

/** Calcula el porcentaje clicado sobre la barra de progreso y lo emite al padre. */
function alClicBarra(evento: MouseEvent): void {
  const barra = evento.currentTarget as HTMLElement | null
  if (!barra) return
  const rect = barra.getBoundingClientRect()
  if (rect.width <= 0) return
  emit('buscarBarra', (evento.clientX - rect.left) / rect.width)
}
</script>

<template>
  <!-- Controles para Foto / Infografía -->
  <div
    v-if="modoFormato === 'foto'"
    class="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-xs sm:px-5"
  >
    <span class="font-bold text-emerald-300">Formato: Foto / Infografía Resumida</span>
    <div class="flex items-center gap-2">
      <button
        type="button"
        @click="emit('descargarPng')"
        class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
      >
        Descargar Imagen (.png)
      </button>
      <button
        type="button"
        @click="emit('pantallaCompleta')"
        class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
      >
        ⛶
      </button>
    </div>
  </div>

  <!-- Controles para Diapositivas -->
  <div
    v-else-if="modoFormato === 'diapositiva'"
    class="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-xs sm:px-5"
  >
    <div class="flex items-center gap-2">
      <button
        type="button"
        :disabled="indiceEscena === 0"
        @click="emit('irEscena', indiceEscena - 1)"
        class="rounded-full border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
      >
        ← Anterior
      </button>
      <span class="font-mono text-xs font-black text-emerald-300">
        Diapositiva {{ indiceEscena + 1 }} / {{ totalEscenas }}
      </span>
      <button
        type="button"
        :disabled="indiceEscena >= totalEscenas - 1"
        @click="emit('irEscena', indiceEscena + 1)"
        class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 disabled:opacity-40"
      >
        Siguiente →
      </button>
    </div>
    <button
      type="button"
      @click="emit('pantallaCompleta')"
      class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
    >
      ⛶
    </button>
  </div>

  <!-- Barra de Progreso Continua Única + Controles (Modo Video Corto Sin Partes) -->
  <div v-else class="space-y-2.5 bg-slate-900 px-4 py-3 sm:px-5">
    <div
      role="slider"
      tabindex="0"
      :aria-valuenow="Math.round(porcentajeGlobalVideo)"
      aria-valuemin="0"
      aria-valuemax="100"
      @click="alClicBarra"
      class="relative h-2.5 w-full cursor-pointer overflow-hidden rounded-full bg-slate-700"
      title="Avance continuo del video"
    >
      <div
        class="h-full rounded-full bg-emerald-400 transition-all duration-100"
        :style="{ width: `${porcentajeGlobalVideo}%` }"
      ></div>
      <span
        v-if="tienePregunta && !preguntaSuperada"
        class="pointer-events-none absolute top-0 bottom-0 w-1.5 bg-amber-400 shadow"
        :style="{ left: `${porcentajeMarcadorPausa}%` }"
      ></span>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          :disabled="grabandoWebm"
          @click="emit('reproducirPausar')"
          class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <svg v-if="!reproduciendo" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
          <svg v-else class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" />
            <rect x="14" y="4" width="4" height="16" />
          </svg>
          <span>{{ reproduciendo ? 'Pausar' : 'Reproducir' }}</span>
        </button>

        <button
          type="button"
          :disabled="grabandoWebm"
          @click="emit('reiniciar')"
          class="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          title="Reiniciar video"
        >
          ↺
        </button>

        <span class="font-mono text-[11px] font-bold text-slate-300">
          {{ formatearTiempo(tiempoTranscurridoSegundos) }} / {{ formatearTiempo(duracionTotalSegundos) }}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <span
          v-if="tienePregunta"
          class="rounded-full px-2.5 py-1 text-[10px] font-black"
          :class="preguntaSuperada ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'"
        >
          {{ preguntaSuperada ? '✓ Pregunta superada' : `Pregunta al ${segundoPausaObjetivo}s` }}
        </span>

        <button
          type="button"
          @click="emit('alternarVoz')"
          class="rounded-full border px-3 py-1 text-[11px] font-bold"
          :class="
            vozActiva
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-slate-700 bg-slate-800 text-slate-400'
          "
        >
          {{ vozActiva ? 'Voz: ON' : 'Voz: OFF' }}
        </button>

        <button
          type="button"
          :disabled="grabandoWebm"
          @click="emit('exportarWebm')"
          class="rounded-full border border-sky-400/40 bg-sky-500/20 px-3 py-1 text-[11px] font-black text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
          title="Descargar archivo de video animado .webm"
        >
          {{ grabandoWebm ? `${progresoGrabacion}%` : 'Descargar .webm' }}
        </button>

        <button
          type="button"
          @click="emit('pantallaCompleta')"
          class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
          title="Pantalla completa"
        >
          ⛶
        </button>
      </div>
    </div>

    <p v-if="mensajeVideo" class="text-[11px] font-bold text-emerald-300">
      {{ mensajeVideo }}
    </p>
  </div>
</template>
