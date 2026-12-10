<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/quices/SelectorMatrizEvaluaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Despliega y permite EDITAR el Plan de Formación y Evaluación:
  - Segmenta automáticamente `Antes` + `Durante` en **Día 1, Día 2, Día 3...**
    llenando cada día hasta el máximo de horas configurado (8h por defecto) y
    pasando al siguiente día automáticamente cuando se llena la jornada.
  - Muestra la etapa `Después` (OJT, Calidad, Calibración, Acompañamiento y
    Evaluación de seguimiento) en una sección **aparte** del cronograma diario.
  - 100% editable en vivo (horas/día, filas, temas IA vinculados y subtemas).

¿Con qué otros archivos se conecta?
  - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
  - Consumido por: `../ModuloQuicesFormador.vue`.
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  ItemPlanAccionFormacion,
  ProcesoPlanAccion,
} from '../../tipos/modelos'

defineProps<{
  diaSeleccionado?: number
}>()

const emitir = defineEmits<{
  (evento: 'seleccionarDia', dia: number): void
}>()

interface BloqueEnDia {
  item: ItemPlanAccionFormacion
  horasEnEsteDia: number
  parteTexto: string
}

interface DiaSegmentado {
  dia: number
  horasTotales: number
  bloques: BloqueEnDia[]
  tieneEvaluacion: boolean
}

const mostrarPlan = ref(true)
const modoEdicion = ref(false)
const cargando = ref(true)
const guardando = ref(false)
const diaFiltrado = ref<number>(0) // 0 = todos los días
const bloquesExpandidos = ref<Record<string, boolean>>({})
const mensajeAviso = ref('')
const mensajeError = ref('')

function alternarDetalleBloque(clave: string): void {
  bloquesExpandidos.value[clave] = !bloquesExpandidos.value[clave]
}

const horasPorDia = ref<number>(8)
const itemsPlan = ref<ItemPlanAccionFormacion[]>([])
const temasIaDisponibles = ref<Array<{ id: number; nombre: string }>>([])

const itemsAntesYDurante = computed(() =>
  itemsPlan.value.filter((i) => i.proceso === 'Antes' || i.proceso === 'Durante'),
)

const itemsDespues = computed(() =>
  itemsPlan.value.filter((i) => i.proceso === 'Después'),
)

const totalHorasEntrenamiento = computed(() =>
  itemsAntesYDurante.value.reduce((acc, i) => acc + Number(i.duracion_valor || 0), 0),
)

/**
 * Segmenta automáticamente Antes + Durante en Día 1, Día 2, ..., Día N
 * respetando el tope máximo de `horasPorDia` (por defecto 8 horas/día).
 */
const cronogramaPorDias = computed<DiaSegmentado[]>(() => {
  const maxHoras = Math.max(1, Number(horasPorDia.value || 8))
  const dias: DiaSegmentado[] = []
  let numDia = 1
  let diaActual: DiaSegmentado = {
    dia: numDia,
    horasTotales: 0,
    bloques: [],
    tieneEvaluacion: false,
  }

  const cerrarYAvanzarDia = () => {
    if (diaActual.bloques.length > 0) {
      dias.push(diaActual)
      numDia += 1
      diaActual = {
        dia: numDia,
        horasTotales: 0,
        bloques: [],
        tieneEvaluacion: false,
      }
    }
  }

  for (const item of itemsAntesYDurante.value) {
    let restante = Math.max(0.1, Number(item.duracion_valor || 0))
    const totalItem = restante
    let parte = 1
    const seDivide = restante > maxHoras - diaActual.horasTotales + 0.01

    while (restante > 0.01) {
      const espacioLibre = maxHoras - diaActual.horasTotales
      if (espacioLibre <= 0.01) {
        cerrarYAvanzarDia()
        continue
      }
      const asignar = Math.min(espacioLibre, restante)
      diaActual.bloques.push({
        item,
        horasEnEsteDia: Number(asignar.toFixed(2)),
        parteTexto: seDivide ? `Parte ${parte} (${formatearHoras(asignar)} de ${formatearHoras(totalItem)})` : '',
      })
      diaActual.horasTotales = Number((diaActual.horasTotales + asignar).toFixed(2))
      if (item.es_evaluacion) diaActual.tieneEvaluacion = true

      restante = Number((restante - asignar).toFixed(2))
      parte += 1

      if (diaActual.horasTotales >= maxHoras - 0.01 && restante > 0.01) {
        cerrarYAvanzarDia()
      }
    }

    if (diaActual.horasTotales >= maxHoras - 0.01) {
      cerrarYAvanzarDia()
    }
  }

  if (diaActual.bloques.length > 0) {
    dias.push(diaActual)
  }

  return dias
})

