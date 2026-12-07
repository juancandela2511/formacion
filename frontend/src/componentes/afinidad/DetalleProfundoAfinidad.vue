<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/afinidad/DetalleProfundoAfinidad.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Despliega el detalle ampliado de rendimiento de un Practicante: diagnósticos
  de refuerzo específicos, dominio por área y observaciones diarias del Formador.

¿Con qué otros archivos se conecta?
  - Importa `ReporteMetricasAprendiz` desde: `../../tipos/modelos.ts`.
  - Consumido por: `../TarjetaAfinidad.vue`.
============================================================================= -->

<script setup lang="ts">
import type { ReporteMetricasAprendiz } from '../../tipos/modelos'

defineProps<{
  reporte: ReporteMetricasAprendiz
}>()
</script>

<template>
  <div class="mt-4 space-y-3 border-t border-slate-100 pt-4">
    <div
      v-if="reporte.diagnosticos_refuerzo_especificos?.length"
      class="rounded-[1.5rem] border border-amber-200 bg-amber-50/70 p-3.5"
    >
      <ul class="space-y-1 text-xs font-medium text-amber-950">
        <li
          v-for="(diag, idx) in reporte.diagnosticos_refuerzo_especificos.slice(0, 6)"
          :key="idx"
          class="flex items-start gap-2"
        >
          <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-200 text-[10px] font-black text-amber-900">!</span>
          <span>{{ diag }}</span>
        </li>
      </ul>
    </div>

    <div
      v-if="reporte.desglose_por_area.some((a) => a.preguntas_respondidas > 0)"
      class="grid gap-2.5 sm:grid-cols-2"
    >
      <div
        v-for="area in reporte.desglose_por_area.filter((a) => a.preguntas_respondidas > 0)"
        :key="area.area_id"
        class="flex items-center justify-between rounded-full border border-slate-200 bg-slate-50/90 px-4 py-2 text-xs"
      >
        <span class="font-extrabold text-slate-900">{{ area.nombre_area }}</span>
        <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-[#26287A] shadow-sm">
          {{ area.porcentaje_dominio }}% ({{ area.aciertos }}✓ / {{ area.fallos }}✕)
        </span>
      </div>
    </div>

    <div v-if="reporte.observaciones_diarias?.length" class="space-y-2">
      <div
        v-for="obs in reporte.observaciones_diarias"
        :key="obs.id"
        class="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-black text-emerald-950">D{{ obs.dia_organigrama }}</span>
          <span class="rounded-full bg-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-950">
            {{ obs.area_sugerida }}
          </span>
        </div>
        <p class="mt-1 text-slate-700">{{ obs.observacion_detallada }}</p>
      </div>
    </div>
  </div>
</template>
