<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/escenas_scroll/EscenaScrollCoordinador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la animación controlada por scroll del rol **Coordinador** inspirada
  en la ilustración de liderazgo de equipos:
  - Una escalera ascendente con flechas de crecimiento sobre el fondo **Azul
    Real / Cobalto Estratégico (`#122B6B`)**.
  - A medida que el Coordinador hace scroll, **el líder con la bandera y su
    equipo de profesionales caminan paso a paso subiendo los escalones**,
    dándose la mano para impulsar al equipo hasta llegar a la **Meta Operativa**
    en la cima, donde plantan la bandera de éxito.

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
// Aquí recibimos el progreso suavizado del scroll (0 a 1), el nombre del coordinador y sus áreas.
const propiedades = defineProps<{
  progreso: number
  nombreUsuario: string
  areasAsignadas: string[]
}>()

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CINEMÁTICA DE CAMINATA Y ASCENSO A LA META)]:
// Aquí calculamos el desplazamiento diagonal sobre la escalera (de abajo-derecha
// hacia arriba-izquierda) y la oscilación de las piernas/brazos al caminar.
const avance = computed(() => Math.min(1, Math.max(0, propiedades.progreso)))

// Desplazamiento del grupo subiendo la escalera hacia la cima (Meta)
const desplazamientoGrupoX = computed(() => (1 - avance.value) * 145)
const desplazamientoGrupoY = computed(() => (1 - avance.value) * 98)

// Ciclo sinusoidal de caminata para mover piernas y brazos mientras hacen scroll
const anguloPasoGrados = computed(() => {
  if (avance.value >= 0.98 || avance.value <= 0.01) return 0
  return Math.sin(avance.value * Math.PI * 16) * 24
})