const diasVisibles = computed(() =>
  diaFiltrado.value > 0
    ? cronogramaPorDias.value.filter((d) => d.dia === diaFiltrado.value)
    : cronogramaPorDias.value,
)

const totalDiasSeguimiento = computed(() =>
  itemsDespues.value.reduce((acc, i) => acc + Number(i.duracion_valor || 0), 0),
)

const totalEvaluaciones = computed(
  () => itemsAntesYDurante.value.filter((i) => i.es_evaluacion).length,
)

function formatearHoras(valor: number): string {
  const num = Number(valor || 0)
  const horas = Math.floor(num)
  const minutos = Math.round((num - horas) * 60)
  if (minutos === 0) return `${horas}h`
  if (horas === 0) return `${minutos} min`
  return `${horas}h ${String(minutos).padStart(2, '0')}m`
}

function claseBadgeProceso(proceso: ProcesoPlanAccion): string {
  if (proceso === 'Antes') return 'bg-sky-100 text-sky-800 border-sky-200'
  if (proceso === 'Después') return 'bg-purple-100 text-purple-800 border-purple-200'
  return 'bg-indigo-100 text-[#26287A] border-indigo-200'
}

async function cargarPlan(): Promise<void> {
  cargando.value = true
  mensajeError.value = ''
  try {
    const [plan, temas] = await Promise.all([
      clienteApi.obtenerPlanAccionFormacion(),
      clienteApi.listarTemasIa().catch(() => []),
    ])
    horasPorDia.value = Number(plan.horas_por_dia || 8)
    itemsPlan.value = Array.isArray(plan.items) ? plan.items : []
    temasIaDisponibles.value = Array.isArray(temas) ? temas : []
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo cargar el plan de formación.'
  } finally {
    cargando.value = false
  }
}

function agregarFila(proceso: ProcesoPlanAccion = 'Durante'): void {
  itemsPlan.value.push({
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    proceso,
    categoria:
      proceso === 'Antes'
        ? 'Onboarding'
        : proceso === 'Después'
          ? 'Acompañamiento y evaluación'
          : 'Entrenamiento',
    tema_curso: 'Nuevo tema / módulo',
    subtemas: '',
    duracion_valor: 1,
    duracion_unidad: proceso === 'Después' ? 'dias' : 'horas',
    es_evaluacion: false,
    tema_ia_vinculado: '',
    material_pendiente: '',
  })
}

function eliminarFila(id: string): void {
  itemsPlan.value = itemsPlan.value.filter((i) => i.id !== id)
}

async function cambiarMaximoHorasDia(nuevoValor: number): Promise<void> {
  const limpio = Math.max(1, Math.min(24, Number(nuevoValor || 8)))
  horasPorDia.value = limpio
  if (modoEdicion.value || itemsPlan.value.length === 0) return
  try {
    await clienteApi.guardarPlanAccionFormacion({
      horas_por_dia: limpio,
      items: itemsPlan.value,
    })
  } catch {
    // Mantiene el cálculo visual aunque falle temporalmente la red
  }
}

