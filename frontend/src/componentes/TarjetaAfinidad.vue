<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/TarjetaAfinidad.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Muestra el análisis de rendimiento, anillo circular de progreso, medallones
  clave e interruptor de Quiz Diario para un Practicante, delegando el detalle
  ampliado al subcomponente `DetalleProfundoAfinidad.vue`.

¿Con qué otros archivos se conecta?
  - Importa `ReporteMetricasAprendiz` desde: `../tipos/modelos.ts`.
  - Renderiza `./afinidad/DetalleProfundoAfinidad.vue`.
  - Es utilizado por: `VistaFormador.vue`, `VistaSupervisor.vue` y `VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { ReporteMetricasAprendiz } from '../tipos/modelos'
import DetalleProfundoAfinidad from './afinidad/DetalleProfundoAfinidad.vue'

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
// Calcula el porcentaje de avance hacia la meta según modo de evaluación.
const porcentajeMeta = computed<number>(() => {
  if (propiedades.reporte.evaluacion_final_presentada && !propiedades.reporte.tomar_en_cuenta_quiz_diario) {
    return Math.min(100, Math.round(propiedades.reporte.porcentaje_evaluacion_final || 0))
  }
  if (propiedades.reporte.puntaje_meta <= 0) return 100
  return Math.min(100, Math.round((propiedades.reporte.puntaje_actual / propiedades.reporte.puntaje_meta) * 100))
})

// Totaliza respuestas correctas computables del reporte.
const totalBien = computed<number>(() =>
  propiedades.reporte.total_aciertos !== undefined
    ? propiedades.reporte.total_aciertos
    : propiedades.reporte.desglose_por_area.reduce((acc, a) => acc + a.aciertos, 0),
)

// Totaliza respuestas incorrectas computables del reporte.
const totalMal = computed<number>(() =>
  propiedades.reporte.total_fallos !== undefined
    ? propiedades.reporte.total_fallos
    : propiedades.reporte.desglose_por_area.reduce((acc, a) => acc + a.fallos, 0),
)

// Activa o desactiva la ponderación de Quices Diarios para el practicante.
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

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]: -->
<template>
  <section class="relative overflow-hidden rounded-[2.25rem] border border-slate-200/90 bg-gradient-to-br from-white via-white to-indigo-50/25 p-5 shadow-md transition hover:shadow-xl">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <div class="flex items-center gap-3.5">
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
          <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span
              class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5"
              :class="reporte.tomar_en_cuenta_quiz_diario ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'"
            >
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path v-if="reporte.tomar_en_cuenta_quiz_diario" d="M12 2v20M2 12h20" />
                <path v-else d="M22 10v6M2 10l10-5 10 5-10 5z" />
              </svg>
              {{ reporte.tomar_en_cuenta_quiz_diario ? 'Final + Refuerzo Diario' : 'Solo Eval. Final (Diario Provisional)' }}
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

      <div class="flex items-center gap-2">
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

        <span
          class="flex h-9 w-9 items-center justify-center rounded-full text-xs font-black shadow-sm"
          :class="reporte.aprobado_para_ingreso ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-900 border border-amber-300'"
          :title="reporte.aprobado_para_ingreso ? 'Aprobado' : 'Pendiente Evaluación Final'"
        >
          <svg v-if="reporte.aprobado_para_ingreso" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
          <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        </span>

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
          {{ reporte.evaluacion_eliminatoria && reporte.total_preguntas_respondidas > 0 ? `${reporte.evaluacion_eliminatoria.nota_global_ponderada}` : '-' }}
        </span>
      </div>

      <div class="col-span-4 flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 sm:col-span-1" title="Área de Mayor Afinidad">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
        </span>
        <span class="truncate text-xs font-black text-slate-900">{{ reporte.area_mayor_afinidad }}</span>
      </div>
    </div>

    <DetalleProfundoAfinidad v-if="verProfundidad" :reporte="reporte" />
  </section>
</template>
