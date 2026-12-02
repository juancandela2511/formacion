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
import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { ReporteMetricasAprendiz } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
const propiedades = defineProps<{
  reporte: ReporteMetricasAprendiz
  mostrarProfundizarInicial?: boolean
}>()

const emitir = defineEmits<{
  (evento: 'actualizado'): void
}>()

const { rolActivo } = usarSesionUsuario()
const verProfundidad = ref<boolean>(Boolean(propiedades.mostrarProfundizarInicial))
const actualizandoModoQuiz = ref<boolean>(false)

const puedeConfigurarQuizDiario = computed(
  () => rolActivo.value === 'formador' || rolActivo.value === 'supervisor',
)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
const porcentajeMeta = computed<number>(() => {
  if (propiedades.reporte.evaluacion_final_presentada && !propiedades.reporte.tomar_en_cuenta_quiz_diario) {
    return Math.min(100, Math.round(propiedades.reporte.porcentaje_evaluacion_final || 0))
  }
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

async function alternarTomarEnCuentaQuizDiario(): Promise<void> {
  if (!puedeConfigurarQuizDiario.value || actualizandoModoQuiz.value) return
  actualizandoModoQuiz.value = true
  try {
    const nuevoValor = !Boolean(propiedades.reporte.tomar_en_cuenta_quiz_diario)
    await clienteApi.actualizarPermisosUsuario(propiedades.reporte.aprendiz_id, {
      tomar_en_cuenta_quiz_diario: nuevoValor,
    })
    propiedades.reporte.tomar_en_cuenta_quiz_diario = nuevoValor
    emitir('actualizado')
  } finally {
    actualizandoModoQuiz.value = false
  }
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos las métricas del practicante guiadas por iconos SVG, anillo circular e interruptor para tomar en cuenta o no el Quiz Diario. -->
<template>
  <section class="relative overflow-hidden rounded-[2.25rem] border border-slate-200/90 bg-gradient-to-br from-white via-white to-indigo-50/25 p-5 shadow-md transition hover:shadow-xl">
    <!-- Cabecera Limpia con Anillo Circular + Iconos de Acción -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div class="flex items-center gap-3.5">
        <!-- Anillo Radial SVG -->
        <div class="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-50/80 p-1 ring-4 ring-indigo-100/70">
          <svg class="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" stroke-width="10" />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              :stroke="reporte.aprobado_para_ingreso ? '#10b981' : '#26287A'"
              stroke-width="10"
              stroke-linecap="round"
              stroke-dasharray="251.2"
              :stroke-dashoffset="251.2 - (porcentajeMeta / 100) * 251.2"
              class="anillo-progreso-circular"
            />
          </svg>
          <span class="absolute text-[11px] font-black text-[#26287A]">{{ porcentajeMeta }}%</span>
        </div>

        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-sm font-black text-slate-900">{{ reporte.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '').trim() }}</h3>
            <span v-if="reporte.area_sugerida_formador" class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900" title="Área sugerida">
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
              {{ reporte.area_sugerida_formador }}
            </span>
          </div>
          <!-- Estado de modo de calificación: Solo Final vs Final + Refuerzo Diario -->
          <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
              :class="
                reporte.tomar_en_cuenta_quiz_diario
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-slate-100 text-slate-600'
              "
            >
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path v-if="reporte.tomar_en_cuenta_quiz_diario" d="M12 2v20M2 12h20" />
                <path v-else d="M22 10v6M2 10l10-5 10 5-10 5z" />
              </svg>
              {{
                reporte.tomar_en_cuenta_quiz_diario
                  ? 'Final + Refuerzo Diario'
                  : 'Solo Eval. Final (Diario Provisional)'
              }}
            </span>

            <span
              v-if="(reporte.quices_diarios_provisionales || 0) > 0 && !reporte.tomar_en_cuenta_quiz_diario"
              class="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800"
              title="Respuestas en quices diarios provisionales (no afectan el dashboard)"
            >
              Práctica diaria: {{ reporte.aciertos_diarios_provisionales || 0 }}✓ / {{ reporte.fallos_diarios_provisionales || 0 }}✕
            </span>
          </div>
        </div>
      </div>

      <!-- Controles por Iconos Circulares: Interruptor Quiz Diario + Estado Aprobación + Ver Detalle -->
      <div class="flex items-center gap-2">
        <!-- Interruptor por persona: Activar / Desactivar tomar en cuenta Quiz Diario como refuerzo -->
        <button
          v-if="puedeConfigurarQuizDiario"
          type="button"
          :disabled="actualizandoModoQuiz"
          @click="alternarTomarEnCuentaQuizDiario"
          :title="
            reporte.tomar_en_cuenta_quiz_diario
              ? 'Quiz Diario TOMADO EN CUENTA (Haz clic para dejarlo solo como provisional y que no afecte el Dashboard)'
              : 'Quiz Diario PROVISIONAL — No afecta el Dashboard (Haz clic para tomarlo en cuenta como refuerzo en la nota)'
          "
          class="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition"
          :class="
            reporte.tomar_en_cuenta_quiz_diario
              ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm'
              : 'border-slate-300 bg-slate-100 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#26287A]'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="7" width="20" height="10" rx="5" />
            <circle :cx="reporte.tomar_en_cuenta_quiz_diario ? 17 : 7" cy="12" r="3" fill="currentColor" />
          </svg>
          <span>{{ reporte.tomar_en_cuenta_quiz_diario ? 'Diario: Sí' : 'Diario: No' }}</span>
        </button>

        <!-- Insignia circular de aprobado / pendiente -->
        <span
          class="flex h-9 w-9 items-center justify-center rounded-full text-xs font-black shadow-sm"
          :class="reporte.aprobado_para_ingreso ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-900 border border-amber-300'"
          :title="reporte.aprobado_para_ingreso ? 'Aprobado' : 'Pendiente Evaluación Final'"
        >
          <svg v-if="reporte.aprobado_para_ingreso" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
          <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        </span>

        <!-- Botón Icono Circular para expandir/contraer detalle -->
        <button
          type="button"
          @click="verProfundidad = !verProfundidad"
          :title="verProfundidad ? 'Ocultar detalle' : 'Ver detalle a fondo'"
          class="flex h-9 w-9 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
        >
          <svg v-if="!verProfundidad" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
        </button>
      </div>
    </div>

    <!-- Medallones Compactos por Icono -->
    <div class="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
      <div class="flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-2" title="Respuestas Correctas Computables">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span class="text-sm font-black text-emerald-950">{{ totalBien }}</span>
      </div>

      <div class="flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50/70 px-3 py-2" title="Respuestas Incorrectas Computables">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </span>
        <span class="text-sm font-black text-rose-950">{{ totalMal }}</span>
      </div>

      <div class="flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-2" title="Nota Evaluación Final">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
        </span>
        <span class="text-xs font-black text-indigo-950">
          {{ reporte.evaluacion_final_presentada ? `${reporte.porcentaje_evaluacion_final}%` : '-' }}
        </span>
      </div>

      <div class="flex items-center gap-2 rounded-full border border-amber-200/80 bg-amber-50/70 px-3 py-2" title="Nota Global Computable (Mínimo 85)">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </span>
        <span class="text-xs font-black text-amber-950">
          {{
            reporte.evaluacion_eliminatoria && reporte.total_preguntas_respondidas > 0
              ? `${reporte.evaluacion_eliminatoria.nota_global_ponderada}`
              : '-'
          }}
        </span>
      </div>

      <div class="col-span-4 flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:col-span-1" title="Área de Mayor Afinidad">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
        </span>
        <span class="truncate text-xs font-black text-slate-900">{{ reporte.area_mayor_afinidad }}</span>
      </div>
    </div>

    <!-- Despliegue Profundo -->
    <div v-if="verProfundidad" class="mt-4 space-y-3 border-t border-slate-100 pt-4">
      <div v-if="reporte.diagnosticos_refuerzo_especificos?.length" class="rounded-[1.5rem] border border-amber-200 bg-amber-50/70 p-3.5">
        <ul class="space-y-1 text-xs font-medium text-amber-950">
          <li v-for="(diag, idx) in reporte.diagnosticos_refuerzo_especificos.slice(0, 6)" :key="idx" class="flex items-start gap-2">
            <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-200 text-[10px] font-black text-amber-900">!</span>
            <span>{{ diag }}</span>
          </li>
        </ul>
      </div>

      <div v-if="reporte.desglose_por_area.some((a) => a.preguntas_respondidas > 0)" class="grid gap-2.5 sm:grid-cols-2">
        <div v-for="area in reporte.desglose_por_area.filter((a) => a.preguntas_respondidas > 0)" :key="area.area_id" class="flex items-center justify-between rounded-full border border-slate-200 bg-slate-50/90 px-4 py-2 text-xs">
          <span class="font-extrabold text-slate-900">{{ area.nombre_area }}</span>
          <span class="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-black text-[#26287A] shadow-sm">
            {{ area.porcentaje_dominio }}% ({{ area.aciertos }}✓ / {{ area.fallos }}✕)
          </span>
        </div>
      </div>

      <div v-if="reporte.observaciones_diarias?.length" class="space-y-2">
        <div v-for="obs in reporte.observaciones_diarias" :key="obs.id" class="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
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
  </section>
</template>
