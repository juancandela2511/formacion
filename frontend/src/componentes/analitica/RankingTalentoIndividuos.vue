<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/RankingTalentoIndividuos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña "Por Persona" del Centro de Analítica Senior: presenta las tarjetas
  individuales con nota global eliminatoria, precisión real, días completados,
  cuadrante de talento y componentes pendientes por reforzar.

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

<!-- [BLOQUE 2 - CONCLUSIONES INDIVIDUALES]: -->
<template>
  <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div>
        <h3 class="text-sm font-black uppercase tracking-wider text-slate-900">
          Tarjetas de Medición Individual ({{ analitica.conclusiones_individuales.length }} personas)
        </h3>
        <p class="text-[11px] font-semibold text-slate-500">
          Evaluación basada exclusivamente en respuestas reales registradas por cada participante.
        </p>
      </div>
      <span class="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black text-emerald-800">
        {{ analitica.kpis_estadisticos.aprendices_evaluados ?? 0 }} evaluado(s) con datos reales
      </span>
    </div>

    <div
      v-if="!analitica.conclusiones_individuales.length"
      class="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500"
    >
      Aún no hay practicantes o colaboradores registrados para evaluación individual.
    </div>

    <div v-else class="mt-4 grid gap-4 lg:grid-cols-2">
      <article
        v-for="ind in analitica.conclusiones_individuales"
        :key="ind.aprendiz_id"
        class="flex flex-col justify-between rounded-[1.85rem] border border-slate-200 bg-slate-50/70 p-5 text-xs shadow-sm transition hover:border-indigo-300 hover:shadow-md"
      >
        <div>
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 class="text-sm font-black text-slate-900">{{ ind.nombre_completo }}</h4>
              <p class="mt-0.5 font-mono text-[11px] text-slate-500">ID: {{ ind.cedula }}</p>
            </div>
            <span
              class="rounded-full px-3 py-1 text-[10px] font-black"
              :class="
                ind.color_cuadrante === 'emerald'
                  ? 'bg-emerald-100 text-emerald-900'
                  : ind.color_cuadrante === 'sky'
                    ? 'bg-sky-100 text-sky-900'
                    : ind.color_cuadrante === 'amber'
                      ? 'bg-amber-100 text-amber-900'
                      : ind.color_cuadrante === 'rose'
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-slate-200 text-slate-700'
              "
            >
              {{ ind.cuadrante_talento }}
            </span>
          </div>

          <div class="mt-3 grid grid-cols-3 gap-2">
            <div class="rounded-2xl border border-indigo-100 bg-white p-2.5 text-center">
              <p class="text-[10px] font-bold text-slate-400">Nota Global</p>
              <p class="text-sm font-black text-[#26287A]">
                {{ ind.total_respuestas > 0 ? `${ind.nota_global_eliminatoria}/100` : 'Sin datos' }}
              </p>
            </div>
            <div class="rounded-2xl border border-emerald-100 bg-white p-2.5 text-center">
              <p class="text-[10px] font-bold text-slate-400">Precisión</p>
              <p class="text-sm font-black text-emerald-700">
                {{ ind.total_respuestas > 0 ? `${ind.precision_porcentaje}%` : '—' }}
              </p>
              <p class="text-[10px] text-slate-400">{{ ind.aciertos }} bien · {{ ind.fallos }} mal</p>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-2.5 text-center">
              <p class="text-[10px] font-bold text-slate-400">Avance</p>
              <p class="text-sm font-black text-slate-800">{{ ind.dias_completados }}/12 d</p>
              <p class="text-[10px] text-slate-400">{{ ind.tiempo_promedio_segundos }}s prom.</p>
            </div>
          </div>

          <div class="mt-3 rounded-2xl border border-indigo-100 bg-white p-3.5 leading-relaxed text-slate-800">
            <p class="text-[10px] font-black uppercase tracking-wider text-[#26287A]">
              Diagnóstico y Recomendación Individual
            </p>
            <p class="mt-1">{{ ind.conclusion_ejecutiva_individual }}</p>
          </div>
        </div>

        <div
          v-if="ind.componentes_pendientes && ind.componentes_pendientes.length > 0 && ind.total_respuestas > 0"
          class="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5"
        >
          <span class="text-[10px] font-black uppercase text-rose-700">Reforzar:</span>
          <span
            v-for="comp in ind.componentes_pendientes"
            :key="comp"
            class="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800"
          >
            {{ comp }}
          </span>
        </div>
      </article>
    </div>
  </div>
</template>
