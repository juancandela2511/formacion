<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/analitica/TarjetasResumenAnalitica.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Cabecera ejecutiva, conmutador de alcance ("Todos los Quices" vs "Solo Eval.
  Final"), los 4 KPIs estadísticos principales de la cohorte y la barra de
  pestañas de navegación del Centro de Analítica Senior.

¿Con qué otros archivos se conecta?
  - Consumido por: `../PanelAnaliticaSenior.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS Y TIPOS]:
import type { AnaliticaSeniorCompleta } from '../../tipos/modelos'

export type PestanaAnaliticaSenior =
  | 'resumen_graficos'
  | 'analisis_areas'
  | 'falencias_formador'
  | 'curva_12_dias'
  | 'conclusiones_individuales'

defineProps<{
  analitica: AnaliticaSeniorCompleta
  incluirDiarios?: boolean
  pestanaActiva: PestanaAnaliticaSenior
  areasConMaterialCount: number
  falenciasMasivasCount: number
}>()

const emitir = defineEmits<{
  (evento: 'cambiarModoDiarios', incluirDiarios: boolean): void
  (evento: 'actualizar'): void
  (evento: 'cambiarPestana', pestana: PestanaAnaliticaSenior): void
}>()
</script>

<!-- [BLOQUE 2 - CABECERA, 4 KPIS Y PESTAÑAS]: -->
<template>
  <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7">
    <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
      <div class="flex items-center gap-3.5">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#26287A] text-white shadow-sm">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        </div>
        <div>
          <h2 class="text-lg font-black tracking-tight text-slate-900">Resumen de Rendimiento</h2>
          <p class="text-xs font-medium text-slate-500">
            {{
              (incluirDiarios ?? analitica.modo_incluir_diarios ?? true)
                ? 'Incluye Quices Diarios y Evaluación Final'
                : 'Mostrando solo Evaluación Final oficial'
            }}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <div class="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            @click="emitir('cambiarModoDiarios', true)"
            class="rounded-full px-3.5 py-1.5 transition"
            :class="(incluirDiarios ?? analitica.modo_incluir_diarios ?? true) ? 'bg-[#26287A] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'"
          >
            Todos los Quices
          </button>
          <button
            type="button"
            @click="emitir('cambiarModoDiarios', false)"
            class="rounded-full px-3.5 py-1.5 transition"
            :class="!(incluirDiarios ?? analitica.modo_incluir_diarios ?? true) ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'"
          >
            Solo Eval. Final
          </button>
        </div>

        <button
          type="button"
          @click="emitir('actualizar')"
          class="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-100 hover:text-[#26287A]"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>Actualizar</span>
        </button>
      </div>
    </div>

    <div class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-[1.5rem] border border-indigo-100 bg-indigo-50/45 p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-600">Promedio del Grupo</span>
          <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-[#26287A]">
            {{ analitica.kpis_estadisticos.aprendices_evaluados ?? analitica.kpis_estadisticos.total_aprendices }}/{{ analitica.kpis_estadisticos.total_aprendices }} evaluados
          </span>
        </div>
        <p class="mt-2 text-2xl font-black text-[#26287A]">
          {{ analitica.kpis_estadisticos.media_nota_global || 0 }}<span class="text-sm font-bold text-slate-400"> / 100</span>
        </p>
        <p class="mt-1 text-[11px] font-medium text-slate-500">
          Nota típica: {{ analitica.kpis_estadisticos.mediana_nota_global || 0 }}%
        </p>
      </div>

      <div class="rounded-[1.5rem] border border-emerald-100 bg-emerald-50/45 p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-600">Precisión de Respuestas</span>
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800">Aciertos</span>
        </div>
        <p class="mt-2 text-2xl font-black text-emerald-700">{{ analitica.kpis_estadisticos.tasa_acierto_global || 0 }}%</p>
        <p class="mt-1 text-[11px] font-medium text-slate-600">
          {{ analitica.kpis_estadisticos.total_aciertos || 0 }} correctas · {{ analitica.kpis_estadisticos.total_fallos || 0 }} fallos
        </p>
      </div>

      <div class="rounded-[1.5rem] border border-amber-100 bg-amber-50/45 p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-600">Temas por Reforzar</span>
          <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black" :class="falenciasMasivasCount > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'">
            {{ falenciasMasivasCount > 0 ? 'Atención' : 'Al día' }}
          </span>
        </div>
        <p class="mt-2 text-2xl font-black" :class="falenciasMasivasCount > 0 ? 'text-rose-700' : 'text-emerald-700'">
          {{ falenciasMasivasCount }} <span class="text-sm font-bold">tema(s)</span>
        </p>
        <p class="mt-1 text-[11px] font-medium text-slate-500">Donde el grupo presenta más fallos</p>
      </div>

      <div class="rounded-[1.5rem] border border-slate-200 bg-slate-50/70 p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-600">Supervisión de Cámara</span>
          <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black" :class="analitica.kpis_estadisticos.total_alertas_camara > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'">
            {{ analitica.kpis_estadisticos.total_alertas_camara > 0 ? 'Con alertas' : 'Sin alertas' }}
          </span>
        </div>
        <p class="mt-2 text-2xl font-black" :class="analitica.kpis_estadisticos.total_alertas_camara > 0 ? 'text-rose-700' : 'text-slate-800'">
          {{ analitica.kpis_estadisticos.total_alertas_camara || 0 }} <span class="text-sm font-bold">alerta(s)</span>
        </p>
        <p class="mt-1 text-[11px] font-medium text-slate-500">Detecciones de más de 1 persona</p>
      </div>
    </div>

    <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
      <button
        type="button"
        @click="emitir('cambiarPestana', 'resumen_graficos')"
        class="rounded-full px-4 py-2 text-xs font-extrabold transition"
        :class="pestanaActiva === 'resumen_graficos' ? 'bg-[#26287A] text-white shadow-sm' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'"
      >
        Resumen y Gráficos
      </button>
      <button
        type="button"
        @click="emitir('cambiarPestana', 'analisis_areas')"
        class="rounded-full px-4 py-2 text-xs font-extrabold transition"
        :class="pestanaActiva === 'analisis_areas' ? 'bg-[#26287A] text-white shadow-sm' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'"
      >
        Por Área ({{ areasConMaterialCount }})
      </button>
      <button
        type="button"
        @click="emitir('cambiarPestana', 'falencias_formador')"
        class="rounded-full px-4 py-2 text-xs font-extrabold transition"
        :class="pestanaActiva === 'falencias_formador' ? 'bg-rose-600 text-white shadow-sm' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-rose-50'"
      >
        Temas a Reforzar ({{ analitica.falencias_sistemicas_formador.length }})
      </button>
      <button
        type="button"
        @click="emitir('cambiarPestana', 'curva_12_dias')"
        class="rounded-full px-4 py-2 text-xs font-extrabold transition"
        :class="pestanaActiva === 'curva_12_dias' ? 'bg-[#26287A] text-white shadow-sm' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'"
      >
        Avance 12 Días
      </button>
      <button
        type="button"
        @click="emitir('cambiarPestana', 'conclusiones_individuales')"
        class="rounded-full px-4 py-2 text-xs font-extrabold transition"
        :class="pestanaActiva === 'conclusiones_individuales' ? 'bg-[#26287A] text-white shadow-sm' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50'"
      >
        Por Persona ({{ analitica.conclusiones_individuales.length }})
      </button>
    </div>
  </div>
</template>
