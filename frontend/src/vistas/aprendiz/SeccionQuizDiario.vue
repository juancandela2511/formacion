<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/SeccionQuizDiario.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña de Quices para el Practicante / Colaborador:
  - Muestra una tarjeta por cada Quiz publicado por el Formador (sin exponer
    el Plan de Formación).
  - Los quices ya realizados aparecen BLOQUEADOS con su resultado.
  - Si no aprobó, indica que solo el Formador puede habilitar una 2.ª o 3.ª
    oportunidad, mostrando con cuántas respuestas aprueba en cada intento.
============================================================================= -->

<script setup lang="ts">
import type {
  PreguntaQuiz,
  QuizDisponibleAprendiz,
} from '../../tipos/modelos'
import PantallaQuizProctoring from './PantallaQuizProctoring.vue'

defineProps<{
  quicesDisponibles: QuizDisponibleAprendiz[]
  generandoQuiz: boolean
  tieneQuizActivo: boolean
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
  (evento: 'iniciarQuizPublicado', quiz: QuizDisponibleAprendiz): void
  (evento: 'cambioBloqueo', datos: { bloqueado: boolean; personasDetectadas: number; motivo: string }): void
  (evento: 'responder', datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): void
  (evento: 'irIndice', nuevoIndice: number): void
}>()
</script>

<template>
  <div class="space-y-6">
    <section
      v-if="!tieneQuizActivo"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
            Evaluaciones Asignadas
          </span>
          <h2 class="mt-1 text-base font-black text-slate-900">
            Quices Disponibles ({{ quicesDisponibles.length }})
          </h2>
          <p class="text-[11px] font-semibold text-slate-500">
            Los quices ya presentados quedan bloqueados. Solo tu Formador puede habilitar una 2.ª o 3.ª oportunidad.
          </p>
        </div>
      </div>

      <p v-if="mensajeError" class="mt-4 rounded-2xl bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-700">
        {{ mensajeError }}
      </p>

      <div v-if="quicesDisponibles.length > 0" class="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article
          v-for="q in quicesDisponibles"
          :key="q.id"
          class="flex flex-col justify-between rounded-3xl border p-5 text-xs transition"
          :class="
            q.aprobado
              ? 'border-emerald-200 bg-emerald-50/40'
              : q.bloqueado
                ? 'border-slate-200 bg-slate-100/80 opacity-85'
                : 'border-indigo-200 bg-white shadow-sm hover:border-[#26287A] hover:shadow-md'
          "
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  v-if="q.es_evaluacion_final"
                  class="rounded-full bg-amber-200 px-2.5 py-0.5 text-[10px] font-black text-amber-950"
                >
                  Evaluación Final
                </span>
                <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-black text-white">
                  {{ q.tema || 'General' }}
                </span>
              </div>

              <span
                v-if="q.aprobado"
                class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
              >
                Aprobado ✓
              </span>
              <span
                v-else-if="q.bloqueado"
                class="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-black text-slate-700"
              >
                🔒 Bloqueado
              </span>
              <span
                v-else-if="q.numero_proximo_intento && q.numero_proximo_intento > 1"
                class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900"
              >
                {{ q.numero_proximo_intento }}.ª Oportunidad Habilitada
              </span>
              <span
                v-else
                class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
              >
                Disponible
              </span>
            </div>

            <h3 class="mt-3 text-sm font-black text-slate-900">{{ q.titulo }}</h3>

            <div class="mt-2.5 space-y-1 text-[11px] font-semibold text-slate-600">
              <p>{{ q.cantidad_preguntas }} preguntas aleatorias</p>
              <p v-if="!q.bloqueado">
                Apruebas con mínimo
                <strong class="text-[#26287A]">
                  {{
                    q.es_evaluacion_final
                      ? `${q.minimo_proximo_intento} / 100 pts`
                      : `${q.minimo_proximo_intento} de ${q.cantidad_preguntas} respuestas correctas`
                  }}
                </strong>
                <span v-if="q.numero_proximo_intento">(Intento {{ q.numero_proximo_intento }})</span>.
              </p>
              <p v-if="q.ultimo_aciertos !== null" class="font-extrabold text-slate-800">
                Tu último resultado: {{ q.ultimo_aciertos }} / {{ q.ultimo_total }}
                {{ q.es_evaluacion_final ? 'pts' : 'aciertos' }}
                (mín. {{ q.minimo_ultimo_intento }}{{ q.es_evaluacion_final ? ' pts' : '' }})
              </p>
            </div>
          </div>

          <div class="mt-4 border-t border-slate-200/70 pt-3">
            <button
              v-if="q.puede_presentar"
              type="button"
              :disabled="generandoQuiz || tieneQuizActivo"
              @click="emitir('iniciarQuizPublicado', q)"
              class="w-full rounded-full bg-[#26287A] py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270] disabled:opacity-50"
            >
              {{
                generandoQuiz
                  ? 'Cargando Quiz...'
                  : q.numero_proximo_intento && q.numero_proximo_intento > 1
                    ? `Iniciar ${q.numero_proximo_intento}.ª Oportunidad`
                    : 'Iniciar Quiz'
              }}
            </button>

            <p
              v-else-if="q.aprobado"
              class="rounded-full bg-emerald-100 py-2 text-center text-[11px] font-black text-emerald-800"
            >
              Quiz completado y aprobado ✓
            </p>

            <p
              v-else-if="q.intentos_autorizados >= 3"
              class="rounded-2xl bg-rose-50 px-3 py-2 text-center text-[11px] font-bold text-rose-700"
            >
              Agotaste las 3 oportunidades permitidas.
            </p>

            <p
              v-else
              class="rounded-2xl bg-amber-50 px-3 py-2 text-center text-[11px] font-bold text-amber-900"
            >
              🔒 Bloqueado · Solicita al Formador una {{ q.intentos_autorizados + 1 }}.ª oportunidad.
            </p>
          </div>
        </article>
      </div>

      <div
        v-else
        class="mt-5 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs font-semibold text-slate-500"
      >
        Aún no hay quices publicados por el Formador. Cuando publique uno, aparecerá aquí como tarjeta.
      </div>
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
