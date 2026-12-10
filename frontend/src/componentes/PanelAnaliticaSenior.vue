<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelAnaliticaSenior.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Tablero limpio de Métricas y Gráficas con 4 visualizaciones clave y control
  para incluir o excluir Quices Diarios:
  1. Respuestas Buenas vs Malas de cada Quiz.
  2. Rendimiento por Día con Calidad de Nota (sobre 5.0 y %).
  3. Comparativa de todos los Aprendices.
  4. Temas que más requieren refuerzo (ordenados por tasa de fallos).
============================================================================= -->

<script setup lang="ts">
import { computed } from 'vue'
import type { AnaliticaSeniorCompleta } from '../tipos/modelos'

const propiedades = defineProps<{
  analitica: AnaliticaSeniorCompleta | null
  incluirDiarios?: boolean
  cargando?: boolean
}>()

const emitir = defineEmits<{
  (evento: 'cambiarModoDiarios', incluirDiarios: boolean): void
  (evento: 'actualizar'): void
}>()

const porQuiz = computed(() => propiedades.analitica?.metricas_por_quiz || [])
const porDia = computed(() => propiedades.analitica?.metricas_por_dia || [])
const comparativa = computed(() => propiedades.analitica?.comparativa_aprendices || [])
const refuerzoTemas = computed(() => propiedades.analitica?.refuerzo_por_tema || [])

const maxRespuestasQuiz = computed(() =>
  Math.max(1, ...porQuiz.value.map((q) => q.total)),
)

function colorCalidad(calidad: string): string {
  if (calidad === 'Excelente') return 'bg-emerald-100 text-emerald-800'
  if (calidad === 'Bueno') return 'bg-indigo-100 text-[#26287A]'
  if (calidad === 'Regular') return 'bg-amber-100 text-amber-900'
  if (calidad === 'Bajo') return 'bg-rose-100 text-rose-800'
  return 'bg-slate-100 text-slate-600'
}

function colorBarraNota(pct: number): string {
  if (pct >= 85) return 'bg-emerald-500'
  if (pct >= 70) return 'bg-[#26287A]'
  if (pct >= 55) return 'bg-amber-500'
  return 'bg-rose-500'
}
</script>

