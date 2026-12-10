<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/quices/SimuladorQuicesEvaluaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Laboratorio de Pruebas de Quices para el Formador:
  - Permite lanzar pruebas de Quiz sobre un documento/tema específico o
    Evaluación Final.
  - Mide el tiempo real de respuesta (segundos), calcula el % de aleatoriedad
    comparando contra la ejecución anterior y ofrece tanto Vista de Inspección
    de Calidad (todas las preguntas juntas) como Modo Interactivo.
============================================================================= -->

<script setup lang="ts">
import { ref } from 'vue'
import TarjetaPregunta from '../TarjetaPregunta.vue'
import { usarSimuladorQuicesFormador } from './usar_simulador_quices_formador'

const propiedades = defineProps<{ preguntasPorQuizDiario: number }>()

const {
  modoAlcanceQuizDiario,
  materialEspecificoQuizId,
  esFinalSimulacion,
  generando,
  enviando,
  preguntasGeneradas,
  indiceActual,
  errorQuiz,
  tarjetasTemasSubidos,
  preguntaActiva,
  lanzarQuizDesdeFormador,
  responderEnSimulador,
} = usarSimuladorQuicesFormador(() => propiedades.preguntasPorQuizDiario)

const vistaPrueba = ref<'inspeccion' | 'interactiva'>('inspeccion')
const tiempoUltimaCargaSeg = ref<number | null>(null)
const porcentajeAleatoriedad = ref<number | null>(null)
const numeroPrueba = ref<number>(0)
let enunciadosPruebaAnterior = new Set<string>()

// Por defecto enfocamos en probar un documento/tema concreto subido
modoAlcanceQuizDiario.value = 'tema_especifico'

async function ejecutarPruebaCalidad(esFinal: boolean): Promise<void> {
  const anteriores = new Set(enunciadosPruebaAnterior)
  const t0 = performance.now()
  await lanzarQuizDesdeFormador(esFinal)
  const elapsed = (performance.now() - t0) / 1000

  if (preguntasGeneradas.value.length > 0) {
    tiempoUltimaCargaSeg.value = Number(elapsed.toFixed(2))
    numeroPrueba.value += 1

    const actuales = preguntasGeneradas.value.map((p) =>
      String(p.enunciado_pregunta || '').trim().toLowerCase(),
    )
    if (anteriores.size > 0) {
      const distintas = actuales.filter((e) => !anteriores.has(e)).length
      porcentajeAleatoriedad.value = Math.round((distintas / actuales.length) * 100)
    } else {
      porcentajeAleatoriedad.value = null
    }
    enunciadosPruebaAnterior = new Set(actuales)
  }
}
</script>

