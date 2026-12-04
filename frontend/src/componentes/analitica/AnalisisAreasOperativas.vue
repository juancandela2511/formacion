<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/AnalisisAreasOperativas.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña "Por Área" del Dashboard Senior: muestra para cada área operativa de
  Ontime qué documentos reales subió el Formador y el rendimiento medido de la
  cohorte sin inventar contenido externo.

¿Con qué otros archivos se conecta?
  - Consumido por: `../PanelAnaliticaSenior.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { AnaliticaSeniorCompleta } from '../../tipos/modelos'

defineProps<{
  analitica: AnaliticaSeniorCompleta
  areasConMaterialCount: number
}>()
</script>

<!-- [BLOQUE 2 - REJILLA DE DIAGNÓSTICO POR ÁREA]: -->
<template>
  <div class="space-y-6">
    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[11px] font-extrabold text-white">
            ANÁLISIS POR ÁREA BASADO EN INFORMACIÓN SUBIDA
          </span>
          <h3 class="mt-2 text-base font-extrabold text-[#26287A]">
            Diagnóstico Operativo de Áreas Ontime (solo material oficial cargado)
          </h3>
        </div>
        <span class="rounded-full border border-indigo-200 bg-white px-3.5 py-1 text-xs font-black text-[#26287A]">
          {{ areasConMaterialCount }} / {{ analitica.analisis_detallado_por_area?.length || 12 }} áreas con material
        </span>
      </div>
    </div>

    <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="area in analitica.analisis_detallado_por_area"
        :key="area.area_id"
        class="flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition"
        :class="area.tiene_material_subido ? 'border-indigo-200 bg-white' : 'border-slate-200 bg-slate-50/80 opacity-90'"
      >
        <div>
          <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 class="text-sm font-black text-slate-900">{{ area.nombre_area }}</h4>
              <p class="text-[11px] font-semibold text-slate-500">{{ area.descripcion_operacion }}</p>
            </div>
            <span
              class="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
              :class="area.tiene_material_subido ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'"
            >
              {{ area.tiene_material_subido ? `${area.total_materiales} doc(s)` : 'Sin material' }}
            </span>
          </div>

          <div class="mt-3 rounded-xl p-3 text-xs" :class="area.tiene_material_subido ? 'bg-indigo-50/60 text-slate-800' : 'bg-slate-100 text-slate-600'">
            <p class="text-[11px] font-extrabold uppercase tracking-wider" :class="area.tiene_material_subido ? 'text-[#26287A]' : 'text-slate-500'">
              Contenido cargado en esta área
            </p>
            <p class="mt-1 leading-relaxed">{{ area.de_que_trata_area }}</p>
          </div>

          <div v-if="area.temas_subidos.length > 0" class="mt-3 space-y-1.5">
            <div v-for="doc in area.temas_subidos" :key="doc.id" class="rounded-lg border border-slate-200 bg-white p-2 text-[11px]">
              <div class="flex items-center justify-between font-bold text-slate-800">
                <span class="truncate">{{ doc.titulo_documento }}</span>
                <span class="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] text-[#26287A]">Día {{ doc.dia_organigrama }}</span>
              </div>
              <p class="text-[10px] font-semibold text-indigo-700">Tema: {{ doc.tema_especifico }}</p>
            </div>
          </div>

          <div class="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
            <div class="flex items-center justify-between font-bold text-slate-800">
              <span>Rendimiento Cohorte:</span>
              <span
                class="rounded-full px-2 py-0.5 text-[10px] font-black"
                :class="
                  area.rendimiento_cohorte.total_respuestas === 0
                    ? 'bg-slate-200 text-slate-600'
                    : area.rendimiento_cohorte.precision_porcentaje >= 85
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                "
              >
                {{ area.rendimiento_cohorte.total_respuestas > 0 ? `${area.rendimiento_cohorte.precision_porcentaje}% Dominio` : 'Sin pruebas' }}
              </span>
            </div>
            <p class="mt-1 text-[11px] text-slate-500">
              {{ area.rendimiento_cohorte.total_respuestas }} respuestas ({{ area.rendimiento_cohorte.aciertos }} bien / {{ area.rendimiento_cohorte.fallos }} mal)
            </p>
          </div>
        </div>

        <p class="mt-3.5 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-700">
          <strong>Diagnóstico:</strong> {{ area.diagnostico_area }}
        </p>
      </article>
    </div>
  </div>
</template>
