<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/PanelFalenciasYTabla12Dias.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza según la pestaña activa:
  - `falencias_formador`: Temas con fallos colectivos y cobertura del Plan 12 Días.
  - `curva_12_dias`: Tabla estadística completa de los 12 días del programa.

¿Con qué otros archivos se conecta?
  - Consumido por: `../PanelAnaliticaSenior.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { AnaliticaSeniorCompleta } from '../../tipos/modelos'

defineProps<{
  analitica: AnaliticaSeniorCompleta
  modo: 'falencias_formador' | 'curva_12_dias'
}>()
</script>

<!-- [BLOQUE 2 - FALENCIAS SISTÉMICAS Y TABLA ESTADÍSTICA DE 12 DÍAS]: -->
<template>
  <div v-if="modo === 'falencias_formador'" class="space-y-4">
    <div class="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm">
      <span class="rounded-full bg-rose-600 px-3 py-0.5 text-[11px] font-extrabold text-white">
        DIAGNÓSTICO PEDAGÓGICO PARA EL FORMADOR
      </span>
      <h3 class="mt-2 text-base font-extrabold text-rose-950">
        Competencias con fallo colectivo para reforzar en clase
      </h3>

      <div v-if="analitica.falencias_sistemicas_formador.length > 0" class="mt-4 grid gap-4 md:grid-cols-2">
        <article
          v-for="(fal, idx) in analitica.falencias_sistemicas_formador"
          :key="idx"
          class="flex flex-col justify-between rounded-[1.85rem] border-2 bg-white p-5 text-xs shadow-sm"
          :class="fal.porcentaje_personas_afectadas >= 60 ? 'border-rose-400' : 'border-amber-300'"
        >
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span
                class="rounded-full px-3 py-1 text-[10px] font-black uppercase"
                :class="fal.porcentaje_personas_afectadas >= 60 ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900'"
              >
                {{ fal.severidad }}
              </span>
              <span class="rounded-full bg-rose-50 px-3 py-1 font-mono text-[11px] font-black text-rose-700">
                {{ fal.porcentaje_personas_afectadas }}% afectados · {{ fal.tasa_fallo_porcentaje }}% error
              </span>
            </div>

            <div class="mt-3 flex flex-wrap items-center gap-1.5">
              <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">Día {{ fal.dia_organigrama }}</span>
              <span class="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#26287A]">{{ fal.nombre_area }}</span>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">{{ fal.total_fallos }}/{{ fal.total_intentos }} fallos</span>
            </div>

            <h4 class="mt-2.5 text-sm font-black text-slate-900">{{ fal.habilidad_evaluada }}</h4>
            <p class="text-[11px] font-semibold text-slate-500">Módulo: {{ fal.modulo_dia }}</p>

            <div class="mt-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-rose-950">
              <p class="text-[10px] font-black uppercase text-rose-700">Recomendación para el Formador</p>
              <p class="mt-1 font-semibold">{{ fal.accion_pedagogica_formador }}</p>
            </div>
          </div>

          <p class="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
            <strong class="text-slate-800">Evidencia a lograr:</strong> {{ fal.evidencia_a_reforzar }}
          </p>
        </article>
      </div>

      <div v-else class="mt-4 rounded-xl border border-emerald-200 bg-white p-5 text-xs text-emerald-900">
        Actualmente no se detectan falencias colectivas críticas en las evaluaciones registradas.
      </div>
    </div>

    <div v-if="analitica.dias_sin_material_ia.length > 0" class="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
      <h4 class="text-sm font-extrabold text-slate-900">
        Cobertura de Material IA ({{ 12 - analitica.dias_sin_material_ia.length }}/12 días con material cargado)
      </h4>
      <div class="mt-3 grid gap-2 sm:grid-cols-3">
        <div v-for="pend in analitica.dias_sin_material_ia" :key="pend.dia" class="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs">
          <p class="font-extrabold text-amber-950">Día {{ pend.dia }}: {{ pend.modulo }}</p>
          <p class="mt-0.5 text-[11px] text-amber-800">Pendiente subir material en Cerebro IA.</p>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h3 class="text-sm font-extrabold text-slate-900">Desempeño Estadístico por cada Día del Plan (12 Días)</h3>
    <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200">
      <table class="w-full text-left text-xs">
        <thead class="bg-[#26287A] text-white">
          <tr>
            <th class="px-3 py-2.5 font-extrabold">Día</th>
            <th class="px-3 py-2.5 font-extrabold">Módulo Estructural</th>
            <th class="px-3 py-2.5 font-extrabold">Docs IA</th>
            <th class="px-3 py-2.5 font-extrabold">Respuestas</th>
            <th class="px-3 py-2.5 font-extrabold">Precisión</th>
            <th class="px-3 py-2.5 font-extrabold">% Con Falencia</th>
            <th class="px-3 py-2.5 font-extrabold">Diagnóstico</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200 bg-white">
          <tr v-for="d in analitica.curva_12_dias" :key="d.dia" :class="d.es_punto_critico_formador ? 'bg-rose-50/70' : ''">
            <td class="px-3 py-2.5 font-extrabold text-[#26287A]">Día {{ d.dia }}</td>
            <td class="px-3 py-2.5">
              <p class="font-bold text-slate-900">{{ d.modulo }}</p>
              <p class="text-[11px] text-slate-500">{{ d.evidencia_practica }}</p>
            </td>
            <td class="px-3 py-2.5 font-bold">{{ d.materiales_cargados_ia }} docs</td>
            <td class="px-3 py-2.5">{{ d.aciertos }} bien / {{ d.fallos }} mal</td>
            <td class="px-3 py-2.5 font-extrabold" :class="d.precision_porcentaje >= 85 ? 'text-emerald-700' : 'text-rose-700'">
              {{ d.total_respuestas > 0 ? `${d.precision_porcentaje}%` : 'Sin datos' }}
            </td>
            <td class="px-3 py-2.5 font-bold">
              {{ d.personas_evaluadas > 0 ? `${d.porcentaje_personas_con_falencia}% (${d.personas_con_fallo}/${d.personas_evaluadas})` : '-' }}
            </td>
            <td class="px-3 py-2.5">
              <span v-if="d.es_punto_critico_formador" class="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">Re-explicar</span>
              <span v-else-if="d.total_respuestas > 0" class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">Adecuada</span>
              <span v-else class="text-slate-400">Pendiente</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
