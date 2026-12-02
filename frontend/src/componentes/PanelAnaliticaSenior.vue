<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelAnaliticaSenior.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el **Centro de Analítica Avanzada (Senior Data Analyst Dashboard)**
  sobre la estructura del **Plan de Formación de 12 Días** y la **Evaluación
  Teórico-Práctica Eliminatoria**:
  1. **KPIs Estadísticos de Cohorte**: Media, Mediana, Cuartiles (P25, P75),
     Desviación Estándar (σ), Tasa de Acierto Global y Alertas de Cámara.
  2. **Puntos a Mejorar para el Formador (Detección de Falencias Sistémicas)**:
     Cuando muchas, casi todas o todas las personas tienen la misma falencia en
     un módulo, día o habilidad, emite una alerta pedagógica clara indicando el
     % de personas afectadas y qué debe re-explicar el Formador.
  3. **Gráfico SVG de Barras y Línea de Umbral por los 12 Días del Plan**:
     Muestra la precisión y tasa de fallo de cada uno de los 12 módulos
     estructurales frente al umbral del 85%.
  4. **Gráfico Comparativo de los 4 Componentes Eliminatorios**:
     Teoría aplicada (20% · mín. 85%), Práctica en aplicativo (30% · mín. 90%),
     Simulación integral (35% · mín. 85%) y Comunicación con el cliente (15% · mín. 80%).
  5. **Gráfico de Dispersión SVG (Scatter Plot Velocidad vs. Precisión) +
     Histograma de Distribución de Notas + Desempeño por Modalidad Interactiva**.
  6. **Conclusiones Ejecutivas Grupales e Individuales** de nivel Senior Data.

¿Con qué otros archivos se conecta?
  - Recibe `analitica` (`AnaliticaSeniorCompleta`) desde `VistaFormador.vue` o
    `VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, ref } from 'vue'`) importa la reactividad de Vue 3.
import { computed, ref } from 'vue'
import type { AnaliticaSeniorCompleta } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos el objeto de analítica senior y controlamos la pestaña de análisis activa.
const propiedades = defineProps<{
  analitica: AnaliticaSeniorCompleta | null
  incluirDiarios?: boolean
  cargando?: boolean
}>()

const emitir = defineEmits<{
  (evento: 'cambiarModoDiarios', incluirDiarios: boolean): void
  (evento: 'actualizar'): void
}>()

type PestanaAnalitica =
  | 'resumen_graficos'
  | 'analisis_areas'
  | 'falencias_formador'
  | 'curva_12_dias'
  | 'conclusiones_individuales'

const pestanaActiva = ref<PestanaAnalitica>('resumen_graficos')

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CÁLCULOS VECTORIALES SVG PARA GRÁFICOS)]:
// Aquí calculamos coordenadas SVG para el Scatter Plot (Velocidad vs Precisión) y barras.
const puntosScatterPersonas = computed(() => {
  const lista = (propiedades.analitica?.conclusiones_individuales || []).filter(
    (p) => (p.total_respuestas || 0) > 0,
  )
  return lista.map((p) => {
    // Eje X: Tiempo promedio (0s a 40s) mapeado a [45, 510]
    const tClamp = Math.min(40, Math.max(1, p.tiempo_promedio_segundos || 10))
    const cx = 45 + (tClamp / 40) * 465
    // Eje Y: Precisión (0% a 100%) mapeado a [185, 25]
    const precClamp = Math.min(100, Math.max(0, p.precision_porcentaje || 0))
    const cy = 185 - (precClamp / 100) * 160
    return {
      ...p,
      cx: Number(cx.toFixed(1)),
      cy: Number(cy.toFixed(1)),
    }
  })
})

const areasConMaterialCount = computed(
  () =>
    (propiedades.analitica?.analisis_detallado_por_area || []).filter(
      (a) => a.tiene_material_subido,
    ).length,
)

