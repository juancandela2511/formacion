<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/TarjetaPregunta.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza cada pregunta generada por la IA en 3 formatos interactivos:
  1. `correo_corporativo`: Simulador de cliente de correo entrante y respuesta.
  2. `arrastrar_soltar`: Ejercicio de arrastrar y soltar tarjetas al flujo B.O.
  3. `seleccion_multiple`: Caso operativo con diagnóstico específico.

¿Con qué otros archivos se conecta?
  - Importa `PreguntaQuiz` desde: `frontend/src/tipos/modelos.ts`.
  - Es utilizado por: `frontend/src/vistas/VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'`)
// importa los hooks reactivos de Vue 3.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { PreguntaQuiz } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos la pregunta activa, el estado de bloqueo por cámara y el cronómetro.
const propiedades = defineProps<{
  pregunta: PreguntaQuiz
  numeroActual: number
  totalPreguntas: number
  enviandoRespuesta: boolean
  bloqueadoPorCamara?: boolean
}>()

const emitir = defineEmits<{
  (evento: 'responder', datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): void
}>()

const opcionSeleccionada = ref<number | null>(propiedades.pregunta.indice_elegido)
const segundosTranscurridos = ref<number>(0)
const arrastrandoIndice = ref<number | null>(null)
const sobreZonaDestino = ref<boolean>(false)
let identificadorReloj: number | null = null

const modalidad = computed(() => propiedades.pregunta.tipo_interaccion || 'seleccion_multiple')
const contexto = computed(() => propiedades.pregunta.contexto_interactivo || {})

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí gestionamos el cronómetro, los eventos Drag & Drop y el envío de respuesta.
function iniciarCronometro(): void {
  detenerCronometro()
  if (propiedades.pregunta.respondida) return
  segundosTranscurridos.value = 0
  identificadorReloj = window.setInterval(() => {
    if (!propiedades.bloqueadoPorCamara) {
      segundosTranscurridos.value = Number((segundosTranscurridos.value + 0.5).toFixed(1))
    }
  }, 500)
}

function detenerCronometro(): void {
  if (identificadorReloj !== null) {
    clearInterval(identificadorReloj)
    identificadorReloj = null
  }
}

watch(
  () => propiedades.pregunta.id,
  () => {
    opcionSeleccionada.value = propiedades.pregunta.indice_elegido
    arrastrandoIndice.value = null
    sobreZonaDestino.value = false
    iniciarCronometro()
  },
)

onMounted(() => iniciarCronometro())
onBeforeUnmount(() => detenerCronometro())

function alIniciarArrastre(indice: number, evento: DragEvent): void {
  if (propiedades.pregunta.respondida || propiedades.bloqueadoPorCamara) return
  arrastrandoIndice.value = indice
  evento.dataTransfer?.setData('text/plain', String(indice))
}

function alSoltarEnZonaDestino(evento: DragEvent): void {
  evento.preventDefault()
  sobreZonaDestino.value = false
  if (propiedades.pregunta.respondida || propiedades.bloqueadoPorCamara) return
  const dato = evento.dataTransfer?.getData('text/plain')
  const indice = dato !== undefined && dato !== '' ? Number(dato) : arrastrandoIndice.value
  if (indice !== null && !Number.isNaN(indice)) opcionSeleccionada.value = indice
}

