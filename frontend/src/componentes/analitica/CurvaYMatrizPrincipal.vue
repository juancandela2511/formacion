<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/CurvaYMatrizPrincipal.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza las tarjetas de conclusiones ejecutivas grupales, el gráfico SVG de
  barras de los 12 días frente al umbral eliminatorio del 85% y la comparativa
  de componentes de la Matriz Eliminatoria.

¿Con qué otros archivos se conecta?
  - Consumido por: `../PanelAnaliticaSenior.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { AnaliticaSeniorCompleta } from '../../tipos/modelos'

defineProps<{
  analitica: AnaliticaSeniorCompleta
}>()
</script>

<!-- [BLOQUE 2 - CONCLUSIONES GRUPALES, CURVA 12 DÍAS Y MATRIZ ELIMINATORIA]: -->
<template>
  <div class="space-y-6">
    <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 class="text-sm font-black uppercase tracking-wider text-slate-900">
            Tarjetas de Recomendaciones y Conclusiones Reales
          </h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Hallazgos reales calculados sobre respuestas registradas en el sistema.
          </p>
        </div>
        <span class="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-black text-[#26287A]">
          {{ analitica.conclusiones_grupales.length }} tarjeta(s)
        </span>
      </div>

      <div v-if="!analitica.conclusiones_grupales.length" class="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
        Aún no hay evaluaciones suficientes para generar conclusiones grupales.
      </div>

      <div v-else class="mt-4 grid gap-4 md:grid-cols-2">
        <article
          v-for="(conc, idx) in analitica.conclusiones_grupales"
          :key="idx"
          class="flex flex-col justify-between rounded-[1.75rem] border-2 bg-white p-5 text-xs shadow-sm"
          :class="
            conc.tipo === 'critico'
              ? 'border-rose-300 bg-gradient-to-br from-rose-50/70 to-white'
              : conc.tipo === 'alerta'
                ? 'border-amber-300 bg-gradient-to-br from-amber-50/70 to-white'
                : conc.tipo === 'exito'
                  ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/70 to-white'
                  : 'border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white'
          "
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <span
                class="rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white"
                :class="conc.tipo === 'critico' ? 'bg-rose-600' : conc.tipo === 'alerta' ? 'bg-amber-500' : conc.tipo === 'exito' ? 'bg-emerald-600' : 'bg-[#26287A]'"
              >
                {{ conc.tipo === 'critico' ? 'Acción Crítica' : conc.tipo === 'alerta' ? 'Atención Prioritaria' : conc.tipo === 'exito' ? 'Desempeño Óptimo' : 'Estado de Medición' }}
              </span>
              <span class="text-[10px] font-extrabold text-slate-400">#{{ idx + 1 }}</span>
            </div>
            <h4 class="mt-3 text-sm font-black text-slate-900">{{ conc.titulo }}</h4>
            <p class="mt-2 rounded-2xl border border-slate-200/70 bg-white/90 p-3.5 leading-relaxed text-slate-700">{{ conc.detalle }}</p>
          </div>
        </article>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-12">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
        <h3 class="text-sm font-extrabold text-slate-900">Precisión y Tasa de Fallo por los 12 Días del Plan</h3>
        <p class="text-xs text-slate-500">Barras verdes/azules = acierto · Rojas = punto crítico · Línea punteada = Mínimo 85%</p>

        <div class="mt-4 overflow-x-auto">
          <svg viewBox="0 0 620 230" class="h-56 w-full min-w-[520px]">
            <line x1="40" y1="25" x2="600" y2="25" stroke="#e2e8f0" stroke-width="1" />
            <text x="8" y="29" class="fill-slate-400 text-[10px] font-bold">100%</text>
            <line x1="40" y1="49" x2="600" y2="49" stroke="#e11d48" stroke-width="1.5" stroke-dasharray="5,4" />
            <text x="5" y="53" class="fill-rose-600 text-[10px] font-extrabold">85%</text>
            <line x1="40" y1="105" x2="600" y2="105" stroke="#e2e8f0" stroke-width="1" />
            <text x="12" y="109" class="fill-slate-400 text-[10px] font-bold">50%</text>
            <line x1="40" y1="185" x2="600" y2="185" stroke="#94a3b8" stroke-width="1.5" />
            <text x="16" y="189" class="fill-slate-500 text-[10px] font-bold">0%</text>

            <g v-for="(d, i) in analitica.curva_12_dias" :key="d.dia">
              <rect :x="52 + i * 45" y="25" width="28" height="160" rx="5" fill="#f1f5f9" />
              <rect
                :x="52 + i * 45"
                :y="185 - ((d.precision_porcentaje || 0) / 100) * 160"
                width="28"
                :height="Math.max(4, ((d.precision_porcentaje || 0) / 100) * 160)"
                rx="5"
                :fill="d.total_respuestas === 0 ? '#cbd5e1' : d.es_punto_critico_formador ? '#e11d48' : d.precision_porcentaje >= 85 ? '#10b981' : '#26287A'"
              />
              <text :x="66 + i * 45" :y="Math.max(18, 180 - ((d.precision_porcentaje || 0) / 100) * 160)" text-anchor="middle" class="fill-slate-700 text-[9px] font-extrabold">
                {{ d.total_respuestas > 0 ? `${Math.round(d.precision_porcentaje)}%` : '-' }}
              </text>
              <text :x="66 + i * 45" y="202" text-anchor="middle" class="fill-slate-800 text-[10px] font-extrabold">D{{ d.dia }}</text>
              <text :x="66 + i * 45" y="216" text-anchor="middle" class="fill-slate-400 text-[8px] font-semibold">{{ d.total_respuestas }}r</text>
            </g>
          </svg>
        </div>

        <div v-if="analitica.analisis_graficos?.curva_12_dias" class="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-1.5 border-b border-indigo-100 pb-2">
            <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">ANÁLISIS DEL GRÁFICO</span>
            <span class="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">Crítico: {{ analitica.analisis_graficos.curva_12_dias.dia_critico_nombre }}</span>
          </div>
          <p class="mt-2 font-medium text-slate-800">{{ analitica.analisis_graficos.curva_12_dias.resumen_ejecutivo }}</p>
          <p class="mt-1 text-slate-600"><strong>Diagnóstico:</strong> {{ analitica.analisis_graficos.curva_12_dias.diagnostico_pedagogico }}</p>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
        <h3 class="text-sm font-extrabold text-slate-900">Componentes Eliminatorios: Grupo vs. Nota Mínima</h3>
        <div class="mt-4 space-y-3.5">
          <div v-for="comp in analitica.evaluacion_eliminatoria_grupal" :key="comp.codigo" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div class="flex items-center justify-between font-bold text-slate-900">
              <span>{{ comp.componente }} ({{ comp.peso_porcentaje }}%)</span>
              <span class="rounded-full px-2 py-0.5 text-[11px] font-extrabold" :class="comp.cumple_estandar_grupal ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">
                Grupo: {{ comp.nota_promedio_grupo }}% / Mín: {{ comp.nota_minima_exigida }}%
              </span>
            </div>
            <div class="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div class="h-full rounded-full transition-all" :class="comp.cumple_estandar_grupal ? 'bg-emerald-600' : 'bg-rose-600'" :style="{ width: `${Math.min(100, comp.nota_promedio_grupo || 0)}%` }"></div>
              <div class="absolute top-0 bottom-0 w-0.5 bg-slate-950" :style="{ left: `${comp.nota_minima_exigida}%` }"></div>
            </div>
            <div class="mt-1.5 flex justify-between text-[11px] text-slate-500">
              <span>Días: {{ comp.dias_asociados.join(', ') }}</span>
              <span>Aprobados: {{ comp.personas_aprobadas }}/{{ comp.personas_evaluadas }} ({{ comp.tasa_aprobacion_grupo }}%)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
