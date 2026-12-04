<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/SeccionQuizDiario.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña de Evaluaciones Diarias (D1 a D12) para Practicante / Colaborador:
  muestra el selector circular de los 12 días, detalle curricular, tabla
  colapsable del Plan de 12 Días y lanza la sesión supervisada de Quiz Diario.

¿Con qué otros archivos se conecta?
  - Usa `PLAN_FORMACION_12_DIAS` desde: `./matriz_plan_12_dias.ts`.
  - Renderiza `./PantallaQuizProctoring.vue`.
  - Consumido por: `../VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, ref } from 'vue'
import type { PreguntaQuiz, ReporteMetricasAprendiz } from '../../tipos/modelos'
import PantallaQuizProctoring from './PantallaQuizProctoring.vue'
import { PLAN_FORMACION_12_DIAS } from './matriz_plan_12_dias'

const propiedades = defineProps<{
  diaElegido: number
  cantidadPreguntas: number
  evaluacionesDiariasActivas: boolean
  diasHabilitados: number[]
  generandoQuiz: boolean
  tieneQuizActivo: boolean
  reporteAvance: ReporteMetricasAprendiz | null
  mensajeError: string
  preguntasQuiz: PreguntaQuiz[]
  indiceActual: number
  enviandoRespuesta: boolean
  bloqueadoPorCamara: boolean
  personasDetectadas: number
  motivoBloqueoCamara: string
  modoEvaluacionFinal: boolean
}>()

const emitir = defineEmits<{
  (evento: 'cambiarDia', dia: number): void
  (evento: 'iniciarQuiz'): void
  (evento: 'cambioBloqueo', datos: { bloqueado: boolean; personasDetectadas: number; motivo: string }): void
  (evento: 'responder', datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): void
  (evento: 'irIndice', nuevoIndice: number): void
}>()

const verTablaPlan = ref(false)
const diaInfo = computed(
  () => PLAN_FORMACION_12_DIAS.find((p) => p.dia === propiedades.diaElegido) || PLAN_FORMACION_12_DIAS[0],
)
</script>

<!-- [BLOQUE 2 - PANEL DE QUICES DIARIOS D1..D12]: -->
<template>
  <div class="space-y-6">
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-3.5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-600 text-base font-black text-white shadow-sm ring-4 ring-teal-100">
            D{{ diaElegido }}
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full bg-teal-100 px-3 py-0.5 text-[11px] font-black uppercase text-teal-900">
                Quices Diarios de Práctica
              </span>
              <span
                class="rounded-full px-3 py-0.5 text-[11px] font-extrabold"
                :class="reporteAvance?.tomar_en_cuenta_quiz_diario ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'"
              >
                {{ reporteAvance?.tomar_en_cuenta_quiz_diario ? 'Suma como refuerzo' : 'Modo práctica provisional' }}
              </span>
            </div>
            <h2 class="mt-1 text-base font-black text-slate-900">Día {{ diaInfo.dia }} — {{ diaInfo.modulo }}</h2>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            @click="verTablaPlan = !verTablaPlan"
            class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-extrabold text-[#26287A] hover:bg-indigo-100"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{{ verTablaPlan ? 'Ocultar Plan 12 Días' : 'Ver Plan 12 Días' }}</span>
          </button>

          <button
            type="button"
            :disabled="generandoQuiz || tieneQuizActivo || !evaluacionesDiariasActivas || !diasHabilitados.includes(diaElegido)"
            @click="emitir('iniciarQuiz')"
            class="inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-teal-700 disabled:opacity-50"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>
              {{
                !evaluacionesDiariasActivas
                  ? 'Evaluaciones Diarias Pausadas'
                  : !diasHabilitados.includes(diaElegido)
                    ? `Día ${diaElegido} aún no habilitado`
                    : generandoQuiz && !modoEvaluacionFinal
                      ? 'Generando Quiz...'
                      : `Iniciar Quiz Diario D${diaElegido} (${cantidadPreguntas} preg.)`
              }}
            </span>
          </button>
        </div>
      </div>

      <div class="mt-5">
        <p class="mb-2 text-[11px] font-black uppercase tracking-wider text-slate-500">
          Selecciona el día del plan formativo (D1 a D12):
        </p>
        <div class="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          <button
            v-for="dia in 12"
            :key="dia"
            type="button"
            :disabled="tieneQuizActivo"
            @click="emitir('cambiarDia', dia)"
            class="flex h-11 w-full items-center justify-center rounded-full border text-xs font-black transition-all disabled:opacity-50"
            :class="
              diaElegido === dia
                ? 'border-teal-600 bg-teal-600 text-white shadow-sm ring-4 ring-teal-100'
                : (reporteAvance?.dias_completados || []).includes(dia)
                  ? 'border-indigo-300 bg-indigo-50 text-[#26287A]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            "
          >
            D{{ dia }}
          </button>
        </div>
      </div>

      <div class="mt-4 rounded-[1.75rem] border border-teal-100 bg-teal-50/40 p-4 text-xs">
        <p class="font-black text-teal-950">Contenidos evaluados en Día {{ diaInfo.dia }}:</p>
        <p class="mt-1 text-slate-700">{{ diaInfo.contenidos }}</p>
        <p class="mt-1.5 font-semibold text-teal-800">Evidencia esperada: {{ diaInfo.evidencia }}</p>
      </div>

      <div v-if="verTablaPlan" class="mt-4 overflow-x-auto rounded-[1.5rem] border border-slate-200">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#26287A] text-white">
            <tr>
              <th class="px-3.5 py-2.5 font-extrabold">Día</th>
              <th class="px-3.5 py-2.5 font-extrabold">Módulo</th>
              <th class="px-3.5 py-2.5 font-extrabold">Contenidos</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            <tr v-for="p in PLAN_FORMACION_12_DIAS" :key="p.dia" :class="p.dia === diaElegido ? 'bg-teal-50/70' : ''">
              <td class="px-3.5 py-2 font-extrabold text-[#26287A]">D{{ p.dia }}</td>
              <td class="px-3.5 py-2 font-bold text-slate-900">{{ p.modulo }}</td>
              <td class="px-3.5 py-2 text-slate-700">{{ p.contenidos }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="mensajeError" class="mt-4 rounded-full bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-700">
        {{ mensajeError }}
      </p>
    </section>

    <PantallaQuizProctoring
      v-if="!modoEvaluacionFinal && preguntasQuiz.length > 0"
      :preguntas="preguntasQuiz"
      :indice-actual="indiceActual"
      :enviando-respuesta="enviandoRespuesta"
      :bloqueado-por-camara="bloqueadoPorCamara"
      :personas-detectadas="personasDetectadas"
      :motivo-bloqueo-camara="motivoBloqueoCamara"
      :es-final="false"
      @cambio-bloqueo="emitir('cambioBloqueo', $event)"
      @responder="emitir('responder', $event)"
      @ir-indice="emitir('irIndice', $event)"
    />
  </div>
</template>
