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
Aquí pintamos el simulador de correo, la zona de arrastrar y soltar o el caso táctico. -->
<template>
  <article class="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
        <span class="rounded-lg bg-[#26287A] px-2.5 py-1 text-white">Pregunta {{ numeroActual }} / {{ totalPreguntas }}</span>
        <span class="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">{{ pregunta.nombre_area }}</span>
        <span class="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">{{ pregunta.habilidad_evaluada }}</span>
      </div>
      <div class="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-[#26287A]">
        ⏱ {{ segundosTranscurridos.toFixed(1) }} s
      </div>
    </div>

    <h3 class="mb-4 text-base font-bold text-slate-900">{{ pregunta.enunciado_pregunta }}</h3>

    <!-- Modo 1: Simulador de Correo Corporativo -->
    <div v-if="modalidad === 'correo_corporativo'" class="mb-5 overflow-hidden rounded-2xl border border-slate-300 bg-slate-900 text-white">
      <div class="flex items-center justify-between bg-slate-800 px-4 py-2 text-xs font-bold">
        <span>✉️ Cliente de Correo Corporativo — Bandeja de Operaciones</span>
        <span class="rounded bg-rose-600 px-2 py-0.5 text-[10px]">SLA Activo</span>
      </div>
      <div class="space-y-1.5 border-b border-slate-700 p-4 text-xs">
        <p><strong class="text-slate-400">De:</strong> {{ contexto.remitente_correo || 'operaciones@ontime.es' }}</p>
        <p class="font-bold"><strong class="text-slate-400">Asunto:</strong> {{ contexto.asunto_correo }}</p>
        <div class="mt-2 whitespace-pre-line rounded-xl bg-slate-800 p-3 text-slate-200">{{ contexto.cuerpo_correo }}</div>
      </div>
      <div class="space-y-2 bg-slate-50 p-4 text-slate-800">
        <button
          v-for="(op, idx) in pregunta.opciones"
          :key="idx"
          type="button"
          :disabled="pregunta.respondida || enviandoRespuesta || bloqueadoPorCamara"
          @click="opcionSeleccionada = idx"
          class="flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs"
          :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-indigo-50 font-semibold ring-2 ring-indigo-200' : 'border-slate-300 bg-white'"
        >
          <span class="rounded bg-[#26287A] px-2 py-0.5 font-bold text-white">{{ ['A', 'B', 'C', 'D'][idx] }}</span>
          <span>{{ op }}</span>
        </button>
      </div>
    </div>

    <!-- Modo 2: Arrastrar y Soltar -->
    <div v-else-if="modalidad === 'arrastrar_soltar'" class="mb-5 space-y-3">
      <div
        @dragover.prevent="sobreZonaDestino = true"
        @dragleave="sobreZonaDestino = false"
        @drop="alSoltarEnZonaDestino"
        class="flex min-h-[90px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-4 text-center text-xs"
        :class="sobreZonaDestino ? 'border-purple-600 bg-purple-50' : 'border-slate-300 bg-slate-50'"
      >
        <p class="font-bold text-slate-500">📥 {{ contexto.zona_destino_titulo || 'Arrastra aquí la tarjeta con la acción correcta' }}</p>
        <p v-if="opcionSeleccionada !== null" class="mt-1.5 rounded-lg bg-[#26287A] px-3 py-1.5 font-bold text-white">
          {{ ['A', 'B', 'C', 'D'][opcionSeleccionada] }}: {{ pregunta.opciones[opcionSeleccionada] }}
        </p>
      </div>
      <div class="grid gap-2 sm:grid-cols-2">
        <div
          v-for="(op, idx) in pregunta.opciones"
          :key="idx"
          :draggable="!pregunta.respondida && !bloqueadoPorCamara"
          @dragstart="alIniciarArrastre(idx, $event)"
          @click="!pregunta.respondida && !bloqueadoPorCamara ? (opcionSeleccionada = idx) : null"
          class="flex cursor-grab items-start gap-2 rounded-xl border p-3 text-xs"
          :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-indigo-50 font-semibold' : 'border-slate-200 bg-white'"
        >
          <span class="rounded bg-[#26287A] px-1.5 py-0.5 font-bold text-white">⠿ {{ ['A', 'B', 'C', 'D'][idx] }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <!-- Modo 3: Selección Múltiple -->
    <div v-else class="space-y-2">
      <button
        v-for="(op, idx) in pregunta.opciones"
        :key="idx"
        type="button"
        :disabled="pregunta.respondida || enviandoRespuesta || bloqueadoPorCamara"
        @click="opcionSeleccionada = idx"
        class="flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm"
        :class="opcionSeleccionada === idx ? 'border-[#26287A] bg-indigo-50 font-semibold ring-2 ring-indigo-200' : 'border-slate-200 bg-white'"
      >
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold">{{ ['A', 'B', 'C', 'D'][idx] }}</span>
        <span>{{ op }}</span>
      </button>
    </div>

    <div v-if="!pregunta.respondida" class="mt-4 flex justify-end">
      <button type="button" :disabled="opcionSeleccionada === null || enviandoRespuesta || bloqueadoPorCamara" @click="confirmarRespuesta" class="rounded-xl bg-[#26287A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1e2270] disabled:opacity-50">
        {{ enviandoRespuesta ? 'Evaluando...' : 'Confirmar Respuesta' }}
      </button>
    </div>

    <div v-else class="mt-4 rounded-xl border p-4 text-xs" :class="pregunta.es_correcta ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'">
      <p class="font-bold">{{ pregunta.es_correcta ? '✓ ¡Respuesta Correcta!' : '✕ Diagnóstico Específico de la Operación:' }}</p>
      <p class="mt-1">{{ pregunta.explicacion_refuerzo }}</p>
    </div>
  </article>
</template>
