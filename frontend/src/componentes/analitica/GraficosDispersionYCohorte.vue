<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/GraficosDispersionYCohorte.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el Scatter Plot SVG de Velocidad (s) vs. Precisión (%) por persona,
  el histograma de distribución de notas de la cohorte y la precisión por
  modalidad interactiva de evaluación.

¿Con qué otros archivos se conecta?
  - Consumido por: `../PanelAnaliticaSenior.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CÁLCULOS VECTORIALES]:
import { computed } from 'vue'
import type { AnaliticaSeniorCompleta } from '../../tipos/modelos'

const propiedades = defineProps<{
  analitica: AnaliticaSeniorCompleta
}>()

const puntosScatterPersonas = computed(() => {
  const lista = (propiedades.analitica.conclusiones_individuales || []).filter(
    (p) => (p.total_respuestas || 0) > 0,
  )
  return lista.map((p) => {
    const tClamp = Math.min(40, Math.max(1, Number(p.tiempo_promedio_segundos) || 10))
    const precClamp = Math.min(100, Math.max(0, Number(p.precision_porcentaje) || 0))
    return {
      ...p,
      cx: Number((45 + (tClamp / 40) * 465).toFixed(1)),
      cy: Number((185 - (precClamp / 100) * 160).toFixed(1)),
    }
  })
})
</script>

<!-- [BLOQUE 2 - DISPERSIÓN, HISTOGRAMA Y MODALIDADES]: -->
<template>
  <div class="grid gap-6 lg:grid-cols-12">
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
      <h3 class="text-sm font-extrabold text-slate-900">
        Matriz de Dispersión: Velocidad (s) vs. Precisión (%) por Persona
      </h3>
      <p class="text-xs text-slate-500">Cada punto representa un evaluado según agilidad y precisión.</p>

      <div class="mt-3">
        <svg viewBox="0 0 540 220" class="h-52 w-full">
          <rect x="45" y="25" width="232" height="80" fill="#ecfdf5" />
          <rect x="277" y="25" width="233" height="80" fill="#f0f9ff" />
          <rect x="45" y="105" width="232" height="80" fill="#fffbeb" />
          <rect x="277" y="105" width="233" height="80" fill="#fff1f2" />

          <text x="55" y="42" class="fill-emerald-700 text-[9px] font-extrabold">TOP TALENT (Preciso + Ágil)</text>
          <text x="287" y="42" class="fill-sky-700 text-[9px] font-extrabold">PRECISO PERO LENTO</text>
          <text x="55" y="176" class="fill-amber-700 text-[9px] font-extrabold">IMPULSIVO (Rápido con Errores)</text>
          <text x="287" y="176" class="fill-rose-700 text-[9px] font-extrabold">RIESGO OPERATIVO (Reforzar)</text>

          <line x1="45" y1="25" x2="45" y2="185" stroke="#64748b" stroke-width="1.5" />
          <line x1="45" y1="185" x2="510" y2="185" stroke="#64748b" stroke-width="1.5" />
          <line x1="45" y1="105" x2="510" y2="105" stroke="#94a3b8" stroke-dasharray="4,4" />
          <line x1="277" y1="25" x2="277" y2="185" stroke="#94a3b8" stroke-dasharray="4,4" />

          <text x="8" y="30" class="fill-slate-500 text-[9px] font-bold">100%</text>
          <text x="12" y="185" class="fill-slate-500 text-[9px] font-bold">0%</text>
          <text x="45" y="202" class="fill-slate-500 text-[9px] font-bold">0s (Rápido)</text>
          <text x="455" y="202" class="fill-slate-500 text-[9px] font-bold">40s (Lento)</text>

          <g v-for="p in puntosScatterPersonas" :key="p.aprendiz_id">
            <circle
              :cx="p.cx"
              :cy="p.cy"
              r="7"
              :fill="p.precision_porcentaje >= 85 ? '#10b981' : p.precision_porcentaje >= 60 ? '#26287A' : '#e11d48'"
              stroke="#ffffff"
              stroke-width="2"
            />
            <text :x="p.cx" :y="p.cy - 10" text-anchor="middle" class="fill-slate-800 text-[9px] font-extrabold">
              {{ p.nombre_completo.split(' ')[0] }} ({{ p.precision_porcentaje }}%)
            </text>
          </g>
        </svg>
      </div>

      <div v-if="analitica.analisis_graficos?.dispersion_talento" class="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5 border-b border-indigo-100 pb-2">
          <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">DISPERSIÓN DE TALENTO</span>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
            {{ analitica.analisis_graficos.dispersion_talento.distribucion_cuadrantes }}
          </span>
        </div>
        <p class="mt-2 font-medium text-slate-800">{{ analitica.analisis_graficos.dispersion_talento.resumen_ejecutivo }}</p>
      </div>
    </div>

    <div class="space-y-4 lg:col-span-6">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold text-slate-900">Distribución de la Cohorte por Rango de Nota Global</h3>
        <div class="mt-3 space-y-2.5">
          <div v-for="rango in analitica.distribucion_notas_grupo" :key="rango.rango" class="text-xs">
            <div class="flex justify-between font-bold text-slate-700">
              <span>{{ rango.rango }}</span>
              <span>{{ rango.cantidad }} persona(s) ({{ rango.porcentaje_grupo || 0 }}%)</span>
            </div>
            <div class="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full"
                :class="rango.color === 'emerald' ? 'bg-emerald-600' : rango.color === 'sky' ? 'bg-sky-500' : rango.color === 'amber' ? 'bg-amber-500' : 'bg-rose-600'"
                :style="{ width: `${Math.max(4, rango.porcentaje_grupo || 0)}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold text-slate-900">Precisión por Tipo de Ejercicio Interactivo</h3>
        <div class="mt-3 grid gap-2.5 sm:grid-cols-3">
          <div v-for="mod in analitica.rendimiento_por_modalidad" :key="mod.codigo" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <p class="font-bold text-slate-800">{{ mod.titulo }}</p>
            <p class="mt-1 text-lg font-black text-[#26287A]">{{ mod.precision_porcentaje || 0 }}%</p>
            <p class="text-[11px] text-slate-500">{{ mod.aciertos }} bien / {{ mod.fallos }} mal · {{ mod.tiempo_promedio_segundos || 0 }}s</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
