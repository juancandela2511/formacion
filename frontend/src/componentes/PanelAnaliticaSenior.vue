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
}>()

type PestanaAnalitica =
  | 'resumen_graficos'
  | 'falencias_formador'
  | 'curva_12_dias'
  | 'conclusiones_individuales'

const pestanaActiva = ref<PestanaAnalitica>('resumen_graficos')

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CÁLCULOS VECTORIALES SVG PARA GRÁFICOS)]:
// Aquí calculamos coordenadas SVG para el Scatter Plot (Velocidad vs Precisión) y barras.
const puntosScatterPersonas = computed(() => {
  const lista = propiedades.analitica?.conclusiones_individuales || []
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

const falenciasMasivasCount = computed(
  () =>
    (propiedades.analitica?.falencias_sistemicas_formador || []).filter(
      (f) => f.porcentaje_personas_afectadas >= 50 || f.tasa_fallo_porcentaje >= 45,
    ).length,
)
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos todos los gráficos SVG, KPIs estadísticos, alertas pedagógicas para el Formador y conclusiones. -->
<template>
  <section v-if="analitica" class="space-y-6">
    <!-- Encabezado Senior Data Analytics + Navegación de Sub-Vistas Analíticas -->
    <div class="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#131547] via-[#26287A] to-[#1e3a8a] p-5 text-white shadow-md">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-extrabold tracking-wide text-sky-200">
            📊 SENIOR DATA ANALYTICS · PLAN ESTRUCTURAL 12 DÍAS &amp; MATRIZ ELIMINATORIA
          </span>
          <h2 class="mt-1.5 text-lg font-black tracking-tight sm:text-xl">
            Inteligencia de Datos Grupal, Individual y Diagnóstico Pedagógico del Formador
          </h2>
          <p class="mt-0.5 text-xs text-sky-100/90">
            Estadística descriptiva, dispersión intercuartílica, curva de los 12 módulos, cuadrantes de talento y detección de falencias colectivas.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            @click="pestanaActiva = 'resumen_graficos'"
            class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition"
            :class="
              pestanaActiva === 'resumen_graficos'
                ? 'bg-white text-[#26287A] shadow'
                : 'bg-white/10 text-white hover:bg-white/20'
            "
          >
            📈 1. Gráficos &amp; Conclusiones Grupales
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'falencias_formador'"
            class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition"
            :class="
              pestanaActiva === 'falencias_formador'
                ? 'bg-rose-500 text-white shadow'
                : 'bg-white/10 text-white hover:bg-white/20'
            "
          >
            🎯 2. Puntos a Mejorar del Formador ({{ analitica.falencias_sistemicas_formador.length }})
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'curva_12_dias'"
            class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition"
            :class="
              pestanaActiva === 'curva_12_dias'
                ? 'bg-white text-[#26287A] shadow'
                : 'bg-white/10 text-white hover:bg-white/20'
            "
          >
            🗓️ 3. Estructura 12 Días &amp; Eliminatoria
          </button>
          <button
            type="button"
            @click="pestanaActiva = 'conclusiones_individuales'"
            class="rounded-xl px-3.5 py-2 text-xs font-extrabold transition"
            :class="
              pestanaActiva === 'conclusiones_individuales'
                ? 'bg-white text-[#26287A] shadow'
                : 'bg-white/10 text-white hover:bg-white/20'
            "
          >
            👤 4. Conclusiones Individuales ({{ analitica.conclusiones_individuales.length }})
          </button>
        </div>
      </div>

      <!-- Tarjetas KPI Estadísticas (Media, Mediana, IQR, Desviación Estándar, Acierto Global, Falencias) -->
      <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Media Nota Global</p>
          <p class="mt-0.5 text-xl font-black text-white">
            {{ analitica.kpis_estadisticos.media_nota_global }} <span class="text-xs font-normal text-sky-200">/ 100</span>
          </p>
          <p class="text-[10px] text-sky-200/80">Meta eliminatoria: ≥85</p>
        </div>

        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Mediana (P50) &amp; IQR</p>
          <p class="mt-0.5 text-xl font-black text-emerald-300">
            {{ analitica.kpis_estadisticos.mediana_nota_global }}%
          </p>
          <p class="text-[10px] text-sky-200/80">
            P25: {{ analitica.kpis_estadisticos.p25_nota_global }}% · P75: {{ analitica.kpis_estadisticos.p75_nota_global }}%
          </p>
        </div>

        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Desviación Estándar (σ)</p>
          <p class="mt-0.5 text-xl font-black text-amber-300">
            ±{{ analitica.kpis_estadisticos.desviacion_estandar_nota }}
          </p>
          <p class="text-[10px] text-sky-200/80">
            {{ analitica.kpis_estadisticos.desviacion_estandar_nota > 15 ? 'Alta dispersión en grupo' : 'Grupo homogéneo' }}
          </p>
        </div>

        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Precisión Reactivos</p>
          <p class="mt-0.5 text-xl font-black text-white">
            {{ analitica.kpis_estadisticos.tasa_acierto_global }}%
          </p>
          <p class="text-[10px] text-sky-200/80">
            ✓ {{ analitica.kpis_estadisticos.total_aciertos }} bien · ✕ {{ analitica.kpis_estadisticos.total_fallos }} mal
          </p>
        </div>

        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Falencias Colectivas</p>
          <p class="mt-0.5 text-xl font-black" :class="falenciasMasivasCount > 0 ? 'text-rose-300' : 'text-emerald-300'">
            {{ falenciasMasivasCount }} temas
          </p>
          <p class="text-[10px] text-sky-200/80">Donde falla la mayoría</p>
        </div>

        <div class="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
          <p class="text-[11px] font-semibold text-sky-200">Proctoring Cámara</p>
          <p class="mt-0.5 text-xl font-black" :class="analitica.kpis_estadisticos.total_alertas_camara > 0 ? 'text-rose-300' : 'text-emerald-300'">
            {{ analitica.kpis_estadisticos.total_alertas_camara }} alertas
          </p>
          <p class="text-[10px] text-sky-200/80">Bloqueos por ≥2 rostros</p>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         PESTAÑA 1: GRÁFICOS SENIOR DATA & CONCLUSIONES GRUPALES
    ======================================================================== -->
    <div v-if="pestanaActiva === 'resumen_graficos'" class="space-y-6">
      <!-- Conclusiones Ejecutivas Grupales (Insights Accionables) -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-900">
          🧠 Conclusiones Ejecutivas Grupales (Senior Data Insights)
        </h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <div
            v-for="(conc, idx) in analitica.conclusiones_grupales"
            :key="idx"
            class="rounded-xl border p-3.5 text-xs"
            :class="
              conc.tipo === 'critico'
                ? 'border-rose-300 bg-rose-50 text-rose-950'
                : conc.tipo === 'alerta'
                  ? 'border-amber-300 bg-amber-50 text-amber-950'
                  : conc.tipo === 'exito'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-indigo-200 bg-indigo-50/70 text-slate-800'
            "
          >
            <p class="font-extrabold">{{ conc.titulo }}</p>
            <p class="mt-1 leading-relaxed opacity-90">{{ conc.detalle }}</p>
          </div>
        </div>
      </div>

      <!-- Fila de 2 Gráficos Principales: (A) Curva SVG de 12 Días y (B) Evaluación Eliminatoria por Componente -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Gráfico A: Rendimiento Grupal a lo largo de los 12 Días del Plan -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">
                📊 Gráfico de Precisión y Tasa de Fallo por los 12 Días del Plan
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
        </div>

        <!-- Gráfico B: Evaluación Teórico-Práctica Eliminatoria (Promedio Grupo vs. Mínimo Exigido) -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 class="text-sm font-extrabold text-slate-900">
            🎯 Componentes Eliminatorios: Grupo vs. Nota Mínima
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
        </div>
      </div>

      <!-- Fila de 3 Gráficos Secundarios: (C) Scatter Plot Velocidad vs Precisión, (D) Histograma Notas, (E) Modalidades -->
      <div class="grid gap-6 lg:grid-cols-12">
        <!-- Gráfico C: Scatter Plot SVG (Velocidad vs Precisión por Persona) -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-6">
          <h3 class="text-sm font-extrabold text-slate-900">
            ⚡ Matriz de Dispersión: Velocidad (s) vs. Precisión (%) por Persona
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
        </div>

        <!-- Gráfico D: Histograma de Distribución de la Cohorte + Modalidades Interactivas -->
        <div class="space-y-4 lg:col-span-6">
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="text-sm font-extrabold text-slate-900">
              📊 Distribución de la Cohorte por Rango de Nota Global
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
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="text-sm font-extrabold text-slate-900">
              🧩 Precisión por Tipo de Ejercicio Interactivo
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

        <div v-if="analitica.falencias_sistemicas_formador.length > 0" class="mt-4 space-y-3">
          <div
            v-for="(fal, idx) in analitica.falencias_sistemicas_formador"
            :key="idx"
            class="rounded-2xl border bg-white p-4 text-xs shadow-sm"
            :class="
              fal.porcentaje_personas_afectadas >= 60
                ? 'border-rose-400'
                : 'border-amber-300'
            "
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                  :class="
                    fal.porcentaje_personas_afectadas >= 60
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-100 text-amber-900'
                  "
                >
                  {{ fal.severidad }} · {{ fal.porcentaje_personas_afectadas }}% DE LAS PERSONAS FALLAN AQUÍ
                </span>
                <span class="rounded-lg bg-indigo-100 px-2.5 py-0.5 font-extrabold text-[#26287A]">
                  Día {{ fal.dia_organigrama }} — {{ fal.modulo_dia }}
                </span>
                <span class="font-extrabold text-slate-900">
                  Área: {{ fal.nombre_area }} · Habilidad: «{{ fal.habilidad_evaluada }}»
                </span>
              </div>
              <span class="font-mono text-xs font-extrabold text-rose-700">
                {{ fal.total_fallos }} fallos en {{ fal.total_intentos }} intentos ({{ fal.tasa_fallo_porcentaje }}%)
              </span>
            </div>

            <p class="mt-2.5 rounded-xl bg-rose-50 p-3 font-semibold leading-relaxed text-rose-950">
              🎯 <strong>Acción recomendada al Formador:</strong> {{ fal.accion_pedagogica_formador }}
            </p>
            <p class="mt-1.5 text-[11px] text-slate-600">
              <strong>Evidencia práctica del Plan de 12 Días a asegurar:</strong> {{ fal.evidencia_a_reforzar }}
            </p>
          </div>
        </div>

        <div v-else class="mt-4 rounded-xl border border-emerald-200 bg-white p-5 text-xs text-emerald-900">
          ✓ Actualmente no se detectan falencias colectivas críticas en los quices respondidos. A medida que los practicantes presenten evaluaciones y si varios fallan en un mismo tema, aparecerá aquí automáticamente el punto exacto que el Formador debe re-explicar.
        </div>
      </div>

      <!-- Días del Plan Estructural de 12 Días que aún requieren que el Formador suba material para la IA -->
      <div v-if="analitica.dias_sin_material_ia.length > 0" class="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
        <h4 class="text-sm font-extrabold text-slate-900">
          📂 Cobertura de Material IA en la Estructura de 12 Días ({{ 12 - analitica.dias_sin_material_ia.length }}/12 días con material cargado)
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
          🗓️ Desempeño Estadístico por cada Día del Plan de Formación (12 Días)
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
                    ⚠️ Re-explicar módulo en clase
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
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold text-slate-900">
          👤 Conclusiones Individuales Senior Data ({{ analitica.conclusiones_individuales.length }} practicantes)
        </h3>
        <div class="mt-4 space-y-3">
          <div
            v-for="ind in analitica.conclusiones_individuales"
            :key="ind.aprendiz_id"
            class="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm font-extrabold text-slate-900">{{ ind.nombre_completo }}</span>
                <span class="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                  {{ ind.cedula }}
                </span>
                <span
                  class="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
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

              <div class="flex flex-wrap items-center gap-2 font-bold">
                <span class="rounded-lg bg-indigo-100 px-2.5 py-1 text-[#26287A]">
                  Nota Global: {{ ind.nota_global_eliminatoria }}/100
                </span>
                <span class="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-900">
                  Precisión: {{ ind.precision_porcentaje }}% ({{ ind.aciertos }}✓ / {{ ind.fallos }}✕)
                </span>
                <span class="rounded-lg bg-slate-200 px-2.5 py-1 text-slate-800">
                  {{ ind.dias_completados }}/12 días · {{ ind.tiempo_promedio_segundos }}s
                </span>
              </div>
            </div>

            <p class="mt-2.5 rounded-xl border border-slate-200 bg-white p-3 leading-relaxed text-slate-800">
              <strong>Conclusión Analítica Individual:</strong> {{ ind.conclusion_ejecutiva_individual }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