function confirmarRespuesta(): void {
  if (opcionSeleccionada.value === null || propiedades.pregunta.respondida || propiedades.bloqueadoPorCamara) return
  detenerCronometro()
  emitir('responder', {
    preguntaId: propiedades.pregunta.id,
    indiceElegido: opcionSeleccionada.value,
    tiempoSegundos: Math.max(1.0, segundosTranscurridos.value),
  })
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el simulador de correo, la zona de arrastrar y soltar o el caso táctico con diseño circular y medallones de opción. -->
<template>
  <article class="relative overflow-hidden rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8">
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div class="flex flex-wrap items-center gap-2 text-xs font-extrabold">
        <span class="rounded-full bg-[#26287A] px-4 py-1.5 text-white shadow-sm">
          Pregunta {{ numeroActual }} de {{ totalPreguntas }}
        </span>
        <span class="rounded-full bg-indigo-50 px-3.5 py-1.5 text-[#26287A]">
          {{ pregunta.nombre_area }}
        </span>
        <span class="rounded-full bg-amber-100 px-3.5 py-1.5 text-amber-900">
          {{ pregunta.habilidad_evaluada }}
        </span>
      </div>
      <div class="flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-4 py-1.5 font-mono text-xs font-black text-[#26287A]">
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        <span>{{ segundosTranscurridos.toFixed(1) }} s</span>
      </div>
    </div>

    <h3 class="mb-5 text-base font-black leading-snug text-slate-900 sm:text-lg">{{ pregunta.enunciado_pregunta }}</h3>

    <!-- Modo 1: Simulador de Correo Corporativo -->
    <div v-if="modalidad === 'correo_corporativo'" class="mb-6 overflow-hidden rounded-[2rem] border border-slate-300 bg-slate-900 text-white shadow-md">
      <div class="flex items-center justify-between bg-slate-800 px-5 py-3 text-xs font-extrabold">
        <span class="inline-flex items-center gap-2">
          <svg class="h-4 w-4 text-sky-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
          <span>Cliente de Correo Corporativo — Bandeja de Operaciones</span>
        </span>
        <span class="rounded-full bg-rose-600 px-3 py-0.5 text-[10px]">SLA Activo</span>
      </div>
      <div class="space-y-2 border-b border-slate-700 p-5 text-xs">
        <p><strong class="text-slate-400">De:</strong> {{ contexto.remitente_correo || 'operaciones@ontime.es' }}</p>
        <p class="font-bold"><strong class="text-slate-400">Asunto:</strong> {{ contexto.asunto_correo }}</p>
        <div class="mt-2.5 whitespace-pre-line rounded-2xl bg-slate-800 p-4 leading-relaxed text-slate-200">{{ contexto.cuerpo_correo }}</div>
      </div>
      <div class="space-y-2.5 bg-slate-50 p-5 text-slate-800">
        <button
          v-for="(op, idx) in pregunta.opciones"
          :key="idx"
          type="button"
          :disabled="pregunta.respondida || enviandoRespuesta || bloqueadoPorCamara"
          @click="opcionSeleccionada = idx"
          class="btn-sin-capsula flex w-full items-center gap-3.5 rounded-2xl border px-5 py-3.5 text-left text-xs transition"
          :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-indigo-50 font-extrabold ring-4 ring-indigo-100' : 'border-slate-200 bg-white hover:border-indigo-200'"
        >
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-black" :class="opcionSeleccionada === idx ? 'bg-[#26287A] text-white' : 'bg-slate-100 text-[#26287A]'">
            {{ ['A', 'B', 'C', 'D'][idx] }}
          </span>
          <span class="whitespace-normal break-words leading-relaxed">{{ op }}</span>
        </button>
      </div>
    </div>

    <!-- Modo 2: Arrastrar y Soltar -->
    <div v-else-if="modalidad === 'arrastrar_soltar'" class="mb-6 space-y-4">
      <div
        @dragover.prevent="sobreZonaDestino = true"
        @dragleave="sobreZonaDestino = false"
        @drop="alSoltarEnZonaDestino"
        class="flex min-h-[110px] flex-col items-center justify-center rounded-[2rem] border-2 border-dashed p-5 text-center text-xs transition"
        :class="sobreZonaDestino ? 'border-purple-600 bg-purple-50' : 'border-indigo-200 bg-indigo-50/40'"
      >
        <p class="inline-flex items-center gap-1.5 font-extrabold text-[#26287A]">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>{{ contexto.zona_destino_titulo || 'Arrastra o haz clic en la tarjeta con la acción correcta' }}</span>
        </p>
        <p v-if="opcionSeleccionada !== null" class="mt-2.5 rounded-full bg-[#26287A] px-5 py-2 font-bold text-white shadow-md">
          {{ ['A', 'B', 'C', 'D'][opcionSeleccionada] }}: {{ pregunta.opciones[opcionSeleccionada] }}
        </p>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <div
          v-for="(op, idx) in pregunta.opciones"
          :key="idx"
          :draggable="!pregunta.respondida && !bloqueadoPorCamara"
          @dragstart="alIniciarArrastre(idx, $event)"
          @click="!pregunta.respondida && !bloqueadoPorCamara ? (opcionSeleccionada = idx) : null"
          class="flex cursor-grab items-center gap-3 rounded-[1.75rem] border p-4 text-xs transition"
          :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-indigo-50 font-extrabold ring-4 ring-indigo-100' : 'border-slate-200 bg-white hover:border-indigo-200'"
        >
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] font-black text-white">
            {{ ['A', 'B', 'C', 'D'][idx] }}
          </span>
          <span class="leading-relaxed">{{ op }}</span>
        </div>
      </div>
    </div>

    <!-- Modo 3: Selección Múltiple Circular -->
    <div v-else class="space-y-3">
      <button
        v-for="(op, idx) in pregunta.opciones"
        :key="idx"
        type="button"
        :disabled="pregunta.respondida || enviandoRespuesta || bloqueadoPorCamara"
        @click="opcionSeleccionada = idx"
        class="btn-sin-capsula flex w-full items-center gap-4 rounded-2xl border px-5 py-3.5 text-left text-sm transition"
        :class="
          opcionSeleccionada === idx
            ? 'border-[#26287A] bg-indigo-50/90 font-extrabold text-slate-900 ring-4 ring-indigo-100'
            : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-indigo-200 hover:bg-white'
        "
      >
        <span
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-black transition"
          :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-[#26287A] text-white shadow' : 'border-slate-300 bg-white text-[#26287A]'"
        >
          {{ ['A', 'B', 'C', 'D'][idx] }}
        </span>
        <span class="whitespace-normal break-words leading-relaxed">{{ op }}</span>
      </button>
    </div>

    <div v-if="!pregunta.respondida" class="mt-6 flex justify-end">
      <button
        type="button"
        :disabled="opcionSeleccionada === null || enviandoRespuesta || bloqueadoPorCamara"
        @click="confirmarRespuesta"
        class="rounded-full bg-gradient-to-r from-[#26287A] to-indigo-600 px-8 py-3 text-sm font-black text-white shadow-lg hover:from-[#1e2270] hover:to-indigo-700 disabled:opacity-50"
      >
        {{ enviandoRespuesta ? 'Evaluando respuesta...' : '✓ Confirmar Respuesta' }}
      </button>
    </div>

    <div
      v-else
      class="mt-5 rounded-[1.85rem] border p-5 text-xs shadow-sm"
      :class="pregunta.es_correcta ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-950'"
    >
      <p class="text-sm font-black">{{ pregunta.es_correcta ? '✓ ¡Respuesta Correcta!' : '✕ Diagnóstico Específico de la Operación:' }}</p>
      <p class="mt-1.5 leading-relaxed">{{ pregunta.explicacion_refuerzo }}</p>
    </div>
  </article>
</template>