const llegoALaMeta = computed(() => avance.value >= 0.9)
const etiquetaAreas = computed(() =>
  propiedades.areasAsignadas.length
    ? propiedades.areasAsignadas.join(' · ')
    : 'Operaciones Ontime',
)
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos en pantalla la escalera ascendente, el líder con bandera y el equipo caminando a la meta. -->
<template>
  <div class="relative flex h-[430px] items-center justify-center">
    <div
      class="relative flex h-[405px] w-full max-w-[550px] flex-col justify-between overflow-hidden rounded-3xl border-2 border-blue-300/45 bg-gradient-to-b from-[#1e40af] via-[#17327d] to-[#0f2357] p-5 shadow-[0_30px_70px_rgba(0,0,0,0.6)]"
    >
      <!-- Cabecera de Liderazgo y Meta -->
      <div class="relative z-20 flex items-center justify-between border-b border-white/15 pb-2.5">
        <div>
          <p class="text-xs font-black uppercase tracking-wider text-amber-300">
            👑 Liderando Equipos Hacia la Meta — {{ nombreUsuario }}
          </p>
          <p class="text-[11px] font-semibold text-sky-200">Áreas: {{ etiquetaAreas }}</p>
        </div>
        <span
          class="rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors"
          :class="llegoALaMeta ? 'bg-emerald-400 text-slate-950 shadow-lg' : 'bg-white/15 text-sky-200'"
        >
          {{ llegoALaMeta ? '🏆 ¡META ALCANZADA!' : `Ascenso: ${Math.round(avance * 100)}%` }}
        </span>
      </div>

      <!-- Escenario SVG: Escalera a la Cima + Flechas de Crecimiento + Equipo Caminando -->
      <div class="relative my-auto h-[290px] w-full">
        <svg viewBox="0 0 500 270" class="h-full w-full overflow-visible" fill="none">
          <!-- Nubes estilizadas y flechas diagonales de crecimiento al fondo -->
          <path d="M350 55 H440 C448 55 448 42 435 42 C430 32 412 32 406 42 C398 37 385 40 382 48 H350 Z" fill="rgba(255,255,255,0.14)" />
          <path d="M55 48 H135 C140 48 140 38 130 38 C126 30 112 30 106 38 H55 Z" fill="rgba(255,255,255,0.12)" />

          <!-- Flechas diagonales ascendentes (se alargan con el scroll) -->
          <g :opacity="0.25 + avance * 0.65">
            <path d="M380 225 L250 110" stroke="rgba(186,230,253,0.45)" stroke-width="10" stroke-linecap="round" />
            <polygon points="238,100 264,104 248,124" fill="rgba(186,230,253,0.55)" />
            <path d="M445 170 L355 90" stroke="rgba(186,230,253,0.35)" stroke-width="7" stroke-linecap="round" />
            <polygon points="346,82 367,85 354,101" fill="rgba(186,230,253,0.45)" />
          </g>

          <!-- ESCALERA CORPORATIVA HACIA LA META (Sube de derecha a izquierda como en la imagen) -->
          <path
            d="M0 105 H115 V125 H155 V145 H195 V165 H235 V185 H275 V205 H315 V225 H355 V245 H395 V270 H0 Z"
            fill="#0d173b"
            stroke="#38bdf8"
            stroke-width="1.5"
          />
          <!-- Flecha interior en la base de la escalera -->
          <path d="M180 245 L95 168" stroke="rgba(96,165,250,0.28)" stroke-width="14" stroke-linecap="round" />
          <polygon points="82,155 112,161 92,184" fill="rgba(96,165,250,0.32)" />

          <!-- HITO DE LA META EN LA CIMA (Arriba a la izquierda de la escalera) -->
          <g transform="translate(32, 36)">
            <circle cx="24" cy="40" r="22" :fill="llegoALaMeta ? 'rgba(52,211,153,0.35)' : 'rgba(251,191,36,0.18)'" />
            <rect x="6" y="48" width="44" height="18" rx="6" :fill="llegoALaMeta ? '#10b981' : '#f59e0b'" />
            <text x="28" y="60" text-anchor="middle" fill="#0f172a" font-size="9" font-weight="900">META</text>
          </g>

          <!-- ===============================================================
               GRUPO EN MOVIMIENTO: LÍDER CON BANDERA + EQUIPO DÁNDOSE LA MANO
               Caminan y suben los escalones a medida que haces scroll
          ================================================================ -->
          <g :transform="`translate(${desplazamientoGrupoX}, ${desplazamientoGrupoY})`">
            <!-- 1. LÍDER ADELANTE (Sostiene el asta con la bandera roja/ámbar y da la mano al segundo) -->
            <g transform="translate(105, 58)">
              <!-- Asta y bandera de liderazgo -->
              <line x1="-28" y1="22" x2="36" y2="-28" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round" />
              <path d="M36 -28 C50 -32, 56 -20, 70 -24 L64 -8 C50 -4, 44 -16, 30 -12 Z" fill="#ef4444" />
              <!-- Cabeza -->
              <circle cx="0" cy="0" r="7.5" fill="#fde68a" />
              <path d="M-7 -3 C-7 -9, 6 -9, 7 -2 Z" fill="#0f172a" />
              <!-- Torso con traje azul y corbata roja -->
              <path d="M-7 9 H7 L9 34 H-8 Z" fill="#1e293b" />
              <path d="M-2 9 H2 L3 29 H-2 Z" fill="#ffffff" />
              <path d="M0 11 L3 24 L-5 22 Z" fill="#ef4444" />
              <!-- Brazo delantero sosteniendo bandera y brazo trasero dando la mano al compañero -->
              <path d="M-6 13 L-22 18" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round" />
              <path d="M7 14 L26 28" stroke="#1e293b" stroke-width="4.5" stroke-linecap="round" />
              <!-- Piernas animadas al caminar -->
              <line x1="-3" y1="34" :x2="-11 + anguloPasoGrados * 0.35" y2="54" stroke="#1e3a8a" stroke-width="5" stroke-linecap="round" />
              <line x1="4" y1="34" :x2="12 - anguloPasoGrados * 0.35" y2="56" stroke="#1e3a8a" stroke-width="5" stroke-linecap="round" />
            </g>

            <!-- 2. MIEMBRO DEL EQUIPO INTERMEDIO (Tomado de la mano del líder y ayudando al tercero) -->
            <g transform="translate(158, 96)">
              <circle cx="0" cy="0" r="7" fill="#fde68a" />
              <path d="M-6 -3 C-6 -8, 6 -8, 6 -2 Z" fill="#1e293b" />
              <!-- Camisa blanca con corbata -->
              <path d="M-6 8 H6 L7 31 H-7 Z" fill="#f8fafc" />
              <path d="M0 10 L4 22 L-4 20 Z" fill="#ef4444" />
              <!-- Brazos conectados con el líder arriba y con la compañera abajo -->
              <path d="M-6 12 L-24 -6" stroke="#f8fafc" stroke-width="4.2" stroke-linecap="round" />
              <path d="M6 13 L22 25" stroke="#f8fafc" stroke-width="4.2" stroke-linecap="round" />
              <!-- Piernas animadas en fase opuesta -->
              <line x1="-3" y1="31" :x2="-10 - anguloPasoGrados * 0.35" y2="50" stroke="#1e3a8a" stroke-width="4.8" stroke-linecap="round" />
              <line x1="4" y1="31" :x2="11 + anguloPasoGrados * 0.35" y2="52" stroke="#1e3a8a" stroke-width="4.8" stroke-linecap="round" />
            </g>

            <!-- 3. MIEMBRO DEL EQUIPO EN TERCER ESCALÓN (Subiendo con impulso del equipo) -->
            <g transform="translate(212, 134)">
              <circle cx="0" cy="0" r="7" fill="#fde68a" />
              <path d="M-6 -4 C-2 -9, 9 -5, 11 8 C6 6, 3 2, -6 -4 Z" fill="#0f172a" />
              <!-- Traje ejecutivo azul y blusa blanca -->
              <path d="M-6 8 H6 L8 30 H-7 Z" fill="#1e293b" />
              <path d="M-2 8 H2 L3 27 H-2 Z" fill="#ffffff" />
              <path d="M-6 12 L-22 0" stroke="#1e293b" stroke-width="4" stroke-linecap="round" />
              <path d="M6 13 L20 22" stroke="#1e293b" stroke-width="4" stroke-linecap="round" />
              <!-- Piernas animadas al caminar -->
              <line x1="-3" y1="30" :x2="-10 + anguloPasoGrados * 0.35" y2="49" stroke="#1e3a8a" stroke-width="4.6" stroke-linecap="round" />
              <line x1="4" y1="30" :x2="11 - anguloPasoGrados * 0.35" y2="51" stroke="#1e3a8a" stroke-width="4.6" stroke-linecap="round" />
            </g>
          </g>
        </svg>
      </div>

      <!-- Pie con los 3 pasos de la meta del Coordinador -->
      <div class="relative z-20 grid grid-cols-3 gap-2 border-t border-white/15 pt-2.5 text-[11px]">
        <div class="rounded-xl bg-white/10 px-2.5 py-1.5" :class="avance > 0.1 ? 'border border-sky-300/50' : ''">
          <span class="font-extrabold text-sky-300">1. Guiar:</span>
          <span class="ml-1 text-white">Definir Área</span>
        </div>
        <div class="rounded-xl bg-white/10 px-2.5 py-1.5" :class="avance > 0.45 ? 'border border-amber-300/50' : ''">
          <span class="font-extrabold text-amber-300">2. Impulsar:</span>
          <span class="ml-1 text-white">Pedir Personal</span>
        </div>
        <div class="rounded-xl bg-white/10 px-2.5 py-1.5" :class="llegoALaMeta ? 'border border-emerald-300 bg-emerald-500/20' : ''">
          <span class="font-extrabold text-emerald-300">3. Meta:</span>
          <span class="ml-1 text-white">Equipo Listo</span>
        </div>
      </div>
    </div>
  </div>
</template>
