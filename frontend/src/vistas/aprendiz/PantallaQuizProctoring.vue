<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/PantallaQuizProctoring.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la zona activa de examen supervisado tanto para el Quiz Diario
  como para la Evaluación Final Oficial:
  - Cámara biométrica (`SupervisorCamaraProctoring.vue`).
  - Bloqueo instantáneo con overlay si hay 0 personas, cámara denegada o 2+ rostros.
  - Pregunta interactiva (`TarjetaPregunta.vue`) + navegación Anterior/Siguiente.
  - Resumen de cierre con aciertos, fallos, retroalimentación y ascenso automático
    de Practicante a Colaborador al aprobar la Evaluación Final.

¿Con qué otros archivos se conecta?
  - Usa: `SupervisorCamaraProctoring.vue` y `TarjetaPregunta.vue`.
  - Consumido por: `./SeccionQuizDiario.vue` y `./SeccionEvaluacionFinal.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed } from 'vue'
import SupervisorCamaraProctoring from '../../componentes/SupervisorCamaraProctoring.vue'
import TarjetaPregunta from '../../componentes/TarjetaPregunta.vue'
import type { PreguntaQuiz } from '../../tipos/modelos'

const propiedades = defineProps<{
  preguntas: PreguntaQuiz[]
  indiceActual: number
  enviandoRespuesta: boolean
  bloqueadoPorCamara: boolean
  personasDetectadas: number
  motivoBloqueoCamara: string
  esFinal: boolean
  mensajeAscenso?: string
}>()

const emitir = defineEmits<{
  (evento: 'cambioBloqueo', datos: { bloqueado: boolean; personasDetectadas: number; motivo: string }): void
  (evento: 'responder', datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): void
  (evento: 'irIndice', nuevoIndice: number): void
}>()

// [BLOQUE 2 - RESULTADOS COMPUTADOS DE LA SESIÓN]:
const preguntaActiva = computed(() => propiedades.preguntas[propiedades.indiceActual] || null)
const finalizado = computed(
  () => propiedades.preguntas.length > 0 && propiedades.preguntas.every((p) => p.respondida),
)
const aciertos = computed(() =>
  propiedades.preguntas.filter((p) => p.respondida && p.es_correcta === true),
)
const fallos = computed(() =>
  propiedades.preguntas.filter((p) => p.respondida && p.es_correcta === false),
)
</script>

<!-- [BLOQUE 3 - ZONA SUPERVISADA DE EXAMEN]: -->
<template>
  <div v-if="preguntas.length > 0" class="space-y-6">
    <SupervisorCamaraProctoring
      :activo="!finalizado"
      @cambio-bloqueo="emitir('cambioBloqueo', $event)"
    />

    <section v-if="preguntaActiva" class="relative space-y-4">
      <div
        v-if="bloqueadoPorCamara && !finalizado"
        class="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[2.25rem] border-2 border-rose-600 bg-slate-950/92 p-8 text-center text-white backdrop-blur-md"
      >
        <div class="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg">
          <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <h3 class="mt-4 text-lg font-black">
          {{ esFinal ? 'EVALUACIÓN FINAL BLOQUEADA POR CÁMARA' : 'CUESTIONARIO BLOQUEADO POR CÁMARA' }}
        </h3>
        <p class="mt-2 max-w-md text-xs text-rose-200">
          {{ motivoBloqueoCamara || `Se detectaron ${personasDetectadas} rostros en pantalla.` }}
        </p>
      </div>

      <TarjetaPregunta
        :pregunta="preguntaActiva"
        :numero-actual="indiceActual + 1"
        :total-preguntas="preguntas.length"
        :enviando-respuesta="enviandoRespuesta"
        :bloqueado-por-camara="bloqueadoPorCamara && !finalizado"
        @responder="emitir('responder', $event)"
      />

      <div class="flex items-center justify-between">
        <button
          type="button"
          :disabled="indiceActual === 0 || (bloqueadoPorCamara && !finalizado)"
          @click="emitir('irIndice', indiceActual - 1)"
          class="rounded-full border border-slate-300 bg-white px-6 py-2 text-xs font-extrabold text-slate-700 disabled:opacity-40"
        >
          ← Anterior
        </button>
        <button
          v-if="indiceActual < preguntas.length - 1"
          type="button"
          :disabled="!preguntaActiva.respondida || (bloqueadoPorCamara && !finalizado)"
          @click="emitir('irIndice', indiceActual + 1)"
          class="rounded-full bg-[#26287A] px-7 py-2 text-xs font-extrabold text-white disabled:opacity-40"
        >
          Siguiente →
        </button>
      </div>
    </section>

    <section v-if="finalizado" class="rounded-[2.25rem] border border-indigo-200 bg-indigo-50/70 p-6 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
          </span>
          <h3 class="text-base font-black text-indigo-950">
            {{ esFinal ? 'Evaluación Final Oficial Completada' : 'Quiz Diario Completado' }}
          </h3>
        </div>
        <div class="flex gap-2 text-xs font-black">
          <span class="rounded-full bg-emerald-200 px-3.5 py-1 text-emerald-950">{{ aciertos.length }} Bien</span>
          <span class="rounded-full bg-rose-200 px-3.5 py-1 text-rose-950">{{ fallos.length }} Mal</span>
        </div>
      </div>

      <div
        v-if="esFinal && mensajeAscenso"
        class="mt-4 flex items-center gap-3 rounded-2xl border border-teal-300 bg-teal-50 p-4 text-xs font-extrabold text-teal-900 shadow-xs"
      >
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span>{{ mensajeAscenso }}</span>
      </div>

      <div v-if="fallos.length" class="mt-3 space-y-2">
        <div v-for="fallo in fallos" :key="fallo.id" class="rounded-2xl border border-rose-200 bg-white p-3.5 text-xs">
          <p class="font-extrabold text-rose-800">{{ fallo.enunciado_pregunta }}</p>
          <p class="mt-1 text-slate-700">{{ fallo.explicacion_refuerzo }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