<template>
  <section v-if="!analitica" class="rounded-[2.25rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
    <p class="text-sm font-black text-slate-800">
      {{ cargando ? 'Cargando métricas...' : 'No se pudieron cargar las métricas.' }}
    </p>
    <button
      type="button"
      @click="emitir('actualizar')"
      class="mt-3 rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]"
    >
      Reintentar carga
    </button>
  </section>

  <section v-else class="space-y-6">
    <!-- CABECERA + CONTROL DE QUICES DIARIOS + KPIs -->
    <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 class="text-lg font-black text-slate-900">Métricas y Rendimiento de Evaluaciones</h2>
          <p class="text-xs font-semibold text-slate-500">
            Buenas vs malas por quiz, calidad de nota por día, comparativa de aprendices y temas a reforzar
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- DECIDIR SI SE TOMAN EN CUENTA QUICES DIARIOS O NO -->
          <div class="flex rounded-full border border-slate-200 bg-slate-100 p-1 text-xs font-black">
            <button
              type="button"
              @click="emitir('cambiarModoDiarios', true)"
              class="rounded-full px-3.5 py-1.5 transition"
              :class="incluirDiarios !== false ? 'bg-[#26287A] text-white shadow-xs' : 'text-slate-600'"
            >
              Incluir Quices Diarios
            </button>
            <button
              type="button"
              @click="emitir('cambiarModoDiarios', false)"
              class="rounded-full px-3.5 py-1.5 transition"
              :class="incluirDiarios === false ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'"
            >
              Solo Evaluación Final
            </button>
          </div>

          <button
            type="button"
            @click="emitir('actualizar')"
            class="rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-black text-[#26287A] hover:bg-indigo-100"
          >
            Actualizar
          </button>
        </div>
      </div>

      <!-- KPIs GLOBALES -->
      <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p class="text-[10px] font-black uppercase text-emerald-700">Respuestas Buenas</p>
          <p class="mt-1 text-2xl font-black text-emerald-800">{{ analitica.kpis_estadisticos.total_aciertos }}</p>
        </div>
        <div class="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <p class="text-[10px] font-black uppercase text-rose-700">Respuestas Malas</p>
          <p class="mt-1 text-2xl font-black text-rose-800">{{ analitica.kpis_estadisticos.total_fallos }}</p>
        </div>
        <div class="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <p class="text-[10px] font-black uppercase text-slate-600">Precisión / Calidad Global</p>
          <p class="mt-1 text-2xl font-black text-[#26287A]">
            {{ analitica.kpis_estadisticos.tasa_acierto_global }}%
            <span class="text-xs font-extrabold text-slate-500">
              ({{ ((analitica.kpis_estadisticos.tasa_acierto_global / 100) * 5).toFixed(1) }}/5.0)
            </span>
          </p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-[10px] font-black uppercase text-slate-500">Aprendices Evaluados</p>
          <p class="mt-1 text-2xl font-black text-slate-900">
            {{ analitica.kpis_estadisticos.aprendices_evaluados }} / {{ analitica.kpis_estadisticos.total_aprendices }}
          </p>
        </div>
      </div>
    </div>

    <!-- FILA 1: GRÁFICA 1 (BUENAS VS MALAS POR QUIZ) + GRÁFICA 2 (CALIDAD DE NOTA POR DÍA) -->
    <div class="grid gap-6 xl:grid-cols-2">
      <!-- 1. BUENAS VS MALAS DE CADA QUIZ -->
      <article class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h3 class="text-sm font-black text-slate-900">1. Buenas vs Malas por cada Quiz</h3>
          
          </div>
          <div class="flex items-center gap-2 text-[10px] font-black">
            <span class="inline-flex items-center gap-1 text-emerald-700"><span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>Buenas</span>
            <span class="inline-flex items-center gap-1 text-rose-700"><span class="h-2.5 w-2.5 rounded-full bg-rose-500"></span>Malas</span>
          </div>
        </div>

        <div v-if="porQuiz.length > 0" class="mt-4 space-y-3.5">
          <div v-for="q in porQuiz" :key="q.clave" class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="min-w-0">
                <span class="font-black text-slate-900">{{ q.titulo }}</span>
                <span class="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{{ q.tema }}</span>
              </div>
              <div class="flex items-center gap-2 text-[11px] font-black">
                <span class="text-emerald-700">{{ q.buenas }} ✓</span>
                <span class="text-rose-700">{{ q.malas }} ✗</span>
                <span class="rounded-full px-2 py-0.5 text-[10px]" :class="colorCalidad(q.calidad)">
                  {{ q.porcentaje }}%
                </span>
              </div>
            </div>
            <div class="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full bg-emerald-500 transition-all"
                :style="{ width: `${Math.round((q.buenas / Math.max(1, q.total)) * 100)}%` }"
                :title="`Buenas: ${q.buenas}`"
              ></div>
              <div
                class="h-full bg-rose-500 transition-all"
                :style="{ width: `${Math.round((q.malas / Math.max(1, q.total)) * 100)}%` }"
                :title="`Malas: ${q.malas}`"
              ></div>
            </div>
          </div>
        </div>
        <p v-else class="mt-6 text-center text-xs font-semibold text-slate-400">
          Aún no hay respuestas registradas en los quices.
        </p>
      </article>

      <!-- 2. RENDIMIENTO POR DÍA CON CALIDAD DE NOTA -->
      <article class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="border-b border-slate-100 pb-3.5">
          <h3 class="text-sm font-black text-slate-900">2. Rendimiento por Dia</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            ({{ incluirDiarios !== false ? 'incluye quices diarios' : 'solo evaluación final' }})
          </p>
        </div>

        <div v-if="porDia.length > 0" class="mt-5 flex items-end gap-3 overflow-x-auto pb-2 pt-4">
          <div
            v-for="d in porDia"
            :key="d.fecha"
            class="flex min-w-[76px] flex-1 flex-col items-center gap-1.5"
          >
            <span class="rounded-full px-2 py-0.5 text-[10px] font-black" :class="colorCalidad(d.calidad)">
              {{ d.nota_sobre_5.toFixed(1) }}
            </span>
            <div class="flex h-40 w-10 items-end overflow-hidden rounded-xl bg-slate-100 p-1">
              <div
                class="w-full rounded-lg transition-all"
                :class="colorBarraNota(d.porcentaje)"
                :style="{ height: `${Math.max(8, Math.round(d.porcentaje))}%` }"
                :title="`${d.fecha}: ${d.porcentaje}% (${d.buenas} buenas / ${d.malas} malas)`"
              ></div>
            </div>
            <p class="text-[11px] font-black text-slate-800">{{ d.porcentaje }}%</p>
            <p class="text-[10px] font-bold text-slate-500">{{ d.fecha.slice(5) }}</p>
            <p class="text-[9px] font-bold text-slate-400">{{ d.buenas }}✓ / {{ d.malas }}✗</p>
          </div>
        </div>
        <p v-else class="mt-6 text-center text-xs font-semibold text-slate-400">
          Sin actividad diaria registrada en este filtro.
        </p>
      </article>
    </div>

    <!-- FILA 2: GRÁFICA 3 (COMPARATIVA APRENDICES) + GRÁFICA 4 (TEMAS A REFORZAR) -->
    <div class="grid gap-6 xl:grid-cols-2">
      <!-- 3. COMPARATIVA DE TODOS LOS APRENDICES -->
      <article class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="border-b border-slate-100 pb-3.5">
          <h3 class="text-sm font-black text-slate-900">3. Comparativa de Todos los Aprendices</h3>
          
        </div>

        <div v-if="comparativa.length > 0" class="mt-4 max-h-[380px] space-y-3 overflow-y-auto pr-1">
          <div v-for="(ap, idx) in comparativa" :key="ap.aprendiz_id" class="space-y-1">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex min-w-0 items-center gap-2">
                <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-black text-slate-700">
                  {{ idx + 1 }}
                </span>
                <span class="truncate font-black text-slate-900">{{ ap.nombre_completo }}</span>
              </div>
              <div class="flex shrink-0 items-center gap-2 text-[11px] font-black">
                <span class="text-emerald-700">{{ ap.buenas }}✓</span>
                <span class="text-rose-700">{{ ap.malas }}✗</span>
                <span class="rounded-full px-2 py-0.5 text-[10px]" :class="colorCalidad(ap.calidad)">
                  {{ ap.total > 0 ? `${ap.nota_sobre_5.toFixed(1)} (${ap.porcentaje}%)` : 'Sin datos' }}
                </span>
              </div>
            </div>
            <div class="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full transition-all"
                :class="ap.total > 0 ? colorBarraNota(ap.porcentaje) : 'bg-slate-300'"
                :style="{ width: `${ap.total > 0 ? Math.max(4, Math.round(ap.porcentaje)) : 0}%` }"
              ></div>
            </div>
          </div>
        </div>
        <p v-else class="mt-6 text-center text-xs font-semibold text-slate-400">
          No hay aprendices registrados todavía.
        </p>
      </article>

      <!-- 4. TEMAS A REFORZAR MÁS -->
      <article class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="border-b border-slate-100 pb-3.5">
          <h3 class="text-sm font-black text-slate-900">4. Temas que Más Requieren Refuerzo</h3>
          
        </div>

        <div v-if="refuerzoTemas.length > 0" class="mt-4 space-y-3.5">
          <div
            v-for="t in refuerzoTemas"
            :key="t.tema"
            class="rounded-2xl border p-3.5"
            :class="
              t.prioridad === 'Reforzar Urgente'
                ? 'border-rose-200 bg-rose-50/50'
                : t.prioridad === 'Reforzar'
                  ? 'border-amber-200 bg-amber-50/50'
                  : 'border-emerald-200 bg-emerald-50/40'
            "
          >
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-black text-slate-900">{{ t.tema }}</span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[10px] font-black"
                :class="
                  t.prioridad === 'Reforzar Urgente'
                    ? 'bg-rose-600 text-white'
                    : t.prioridad === 'Reforzar'
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-600 text-white'
                "
              >
                {{ t.prioridad }} · {{ t.tasa_fallo }}% fallos
              </span>
            </div>

            <div class="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-white/80">
              <div
                class="h-full bg-rose-500 transition-all"
                :style="{ width: `${Math.round(t.tasa_fallo)}%` }"
                :title="`Fallos: ${t.malas}`"
              ></div>
              <div
                class="h-full bg-emerald-500 transition-all"
                :style="{ width: `${Math.round(t.porcentaje_acierto)}%` }"
                :title="`Aciertos: ${t.buenas}`"
              ></div>
            </div>

            <div class="mt-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600">
              <span>Malas: <strong class="text-rose-700">{{ t.malas }}</strong> · Buenas: <strong class="text-emerald-700">{{ t.buenas }}</strong></span>
              <span>Dominio: {{ t.porcentaje_acierto }}%</span>
            </div>
          </div>
        </div>
        <p v-else class="mt-6 text-center text-xs font-semibold text-slate-400">
          Cuando los aprendices respondan quices, aquí verás exactamente qué temas necesitan refuerzo.
        </p>
      </article>
    </div>
  </section>
</template>
