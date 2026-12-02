<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloQuicesFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el módulo **"Quiz Diario & Evaluación Final"** del menú superior
  del Formador (`kmrodriguez@ontime.es`):
  1. Permite escoger **de a cuántas preguntas será cada quiz diario** (`3, 5, 8,
     10, 15, 20`).
  2. Permite al Formador **generar y previsualizar en vivo un Quiz Diario** (de
     cualquiera de los 14 días) o la **Evaluación Final** generada por Ollama
     con base en el contenido subido, incluyendo las preguntas interactivas de
     correo corporativo y arrastrar y soltar.

¿Con qué otros archivos se conecta?
  - Importa `TarjetaPregunta` desde: `frontend/src/componentes/TarjetaPregunta.vue`.
  - Importa `clienteApi` y `usarSesionUsuario`.
  - Es utilizado por: `frontend/src/vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, ref } from 'vue'`) importa la reactividad de Vue 3.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, PreguntaQuiz } from '../tipos/modelos'
import TarjetaPregunta from './TarjetaPregunta.vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos la cantidad configurada de preguntas por quiz diario y controlamos el simulador.
const propiedades = defineProps<{
  preguntasPorQuizDiario: number
}>()

const emitir = defineEmits<{
  (evento: 'actualizarCantidad', cantidad: number): void
}>()

const { usuarioActual, establecerQuizEnCurso } = usarSesionUsuario()
const diaSimulacion = ref<number>(1)
const modoAlcanceQuizDiario = ref<'todos_temas_dia' | 'tema_especifico'>('todos_temas_dia')
const materialEspecificoQuizId = ref<number | null>(null)
const areasConMateriales = ref<AreaCapacitacion[]>([])
const esFinalSimulacion = ref<boolean>(false)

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

onMounted(async () => {
  try {
    areasConMateriales.value = await clienteApi.listarAreas()
  } catch {
    // Silencioso
  }
})
const generando = ref<boolean>(false)
const enviando = ref<boolean>(false)
const preguntasGeneradas = ref<PreguntaQuiz[]>([])
const indiceActual = ref<number>(0)
const errorQuiz = ref<string>('')
const mostrarPlan12Dias = ref<boolean>(true)

const planFormacion12Dias = [
  { dia: 1, modulo: 'Inducción y contexto logístico', contenidos: 'Ontime, funciones del gestor, geografía de España, provincias, códigos postales y horarios.', evidencia: 'Identifica correctamente los actores, las zonas y los conceptos básicos del servicio.' },
  { dia: 2, modulo: 'Fundamentos logísticos y líneas de servicio', contenidos: 'Logística integral, recogidas, entregas, tránsito, expediciones y diferencias entre XS, XP y XL.', evidencia: 'Resuelve casos y selecciona correctamente el servicio aplicable.' },
  { dia: 3, modulo: 'Sistema Alina — XS', contenidos: 'Navegación, búsqueda de envíos, estados, seguimiento, histórico y trazabilidad.', evidencia: 'Localiza un envío, interpreta su estado y explica el siguiente paso.' },
  { dia: 4, modulo: 'Gestión de incidencias XS', contenidos: 'Tipos de incidencias, actuaciones, devoluciones, pendientes de llegada y comentarios de delegaciones.', evidencia: 'Diagnostica incidencias y determina la actuación correcta según el procedimiento.' },
  { dia: 5, modulo: 'Recogidas, creación y filtros XS', contenidos: 'Creación de envíos y recogidas, horarios, recogidas fijas, filtros e informes operativos.', evidencia: 'Ejecuta una gestión simulada y selecciona los filtros adecuados sin errores críticos.' },
  { dia: 6, modulo: 'Sistema Padua — recogidas XP/XL', contenidos: 'Navegación, gestión de recogidas, recogidas manuales, servicios directos y horarios.', evidencia: 'Gestiona solicitudes y valida los datos necesarios antes de ejecutar.' },
  { dia: 7, modulo: 'Expediciones XP/XL', contenidos: 'Histórico, bultos, tracking, eventos, POD, incidencias, viajes y devoluciones.', evidencia: 'Consulta expediciones, interpreta eventos y documenta la actuación correspondiente.' },
  { dia: 8, modulo: 'Atención al cliente y aplicativos', contenidos: 'Genesys, correo, documentación de consulta, comunicación y registro de gestiones.', evidencia: 'Resuelve simulaciones de llamadas y redacta correos claros y completos.' },
  { dia: 9, modulo: 'Operativas específicas de clientes', contenidos: 'Clientes Top y otros segmentos, delegaciones, gestores, KAM, intranet y procedimientos particulares.', evidencia: 'Encuentra y aplica la normativa específica correcta.' },
  { dia: 10, modulo: 'Simulación integral de operación', contenidos: 'Combinación de incidencias, recogidas, expediciones, correos, llamadas y prioridades.', evidencia: 'Gestiona individualmente una cola de casos con precisión y trazabilidad.' },
  { dia: 11, modulo: 'Evaluación diagnóstica y refuerzo', contenidos: 'Identificación de brechas individuales y refuerzo dirigido por competencia.', evidencia: 'Supera nuevamente las pruebas de las habilidades que no había demostrado.' },
  { dia: 12, modulo: 'Certificación final', contenidos: 'Examen teórico, ejercicios en aplicativos, casos integrados y comunicación con clientes.', evidencia: 'Obtiene la nota mínima y supera todos los criterios eliminatorios.' },
]

