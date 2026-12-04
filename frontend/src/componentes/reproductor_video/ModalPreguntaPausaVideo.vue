<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/ModalPreguntaPausaVideo.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pantalla de pausa interactiva obligatoria al 50% de reproducción del video.
  Se despliega en flujo completo sin recorte vertical para que el enunciado,
  opciones A/B/C y explicación de desbloqueo sean siempre legibles.

¿Con qué otros archivos se conecta?
  - Consumido por: `../ReproductorVideoCapsula.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { PreguntaJuegoClasico } from '../../tipos/modelos'

defineProps<{
  pregunta: PreguntaJuegoClasico
  preguntaSuperada: boolean
  opcionSeleccionada: number | null
  intentoFallido: boolean
}>()

const emitir = defineEmits<{
  (evento: 'responder', indice: number): void
  (evento: 'continuar'): void
}>()
</script>

<!-- [BLOQUE 2 - RETO DE DESBLOQUEO DEL VIDEO]: -->
<template>
  <div class="flex flex-col items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-[#151845] to-slate-950 p-5 sm:p-7">
    <div class="w-full max-w-2xl space-y-4 rounded-[1.5rem] border-2 border-amber-400/80 bg-slate-900/95 p-5 shadow-2xl sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-black uppercase text-slate-950">
          <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          Pausa al 50% · Pregunta Rápida
        </span>
        <span class="text-[11px] font-bold text-slate-300">Responde bien para continuar</span>
      </div>

      <h4 class="break-words text-sm font-black leading-snug text-white sm:text-base">{{ pregunta.pregunta }}</h4>

      <div class="space-y-2.5">
        <button
          v-for="(op, idx) in pregunta.opciones"
          :key="idx"
          type="button"
          :disabled="preguntaSuperada"
          @click="emitir('responder', idx)"
          class="btn-sin-capsula flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-xs font-bold leading-snug transition sm:text-sm"
          :class="
            preguntaSuperada && idx === pregunta.indice_correcto
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
              : opcionSeleccionada === idx && intentoFallido
                ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                : 'border-slate-700 bg-slate-800/85 text-slate-100 hover:border-amber-400 hover:bg-slate-800'
          "
        >
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-amber-300">
            {{ ['A', 'B', 'C'][idx] }}
          </span>
          <span class="whitespace-normal break-words">{{ op }}</span>
        </button>
      </div>

      <div v-if="intentoFallido && !preguntaSuperada" class="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200">
        Esa no es la correcta. Intenta con otra opción para seguir viendo el video.
      </div>

      <div v-if="preguntaSuperada" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-4 text-xs text-emerald-100">
        <div class="min-w-0 flex-1">
          <p class="font-black text-emerald-300">¡Correcto! Video desbloqueado.</p>
          <p v-if="pregunta.explicacion" class="mt-0.5 break-words text-[11px] opacity-90">{{ pregunta.explicacion }}</p>
        </div>
        <button type="button" @click="emitir('continuar')" class="shrink-0 rounded-full bg-emerald-400 px-5 py-2 text-xs font-black text-slate-950 shadow-md hover:bg-emerald-300">
          Continuar Video →
        </button>
      </div>
    </div>
  </div>
</template>