async function guardarCambios(): Promise<void> {
  guardando.value = true
  mensajeError.value = ''
  mensajeAviso.value = ''
  try {
    const guardado = await clienteApi.guardarPlanAccionFormacion({
      horas_por_dia: Number(horasPorDia.value || 8),
      items: itemsPlan.value,
    })
    horasPorDia.value = guardado.horas_por_dia
    itemsPlan.value = guardado.items
    modoEdicion.value = false
    mensajeAviso.value = `Plan guardado: ${formatearHoras(guardado.total_horas_entrenamiento)} distribuidas en ${cronogramaPorDias.value.length} días (máx. ${formatearHoras(guardado.horas_por_dia)}/día).`
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar el plan de acción.'
  } finally {
    guardando.value = false
  }
}

async function restaurarPlanBase(): Promise<void> {
  const ok = window.confirm(
    '¿Restaurar el Plan de Formación oficial base (8h/día)? Se reemplazarán las ediciones actuales.',
  )
  if (!ok) return
  guardando.value = true
  mensajeError.value = ''
  try {
    const restaurado = await clienteApi.restaurarPlanAccionFormacion()
    horasPorDia.value = restaurado.horas_por_dia
    itemsPlan.value = restaurado.items
    modoEdicion.value = false
    mensajeAviso.value = 'Plan oficial restaurado correctamente.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo restaurar el plan base.'
  } finally {
    guardando.value = false
  }
}

onMounted(() => cargarPlan())
</script>