const matrizEvaluacionEliminatoria = [
  { componente: 'Teoría aplicada', prueba: '40 preguntas sobre procesos, estados, aplicativos, normativa, prioridades y resolución de situaciones.', peso: '20%', minima: '85%', criterio: 'Demuestra comprensión y capacidad para aplicar los procedimientos, no solo memorizar conceptos.' },
  { componente: 'Práctica en aplicativo', prueba: '8 tareas individuales de búsqueda, trazabilidad, incidencias, recogidas, expediciones, filtros y registro.', peso: '30%', minima: '90%', criterio: 'Ejecuta correctamente las tareas sin errores críticos y deja la trazabilidad completa.' },
  { componente: 'Simulación integral', prueba: '3 casos completos: entrega demorada, solicitud de recogida e incidencia que puede requerir escalado.', peso: '35%', minima: '85%', criterio: 'Diagnostica, consulta, decide, actúa, registra, comunica y cierra correctamente.' },
  { componente: 'Comunicación con el cliente', prueba: '2 simulaciones de atención y 1 correo electrónico.', peso: '15%', minima: '80%', criterio: 'Escucha, formula preguntas adecuadas, comunica hechos verificados y gestiona expectativas.' },
  { componente: 'Resultado final', prueba: 'Certificación individual', peso: '100%', minima: '85/100 global', criterio: 'Debe cumplir la nota global, todos los mínimos por componente y no cometer errores críticos.' },
]

const preguntaActiva = computed(() => preguntasGeneradas.value[indiceActual.value] || null)
const simulacionEnCurso = computed(
  () => preguntasGeneradas.value.length > 0 && !preguntasGeneradas.value.every((p) => p.respondida),
)

