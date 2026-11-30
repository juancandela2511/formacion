<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/TarjetaAfinidad.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Muestra el análisis de rendimiento, diagnósticos específicos de operación y
  observaciones del Formador para un Practicante, permitiendo profundizar más a
  fondo si el Supervisor o el Formador lo necesitan.

¿Con qué otros archivos se conecta?
  - Importa `ReporteMetricasAprendiz` desde: `frontend/src/tipos/modelos.ts`.
  - Es utilizado por: `VistaFormador.vue`, `VistaSupervisor.vue` y `VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, ref } from 'vue'`) importa la reactividad de Vue 3.
import { computed, ref } from 'vue'
import type { ReporteMetricasAprendiz } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos el reporte del practicante y controlamos el despliegue a fondo.
const propiedades = defineProps<{
  reporte: ReporteMetricasAprendiz
  mostrarProfundizarInicial?: boolean
}>()

const verProfundidad = ref<boolean>(Boolean(propiedades.mostrarProfundizarInicial))

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos el porcentaje hacia la meta, respuestas bien y respuestas mal.
const porcentajeMeta = computed<number>(() => {
  if (propiedades.reporte.puntaje_meta <= 0) return 100
  return Math.min(100, Math.round((propiedades.reporte.puntaje_actual / propiedades.reporte.puntaje_meta) * 100))
})

const totalBien = computed<number>(() =>
  propiedades.reporte.total_aciertos !== undefined
    ? propiedades.reporte.total_aciertos
    : propiedades.reporte.desglose_por_area.reduce((acc, a) => acc + a.aciertos, 0),
)

