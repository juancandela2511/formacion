<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/escenas_scroll/EscenaScrollSupervisor.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el **Tablero Analítico de Métricas y Supervisión** (sin inclinación,
  totalmente frontal y nítido) controlado por scroll para el rol **Velador /
  Supervisor (`jcandela@ontime.es`)**:
  - A medida que hace scroll, se elevan las barras de rendimiento por operación
    (Facturación, Siniestros, ATC Padua, Acotral, Coca-Cola, Top & Premium),
    se traza la curva de preparación del personal, el anillo de tasa de
    aprobación y los indicadores de aciertos vs. fallos.

¿Con qué otros archivos se conecta?
  - Es montado por: `frontend/src/componentes/PortadaCuadernoScroll.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed } from 'vue'`) importa las
// propiedades calculadas reactivas de Vue 3.
import { computed } from 'vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos el progreso suavizado del scroll (0 a 1) y el nombre del Supervisor.
const propiedades = defineProps<{
  progreso: number
  nombreUsuario: string
}>()

const barrasMetricasAreas = [
  { area: 'Coca-Cola', meta: 92, color: 'bg-sky-400' },
  { area: 'Acotral', meta: 88, color: 'bg-cyan-400' },
  { area: 'Siniestros', meta: 84, color: 'bg-emerald-400' },
  { area: 'Facturación', meta: 95, color: 'bg-indigo-400' },
  { area: 'ATC Padua', meta: 90, color: 'bg-amber-400' },
  { area: 'Top / Premium', meta: 96, color: 'bg-teal-300' },
]

