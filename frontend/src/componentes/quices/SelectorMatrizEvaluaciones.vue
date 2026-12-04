<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/quices/SelectorMatrizEvaluaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Despliega de forma colapsable el Plan de Formación de 12 Días (interactivo
  para seleccionar el día a simular) y la Matriz Eliminatoria Teórico-Práctica.

¿Con qué otros archivos se conecta?
  - Importa las constantes desde: `../../vistas/aprendiz/matriz_plan_12_dias.ts`.
  - Consumido por: `../ModuloQuicesFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { ref } from 'vue'
import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  PLAN_FORMACION_12_DIAS,
} from '../../vistas/aprendiz/matriz_plan_12_dias'

defineProps<{
  diaSeleccionado: number
}>()

const emitir = defineEmits<{
  (evento: 'seleccionarDia', dia: number): void
}>()

const mostrarTablas = ref(true)
</script>

<!-- [BLOQUE 2 - PLAN DE 12 DÍAS Y MATRIZ ELIMINATORIA]: -->
<template>
  <section class="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8">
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
          <h3 class="text-base font-black text-slate-900">Plan de 12 Días y Evaluación Eliminatoria</h3>
          <p class="text-[11px] font-semibold text-slate-500">Haz clic en cualquier día de la tabla para seleccionarlo en el simulador</p>
        </div>
      </div>
      <button
        type="button"
        @click="mostrarTablas = !mostrarTablas"
        :title="mostrarTablas ? 'Ocultar tablas' : 'Mostrar tablas'"
        class="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
      >
        <svg v-if="mostrarTablas" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
        <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
      </button>
    </div>

    <div v-if="mostrarTablas" class="mt-6 grid gap-7 2xl:grid-cols-12">
      <div class="overflow-x-auto rounded-[1.85rem] border border-slate-200 shadow-sm 2xl:col-span-7">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#26287A] text-white">
            <tr>
              <th class="px-4 py-3 font-extrabold">Día</th>
              <th class="px-4 py-3 font-extrabold">Módulo de formación</th>
              <th class="px-4 py-3 font-extrabold">Contenidos principales</th>
              <th class="px-4 py-3 font-extrabold">Evidencia práctica</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            <tr
              v-for="item in PLAN_FORMACION_12_DIAS"
              :key="item.dia"
              class="cursor-pointer transition hover:bg-indigo-50/50"
              :class="diaSeleccionado === item.dia ? 'bg-emerald-50/70' : ''"
              @click="emitir('seleccionarDia', item.dia)"
            >
              <td class="px-4 py-3 font-black text-[#26287A]">Día {{ item.dia }}</td>
              <td class="px-4 py-3 font-bold text-slate-900">{{ item.modulo }}</td>
              <td class="px-4 py-3 text-slate-700">{{ item.contenidos }}</td>
              <td class="px-4 py-3 text-slate-600">{{ item.evidencia }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="overflow-x-auto rounded-[1.85rem] border border-slate-200 shadow-sm 2xl:col-span-5">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-900 text-white">
            <tr>
              <th class="px-4 py-3 font-extrabold">Componente</th>
              <th class="px-4 py-3 font-extrabold">Prueba</th>
              <th class="px-4 py-3 font-extrabold">Peso</th>
              <th class="px-4 py-3 font-extrabold">Mínimo</th>
              <th class="px-4 py-3 font-extrabold">Criterio</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            <tr
              v-for="(ev, idx) in MATRIZ_EVALUACION_ELIMINATORIA"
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
  </section>
</template>
