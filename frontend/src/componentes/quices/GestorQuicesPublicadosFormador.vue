<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/quices/GestorQuicesPublicadosFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel del Formador para:
  1. Crear/publicar Quices definiendo el material/tema, la cantidad de preguntas
     y cuántas respuestas correctas se exigen para aprobar en la 1.ª, 2.ª y 3.ª
     oportunidad.
  2. Ver las tarjetas de todos los quices publicados actualmente.
  3. Hacer clic en cualquier tarjeta para ver los resultados individuales de
     cada aprendiz y, si no aprobó, habilitarle exclusivamente una 2.ª o 3.ª
     oportunidad (máximo 3).
============================================================================= -->

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  QuizPublicado,
  ReporteResultadosQuizPublicado,
} from '../../tipos/modelos'
import type { MaterialTarjetaItem } from '../biblioteca/useDatosBiblioteca'

const props = defineProps<{
  todosMaterialesTarjetas: MaterialTarjetaItem[]
  nombreCreador: string
}>()

const quices = ref<QuizPublicado[]>([])
const cargando = ref(false)
const creando = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

const puntajeMinimoFinal = ref<number>(85)
const guardandoReglaFinal = ref(false)

const quizSeleccionadoId = ref<number | null>(null)
const reporteActivo = ref<ReporteResultadosQuizPublicado | null>(null)
const cargandoResultados = ref(false)
const habilitandoAprendizId = ref<number | null>(null)

const form = reactive({
  titulo: '',
  material_id: null as number | null,
  es_evaluacion_final: false,
  cantidad_preguntas: 5,
  min_aciertos_intento_1: 4,
  min_aciertos_intento_2: 4,
  min_aciertos_intento_3: 5,
})

watch(
  () => form.cantidad_preguntas,
  (n) => {
    if (form.es_evaluacion_final) return
    const max = Math.max(1, Number(n || 1))
    if (form.min_aciertos_intento_1 > max) form.min_aciertos_intento_1 = max
    if (form.min_aciertos_intento_2 > max) form.min_aciertos_intento_2 = max
    if (form.min_aciertos_intento_3 > max) form.min_aciertos_intento_3 = max
  },
)

watch(
  () => form.es_evaluacion_final,
  (esFinal) => {
    if (esFinal) {
      form.min_aciertos_intento_1 = 80
      form.min_aciertos_intento_2 = 85
      form.min_aciertos_intento_3 = 90
    } else {
      const n = Math.max(1, Number(form.cantidad_preguntas || 5))
      form.min_aciertos_intento_1 = Math.min(n, Math.max(1, Math.ceil(n * 0.7)))
      form.min_aciertos_intento_2 = Math.min(n, Math.max(1, Math.ceil(n * 0.8)))
      form.min_aciertos_intento_3 = n
    }
  },
)

async function cargarQuices(): Promise<void> {
  cargando.value = true
  try {
    const [lista, cfgEval] = await Promise.all([
      clienteApi.listarQuicesPublicados(),
      clienteApi.obtenerConfiguracionEvaluaciones().catch(() => null),
    ])
    quices.value = lista
    if (cfgEval?.puntaje_minimo_aprobacion_final) {
      puntajeMinimoFinal.value = Number(cfgEval.puntaje_minimo_aprobacion_final)
    }
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudieron cargar los quices.'
  } finally {
    cargando.value = false
  }
}

async function guardarReglaAprobacionFinal(): Promise<void> {
  guardandoReglaFinal.value = true
  mensajeError.value = ''
  mensajeExito.value = ''
  try {
    const val = Math.min(100, Math.max(1, Number(puntajeMinimoFinal.value || 85)))
    const res = await clienteApi.actualizarConfiguracionEvaluaciones({
      puntaje_minimo_aprobacion_final: val,
    })
    puntajeMinimoFinal.value = Number(res.puntaje_minimo_aprobacion_final || val)
    mensajeExito.value = `Aprobación oficial actualizada: se aprueba únicamente con la Prueba Final logrando mínimo ${puntajeMinimoFinal.value} / 100 puntos.`
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo guardar el puntaje mínimo.'
  } finally {
    guardandoReglaFinal.value = false
  }
}