<template>
  <section class="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8">
    <!-- CABECERA -->
    <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
      <div class="flex items-center gap-3.5">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">Plan de Formación Segmentado por Días (Antes + Durante)</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Cada día se llena hasta máximo {{ formatearHoras(horasPorDia) }} y pasa automáticamente al siguiente · La etapa «Después» se gestiona aparte abajo
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="!modoEdicion"
          type="button"
          @click="modoEdicion = true; mostrarPlan = true"
          class="rounded-full bg-[#26287A] px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270]"
        >
          Editar Plan
        </button>
        <template v-else>
          <button
            type="button"
            @click="agregarFila('Durante')"
            class="rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-black text-[#26287A] hover:bg-indigo-100"
          >
            + Fila Entrenamiento
          </button>
          <button
            type="button"
            @click="agregarFila('Después')"
            class="rounded-full border border-purple-200 bg-purple-50 px-4 py-2 text-xs font-black text-purple-800 hover:bg-purple-100"
          >
            + Fila Después
          </button>
          <button
            type="button"
            :disabled="guardando"
            @click="guardarCambios"
            class="rounded-full bg-emerald-600 px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {{ guardando ? 'Guardando...' : 'Guardar Plan' }}
          </button>
          <button
            type="button"
            @click="modoEdicion = false; cargarPlan()"
            class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="button"
            :disabled="guardando"
            @click="restaurarPlanBase"
            class="rounded-full border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            Restaurar Base
          </button>
        </template>

        <button
          type="button"
          @click="mostrarPlan = !mostrarPlan"
          :title="mostrarPlan ? 'Ocultar plan' : 'Mostrar plan'"
          class="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
        >
          <svg v-if="mostrarPlan" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
          <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      </div>
    </div>

    <div v-if="mensajeAviso" class="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-800">
      {{ mensajeAviso }}
    </div>
    <div v-if="mensajeError" class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-700">
      {{ mensajeError }}
    </div>

    <div v-if="mostrarPlan" class="mt-5 grid gap-6 xl:grid-cols-12 xl:items-start">
      <!-- COLUMNA VERTICAL EN LA ESQUINA: RESUMEN + MÁXIMO HORAS/DÍA -->
      <aside class="space-y-3 xl:sticky xl:top-24 xl:col-span-3">
        <div class="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
          <p class="text-[10px] font-black uppercase tracking-wider text-slate-500">Total Horas (Antes + Durante)</p>
          <p class="mt-0.5 text-lg font-black text-[#26287A]">{{ formatearHoras(totalHorasEntrenamiento) }}</p>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[10px] font-black uppercase tracking-wider text-slate-500">Máximo Horas / Día</p>
            <input
              :value="horasPorDia"
              @change="cambiarMaximoHorasDia(Number(($event.target as HTMLInputElement).value))"
              type="number"
              step="0.5"
              min="1"
              max="24"
              class="w-16 rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-center text-xs font-black text-[#26287A]"
            />
          </div>
          <div class="mt-2 flex flex-wrap gap-1">
            <button
              v-for="h in [6, 7, 8, 8.5, 9, 10]"
              :key="h"
              type="button"
              @click="cambiarMaximoHorasDia(h)"
              class="rounded-full border px-2 py-0.5 text-[10px] font-black transition"
              :class="
                horasPorDia === h
                  ? 'border-[#26287A] bg-[#26287A] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-indigo-50'
              "
            >
              {{ h }}h
            </button>
          </div>
        </div>

        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <p class="text-[10px] font-black uppercase tracking-wider text-emerald-700">Total Días (Antes + Durante)</p>
          <p class="mt-0.5 text-lg font-black text-emerald-800">
            {{ cronogramaPorDias.length }} días <span class="text-xs font-extrabold text-emerald-700">· {{ totalEvaluaciones }} evals</span>
          </p>
        </div>

        <div class="rounded-2xl border border-purple-200 bg-purple-50/60 p-3.5">
          <p class="text-[10px] font-black uppercase tracking-wider text-purple-700">Etapa Después (Aparte)</p>
          <p class="mt-0.5 text-lg font-black text-purple-900">{{ totalDiasSeguimiento }} días</p>
        </div>
      </aside>

      <!-- ÁREA PRINCIPAL: CRONOGRAMA O MODO EDICIÓN -->
      <div class="space-y-6 xl:col-span-9">

      <!-- ===================== MODO LECTURA: SEGMENTADO POR DÍAS ===================== -->
      <template v-if="!modoEdicion">
        <!-- SELECTOR RÁPIDO DE DÍA (D1 .. DN) -->
        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Cronograma Diario (Antes + Durante · Máx {{ formatearHoras(horasPorDia) }} por día)
            </p>
            <button
              v-if="diaFiltrado > 0"
              type="button"
              @click="diaFiltrado = 0"
              class="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-black text-[#26287A] hover:bg-indigo-100"
            >
              Ver todos los {{ cronogramaPorDias.length }} días
            </button>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              @click="diaFiltrado = 0"
              class="rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
              :class="
                diaFiltrado === 0
                  ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              "
            >
              Todos
            </button>
            <button
              v-for="d in cronogramaPorDias"
              :key="d.dia"
              type="button"
              @click="diaFiltrado = d.dia; emitir('seleccionarDia', d.dia)"
              class="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-extrabold transition"
              :class="
                diaFiltrado === d.dia
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-100'
                  : d.tieneEvaluacion
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'
              "
            >
              <span>Día {{ d.dia }}</span>
              <span class="text-[10px] opacity-75">({{ formatearHoras(d.horasTotales) }})</span>
            </button>
          </div>
        </div>

        <!-- CRONOGRAMA LIMPIO POR DÍA -->
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <article
            v-for="diaObj in diasVisibles"
            :key="diaObj.dia"
            class="flex flex-col rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-indigo-200"
          >
            <!-- ENCABEZADO DEL DÍA -->
            <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div class="flex items-center gap-2">
                <span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#26287A] text-[11px] font-black text-white">
                  {{ diaObj.dia }}
                </span>
                <h4 class="text-sm font-black text-slate-900">Día {{ diaObj.dia }}</h4>
              </div>
              <div class="flex items-center gap-1.5">
                <span
                  v-if="diaObj.tieneEvaluacion"
                  class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800"
                >
                  Eval
                </span>
                <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-black text-slate-700">
                  {{ formatearHoras(diaObj.horasTotales) }}
                </span>
              </div>
            </div>

            <!-- LISTA COMPACTA DE ACTIVIDADES -->
            <ul class="mt-2.5 divide-y divide-slate-100">
              <li
                v-for="(bloque, idx) in diaObj.bloques"
                :key="`${diaObj.dia}-${bloque.item.id}-${idx}`"
                class="py-2 first:pt-0.5 last:pb-0.5"
              >
                <button
                  type="button"
                  @click="alternarDetalleBloque(`${diaObj.dia}-${bloque.item.id}-${idx}`)"
                  class="flex w-full items-start justify-between gap-2.5 rounded-xl px-1.5 py-1 text-left transition hover:bg-slate-50"
                >
                  <span
                    class="mt-0.5 w-12 shrink-0 rounded-lg px-1.5 py-0.5 text-center text-[10px] font-black"
                    :class="
                      bloque.item.es_evaluacion
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-indigo-50 text-[#26287A]'
                    "
                  >
                    {{ formatearHoras(bloque.horasEnEsteDia) }}
                  </span>

                  <div class="min-w-0 flex-1">
                    <p class="truncate text-xs font-bold text-slate-900" :title="bloque.item.tema_curso">
                      {{ bloque.item.tema_curso }}
                    </p>
                    <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                      <span>{{ bloque.item.proceso }}</span>
                      <span v-if="bloque.parteTexto" class="text-indigo-600">· {{ bloque.parteTexto }}</span>
                      <span v-if="bloque.item.tema_ia_vinculado" class="text-emerald-700">· IA: {{ bloque.item.tema_ia_vinculado }}</span>
                    </div>
                  </div>

                  <span
                    v-if="bloque.item.subtemas || bloque.item.material_pendiente"
                    class="mt-0.5 text-[10px] font-bold text-slate-400"
                  >
                    {{ bloquesExpandidos[`${diaObj.dia}-${bloque.item.id}-${idx}`] ? '▾' : '▸' }}
                  </span>
                </button>

                <!-- DETALLE DESPLEGABLE SOLO AL HACER CLIC -->
                <div
                  v-if="
                    bloquesExpandidos[`${diaObj.dia}-${bloque.item.id}-${idx}`] &&
                    (bloque.item.subtemas || bloque.item.material_pendiente)
                  "
                  class="mt-1.5 ml-14 rounded-xl bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600"
                >
                  <p v-if="bloque.item.subtemas" class="whitespace-pre-line">{{ bloque.item.subtemas }}</p>
                  <p
                    v-if="bloque.item.material_pendiente"
                    class="mt-1.5 border-t border-slate-200 pt-1.5 text-[10px] font-semibold text-amber-800"
                  >
                    Pendiente: {{ bloque.item.material_pendiente }}
                  </p>
                </div>
              </li>
            </ul>
          </article>
        </div>

        <!-- ===================== ETAPA DESPUÉS (APARTE, LIMPIA) ===================== -->
        <div class="rounded-3xl border border-purple-200/80 bg-purple-50/30 p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3">
            <h4 class="text-sm font-black text-purple-950">
              Después — Acompañamiento y Evaluación ({{ totalDiasSeguimiento }} días · aparte del cronograma diario)
            </h4>
          </div>

          <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <button
              v-for="item in itemsDespues"
              :key="item.id"
              type="button"
              @click="alternarDetalleBloque(`despues-${item.id}`)"
              class="rounded-2xl border border-purple-200/70 bg-white p-3.5 text-left transition hover:border-purple-300"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-black text-slate-900">{{ item.tema_curso }}</span>
                <span class="shrink-0 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-black text-purple-900">
                  {{ item.duracion_valor }}d
                </span>
              </div>
              <p
                v-if="bloquesExpandidos[`despues-${item.id}`]"
                class="mt-2 whitespace-pre-line text-[11px] leading-relaxed text-slate-600"
              >
                {{ item.subtemas }}
              </p>
              <p v-else class="mt-1 text-[10px] font-semibold text-purple-700/80">
                Clic para ver detalle ▸
              </p>
            </button>
          </div>
        </div>
      </template>

      <!-- ===================== MODO EDICIÓN COMPLETA ===================== -->
      <div v-else class="overflow-x-auto rounded-[1.85rem] border border-slate-200 shadow-sm">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#26287A] text-white">
            <tr>
              <th class="px-3 py-3 font-extrabold">Proceso</th>
              <th class="px-3 py-3 font-extrabold">Categoría</th>
              <th class="px-3 py-3 font-extrabold">Tema / Curso</th>
              <th class="px-3 py-3 font-extrabold">Subtemas</th>
              <th class="px-3 py-3 font-extrabold">Duración</th>
              <th class="px-3 py-3 font-extrabold">Tema IA / Eval</th>
              <th class="px-3 py-3 font-extrabold">Material Pendiente</th>
              <th class="px-2 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            <tr
              v-for="item in itemsPlan"
              :key="item.id"
              :class="item.proceso === 'Después' ? 'bg-purple-50/40' : item.es_evaluacion ? 'bg-amber-50/50' : ''"
            >
              <td class="align-top px-3 py-2.5">
                <select
                  v-model="item.proceso"
                  class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold"
                >
                  <option value="Antes">Antes</option>
                  <option value="Durante">Durante</option>
                  <option value="Después">Después</option>
                </select>
              </td>
              <td class="align-top px-3 py-2.5">
                <input
                  v-model="item.categoria"
                  type="text"
                  class="w-32 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold"
                />
              </td>
              <td class="align-top px-3 py-2.5 min-w-[165px]">
                <input
                  v-model="item.tema_curso"
                  type="text"
                  class="w-full rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold"
                />
              </td>
              <td class="align-top px-3 py-2.5 min-w-[250px]">
                <textarea
                  v-model="item.subtemas"
                  rows="3"
                  class="w-full rounded-lg border border-slate-300 p-2 text-[11px]"
                ></textarea>
              </td>
              <td class="align-top px-3 py-2.5 whitespace-nowrap">
                <div class="flex items-center gap-1">
                  <input
                    v-model.number="item.duracion_valor"
                    type="number"
                    step="0.25"
                    min="0"
                    class="w-16 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold"
                  />
                  <select
                    v-model="item.duracion_unidad"
                    class="rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-bold"
                  >
                    <option value="horas">hrs</option>
                    <option value="dias">días</option>
                  </select>
                </div>
              </td>
              <td class="align-top px-3 py-2.5 min-w-[140px]">
                <div class="space-y-1.5">
                  <label class="flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
                    <input v-model="item.es_evaluacion" type="checkbox" class="rounded" />
                    <span>Es evaluación</span>
                  </label>
                  <select
                    v-model="item.tema_ia_vinculado"
                    class="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px]"
                  >
                    <option value="">Sin tema IA</option>
                    <option v-for="t in temasIaDisponibles" :key="t.id" :value="t.nombre">
                      {{ t.nombre }}
                    </option>
                  </select>
                </div>
              </td>
              <td class="align-top px-3 py-2.5 min-w-[160px]">
                <textarea
                  v-model="item.material_pendiente"
                  rows="2"
                  placeholder="Material pendiente..."
                  class="w-full rounded-lg border border-slate-300 p-1.5 text-[11px]"
                ></textarea>
              </td>
              <td class="align-top px-2 py-2.5">
                <button
                  type="button"
                  title="Eliminar fila"
                  @click="eliminarFila(item.id)"
                  class="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-700 hover:bg-rose-100"
                >
                  ×
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      </div>
    </div>
  </section>
</template>