// [BLOQUE 3 - LÓGICA Y FUNCIONES (PROGRESIÓN DE MÉTRICAS CON EL SCROLL)]:
// Aquí calculamos el llenado progresivo de las barras, líneas y anillo circular de KPIs.
const avance = computed(() => Math.min(1, Math.max(0, propiedades.progreso)))
const circunferenciaAnillo = 2 * Math.PI * 38
const trazoAnilloAprobacion = computed(
  () => circunferenciaAnillo - avance.value * 0.94 * circunferenciaAnillo,
)
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el monitor frontal de métricas del Supervisor con gráficos animados por scroll. -->
<template>
  <div class="relative flex h-[430px] items-center justify-center">
    <div
      class="relative flex h-[405px] w-full max-w-[560px] flex-col justify-between rounded-3xl border-2 border-cyan-300/45 bg-[#0b1736]/95 p-5 shadow-[0_28px_65px_rgba(0,0,0,0.65)]"
    >
      <!-- Cabecera de Métricas del Supervisor -->
      <div class="flex items-center justify-between border-b border-white/15 pb-2.5">
        <div class="flex items-center gap-2.5">
          <div class="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-400/20 text-cyan-200">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
          </div>
          <div>
            <p class="text-xs font-black uppercase tracking-wider text-cyan-300">
              Centro Analítico de Métricas &amp; Rendimiento
            </p>
            <p class="text-[11px] text-sky-100">Supervisor: {{ nombreUsuario }}</p>
          </div>
        </div>
        <span class="rounded-full border border-cyan-300/30 bg-cyan-400/20 px-3 py-1 font-mono text-[11px] font-extrabold text-cyan-200">
          Métricas: {{ Math.round(avance * 100) }}%
        </span>
      </div>

      <!-- Fila de 3 KPIs Superiores que incrementan su valor con el scroll -->
      <div class="grid grid-cols-3 gap-2.5 pt-2">
        <div class="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2.5">
          <p class="text-[10px] font-bold uppercase text-emerald-300">Tasa Aciertos</p>
          <p class="mt-0.5 font-mono text-xl font-black text-white">
            {{ Math.round(avance * 94) }}%
          </p>
          <p class="text-[10px] text-emerald-200">Respuestas BIEN</p>
        </div>

        <div class="rounded-xl border border-sky-400/30 bg-sky-500/10 p-2.5">
          <p class="text-[10px] font-bold uppercase text-sky-300">Preparación</p>
          <p class="mt-0.5 font-mono text-xl font-black text-white">
            {{ Math.round(avance * 485) }} <span class="text-xs font-normal text-sky-200">/ 500 pts</span>
          </p>
          <p class="text-[10px] text-sky-200">Meta de Aprobación</p>
        </div>

        <div class="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5">
          <p class="text-[10px] font-bold uppercase text-amber-300">Velocidad SLA</p>
          <p class="mt-0.5 font-mono text-xl font-black text-white">
            {{ (14.5 - avance * 6.3).toFixed(1) }} s
          </p>
          <p class="text-[10px] text-amber-200">Promedio por pregunta</p>
        </div>
      </div>

      <!-- Cuerpo Central: Gráfico de Barras por Área + Anillo de Calidad y Curva SVG -->
      <div class="my-auto grid grid-cols-12 items-center gap-4 py-2">
        <!-- Gráfico de Barras Horizontales por Operación (7 cols) -->
        <div class="col-span-7 space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3">
          <div class="flex items-center justify-between text-[10px] font-extrabold uppercase text-cyan-200">
            <span>Dominio por Área Operativa</span>
            <span>% Preparación</span>
          </div>

          <div v-for="item in barrasMetricasAreas" :key="item.area" class="space-y-0.5">
            <div class="flex justify-between text-[10px] font-semibold text-white">
              <span>{{ item.area }}</span>
              <span class="font-mono text-cyan-300">{{ Math.round(item.meta * avance) }}%</span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                class="h-full rounded-full transition-all duration-75"
                :class="item.color"
                :style="{ width: `${(item.meta * avance).toFixed(1)}%` }"
              ></div>
            </div>
          </div>
        </div>

        <!-- Anillo de Aprobación + Curva de Evolución de Métricas (5 cols) -->
        <div class="col-span-5 flex flex-col items-center justify-between space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-3">
          <!-- Medidor Circular (Donut Chart) -->
          <div class="relative flex h-24 w-24 items-center justify-center">
            <svg class="h-full w-full -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="38" stroke="rgba(255,255,255,0.12)" stroke-width="8" fill="none" />
              <circle
                cx="48"
                cy="48"
                r="38"
                stroke="#22D3EE"
                stroke-width="8"
                stroke-linecap="round"
                fill="none"
                :stroke-dasharray="circunferenciaAnillo"
                :stroke-dashoffset="trazoAnilloAprobacion"
              />
            </svg>
            <div class="absolute text-center">
              <p class="font-mono text-sm font-black text-white">{{ Math.round(avance * 94) }}%</p>
              <p class="text-[8px] font-bold uppercase text-cyan-300">Calidad QA</p>
            </div>
          </div>

          <!-- Mini Gráfico de Tendencia Ascendente -->
          <div class="w-full">
            <p class="text-center text-[9px] font-bold uppercase text-sky-200">
              Curva de Evolución Semanal
            </p>
            <svg viewBox="0 0 160 42" class="mt-1 h-10 w-full overflow-visible" fill="none">
              <path
                d="M6 36 L38 28 L72 30 L106 16 L152 6"
                stroke="#34D399"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-dasharray="190"
                :stroke-dashoffset="190 - avance * 190"
              />
              <circle cx="152" cy="6" r="4" fill="#34D399" :opacity="avance" />
            </svg>
          </div>
        </div>
      </div>

      <!-- Pie del Tablero de Métricas -->
      <div class="flex items-center justify-between border-t border-white/15 pt-2 text-[11px] text-cyan-200">
        <span>Vista Principal: <strong class="text-emerald-300">Métricas Generales &amp; Profundización a Fondo</strong></span>
        <span class="font-mono">Contigo Call Center</span>
      </div>
    </div>
  </div>
</template>