async function publicarNuevoQuiz(): Promise<void> {
  mensajeError.value = ''
  mensajeExito.value = ''
  if (form.titulo.trim().length < 2) {
    mensajeError.value = 'Escribe un título para el quiz.'
    return
  }
  creando.value = true
  try {
    const mat = props.todosMaterialesTarjetas.find((m) => Number(m.id) === Number(form.material_id))
    const creado = await clienteApi.crearQuizPublicado({
      titulo: form.titulo.trim(),
      tema: mat?.tema_especifico || 'General',
      material_id: form.material_id,
      cantidad_preguntas: Number(form.cantidad_preguntas || 5),
      min_aciertos_intento_1: Number(form.min_aciertos_intento_1 || 1),
      min_aciertos_intento_2: Number(form.min_aciertos_intento_2 || 1),
      min_aciertos_intento_3: Number(form.min_aciertos_intento_3 || 1),
      es_evaluacion_final: Boolean(form.es_evaluacion_final),
      creado_por: props.nombreCreador,
    })
    form.titulo = ''
    mensajeExito.value = `${creado.es_evaluacion_final ? 'Evaluación Final' : 'Quiz Diario'} «${creado.titulo}» publicado. Ya aparece en tarjetas para los aprendices.`
    await cargarQuices()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo publicar el quiz.'
  } finally {
    creando.value = false
  }
}

async function eliminarQuiz(id: number): Promise<void> {
  const ok = window.confirm('¿Eliminar este quiz publicado?')
  if (!ok) return
  try {
    await clienteApi.eliminarQuizPublicado(id)
    if (quizSeleccionadoId.value === id) {
      quizSeleccionadoId.value = null
      reporteActivo.value = null
    }
    await cargarQuices()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar el quiz.'
  }
}

async function abrirResultadosQuiz(quizId: number): Promise<void> {
  quizSeleccionadoId.value = quizId
  cargandoResultados.value = true
  mensajeError.value = ''
  try {
    reporteActivo.value = await clienteApi.obtenerResultadosQuizPublicado(quizId)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudieron cargar los resultados.'
  } finally {
    cargandoResultados.value = false
  }
}

async function otorgarOportunidad(aprendizId: number, nombre: string): Promise<void> {
  if (!quizSeleccionadoId.value) return
  habilitandoAprendizId.value = aprendizId
  mensajeError.value = ''
  mensajeExito.value = ''
  try {
    const res = await clienteApi.habilitarOportunidadQuiz(quizSeleccionadoId.value, aprendizId)
    mensajeExito.value = `Habilitada la ${res.intentos_autorizados}.ª oportunidad para ${nombre} (aprueba con ${res.minimo_requerido} aciertos).`
    await abrirResultadosQuiz(quizSeleccionadoId.value)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo habilitar la oportunidad.'
  } finally {
    habilitandoAprendizId.value = null
  }
}

onMounted(() => cargarQuices())
</script>