const falenciasMasivasCount = computed(
  () =>
    (propiedades.analitica?.falencias_sistemicas_formador || []).filter(
      (f) => f.porcentaje_personas_afectadas >= 50 || f.tasa_fallo_porcentaje >= 45,
    ).length,
)
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos todos los gráficos SVG, KPIs estadísticos circulares, alertas pedagógicas para el Formador y conclusiones. -->
<template>
  <section v-if="!analitica" class="rounded-[2.25rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
    <p class="text-sm font-black text-slate-800">
      {{ cargando ? 'Cargando métricas del Dashboard...' : 'No se pudieron cargar las métricas del Dashboard.' }}
    </p>
    <button
      type="button"
      @click="emitir('actualizar')"
      class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]"
    >
      ↻ Reintentar carga
    </button>
  </section>

  <section v-else class="space-y-6">
    <!-- Encabezado Senior Data Analytics + Navegación de Sub-Vistas Analíticas en Cápsulas -->
    <div class="relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-gradient-to-r from-[#131547] via-[#26287A] to-[#1e3a8a] p-6 text-white shadow-xl sm:p-7">
      <div class="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-sky-400/15 blur-2xl"></div>

      <div class="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sky-200">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          </div>
          <div>
            <h2 class="text-base font-black tracking-tight sm:text-lg">
              Analítica de Rendimiento
            </h2>
            <p class="text-[11px] font-semibold text-sky-200/90">
              {{
                (incluirDiarios ?? analitica.modo_incluir_diarios ?? true)
                  ? 'Mostrando Quices Diarios + Evaluación Final'
                  : 'Filtrado: Solo Evaluación Final / Config. por Persona'
              }}
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- Selector Rápido: Todos los Quices vs Solo Evaluación Final -->
          <div class="flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/30 p-1 text-[11px] font-extrabold backdrop-blur-md">
            <button
              type="button"
              @click="emitir('cambiarModoDiarios', true)"
              class="rounded-full px-3 py-1 transition"
              :class="(incluirDiarios ?? analitica.modo_incluir_diarios ?? true) ? 'bg-emerald-500 text-white shadow' : 'text-white/80 hover:bg-white/10'"
            >
              Todos los Quices
            </button>
            <button
              type="button"
              @click="emitir('cambiarModoDiarios', false)"
              class="rounded-full px-3 py-1 transition"
              :class="!(incluirDiarios ?? analitica.modo_incluir_diarios ?? true) ? 'bg-amber-500 text-white shadow' : 'text-white/80 hover:bg-white/10'"
            >
              Solo Oficial
            </button>
          </div>

          <button
            type="button"
            @click="emitir('actualizar')"
            title="Actualizar métricas en vivo"
            class="flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs font-extrabold text-white transition hover:bg-white/20"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            <span class="hidden sm:inline">Actualizar</span>
          </button>

          <div class="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/30 p-1.5 backdrop-blur-md">
          <button
            type="button"
            @click="pestanaActiva = 'resumen_graficos'"
            title="Gráficos y Conclusiones"
            class="flex h-9 w-9 items-center justify-center rounded-full transition"
            :class="
              pestanaActiva === 'resumen_graficos'
                ? 'bg-white text-[#26287A] shadow-lg'
                : 'text-white/90 hover:bg-white/15'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'analisis_areas'"
            :title="`Análisis por Área Operativa (${areasConMaterialCount}/12 con material)`"
            class="relative flex h-9 w-9 items-center justify-center rounded-full transition"
            :class="
              pestanaActiva === 'analisis_areas'
                ? 'bg-white text-[#26287A] shadow-lg'
                : 'text-white/90 hover:bg-white/15'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>
            <span v-if="areasConMaterialCount > 0" class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-black text-white ring-2 ring-[#26287A]">
              {{ areasConMaterialCount }}
            </span>
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'falencias_formador'"
            :title="`Temas a Reforzar (${analitica.falencias_sistemicas_formador.length})`"
            class="relative flex h-9 w-9 items-center justify-center rounded-full transition"
            :class="
              pestanaActiva === 'falencias_formador'
                ? 'bg-rose-500 text-white shadow-lg'
                : 'text-white/90 hover:bg-white/15'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span v-if="analitica.falencias_sistemicas_formador.length" class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white ring-2 ring-[#26287A]">
              {{ analitica.falencias_sistemicas_formador.length }}
            </span>
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'curva_12_dias'"
            title="Tabla de los 12 Días"
            class="flex h-9 w-9 items-center justify-center rounded-full transition"
            :class="
              pestanaActiva === 'curva_12_dias'
                ? 'bg-white text-[#26287A] shadow-lg'
                : 'text-white/90 hover:bg-white/15'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'conclusiones_individuales'"
            :title="`Conclusiones Individuales (${analitica.conclusiones_individuales.length})`"
            class="flex h-9 w-9 items-center justify-center rounded-full transition"
            :class="
              pestanaActiva === 'conclusiones_individuales'
                ? 'bg-white text-[#26287A] shadow-lg'
                : 'text-white/90 hover:bg-white/15'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </button>
          </div>
        </div>
      </div>

      <!-- Medallones KPI Estadísticos Circulares (Media, Mediana, IQR, Desviación Estándar, Acierto Global, Falencias) -->
      <div class="relative z-10 mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-400/25 text-xs font-black text-sky-200 ring-2 ring-sky-300/30">
            x̄
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Media Global Real</p>
            <p class="text-lg font-black text-white">
              {{ analitica.kpis_estadisticos.media_nota_global }}<span class="text-[11px] font-normal text-sky-200">/100</span>
            </p>
            <p class="text-[10px] text-sky-200/80">
              Evaluados: {{ analitica.kpis_estadisticos.aprendices_evaluados ?? analitica.kpis_estadisticos.total_aprendices }}/{{ analitica.kpis_estadisticos.total_aprendices }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-400/25 text-xs font-black text-emerald-200 ring-2 ring-emerald-300/30">
            P50
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Mediana &amp; IQR</p>
            <p class="text-lg font-black text-emerald-300">
              {{ analitica.kpis_estadisticos.mediana_nota_global }}%
            </p>
            <p class="text-[10px] text-sky-200/80">
              P25:{{ analitica.kpis_estadisticos.p25_nota_global }}% · P75:{{ analitica.kpis_estadisticos.p75_nota_global }}%
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400/25 text-sm font-black text-amber-200 ring-2 ring-amber-300/30">
            σ
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Desviación (σ)</p>
            <p class="text-lg font-black text-amber-300">
              ±{{ analitica.kpis_estadisticos.desviacion_estandar_nota }}
            </p>
            <p class="text-[10px] text-sky-200/80">
              {{ analitica.kpis_estadisticos.desviacion_estandar_nota > 15 ? 'Alta dispersión' : 'Grupo homogéneo' }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-400/30 text-xs font-black text-white ring-2 ring-white/25">
            ✓
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Precisión</p>
            <p class="text-lg font-black text-white">
              {{ analitica.kpis_estadisticos.tasa_acierto_global }}%
            </p>
            <p class="text-[10px] text-sky-200/80">
              {{ analitica.kpis_estadisticos.total_aciertos }}✓ · {{ analitica.kpis_estadisticos.total_fallos }}✕
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-400/25 text-rose-200 ring-2 ring-rose-300/30">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Falencias</p>
            <p class="text-lg font-black" :class="falenciasMasivasCount > 0 ? 'text-rose-300' : 'text-emerald-300'">
              {{ falenciasMasivasCount }} temas
            </p>
            <p class="text-[10px] text-sky-200/80">Falla colectiva</p>
          </div>
        </div>

        <div class="flex items-center gap-3 rounded-[1.75rem] border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/25">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          </div>
          <div>
            <p class="text-[11px] font-semibold text-sky-200">Proctoring</p>
            <p class="text-lg font-black" :class="analitica.kpis_estadisticos.total_alertas_camara > 0 ? 'text-rose-300' : 'text-emerald-300'">
              {{ analitica.kpis_estadisticos.total_alertas_camara }} alertas
            </p>
            <p class="text-[10px] text-sky-200/80">≥2 rostros</p>
          </div>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA 1: GRÁFICOS SENIOR DATA & CONCLUSIONES GRUPALES
    ======================================================================== -->
    <div v-if="pestanaActiva === 'resumen_graficos'" class="space-y-6">
      <!-- Tarjetas de Recomendaciones y Conclusiones Ejecutivas Grupales -->
      <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 2a7 7 0 0 1 7 7c0 2.5-1.3 4.7-3.3 6H8.3C6.3 13.7 5 11.5 5 9a7 7 0 0 1 7-7z"/><line x1="9" y1="19" x2="15" y2="19"/><line x1="10" y1="22" x2="14" y2="22"/></svg>
            </span>
            <div>
              <h3 class="text-sm font-black uppercase tracking-wider text-slate-900">
                Tarjetas de Recomendaciones y Conclusiones Reales
              </h3>
              <p class="text-[11px] font-semibold text-slate-500">
                Cada tarjeta resume un hallazgo real sin datos de prueba para toma rápida de decisiones.
              </p>
            </div>
          </div>
          <span class="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-black text-[#26287A]">
            {{ analitica.conclusiones_grupales.length }} tarjeta(s)
          </span>
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <article
            v-for="(conc, idx) in analitica.conclusiones_grupales"
            :key="idx"
            class="flex flex-col justify-between rounded-[1.75rem] border-2 bg-white p-5 text-xs shadow-sm transition hover:shadow-md"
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
                  class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider"
                  :class="
                    conc.tipo === 'critico'
                      ? 'bg-rose-600 text-white'
                      : conc.tipo === 'alerta'
                        ? 'bg-amber-500 text-white'
                        : conc.tipo === 'exito'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#26287A] text-white'
                  "
                >
                  {{
                    conc.tipo === 'critico'
                      ? 'Acción Crítica'
                      : conc.tipo === 'alerta'
                        ? 'Atención Prioritaria'
                        : conc.tipo === 'exito'
                          ? 'Desempeño Óptimo'
                          : 'Estado de Medición'
                  }}
                </span>
                <span class="text-[10px] font-extrabold text-slate-400">#{{ idx + 1 }}</span>
              </div>

              <h4 class="mt-3 text-sm font-black leading-snug text-slate-900">
                {{ conc.titulo }}
              </h4>
              <p class="mt-2 rounded-2xl border border-slate-200/70 bg-white/90 p-3.5 leading-relaxed text-slate-700">
                {{ conc.detalle }}
              </p>
            </div>
          </article>
        </div>
      </div>

      <!-- Fila de 2 Gráficos Principales: (A) Curva SVG de 12 Días y (B) Evaluación Eliminatoria por Componente -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Gráfico A: Rendimiento Grupal a lo largo de los 12 Días del Plan -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">
                Precisión y Tasa de Fallo por los 12 Días del Plan
              </h3>
              <p class="text-xs text-slate-500">
                Barras verdes/azules = % de acierto · Barras rojas = módulo donde casi todos fallan · Línea punteada = Mínimo 85%
              </p>
            </div>
          </div>

          <!-- Lienzo SVG de Barras por los 12 Días -->
          <div class="mt-4 overflow-x-auto">
            <svg viewBox="0 0 620 230" class="h-56 w-full min-w-[520px]">
              <!-- Líneas guía horizontales -->
              <line x1="40" y1="25" x2="600" y2="25" stroke="#e2e8f0" stroke-width="1" />
              <text x="8" y="29" class="fill-slate-400 text-[10px] font-bold">100%</text>

              <!-- Línea Umbral Eliminatorio 85% -->
              <line x1="40" y1="49" x2="600" y2="49" stroke="#e11d48" stroke-width="1.5" stroke-dasharray="5,4" />
              <text x="5" y="53" class="fill-rose-600 text-[10px] font-extrabold">85%</text>

              <line x1="40" y1="105" x2="600" y2="105" stroke="#e2e8f0" stroke-width="1" />
              <text x="12" y="109" class="fill-slate-400 text-[10px] font-bold">50%</text>

              <line x1="40" y1="185" x2="600" y2="185" stroke="#94a3b8" stroke-width="1.5" />
              <text x="16" y="189" class="fill-slate-500 text-[10px] font-bold">0%</text>

              <!-- 12 Barras (Día 1 al Día 12) -->
              <g v-for="(d, i) in analitica.curva_12_dias" :key="d.dia">
                <!-- Fondo gris de la barra -->
                <rect
                  :x="52 + i * 45"
                  y="25"
                  width="28"
                  height="160"
                  rx="5"
                  fill="#f1f5f9"
                />
                <!-- Barra de precisión real -->
                <rect
                  :x="52 + i * 45"
                  :y="185 - (d.precision_porcentaje / 100) * 160"
                  width="28"
                  :height="Math.max(4, (d.precision_porcentaje / 100) * 160)"
                  rx="5"
                  :fill="
                    d.total_respuestas === 0
                      ? '#cbd5e1'
                      : d.es_punto_critico_formador
                        ? '#e11d48'
                        : d.precision_porcentaje >= 85
                          ? '#10b981'
                          : '#26287A'
                  "
                />
                <!-- Porcentaje encima de la barra -->
                <text
                  :x="66 + i * 45"
                  :y="Math.max(18, 180 - (d.precision_porcentaje / 100) * 160)"
                  text-anchor="middle"
                  class="fill-slate-700 text-[9px] font-extrabold"
                >
                  {{ d.total_respuestas > 0 ? `${Math.round(d.precision_porcentaje)}%` : '-' }}
                </text>
                <!-- Etiqueta Día X -->
                <text
                  :x="66 + i * 45"
                  y="202"
                  text-anchor="middle"
                  class="fill-slate-800 text-[10px] font-extrabold"
                >
                  D{{ d.dia }}
                </text>
                <!-- Cantidad de respuestas o alerta -->
                <text
                  :x="66 + i * 45"
                  y="216"
                  text-anchor="middle"
                  class="fill-slate-400 text-[8px] font-semibold"
                >
                  {{ d.total_respuestas }}r
                </text>
              </g>
            </svg>
          </div>

          <!-- Análisis Senior del Gráfico A -->
          <div v-if="analitica.analisis_graficos?.curva_12_dias" class="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-slate-50 p-3.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-1.5 border-b border-indigo-100/80 pb-2">
              <span class="inline-flex items-center gap-1 rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M2 12h5l3 7 4-14 3 7h5"/></svg>
                ANÁLISIS DEL GRÁFICO
              </span>
              <span class="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                Crítico: {{ analitica.analisis_graficos.curva_12_dias.dia_critico_nombre }}
              </span>
            </div>
            <p class="mt-2 text-slate-800 leading-relaxed font-medium">
              {{ analitica.analisis_graficos.curva_12_dias.resumen_ejecutivo }}
            </p>
            <p class="mt-1.5 text-slate-600 leading-relaxed">
              <strong class="text-slate-800">Diagnóstico pedagógico:</strong> {{ analitica.analisis_graficos.curva_12_dias.diagnostico_pedagogico }}
            </p>
            <div class="mt-2.5 flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-white p-2.5 text-[11px] text-slate-800 shadow-2xs">
              <span class="shrink-0 rounded-md bg-[#26287A] px-1.5 py-0.5 font-black text-white">Acción</span>
              <span class="font-semibold">{{ analitica.analisis_graficos.curva_12_dias.accion_recomendada }}</span>
            </div>
          </div>
        </div>

        <!-- Gráfico B: Evaluación Teórico-Práctica Eliminatoria (Promedio Grupo vs. Mínimo Exigido) -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 class="text-sm font-extrabold text-slate-900">
            Componentes Eliminatorios: Grupo vs. Nota Mínima
          </h3>
          <p class="text-xs text-slate-500">
            Comparativa del promedio grupal frente al mínimo eliminatorio de cada componente oficial:
          </p>

          <div class="mt-4 space-y-3.5">
            <div
              v-for="comp in analitica.evaluacion_eliminatoria_grupal"
              :key="comp.codigo"
              class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <div class="flex items-center justify-between font-bold text-slate-900">
                <span>{{ comp.componente }} (Peso {{ comp.peso_porcentaje }}%)</span>
                <span
                  class="rounded-full px-2 py-0.5 text-[11px] font-extrabold"
                  :class="
                    comp.cumple_estandar_grupal
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  "
                >
                  Grupo: {{ comp.nota_promedio_grupo }}% / Mín: {{ comp.nota_minima_exigida }}%
                </span>
              </div>

              <!-- Barra con marcador vertical de nota mínima exigida -->
              <div class="relative mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :class="comp.cumple_estandar_grupal ? 'bg-emerald-600' : 'bg-rose-600'"
                  :style="{ width: `${Math.min(100, comp.nota_promedio_grupo)}%` }"
                ></div>
                <!-- Línea del mínimo exigido (80%, 85% o 90%) -->
                <div
                  class="absolute top-0 bottom-0 w-0.5 bg-slate-950"
                  :style="{ left: `${comp.nota_minima_exigida}%` }"
                  :title="`Mínimo exigido: ${comp.nota_minima_exigida}%`"
                ></div>
              </div>

              <div class="mt-1.5 flex justify-between text-[11px] text-slate-500">
                <span>Días: {{ comp.dias_asociados.join(', ') }}</span>
                <span>
                  Aprobados: {{ comp.personas_aprobadas }}/{{ comp.personas_evaluadas }} ({{ comp.tasa_aprobacion_grupo }}%)
                </span>
              </div>
            </div>
          </div>

          <!-- Análisis Senior del Gráfico B -->
          <div v-if="analitica.analisis_graficos?.componentes_eliminatorios" class="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-slate-50 p-3.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-1.5 border-b border-indigo-100/80 pb-2">
              <span class="inline-flex items-center gap-1 rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                ANÁLISIS DE LA MATRIZ ELIMINATORIA
              </span>
              <span class="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                Brecha: {{ analitica.analisis_graficos.componentes_eliminatorios.brecha_mas_critica }}%
              </span>
            </div>
            <p class="mt-2 text-slate-800 leading-relaxed font-medium">
              {{ analitica.analisis_graficos.componentes_eliminatorios.resumen_ejecutivo }}
            </p>
            <p class="mt-1.5 text-slate-600 leading-relaxed">
              <strong class="text-slate-800">Diagnóstico:</strong> {{ analitica.analisis_graficos.componentes_eliminatorios.diagnostico_cumplimiento }}
            </p>
            <div class="mt-2.5 flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-white p-2.5 text-[11px] text-slate-800 shadow-2xs">
              <span class="shrink-0 rounded-md bg-[#26287A] px-1.5 py-0.5 font-black text-white">Acción</span>
              <span class="font-semibold">{{ analitica.analisis_graficos.componentes_eliminatorios.accion_recomendada }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Fila de 3 Gráficos Secundarios: (C) Scatter Plot Velocidad vs Precisión, (D) Histograma Notas, (E) Modalidades -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Gráfico C: Scatter Plot SVG (Velocidad vs Precisión por Persona) -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <h3 class="text-sm font-extrabold text-slate-900">
            Matriz de Dispersión: Velocidad (s) vs. Precisión (%) por Persona
          </h3>
          <p class="text-xs text-slate-500">
            Cada punto es un practicante. Cuadrante superior izquierdo = Alta precisión y alta agilidad.
          </p>

          <div class="mt-3">
            <svg viewBox="0 0 540 220" class="h-52 w-full">
              <!-- Cuadrantes de fondo -->
              <rect x="45" y="25" width="232" height="80" fill="#ecfdf5" />
              <rect x="277" y="25" width="233" height="80" fill="#f0f9ff" />
              <rect x="45" y="105" width="232" height="80" fill="#fffbeb" />
              <rect x="277" y="105" width="233" height="80" fill="#fff1f2" />

              <!-- Etiquetas de cuadrantes -->
              <text x="55" y="42" class="fill-emerald-700 text-[9px] font-extrabold">TOP TALENT (Preciso + Ágil)</text>
              <text x="287" y="42" class="fill-sky-700 text-[9px] font-extrabold">PRECISO PERO LENTO</text>
              <text x="55" y="176" class="fill-amber-700 text-[9px] font-extrabold">IMPULSIVO (Rápido con Errores)</text>
              <text x="287" y="176" class="fill-rose-700 text-[9px] font-extrabold">RIESGO OPERATIVO (Reforzar)</text>

              <!-- Ejes -->
              <line x1="45" y1="25" x2="45" y2="185" stroke="#64748b" stroke-width="1.5" />
              <line x1="45" y1="185" x2="510" y2="185" stroke="#64748b" stroke-width="1.5" />
              <line x1="45" y1="105" x2="510" y2="105" stroke="#94a3b8" stroke-dasharray="4,4" />
              <line x1="277" y1="25" x2="277" y2="185" stroke="#94a3b8" stroke-dasharray="4,4" />

              <text x="8" y="30" class="fill-slate-500 text-[9px] font-bold">100%</text>
              <text x="12" y="185" class="fill-slate-500 text-[9px] font-bold">0%</text>
              <text x="45" y="202" class="fill-slate-500 text-[9px] font-bold">0s (Rápido)</text>
              <text x="455" y="202" class="fill-slate-500 text-[9px] font-bold">40s (Lento)</text>

              <!-- Puntos de cada practicante -->
              <g v-for="p in puntosScatterPersonas" :key="p.aprendiz_id">
                <circle
                  :cx="p.cx"
                  :cy="p.cy"
                  r="7"
                  :fill="p.precision_porcentaje >= 85 ? '#10b981' : p.precision_porcentaje >= 60 ? '#26287A' : '#e11d48'"
                  stroke="#ffffff"
                  stroke-width="2"
                />
                <text
                  :x="p.cx"
                  :y="p.cy - 10"
                  text-anchor="middle"
                  class="fill-slate-800 text-[9px] font-extrabold"
                >
                  {{ p.nombre_completo.split(' ')[0] }} ({{ p.precision_porcentaje }}%)
                </text>
              </g>
            </svg>
          </div>

          <!-- Análisis Senior del Gráfico C -->
          <div v-if="analitica.analisis_graficos?.dispersion_talento" class="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-slate-50 p-3.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-1.5 border-b border-indigo-100/80 pb-2">
              <span class="inline-flex items-center gap-1 rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">
                <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/></svg>
                ANÁLISIS DE DISPERSIÓN DE TALENTO
              </span>
              <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                {{ analitica.analisis_graficos.dispersion_talento.distribucion_cuadrantes }}
              </span>
            </div>
            <p class="mt-2 text-slate-800 leading-relaxed font-medium">
              {{ analitica.analisis_graficos.dispersion_talento.resumen_ejecutivo }}
            </p>
            <p class="mt-1.5 text-slate-600 leading-relaxed">
              <strong class="text-slate-800">Diagnóstico:</strong> {{ analitica.analisis_graficos.dispersion_talento.diagnostico_talento }}
            </p>
            <div class="mt-2.5 flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-white p-2.5 text-[11px] text-slate-800 shadow-2xs">
              <span class="shrink-0 rounded-md bg-[#26287A] px-1.5 py-0.5 font-black text-white">Acción</span>
              <span class="font-semibold">{{ analitica.analisis_graficos.dispersion_talento.accion_recomendada }}</span>
            </div>
          </div>
        </div>

        <!-- Gráfico D: Histograma de Distribución de la Cohorte + Modalidades Interactivas -->
        <div class="space-y-4 lg:col-span-6">
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="text-sm font-extrabold text-slate-900">
              Distribución de la Cohorte por Rango de Nota Global
            </h3>
            <div class="mt-3 space-y-2.5">
              <div
                v-for="rango in analitica.distribucion_notas_grupo"
                :key="rango.rango"
                class="text-xs"
              >
                <div class="flex justify-between font-bold text-slate-700">
                  <span>{{ rango.rango }}</span>
                  <span>{{ rango.cantidad }} persona(s) ({{ rango.porcentaje_grupo }}%)</span>
                </div>
                <div class="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    class="h-full rounded-full"
                    :class="
                      rango.color === 'emerald'
                        ? 'bg-emerald-600'
                        : rango.color === 'sky'
                          ? 'bg-sky-500'
                          : rango.color === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-rose-600'
                    "
                    :style="{ width: `${Math.max(4, rango.porcentaje_grupo)}%` }"
                  ></div>
                </div>
              </div>
            </div>

            <!-- Análisis Distribución de Notas -->
            <div v-if="analitica.analisis_graficos?.distribucion_notas" class="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5 text-xs">
              <p class="text-slate-800 font-semibold">{{ analitica.analisis_graficos.distribucion_notas.resumen_ejecutivo }}</p>
              <p class="mt-1 text-slate-600 text-[11px]">{{ analitica.analisis_graficos.distribucion_notas.diagnostico_forma }}</p>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="text-sm font-extrabold text-slate-900">
              Precisión por Tipo de Ejercicio Interactivo
            </h3>
            <div class="mt-3 grid gap-2.5 sm:grid-cols-3">
              <div
                v-for="mod in analitica.rendimiento_por_modalidad"
                :key="mod.codigo"
                class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <p class="font-bold text-slate-800">{{ mod.titulo }}</p>
                <p class="mt-1 text-lg font-black text-[#26287A]">
                  {{ mod.precision_porcentaje }}%
                </p>
                <p class="text-[11px] text-slate-500">
                  {{ mod.aciertos }} bien / {{ mod.fallos }} mal · {{ mod.tiempo_promedio_segundos }}s
                </p>
              </div>
            </div>

            <!-- Análisis Modalidades Interactivas -->
            <div v-if="analitica.analisis_graficos?.modalidades_interactivas" class="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5 text-xs">
              <p class="text-slate-800 font-semibold">{{ analitica.analisis_graficos.modalidades_interactivas.resumen_ejecutivo }}</p>
              <p class="mt-1 text-slate-600 text-[11px]">{{ analitica.analisis_graficos.modalidades_interactivas.diagnostico_operativo }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA: ANÁLISIS EXHAUSTIVO POR ÁREA OPERATIVA (BASADO EN MATERIAL SUBIDO)
    ======================================================================== -->
    <div v-else-if="pestanaActiva === 'analisis_areas'" class="space-y-6">
      <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[11px] font-extrabold text-white">
              ANÁLISIS POR ÁREA BASADO EN INFORMACIÓN SUBIDA
            </span>
            <h3 class="mt-2 text-base font-extrabold text-[#26287A]">
              Diagnóstico Operativo de las 12 Áreas Ontime (Cero invención: solo lo que el Formador cargó)
            </h3>
            <p class="mt-1 text-xs text-slate-700">
              Cada área se analiza estrictamente según los documentos, PDFs o textos cargados por el Formador. Si un área no tiene información subida, el sistema lo indica claramente sin suponer datos externos.
            </p>
          </div>
          <span class="rounded-full bg-white px-3.5 py-1 text-xs font-black text-[#26287A] shadow-xs border border-indigo-200">
            {{ areasConMaterialCount }} / {{ analitica.analisis_detallado_por_area?.length || 12 }} áreas con material
          </span>
        </div>
      </div>

      <div class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <div
          v-for="area in analitica.analisis_detallado_por_area"
          :key="area.area_id"
          class="flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition"
          :class="
            area.tiene_material_subido
              ? 'border-indigo-200 bg-white'
              : 'border-slate-200 bg-slate-50/80 opacity-90'
          "
        >
          <div>
            <!-- Encabezado de la tarjeta de área -->
            <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h4 class="text-sm font-black text-slate-900">{{ area.nombre_area }}</h4>
                <p class="text-[11px] text-slate-500 font-semibold">{{ area.descripcion_operacion }}</p>
              </div>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                :class="
                  area.tiene_material_subido
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                "
              >
                {{ area.tiene_material_subido ? `✓ ${area.total_materiales} doc(s)` : 'Sin material' }}
              </span>
            </div>

            <!-- De qué trata el área según el material subido -->
            <div class="mt-3 rounded-xl p-3 text-xs" :class="area.tiene_material_subido ? 'bg-indigo-50/60 text-slate-800' : 'bg-slate-100 text-slate-600'">
              <p class="font-extrabold text-[11px] uppercase tracking-wider" :class="area.tiene_material_subido ? 'text-[#26287A]' : 'text-slate-500'">
                ¿De qué trata según lo subido?
              </p>
              <p class="mt-1 leading-relaxed">
                {{ area.de_que_trata_area }}
              </p>
            </div>

            <!-- Lista de documentos subidos si existen -->
            <div v-if="area.temas_subidos.length > 0" class="mt-3 space-y-1.5">
              <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Documentos oficiales en el sistema:</p>
              <div
                v-for="doc in area.temas_subidos"
                :key="doc.id"
                class="rounded-lg border border-slate-200 bg-white p-2 text-[11px]"
              >
                <div class="flex items-center justify-between font-bold text-slate-800">
                  <span class="truncate">{{ doc.titulo_documento }}</span>
                  <span class="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] text-[#26287A]">Día {{ doc.dia_organigrama }}</span>
                </div>
                <p class="text-[10px] text-indigo-700 font-semibold">Tema: {{ doc.tema_especifico }}</p>
              </div>
            </div>

            <!-- Rendimiento de la cohorte en esta área -->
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
                <span v-if="area.rendimiento_cohorte.total_respuestas > 0">· {{ area.rendimiento_cohorte.tiempo_promedio_segundos }}s prom.</span>
              </p>
            </div>
          </div>

          <!-- Diagnóstico de área -->
          <div class="mt-3.5 border-t border-slate-100 pt-3 text-[11px]">
            <p class="text-slate-700 leading-relaxed">
              <strong>Diagnóstico:</strong> {{ area.diagnostico_area }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA 2: PUNTOS A MEJORAR PARA EL FORMADOR (FALENCIAS COMPARTIDAS)
    ======================================================================== -->
    <div v-else-if="pestanaActiva === 'falencias_formador'" class="space-y-4">
      <div class="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm">
        <span class="rounded-full bg-rose-600 px-3 py-0.5 text-[11px] font-extrabold text-white">
          DIAGNÓSTICO PEDAGÓGICO PARA EL FORMADOR
        </span>
        <h3 class="mt-2 text-base font-extrabold text-rose-950">
          ¿En qué temas están fallando muchas o casi todas las personas y qué debe explicar mejor el Formador?
        </h3>
        <p class="mt-1 text-xs text-rose-900">
          Cuando una misma competencia presenta una alta proporción de personas con error, la conclusión estadística es que el punto debe reforzarse desde la enseñanza del Formador.
        </p>

        <div v-if="analitica.falencias_sistemicas_formador.length > 0" class="mt-4 grid gap-4 md:grid-cols-2">
          <article
            v-for="(fal, idx) in analitica.falencias_sistemicas_formador"
            :key="idx"
            class="flex flex-col justify-between rounded-[1.85rem] border-2 bg-white p-5 text-xs shadow-sm transition hover:shadow-md"
            :class="
              fal.porcentaje_personas_afectadas >= 60
                ? 'border-rose-400'
                : 'border-amber-300'
            "
          >
            <div>
              <!-- Cabecera de la Tarjeta de Recomendación -->
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <span
                  class="rounded-full px-3 py-1 text-[10px] font-black uppercase"
                  :class="
                    fal.porcentaje_personas_afectadas >= 60
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-100 text-amber-900'
                  "
                >
                  {{ fal.severidad }}
                </span>
                <span class="rounded-full bg-rose-50 px-3 py-1 font-mono text-[11px] font-black text-rose-700">
                  {{ fal.porcentaje_personas_afectadas }}% afectados · {{ fal.tasa_fallo_porcentaje }}% error
                </span>
              </div>

              <!-- Contexto Exacto -->
              <div class="mt-3 flex flex-wrap items-center gap-1.5">
                <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">
                  Día {{ fal.dia_organigrama }}
                </span>
                <span class="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#26287A]">
                  {{ fal.nombre_area }}
                </span>
                <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                  {{ fal.total_fallos }}/{{ fal.total_intentos }} fallos
                </span>
              </div>

              <h4 class="mt-2.5 text-sm font-black text-slate-900">
                {{ fal.habilidad_evaluada }}
              </h4>
              <p class="text-[11px] font-semibold text-slate-500">
                Módulo: {{ fal.modulo_dia }}
              </p>

              <!-- Caja de Recomendación Destacada -->
              <div class="mt-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 leading-relaxed text-rose-950">
                <p class="text-[10px] font-black uppercase tracking-wider text-rose-700">
                  Recomendación para el Formador
                </p>
                <p class="mt-1 font-semibold">{{ fal.accion_pedagogica_formador }}</p>
              </div>
            </div>

            <div class="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
              <strong class="text-slate-800">Evidencia a lograr:</strong> {{ fal.evidencia_a_reforzar }}
            </div>
          </article>
        </div>

        <div v-else class="mt-4 rounded-xl border border-emerald-200 bg-white p-5 text-xs text-emerald-900">
          ✓ Actualmente no se detectan falencias colectivas críticas en los quices respondidos. A medida que los practicantes presenten evaluaciones y si varios fallan en un mismo tema, aparecerá aquí automáticamente el punto exacto que el Formador debe re-explicar.
        </div>
      </div>

      <!-- Días del Plan Estructural de 12 Días que aún requieren que el Formador suba material para la IA -->
      <div v-if="analitica.dias_sin_material_ia.length > 0" class="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
        <h4 class="text-sm font-extrabold text-slate-900">
          Cobertura de Material IA en la Estructura de 12 Días ({{ 12 - analitica.dias_sin_material_ia.length }}/12 días con material cargado)
        </h4>
        <p class="mt-1 text-xs text-slate-500">
          Recuerda que el Plan de 12 Días es la estructura de la aplicación. Para que la IA genere quices de cada día, sube tus documentos, PDFs o imágenes en los siguientes días pendientes:
        </p>
        <div class="mt-3 grid gap-2 sm:grid-cols-3">
          <div
            v-for="pend in analitica.dias_sin_material_ia"
            :key="pend.dia"
            class="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs"
          >
            <p class="font-extrabold text-amber-950">Día {{ pend.dia }}: {{ pend.modulo }}</p>
            <p class="mt-0.5 text-[11px] text-amber-800">Pendiente subir material en "Contenido &amp; IA Ollama".</p>
          </div>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA 3: TABLA ANALÍTICA DE LOS 12 DÍAS Y BRECHA DE COORDINADORES
    ======================================================================== -->
    <div v-else-if="pestanaActiva === 'curva_12_dias'" class="space-y-6">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold text-slate-900">
          Desempeño Estadístico por cada Día del Plan de Formación (12 Días)
        </h3>
        <div class="mt-3 overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#26287A] text-white">
              <tr>
                <th class="px-3 py-2.5 font-extrabold">Día</th>
                <th class="px-3 py-2.5 font-extrabold">Módulo Estructural</th>
                <th class="px-3 py-2.5 font-extrabold">Docs IA</th>
                <th class="px-3 py-2.5 font-extrabold">Respuestas</th>
                <th class="px-3 py-2.5 font-extrabold">Precisión</th>
                <th class="px-3 py-2.5 font-extrabold">% Personas con Falencia</th>
                <th class="px-3 py-2.5 font-extrabold">Diagnóstico para el Formador</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              <tr
                v-for="d in analitica.curva_12_dias"
                :key="d.dia"
                :class="d.es_punto_critico_formador ? 'bg-rose-50/70' : ''"
              >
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
                  <span
                    v-if="d.es_punto_critico_formador"
                    class="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                  >
                    Re-explicar módulo en clase
                  </span>
                  <span
                    v-else-if="d.total_respuestas > 0"
                    class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900"
                  >
                    ✓ Asimilación adecuada
                  </span>
                  <span v-else class="text-slate-400">Pendiente evaluar</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA 4: CONCLUSIONES EJECUTIVAS INDIVIDUALES POR PERSONA
    ======================================================================== -->
    <div v-else-if="pestanaActiva === 'conclusiones_individuales'" class="space-y-4">
      <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 class="text-sm font-black uppercase tracking-wider text-slate-900">
              Tarjetas de Medición Individual ({{ analitica.conclusiones_individuales.length }} personas)
            </h3>
            <p class="text-[11px] font-semibold text-slate-500">
              Evaluación individual realista basada exclusivamente en respuestas reales registradas por cada persona.
            </p>
          </div>
          <span class="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black text-emerald-800">
            {{ analitica.kpis_estadisticos.aprendices_evaluados ?? 0 }} evaluado(s) con datos reales
          </span>
        </div>

        <div class="mt-4 grid gap-4 lg:grid-cols-2">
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

              <!-- Mini-KPIs Individuales -->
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
                  <p class="text-[10px] text-slate-400">{{ ind.aciertos }}✓ · {{ ind.fallos }}✕</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-2.5 text-center">
                  <p class="text-[10px] font-bold text-slate-400">Avance</p>
                  <p class="text-sm font-black text-slate-800">{{ ind.dias_completados }}/12 d</p>
                  <p class="text-[10px] text-slate-400">{{ ind.tiempo_promedio_segundos }}s prom.</p>
                </div>
              </div>

              <!-- Tarjeta de Recomendación Personalizada -->
              <div class="mt-3 rounded-2xl border border-indigo-100 bg-white p-3.5 leading-relaxed text-slate-800">
                <p class="text-[10px] font-black uppercase tracking-wider text-[#26287A]">
                  Diagnóstico y Recomendación Individual
                </p>
                <p class="mt-1">{{ ind.conclusion_ejecutiva_individual }}</p>
              </div>
            </div>

            <div v-if="ind.componentes_pendientes && ind.componentes_pendientes.length > 0 && ind.total_respuestas > 0" class="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5">
              <span class="text-[10px] font-black uppercase text-rose-700">Reforzar:</span>
              <span
                v-for="comp in ind.componentes_pendientes"
                :key="comp"
                class="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800 border border-rose-200"
              >
                {{ comp }}
              </span>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>