watch(
  simulacionEnCurso,
  (activo) => {
    establecerQuizEnCurso(activo)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  establecerQuizEnCurso(false)
})

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí lanzamos el quiz diario o la evaluación final con Ollama para que el Formador lo revise.
async function lanzarQuizDesdeFormador(modoFinal: boolean): Promise<void> {
  if (!usuarioActual.value) return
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
        : 'Asegúrate de haber subido contenido en "Contenido & IA Ollama" antes de generar el quiz.'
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
  try {
    const actualizada = await clienteApi.responderPregunta({
      pregunta_id: datos.preguntaId,
      aprendiz_id: usuarioActual.value.id,
      indice_elegido: datos.indiceElegido,
      tiempo_segundos: datos.tiempoSegundos,
    })
    preguntasGeneradas.value[indiceActual.value] = actualizada
  } finally {
    enviando.value = false
  }
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el selector circular de preguntas por quiz diario y el generador de Quiz Diario y Evaluación Final limpio. -->
<template>
  <div class="space-y-6">
    <section class="grid gap-6 xl:grid-cols-12">
      <!-- 1. Configurar de a cuántas preguntas es cada Quiz Diario -->
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-5">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-base font-black text-white shadow-sm ring-4 ring-emerald-100">
            {{ preguntasPorQuizDiario }}
          </div>
          <h3 class="text-base font-black text-slate-900">
            Preguntas por Quiz Diario
          </h3>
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

      <!-- 2. Generar Quiz Diario o Evaluación Final con Ollama -->
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-7">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </div>
          <h3 class="text-base font-black text-slate-900">
            Probar Quiz Diario o Evaluación Final
          </h3>
        </div>

        <!-- Alcance del Quiz Diario: Todos los temas del día vs Tarjeta específica -->
        <div class="mt-4 space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
              Alcance del Quiz Diario:
            </span>
            <div class="flex flex-wrap gap-1.5">
              <button
                type="button"
                @click="modoAlcanceQuizDiario = 'todos_temas_dia'; materialEspecificoQuizId = null"
                class="rounded-full px-3 py-1 text-[11px] font-black transition"
                :class="modoAlcanceQuizDiario === 'todos_temas_dia' ? 'bg-[#26287A] text-white' : 'bg-white border border-slate-200 text-slate-700'"
              >
                Todos los temas del Día
              </button>
              <button
                type="button"
                @click="modoAlcanceQuizDiario = 'tema_especifico'"
                class="rounded-full px-3 py-1 text-[11px] font-black transition"
                :class="modoAlcanceQuizDiario === 'tema_especifico' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-700'"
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
          <select
            v-model.number="diaSimulacion"
            class="min-w-[230px] flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-slate-800"
          >
            <option v-for="item in planFormacion12Dias" :key="item.dia" :value="item.dia">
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
            <span>
              {{
                generando && !esFinalSimulacion
                  ? 'Generando...'
                  : `Quiz Día ${diaSimulacion}`
              }}
            </span>
          </button>

          <button
            type="button"
            :disabled="generando"
            @click="lanzarQuizDesdeFormador(true)"
            class="inline-flex items-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
            <span>
              {{
                generando && esFinalSimulacion
                  ? 'Generando...'
                  : 'Evaluación Final'
              }}
            </span>
          </button>
        </div>

        <p v-if="errorQuiz" class="mt-3 rounded-full bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-700">
          {{ errorQuiz }}
        </p>
      </div>
    </section>

    <!-- Vista interactiva de las preguntas generadas por Ollama -->
    <section v-if="preguntaActiva" class="space-y-4">
      <TarjetaPregunta
        :pregunta="preguntaActiva"
        :numero-actual="indiceActual + 1"
        :total-preguntas="preguntasGeneradas.length"
        :enviando-respuesta="enviando"
        @responder="responderEnSimulador"
      />
      <div class="flex items-center justify-between">
        <button
          type="button"
          :disabled="indiceActual === 0"
          @click="indiceActual--"
          class="rounded-full border border-slate-300 bg-white px-6 py-2.5 text-xs font-extrabold text-slate-700 shadow-sm disabled:opacity-40"
        >
          ← Pregunta Anterior
        </button>
        <button
          v-if="indiceActual < preguntasGeneradas.length - 1"
          type="button"
          @click="indiceActual++"
          class="rounded-full bg-[#26287A] px-7 py-2.5 text-xs font-extrabold text-white shadow-md"
        >
          Siguiente Pregunta →
        </button>
      </div>
    </section>

    <!-- Plan de Formación Robusto — 12 Días + Matriz de Evaluación Teórico-Práctica Eliminatoria -->
    <section class="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div class="flex items-center gap-3.5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <div>
            <h3 class="text-base font-black text-slate-900">
              Plan de 12 Días y Evaluación Eliminatoria
            </h3>
          </div>
        </div>
        <button
          type="button"
          @click="mostrarPlan12Dias = !mostrarPlan12Dias"
          :title="mostrarPlan12Dias ? 'Ocultar tablas' : 'Ver Plan de 12 Días y Matriz Eliminatoria'"
          class="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
        >
          <svg v-if="mostrarPlan12Dias" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
          <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      </div>

      <div v-if="mostrarPlan12Dias" class="mt-6 grid gap-7 2xl:grid-cols-12">
        <!-- Tabla 1: Plan de formación robusto — 12 días -->
        <div class="overflow-x-auto rounded-[1.85rem] border border-slate-200 shadow-sm 2xl:col-span-7">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#26287A] text-white">
              <tr>
                <th class="px-4 py-3 font-extrabold">Día</th>
                <th class="px-4 py-3 font-extrabold">Módulo de formación</th>
                <th class="px-4 py-3 font-extrabold">Contenidos principales</th>
                <th class="px-4 py-3 font-extrabold">Evidencia práctica que debe demostrar el alumno</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              <tr
                v-for="item in planFormacion12Dias"
                :key="item.dia"
                class="cursor-pointer transition hover:bg-indigo-50/50"
                :class="diaSimulacion === item.dia ? 'bg-emerald-50/70' : ''"
                @click="diaSimulacion = item.dia"
              >
                <td class="px-4 py-3 font-black text-[#26287A]">Día {{ item.dia }}</td>
                <td class="px-4 py-3 font-bold text-slate-900">{{ item.modulo }}</td>
                <td class="px-4 py-3 text-slate-700">{{ item.contenidos }}</td>
                <td class="px-4 py-3 text-slate-600">{{ item.evidencia }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Tabla 2: Evaluación teórico-práctica eliminatoria -->
        <div class="space-y-3 2xl:col-span-5">
          <div class="overflow-x-auto rounded-[1.85rem] border border-slate-200 shadow-sm">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-900 text-white">
                <tr>
                  <th class="px-4 py-3 font-extrabold">Componente</th>
                  <th class="px-4 py-3 font-extrabold">Prueba propuesta</th>
                  <th class="px-4 py-3 font-extrabold">Peso</th>
                  <th class="px-4 py-3 font-extrabold">Mínimo</th>
                  <th class="px-4 py-3 font-extrabold">Criterio</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 bg-white">
                <tr
                  v-for="(ev, idx) in matrizEvaluacionEliminatoria"
                  :key="idx"
                  :class="ev.componente === 'Resultado final' ? 'bg-amber-50/90 font-bold' : ''"
                >
                  <td class="px-4 py-3 font-extrabold text-slate-900">{{ ev.componente }}</td>
                  <td class="px-4 py-3 text-slate-700">{{ ev.prueba }}</td>
                  <td class="px-4 py-3 font-black text-[#26287A]">{{ ev.peso }}</td>
                  <td class="px-4 py-3 font-black text-emerald-700">{{ ev.minima }}</td>
                  <td class="px-4 py-3 text-slate-600">{{ ev.criterio }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