<template>
  <div class="space-y-6">
    <!-- FORMULARIO CREAR QUIZ (DIVIDIDO: QUIZ DIARIO SIN PUNTOS VS EVALUACIÓN FINAL CON PUNTOS BASE 100) -->
    <form
      @submit.prevent="publicarNuevoQuiz"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md space-y-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 class="text-base font-black text-slate-900">
            {{ form.es_evaluacion_final ? 'Crear Evaluación Final ' : 'Crear Quiz Diario (Práctica / Sin Puntos)' }}
          </h3>
          <p class="text-[11px] font-semibold text-slate-500">
            {{
              form.es_evaluacion_final
                ? 'La Prueba Final define la aprobación oficial.'
                : 'Quiz diario de práctica y refuerzo por tema .'
            }}
          </p>
        </div>
        <button
          type="submit"
          :disabled="creando"
          class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {{
            creando
              ? 'Publicando...'
              : form.es_evaluacion_final
                ? '+ Publicar Evaluación Final'
                : '+ Publicar Quiz Diario'
          }}
        </button>
      </div>

      <p v-if="mensajeExito" class="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-800">
        {{ mensajeExito }}
      </p>
      <p v-if="mensajeError" class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-700">
        {{ mensajeError }}
      </p>

      <div class="flex flex-wrap items-center gap-2">
        <span class="text-xs font-extrabold text-slate-600">Tipo de Evaluación:</span>
        <button
          type="button"
          @click="form.es_evaluacion_final = false"
          class="rounded-full border px-4 py-1.5 text-xs font-black transition"
          :class="
            !form.es_evaluacion_final
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
        >
          Quiz Diario
        </button>
        <button
          type="button"
          @click="form.es_evaluacion_final = true"
          class="rounded-full border px-4 py-1.5 text-xs font-black transition"
          :class="
            form.es_evaluacion_final
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-xs'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'
          "
        >
          Evaluación Final Oficial
        </button>
      </div>

      <div class="grid gap-4 md:grid-cols-12">
        <label class="block md:col-span-5">
          <span class="text-xs font-bold text-slate-700">Título del Quiz</span>
          <input
            v-model="form.titulo"
            type="text"
            required
            placeholder="Ej. Quiz Padua - Estados de Recogida"
            class="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-slate-900"
          />
        </label>

        <label class="block md:col-span-5">
          <span class="text-xs font-bold text-slate-700">Material / Base de Preguntas</span>
          <select
            v-model.number="form.material_id"
            class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800"
          >
            <option :value="null">Todos los documentos cargados</option>
            <option v-for="mat in todosMaterialesTarjetas" :key="mat.id" :value="mat.id">
              [{{ mat.tema_especifico }}] {{ mat.titulo_documento }}
            </option>
          </select>
        </label>

        <label class="block md:col-span-2">
          <span class="text-xs font-bold text-slate-700">Preguntas</span>
          <input
            v-model.number="form.cantidad_preguntas"
            type="number"
            min="1"
            max="25"
            required
            class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center text-xs font-black text-[#26287A]"
          />
        </label>
      </div>

      <!-- PRUEBA FINAL: BASE 100 PUNTOS | QUIZ DIARIO: POR PREGUNTAS -->
      <div class="space-y-4">
        <div
          v-if="form.es_evaluacion_final"
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#26287A] to-slate-900 p-4 text-white"
        >
          <div class="space-y-0.5">
            <p class="text-[10px] font-black uppercase tracking-wider text-emerald-200">
              Prueba Final · Base 100 Puntos
            </p>
            <p class="text-xs text-indigo-100">
              Con <strong>{{ form.cantidad_preguntas }}</strong> preguntas, cada respuesta correcta vale
              <strong>{{ (100 / Math.max(1, form.cantidad_preguntas)).toFixed(1) }} pts</strong>. Define abajo los puntos sobre 100 por oportunidad.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2">
            <label class="text-xs font-extrabold text-indigo-100">Constancia desde:</label>
            <input
              v-model.number="puntajeMinimoFinal"
              type="number"
              min="1"
              max="100"
              class="w-16 rounded-lg border border-white/30 bg-white px-2 py-1 text-center text-xs font-black text-[#26287A]"
            />
            <span class="text-xs font-black text-emerald-200">/ 100 pts</span>
            <button
              type="button"
              :disabled="guardandoReglaFinal"
              @click="guardarReglaAprobacionFinal"
              class="rounded-full bg-emerald-500 px-3.5 py-1 text-[11px] font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {{ guardandoReglaFinal ? '...' : 'Guardar' }}
            </button>
          </div>
        </div>

        <div class="grid gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:grid-cols-3">
          <label class="block rounded-xl border border-white bg-white p-3 shadow-xs">
            <span class="text-[11px] font-black text-[#26287A]">1.ª Oportunidad (aprueba con)</span>
            <div class="mt-1.5 flex items-center gap-2">
              <input
                v-model.number="form.min_aciertos_intento_1"
                type="number"
                min="1"
                :max="form.es_evaluacion_final ? 100 : form.cantidad_preguntas"
                required
                class="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm font-black text-emerald-700"
              />
              <span class="text-xs font-bold text-slate-500">
                {{ form.es_evaluacion_final ? '/ 100 pts' : `de ${form.cantidad_preguntas} preg.` }}
              </span>
            </div>
          </label>

          <label class="block rounded-xl border border-white bg-white p-3 shadow-xs">
            <span class="text-[11px] font-black text-amber-800">2.ª Oportunidad (aprueba con)</span>
            <div class="mt-1.5 flex items-center gap-2">
              <input
                v-model.number="form.min_aciertos_intento_2"
                type="number"
                min="1"
                :max="form.es_evaluacion_final ? 100 : form.cantidad_preguntas"
                required
                class="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm font-black text-amber-700"
              />
              <span class="text-xs font-bold text-slate-500">
                {{ form.es_evaluacion_final ? '/ 100 pts' : `de ${form.cantidad_preguntas} preg.` }}
              </span>
            </div>
          </label>

          <label class="block rounded-xl border border-white bg-white p-3 shadow-xs">
            <span class="text-[11px] font-black text-rose-800">3.ª Oportunidad · Máx</span>
            <div class="mt-1.5 flex items-center gap-2">
              <input
                v-model.number="form.min_aciertos_intento_3"
                type="number"
                min="1"
                :max="form.es_evaluacion_final ? 100 : form.cantidad_preguntas"
                required
                class="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm font-black text-rose-700"
              />
              <span class="text-xs font-bold text-slate-500">
                {{ form.es_evaluacion_final ? '/ 100 pts' : `de ${form.cantidad_preguntas} preg.` }}
              </span>
            </div>
          </label>
        </div>
      </div>
    </form>

    <!-- TARJETAS DE QUICES PUBLICADOS (CLIC PARA VER RESULTADOS DE LOS MUCHACHOS) -->
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div>
          <h3 class="text-base font-black text-slate-900">Quices Publicados ({{ quices.length }})</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Haz clic en cualquier tarjeta para ver los resultados de cada muchacho y habilitar 2.ª o 3.ª oportunidad
          </p>
        </div>
      </div>

      <div v-if="quices.length > 0" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article
          v-for="q in quices"
          :key="q.id"
          @click="abrirResultadosQuiz(q.id)"
          class="cursor-pointer rounded-3xl border p-5 text-xs transition"
          :class="
            quizSeleccionadoId === q.id
              ? 'border-[#26287A] bg-indigo-50/50 ring-2 ring-indigo-200 shadow-md'
              : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-white hover:shadow-sm'
          "
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span
                class="rounded-full px-3 py-0.5 text-[10px] font-black"
                :class="q.es_evaluacion_final ? 'bg-amber-200 text-amber-950' : 'bg-emerald-100 text-emerald-800'"
              >
                {{ q.es_evaluacion_final ? 'Evaluación Final' : 'Quiz Diario' }}
              </span>
              <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-black text-white">
                {{ q.tema || 'General' }}
              </span>
            </div>
            <button
              type="button"
              title="Eliminar quiz"
              @click.stop="eliminarQuiz(q.id)"
              class="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              ×
            </button>
          </div>

          <h4 class="mt-2.5 text-sm font-black text-slate-900">{{ q.titulo }}</h4>
          <p class="mt-1 text-[11px] font-bold text-slate-600">
            {{ q.cantidad_preguntas }} preguntas aleatorias
          </p>

          <div class="mt-3 flex flex-wrap gap-1.5 text-[10px] font-black">
            <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
              1.ª: {{ q.es_evaluacion_final ? `${q.min_aciertos_intento_1} pts` : `${q.min_aciertos_intento_1}/${q.cantidad_preguntas}` }}
            </span>
            <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
              2.ª: {{ q.es_evaluacion_final ? `${q.min_aciertos_intento_2} pts` : `${q.min_aciertos_intento_2}/${q.cantidad_preguntas}` }}
            </span>
            <span class="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-800">
              3.ª: {{ q.es_evaluacion_final ? `${q.min_aciertos_intento_3} pts` : `${q.min_aciertos_intento_3}/${q.cantidad_preguntas}` }}
            </span>
          </div>

          <p class="mt-3 text-[11px] font-extrabold text-[#26287A]">
            Ver resultados y oportunidades →
          </p>
        </article>
      </div>

      <div v-else class="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs font-semibold text-slate-500">
        Aún no has publicado quices. Crea el primero arriba.
      </div>

      <!-- PANEL DE RESULTADOS DEL QUIZ SELECCIONADO -->
      <div
        v-if="reporteActivo"
        class="mt-5 rounded-3xl border border-indigo-200 bg-indigo-50/30 p-5 space-y-4"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 pb-3">
          <div>
            <h4 class="text-sm font-black text-slate-900">
              Resultados: {{ reporteActivo.quiz.titulo }}
            </h4>
            <p class="text-[11px] font-semibold text-slate-600">
              Presentaron: {{ reporteActivo.total_presentaron }} · Aprobados: {{ reporteActivo.total_aprobados }}
            </p>
          </div>
          <button
            type="button"
            @click="abrirResultadosQuiz(reporteActivo.quiz.id)"
            class="rounded-full border border-indigo-200 bg-white px-3.5 py-1 text-[11px] font-black text-[#26287A] hover:bg-indigo-50"
          >
            Actualizar
          </button>
        </div>

        <div v-if="cargandoResultados" class="py-6 text-center text-xs font-bold text-slate-500">
          Cargando resultados...
        </div>

        <div v-else class="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900 text-white">
              <tr>
                <th class="px-4 py-2.5 font-extrabold">Aprendiz</th>
                <th class="px-4 py-2.5 font-extrabold">Intentos</th>
                <th class="px-4 py-2.5 font-extrabold">Último Puntaje</th>
                <th class="px-4 py-2.5 font-extrabold">Estado</th>
                <th class="px-4 py-2.5 font-extrabold text-right">Oportunidad (Formador)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              <tr v-for="r in reporteActivo.resultados" :key="r.aprendiz_id">
                <td class="px-4 py-3">
                  <p class="font-black text-slate-900">{{ r.nombre_completo }}</p>
                  <p class="text-[10px] font-semibold text-slate-500">{{ r.identificador_acceso }}</p>
                </td>
                <td class="px-4 py-3 font-bold text-slate-700">
                  {{ r.intentos_realizados }} / {{ r.intentos_autorizados }} (máx 3)
                </td>
                <td class="px-4 py-3 font-black">
                  <template v-if="r.ultimo_aciertos !== null">
                    {{ r.ultimo_aciertos }} / {{ r.ultimo_total }}
                    <span class="text-[10px] font-semibold text-slate-500">
                      (mín. {{ r.minimo_ultimo_intento }})
                    </span>
                  </template>
                  <span v-else class="text-slate-400">Sin presentar</span>
                </td>
                <td class="px-4 py-3">
                  <span
                    v-if="r.aprobado"
                    class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
                  >
                    Aprobado ✓
                  </span>
                  <span
                    v-else-if="r.intentos_realizados === 0"
                    class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600"
                  >
                    Pendiente
                  </span>
                  <span
                    v-else-if="!r.bloqueado"
                    class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-[#26287A]"
                  >
                    Oportunidad {{ r.intentos_autorizados }}.ª habilitada
                  </span>
                  <span
                    v-else
                    class="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-black text-rose-800"
                  >
                    No aprobó · Bloqueado
                  </span>
                </td>
                <td class="px-4 py-3 text-right">
                  <button
                    v-if="r.puede_habilitar_oportunidad"
                    type="button"
                    :disabled="habilitandoAprendizId === r.aprendiz_id"
                    @click="otorgarOportunidad(r.aprendiz_id, r.nombre_completo)"
                    class="rounded-full bg-amber-500 px-3.5 py-1.5 text-[11px] font-black text-white shadow-xs transition hover:bg-amber-600 disabled:opacity-50"
                  >
                    {{
                      habilitandoAprendizId === r.aprendiz_id
                        ? 'Habilitando...'
                        : `Habilitar ${r.siguiente_oportunidad_habilitable}.ª Oportunidad`
                    }}
                  </button>
                  <span v-else-if="r.aprobado" class="text-[11px] font-bold text-emerald-700">Completado</span>
                  <span v-else-if="r.intentos_autorizados >= 3 && r.bloqueado" class="text-[11px] font-bold text-rose-700">
                    Agotó 3 oportunidades
                  </span>
                  <span v-else class="text-[11px] text-slate-400">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </div>
</template>
