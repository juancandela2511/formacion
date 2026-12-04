<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/PanelVozLiveChat.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el orbe interactivo y controles de conversación continua por voz
  ("Modo Voz Live") dentro de "Chat con Simon".

¿Con qué otros archivos se conecta?
  - Importa `EstadoVozLive` desde: `./motor_voz_chat.ts`.
  - Consumido por: `../ModuloChatTutorIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS DE ESTADO DE VOZ]:
import type { EstadoVozLive } from './motor_voz_chat'

defineProps<{
  estadoVoz: EstadoVozLive
  microfonoPausado: boolean
  transcripcionParcial: string
  errorVoz: string
}>()

const emitir = defineEmits<{
  (evento: 'salir'): void
  (evento: 'interrumpir'): void
  (evento: 'alternarPausa'): void
}>()
</script>

<!-- [BLOQUE 2 - PANEL INTERACTIVO EN VIVO]: -->
<template>
  <div class="flex flex-col items-center justify-between gap-4 border-b border-indigo-100 bg-gradient-to-br from-[#16184e] via-[#26287A] to-sky-900 px-6 py-6 text-white">
    <div class="flex w-full items-center justify-between text-[11px] font-bold text-indigo-200">
      <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
        <span
          class="h-2 w-2 rounded-full"
          :class="
            estadoVoz === 'escuchando'
              ? 'animate-ping bg-emerald-400'
              : estadoVoz === 'hablando'
                ? 'animate-pulse bg-sky-300'
                : estadoVoz === 'pensando'
                  ? 'animate-pulse bg-amber-300'
                  : 'bg-slate-400'
          "
        ></span>
        <span>
          {{
            estadoVoz === 'escuchando'
              ? 'Escuchando tu voz... habla natural'
              : estadoVoz === 'pensando'
                ? 'Consultando tus documentos...'
                : estadoVoz === 'hablando'
                  ? 'Simon está hablando (puedes interrumpir)'
                  : 'Micrófono en pausa'
          }}
        </span>
      </span>

      <button
        type="button"
        @click="emitir('salir')"
        class="rounded-full bg-white/15 px-3 py-1 text-[11px] font-black text-white hover:bg-white/25"
      >
        Salir de Voz
      </button>
    </div>

    <div class="relative flex flex-col items-center py-2">
      <div
        class="flex h-24 w-24 items-center justify-center rounded-full shadow-2xl transition-all duration-300"
        :class="
          estadoVoz === 'escuchando'
            ? 'scale-105 bg-gradient-to-tr from-emerald-400 via-sky-400 to-indigo-500 ring-8 ring-emerald-400/25'
            : estadoVoz === 'hablando'
              ? 'scale-110 animate-pulse bg-gradient-to-tr from-sky-400 via-indigo-400 to-purple-500 ring-8 ring-sky-300/30'
              : estadoVoz === 'pensando'
                ? 'bg-gradient-to-tr from-amber-400 to-indigo-500 ring-8 ring-amber-300/25'
                : 'bg-slate-600/80 ring-4 ring-white/10'
        "
      >
        <svg class="h-10 w-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
      </div>

      <p v-if="transcripcionParcial" class="mt-3 max-w-md rounded-2xl bg-white/15 px-4 py-2 text-center text-xs font-semibold text-white backdrop-blur">
        «{{ transcripcionParcial }}»
      </p>
      <p v-else-if="errorVoz" class="mt-3 text-center text-xs font-bold text-rose-200">{{ errorVoz }}</p>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-2.5">
      <button
        v-if="estadoVoz === 'hablando'"
        type="button"
        @click="emitir('interrumpir')"
        class="rounded-full bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-300"
      >
        Interrumpir y hablar
      </button>
      <button
        type="button"
        @click="emitir('alternarPausa')"
        class="rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-extrabold text-white hover:bg-white/20"
      >
        {{ microfonoPausado ? 'Reanudar micrófono' : 'Silenciar micrófono' }}
      </button>
    </div>
  </div>
</template>