<template>
  <div class="space-y-6">
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </div>
          <div>
            <h3 class="text-base font-black text-slate-900">Prueba de Calidad y Aleatoriedad de Quices</h3>
            
          </div>
        </div>

        <div v-if="preguntasGeneradas.length > 0" class="flex rounded-full border border-slate-200 bg-slate-100 p-1 text-[11px] font-black">
          <button
            type="button"
            @click="vistaPrueba = 'inspeccion'"
            class="rounded-full px-3 py-1 transition"
            :class="vistaPrueba === 'inspeccion' ? 'bg-[#26287A] text-white' : 'text-slate-600'"
          >
            Inspeccionar Todas
          </button>
          <button
            type="button"
            @click="vistaPrueba = 'interactiva'"
            class="rounded-full px-3 py-1 transition"
            :class="vistaPrueba === 'interactiva' ? 'bg-[#26287A] text-white' : 'text-slate-600'"
          >
            Responder una a una
          </button>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2.5">
        <select
          v-model.number="materialEspecificoQuizId"
          class="min-w-[260px] flex-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800"
        >
          <option :value="null">Todos los documentos cargados (Evaluación General)</option>
          <option v-for="mat in tarjetasTemasSubidos" :key="mat.id" :value="mat.id">
            [{{ mat.tema_especifico }}] {{ mat.titulo_documento }}
          </option>
        </select>

        <button
          type="button"
          :disabled="generando"
          @click="ejecutarPruebaCalidad(!materialEspecificoQuizId)"
          class="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
        >
          <span>
            {{
              generando
                ? 'Generando prueba...'
                : numeroPrueba > 0
                  ? 'Volver a Probar (Medir Aleatoriedad)'
                  : 'Ejecutar Prueba de Calidad'
            }}
          </span>
        </button>

        <button
          type="button"
          :disabled="generando"
          @click="ejecutarPruebaCalidad(true)"
          class="inline-flex items-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
        >
          <span>{{ generando && esFinalSimulacion ? 'Generando...' : 'Probar Evaluación Final' }}</span>
        </button>
      </div>

      <!-- MÉTRICAS DE LA PRUEBA -->
      <div
        v-if="preguntasGeneradas.length > 0"
        class="mt-4 grid gap-3 sm:grid-cols-3"
      >
        <div class="rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3">
          <p class="text-[10px] font-black uppercase text-slate-500">Tiempo de Respuesta</p>
          <p class="mt-0.5 text-base font-black text-[#26287A]">
            {{ tiempoUltimaCargaSeg !== null ? `${tiempoUltimaCargaSeg} s` : '—' }}
          </p>
        </div>
        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-3">
          <p class="text-[10px] font-black uppercase text-emerald-700">Preguntas Generadas</p>
          <p class="mt-0.5 text-base font-black text-emerald-800">
            {{ preguntasGeneradas.length }} preguntas (Prueba #{{ numeroPrueba }})
          </p>
        </div>
        <div class="rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3">
          <p class="text-[10px] font-black uppercase text-amber-800">Aleatoriedad vs Prueba Anterior</p>
          <p class="mt-0.5 text-base font-black text-amber-900">
            {{
              porcentajeAleatoriedad !== null
                ? `${porcentajeAleatoriedad}% preguntas distintas`
                : 'Ejecuta otra prueba para comparar'
            }}
          </p>
        </div>
      </div>

      <p v-if="errorQuiz" class="mt-3 rounded-full bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-700">{{ errorQuiz }}</p>
    </section>

    <!-- MODO INSPECCIÓN: VER TODAS LAS PREGUNTAS DE UN VISTAZO -->
    <section v-if="preguntasGeneradas.length > 0 && vistaPrueba === 'inspeccion'" class="space-y-3">
      <article
        v-for="(p, idx) in preguntasGeneradas"
        :key="p.id"
        class="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-black text-white">
            Pregunta {{ idx + 1 }} de {{ preguntasGeneradas.length }}
          </span>
          <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
            {{ p.habilidad_evaluada }}
          </span>
        </div>
        <p class="mt-2.5 text-sm font-black text-slate-900">{{ p.enunciado_pregunta }}</p>
        <ul class="mt-3 grid gap-2 sm:grid-cols-2">
          <li
            v-for="(opt, oIdx) in p.opciones"
            :key="oIdx"
            class="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-semibold text-slate-800"
          >
            <span class="mr-1.5 font-black text-[#26287A]">{{ String.fromCharCode(65 + oIdx) }}.</span>
            <span>{{ opt }}</span>
          </li>
        </ul>
      </article>
    </section>

    <!-- MODO INTERACTIVO: RESPONDER UNA A UNA -->
    <section v-else-if="preguntaActiva && vistaPrueba === 'interactiva'" class="space-y-4">
      <TarjetaPregunta
        :pregunta="preguntaActiva"
        :numero-actual="indiceActual + 1"
        :total-preguntas="preguntasGeneradas.length"
        :enviando-respuesta="enviando"
        @responder="responderEnSimulador"
      />
      <div class="flex items-center justify-between">
        <button type="button" :disabled="indiceActual === 0" @click="indiceActual--" class="rounded-full border border-slate-300 bg-white px-6 py-2.5 text-xs font-extrabold text-slate-700 shadow-sm disabled:opacity-40">
          ← Pregunta Anterior
        </button>
        <button v-if="indiceActual < preguntasGeneradas.length - 1" type="button" @click="indiceActual++" class="rounded-full bg-[#26287A] px-7 py-2.5 text-xs font-extrabold text-white shadow-md">
          Siguiente Pregunta →
        </button>
      </div>
    </section>
  </div>
</template>
