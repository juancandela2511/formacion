<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloQuicesFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Módulo "Quiz Diario & Evaluación Final" para el Formador:
  1. Configura la cantidad de preguntas por Quiz Diario (3, 5, 8, 10, 15, 20).
  2. Permite generar y probar en vivo Quices Diarios (de cualquiera de los
     12 días o sobre un material concreto) o la Evaluación Final con IA.

¿Con qué otros archivos se conecta?
  - Usa `PLAN_FORMACION_12_DIAS` desde: `../vistas/aprendiz/matriz_plan_12_dias.ts`.
  - Renderiza `TarjetaPregunta.vue` y `./quices/SelectorMatrizEvaluaciones.vue`.
  - Es utilizado por: `../vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, PreguntaQuiz } from '../tipos/modelos'
import { PLAN_FORMACION_12_DIAS } from '../vistas/aprendiz/matriz_plan_12_dias'
import TarjetaPregunta from './TarjetaPregunta.vue'
import SelectorMatrizEvaluaciones from './quices/SelectorMatrizEvaluaciones.vue'

const propiedades = defineProps<{ preguntasPorQuizDiario: number }>()
const emitir = defineEmits<{ (evento: 'actualizarCantidad', cantidad: number): void }>()

// [BLOQUE 2 - ESTADO REACTIVO DEL SIMULADOR]:
const { usuarioActual, establecerQuizEnCurso } = usarSesionUsuario()
const diaSimulacion = ref(1)
const modoAlcanceQuizDiario = ref<'todos_temas_dia' | 'tema_especifico'>('todos_temas_dia')
const materialEspecificoQuizId = ref<number | null>(null)
const areasConMateriales = ref<AreaCapacitacion[]>([])
const esFinalSimulacion = ref(false)
const generando = ref(false)
const enviando = ref(false)
const preguntasGeneradas = ref<PreguntaQuiz[]>([])
const indiceActual = ref(0)
const errorQuiz = ref('')

const tarjetasTemasSubidos = computed(() => {
  const lista: Array<{
    id: number
    dia_organigrama: number
    nombre_area: string
    tema_especifico: string
    titulo_documento: string
  }> = []
  for (const a of areasConMateriales.value) {
    for (const m of a.materiales || []) {
      lista.push({
        id: m.id,
        dia_organigrama: Number(m.dia_organigrama || 1),
        nombre_area: a.nombre_area,
        tema_especifico: m.tema_especifico,
        titulo_documento: m.titulo_documento,
      })
    }
  }
  return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.id - a.id)
})

const preguntaActiva = computed(() => preguntasGeneradas.value[indiceActual.value] || null)
const simulacionEnCurso = computed(
  () => preguntasGeneradas.value.length > 0 && !preguntasGeneradas.value.every((p) => p.respondida),
)

watch(simulacionEnCurso, (activo) => establecerQuizEnCurso(activo), { immediate: true })
onBeforeUnmount(() => establecerQuizEnCurso(false))

onMounted(async () => {
  try {
    areasConMateriales.value = await clienteApi.listarAreas()
  } catch (e) {
    errorQuiz.value = e instanceof Error ? e.message : 'No fue posible cargar temas disponibles.'
  }
})

// [BLOQUE 3 - EJECUCIÓN DE PRUEBAS IA]:
async function lanzarQuizDesdeFormador(modoFinal: boolean): Promise<void> {
  if (!usuarioActual.value || generando.value) return
  errorQuiz.value = ''
  esFinalSimulacion.value = modoFinal
  generando.value = true
  try {
    const cantidad = modoFinal
      ? Math.max(6, propiedades.preguntasPorQuizDiario)
      : propiedades.preguntasPorQuizDiario
    preguntasGeneradas.value = await clienteApi.generarQuizAdaptativo(
      usuarioActual.value.id,
      cantidad,
      {
        dia_organigrama: modoFinal ? undefined : diaSimulacion.value,
        es_evaluacion_final: modoFinal,
        material_id:
          !modoFinal && modoAlcanceQuizDiario.value === 'tema_especifico'
            ? materialEspecificoQuizId.value
            : null,
      },
    )
    indiceActual.value = 0
  } catch (e) {
    errorQuiz.value =
      e instanceof Error
        ? e.message
        : 'Asegúrate de haber subido contenido en "Cerebro IA" antes de generar el quiz.'
  } finally {
    generando.value = false
  }
}

async function responderEnSimulador(datos: {
  preguntaId: number
  indiceElegido: number
  tiempoSegundos: number
}): Promise<void> {
  if (!usuarioActual.value) return
  enviando.value = true
  errorQuiz.value = ''
  try {
    const actualizada = await clienteApi.responderPregunta({
      pregunta_id: datos.preguntaId,
      aprendiz_id: usuarioActual.value.id,
      indice_elegido: datos.indiceElegido,
      tiempo_segundos: datos.tiempoSegundos,
    })
    preguntasGeneradas.value[indiceActual.value] = actualizada
  } catch (e) {
    errorQuiz.value = e instanceof Error ? e.message : 'Error registrando respuesta de prueba.'
  } finally {
    enviando.value = false
  }
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL SIMULADOR]: -->
<template>
  <div class="space-y-6">
    <section class="grid gap-6 xl:grid-cols-12">
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-5">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-base font-black text-white shadow-sm ring-4 ring-emerald-100">
            {{ preguntasPorQuizDiario }}
          </div>
          <h3 class="text-base font-black text-slate-900">Preguntas por Quiz Diario</h3>
        </div>

        <div class="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          <button
            v-for="n in [3, 5, 8, 10, 15, 20]"
            :key="n"
            type="button"
            @click="emitir('actualizarCantidad', n)"
            class="flex h-14 flex-col items-center justify-center rounded-full border text-xs font-black transition-all"
            :class="
              preguntasPorQuizDiario === n
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            "
          >
            <span class="text-sm leading-none">{{ n }}</span>
          </button>
        </div>
      </div>

      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-7">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </div>
          <h3 class="text-base font-black text-slate-900">Probar Quiz Diario o Evaluación Final</h3>
        </div>

        <div class="mt-4 space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">Alcance del Quiz Diario:</span>
            <div class="flex flex-wrap gap-1.5">
              <button
                type="button"
                @click="modoAlcanceQuizDiario = 'todos_temas_dia'; materialEspecificoQuizId = null"
                class="rounded-full px-3 py-1 text-[11px] font-black transition"
                :class="modoAlcanceQuizDiario === 'todos_temas_dia' ? 'bg-[#26287A] text-white' : 'border border-slate-200 bg-white text-slate-700'"
              >
                Todos los temas del Día
              </button>
              <button
                type="button"
                @click="modoAlcanceQuizDiario = 'tema_especifico'"
                class="rounded-full px-3 py-1 text-[11px] font-black transition"
                :class="modoAlcanceQuizDiario === 'tema_especifico' ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-white text-slate-700'"
              >
                Un tema de las tarjetas subidas
              </button>
            </div>
          </div>

          <select
            v-if="modoAlcanceQuizDiario === 'tema_especifico'"
            v-model.number="materialEspecificoQuizId"
            class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800"
          >
            <option :value="null">Selecciona el tema específico subido...</option>
            <option v-for="mat in tarjetasTemasSubidos" :key="mat.id" :value="mat.id">
              [Día {{ mat.dia_organigrama }} · {{ mat.nombre_area }}] {{ mat.tema_especifico }} — {{ mat.titulo_documento }}
            </option>
          </select>
        </div>

        <div class="mt-3 flex flex-wrap items-center gap-2.5">
          <select v-model.number="diaSimulacion" class="min-w-[230px] flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-slate-800">
            <option v-for="item in PLAN_FORMACION_12_DIAS" :key="item.dia" :value="item.dia">
              Día {{ item.dia }} — {{ item.modulo }}
            </option>
          </select>

          <button
            type="button"
            :disabled="generando"
            @click="lanzarQuizDesdeFormador(false)"
            class="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>{{ generando && !esFinalSimulacion ? 'Generando...' : `Quiz Día ${diaSimulacion}` }}</span>
          </button>

          <button
            type="button"
            :disabled="generando"
            @click="lanzarQuizDesdeFormador(true)"
            class="inline-flex items-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
            <span>{{ generando && esFinalSimulacion ? 'Generando...' : 'Evaluación Final' }}</span>
          </button>
        </div>

        <p v-if="errorQuiz" class="mt-3 rounded-full bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-700">{{ errorQuiz }}</p>
      </div>
    </section>

    <section v-if="preguntaActiva" class="space-y-4">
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

    <SelectorMatrizEvaluaciones :dia-seleccionado="diaSimulacion" @seleccionar-dia="diaSimulacion = $event" />
  </div>
</template>