const totalMal = computed<number>(() =>
  propiedades.reporte.total_fallos !== undefined
    ? propiedades.reporte.total_fallos
    : propiedades.reporte.desglose_por_area.reduce((acc, a) => acc + a.fallos, 0),
)
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos las métricas del practicante, diagnósticos específicos y vista profunda. -->
<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-base font-bold text-slate-900">{{ reporte.nombre_completo }}</h3>
          <span class="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
            {{ reporte.cedula }}
          </span>
          <span v-if="reporte.area_sugerida_formador" class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            🎯 Sugerido: {{ reporte.area_sugerida_formador }}
          </span>
        </div>
        <p class="mt-1 text-xs font-medium text-[#26287A]">{{ reporte.recomendacion_candidato }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full px-3 py-1 text-xs font-bold" :class="reporte.aprobado_para_ingreso ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
          {{ reporte.aprobado_para_ingreso ? 'PREPARADO / APROBADO' : `Faltan ${reporte.puntaje_faltante_para_aprobar} pts` }}
        </span>
        <button type="button" @click="verProfundidad = !verProfundidad" class="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#26287A] hover:bg-indigo-100">
          {{ verProfundidad ? '▲ Ocultar detalle' : '🔍 Profundizar más a fondo' }}
        </button>
      </div>
    </div>

    <div class="mt-4">
      <div class="mb-1 flex justify-between text-xs font-semibold text-slate-600">
        <span>Nivel de Preparación: {{ reporte.puntaje_actual }} / {{ reporte.puntaje_meta }} pts</span>
        <span>{{ porcentajeMeta }}%</span>
      </div>
      <div class="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div class="h-full rounded-full bg-[#26287A] transition-all duration-300" :style="{ width: `${porcentajeMeta}%` }"></div>
      </div>
    </div>

    <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
      <div class="rounded-xl bg-emerald-50/80 p-3">
        <p class="text-xs font-semibold text-emerald-800">Respuestas BIEN</p>
        <p class="text-lg font-extrabold text-emerald-900">✓ {{ totalBien }}</p>
      </div>
      <div class="rounded-xl bg-rose-50/80 p-3">
        <p class="text-xs font-semibold text-rose-800">Respuestas MAL</p>
        <p class="text-lg font-extrabold text-rose-900">✕ {{ totalMal }}</p>
      </div>
      <div class="rounded-xl bg-indigo-50/80 p-3">
        <p class="text-xs font-semibold text-indigo-800">Plan 12 Días</p>
        <p class="text-sm font-extrabold text-indigo-950">{{ (reporte.dias_completados || []).length }} / 12 días</p>
      </div>
      <div class="rounded-xl bg-amber-50/80 p-3">
        <p class="text-xs font-semibold text-amber-800">Nota Global (Mín. 85)</p>
        <p class="text-sm font-extrabold text-amber-950">
          {{
            reporte.evaluacion_eliminatoria
              ? `${reporte.evaluacion_eliminatoria.nota_global_ponderada} / 100`
              : reporte.evaluacion_final_presentada
                ? `${reporte.porcentaje_evaluacion_final}%`
                : 'Pendiente'
          }}
        </p>
      </div>
      <div class="rounded-xl bg-slate-100 p-3">
        <p class="text-xs font-semibold text-slate-700">Área Mejor Perfilada</p>
        <p class="truncate text-xs font-extrabold text-slate-900">{{ reporte.area_mayor_afinidad }}</p>
      </div>
    </div>

    <div v-if="reporte.diagnosticos_refuerzo_especificos?.length" class="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
      <h4 class="text-xs font-extrabold uppercase tracking-wider text-amber-900">
        ⚡ Diagnóstico Operativo Específico (Qué está corto y qué toca reforzar)
      </h4>
      <ul class="mt-2 space-y-1 text-xs text-amber-950">
        <li v-for="(diag, idx) in reporte.diagnosticos_refuerzo_especificos.slice(0, verProfundidad ? 12 : 2)" :key="idx">
          • {{ diag }}
        </li>
      </ul>
    </div>

    <div v-if="verProfundidad" class="mt-4 space-y-4 border-t border-slate-200 pt-4">
      <!-- Matriz de Evaluación Teórico-Práctica Eliminatoria del Practicante -->
      <div v-if="reporte.evaluacion_eliminatoria" class="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-[#26287A]">
            📋 Evaluación Teórico-Práctica Eliminatoria (Mínimo 85/100 Global)
          </h4>
          <span
            class="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold"
            :class="
              reporte.evaluacion_eliminatoria.certificado_aprobado
                ? 'bg-emerald-200 text-emerald-950'
                : 'bg-amber-200 text-amber-950'
            "
          >
            Global: {{ reporte.evaluacion_eliminatoria.nota_global_ponderada }}/100
          </span>
        </div>

        <div class="mt-2.5 grid gap-2 sm:grid-cols-2">
          <div
            v-for="comp in reporte.evaluacion_eliminatoria.componentes"
            :key="comp.codigo"
            class="rounded-lg border bg-white p-2.5 text-xs"
            :class="comp.aprobado_componente ? 'border-emerald-300' : 'border-slate-200'"
          >
            <div class="flex items-center justify-between font-bold text-slate-900">
              <span>{{ comp.componente }} (Peso {{ comp.peso_porcentaje }}%)</span>
              <span
                :class="
                  comp.aprobado_componente
                    ? 'text-emerald-700'
                    : comp.preguntas_evaluadas > 0
                      ? 'text-rose-700'
                      : 'text-slate-500'
                "
              >
                {{ comp.nota_obtenida }}% / Mín. {{ comp.nota_minima_exigida }}%
              </span>
            </div>
            <p class="mt-0.5 text-[11px] text-slate-500">{{ comp.criterio_aprobacion }}</p>
          </div>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <div v-for="area in reporte.desglose_por_area.filter((a) => a.preguntas_respondidas > 0)" :key="area.area_id" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div class="flex justify-between font-bold text-slate-900">
            <span>{{ area.nombre_area }}</span>
            <span>{{ area.porcentaje_dominio }}% ({{ area.aciertos }} bien / {{ area.fallos }} mal)</span>
          </div>
          <p v-if="area.diagnostico_especifico" class="mt-1 text-slate-600">{{ area.diagnostico_especifico }}</p>
        </div>
      </div>

      <div v-if="reporte.observaciones_diarias?.length" class="space-y-2">
        <h4 class="text-xs font-bold uppercase text-slate-500">Observaciones del Formador</h4>
        <div v-for="obs in reporte.observaciones_diarias" :key="obs.id" class="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs">
          <p class="font-extrabold text-emerald-950">Día {{ obs.dia_organigrama }} — {{ obs.formador_nombre }} (Área sugerida: {{ obs.area_sugerida }})</p>
          <p class="mt-1"><strong class="text-emerald-800">Buenas:</strong> {{ obs.fortalezas_detectadas }} · <strong class="text-rose-700">A reforzar:</strong> {{ obs.habilidades_a_reforzar }}</p>
          <p class="mt-0.5 text-slate-600">{{ obs.observacion_detallada }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
