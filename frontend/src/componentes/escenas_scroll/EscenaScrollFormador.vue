<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/escenas_scroll/EscenaScrollFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el **Pizarrón Clásico Animado** (con marco de madera, superficie
  verde pizarra `#0D4A2E`, escuadra verde, transportador celeste, regla
  amarilla, tizas de colores y compás en la repisa inferior) para el rol
  **Formador (`kmrodriguez@ontime.es`)**:
  - A medida que el Formador hace scroll, **una tiza blanca escribe y dibuja
    sola de a poco** en blanco sobre el pizarrón:
    1. La **Figura del Teorema de Pitágoras** ($a^2 + b^2 = c^2$) con su
       triángulo rectángulo trazado en vivo.
    2. **Historia & Telecomunicaciones: Vodafone** (Hitos de conexión global,
       primera llamada móvil y evolución de redes).
    3. **Caso Operativo & Historia: Alina** (Excelencia en atención, gestión y
       formación de talento).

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
// Aquí recibimos el progreso suavizado del scroll (0 a 1) y el nombre del formador.
const propiedades = defineProps<{
  progreso: number
  nombreUsuario: string
}>()

const notasEnTizaBlanca = [
  '• Teorema de Pitágoras: a² + b² = c² (Geometría & Precisión)',
  '• Historia de Vodafone: 1985 1ª llamada móvil Reino Unido → Red Global 5G.',
  '• Historia & Gestión Alina: Evolución de calidad, servicio y liderazgo operativo.',
  '• Formación Activa: El conocimiento transforma cada llamada en resultados.',
]

// [BLOQUE 3 - LÓGICA Y FUNCIONES (ESCRITURA PROGRESIVA EN TIZA BLANCA)]:
// Aquí calculamos cuántos caracteres en tiza blanca se han escrito según el scroll
// y la posición de la tiza blanca que se mueve mientras escribe.
const avance = computed(() => Math.min(1, Math.max(0, propiedades.progreso)))

function textoTizaParcial(texto: string, inicio: number, fin: number): string {
  const p = avance.value
  if (p <= inicio) return ''
  if (p >= fin) return texto
  const fraccion = (p - inicio) / Math.max(0.01, fin - inicio)
  return texto.slice(0, Math.floor(texto.length * fraccion))
}

function tizaActivaEnRango(inicio: number, fin: number): boolean {
  return avance.value > inicio && avance.value < fin
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el pizarrón verde con marco de madera, útiles de geometría y escritura en tiza blanca. -->
<template>
  <div class="relative flex h-[435px] items-center justify-center">
    <!-- Marco exterior de madera del pizarrón totalmente frontal (sin inclinación) -->
    <div
      class="relative flex h-[405px] w-full max-w-[565px] flex-col justify-between rounded-2xl border-[14px] border-[#8B5A2B] bg-[#0d4a2e] p-5 shadow-[0_28px_65px_rgba(0,0,0,0.65)]"
      :style="{
        boxShadow: 'inset 0 0 38px rgba(0, 0, 0, 0.45), 0 25px 60px rgba(0, 0, 0, 0.6)',
      }"
    >
      <!-- Veta interior del marco de madera -->
      <div class="pointer-events-none absolute inset-0 border-2 border-[#5c3a18]/70"></div>

      <!-- Encabezado escrito en tiza blanca en la parte superior del pizarrón -->
      <div class="relative z-10 flex items-center justify-between border-b border-white/25 pb-2 font-serif text-white">
        <span class="text-sm font-bold tracking-wide text-white/95">
          ✏️ Clase Magistral — {{ nombreUsuario }}
        </span>
        <span class="rounded bg-white/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
          Tiza blanca: {{ Math.round(avance * 100) }}%
        </span>
      </div>

      <!-- Zona Central del Pizarrón Verde: Figura de Pitágoras + Historia de Vodafone y Alina en Tiza Blanca -->
      <div class="relative z-10 my-auto grid grid-cols-12 items-center gap-3 py-1 text-white">
        <!-- Columna Izquierda (5 cols): Figura de Pitágoras dibujándose sola en tiza blanca -->
        <div class="col-span-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/30 bg-white/5 p-2.5">
          <svg viewBox="0 0 180 145" class="h-32 w-full overflow-visible" fill="none">
            <!-- Triángulo rectángulo trazado con tiza blanca a medida que haces scroll -->
            <path
              d="M35 110 L35 35 L130 110 Z"
              stroke="#FFFFFF"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-dasharray="310"
              :stroke-dashoffset="310 - Math.min(1, avance * 1.9) * 310"
            />
            <!-- Ángulo recto de 90° -->
            <path
              d="M35 97 L48 97 L48 110"
              stroke="#FFFFFF"
              stroke-width="2"
              :opacity="Math.min(1, avance * 2)"
            />
            <!-- Cuadrados de los catetos y fórmula de Pitágoras en tiza blanca -->
            <text x="18" y="76" fill="#FFFFFF" font-family="Georgia, serif" font-size="14" font-style="italic" :opacity="Math.min(1, avance * 2)">a</text>
            <text x="80" y="128" fill="#FFFFFF" font-family="Georgia, serif" font-size="14" font-style="italic" :opacity="Math.min(1, avance * 2)">b</text>
            <text x="90" y="66" fill="#FFFFFF" font-family="Georgia, serif" font-size="14" font-style="italic" :opacity="Math.min(1, avance * 2)">c</text>

            <text
              x="90"
              y="22"
              text-anchor="middle"
              fill="#FFFFFF"
              font-family="Georgia, serif"
              font-size="13.5"
              font-weight="bold"
              :opacity="Math.max(0, Math.min(1, (avance - 0.15) * 2.2))"
            >
              a² + b² = c²
            </text>
          </svg>
          <span class="text-[10px] font-semibold tracking-wider text-white/85">
            FIGURA DE PITÁGORAS
          </span>
        </div>

        <!-- Columna Derecha (7 cols): Apuntes de Historia de Vodafone y Alina que se escriben solos en blanco -->
        <div class="col-span-7 space-y-2 font-serif text-xs leading-snug text-white">
          <div
            v-for="(nota, idx) in notasEnTizaBlanca"
            :key="idx"
            class="min-h-[32px] rounded-lg border-b border-white/15 px-2 py-1"
          >
            <span class="font-medium tracking-wide text-white drop-shadow-[0_1px_2px_rgba(255,255,255,0.3)]">
              {{ textoTizaParcial(nota, idx * 0.2, idx * 0.2 + 0.24) }}
            </span>
            <!-- Tiza blanca animada escribiendo al final de la frase activa -->
            <span
              v-if="tizaActivaEnRango(idx * 0.2, idx * 0.2 + 0.24)"
              class="ml-1 inline-block h-2.5 w-6 -rotate-12 rounded-sm bg-white shadow-[0_0_8px_#ffffff] animate-bounce"
            ></span>
          </div>
        </div>
      </div>

      <!-- =====================================================================
           REPISA INFERIOR DEL PIZARRÓN CON LOS ÚTILES GEOMÉTRICOS EXACTOS DE LA
           IMAGEN (Escuadra verde, transportador celeste, regla amarilla, tizas y compás)
      ====================================================================== -->
      <div class="relative z-20 mt-2 pt-4">
        <svg viewBox="0 0 520 58" class="h-14 w-full overflow-visible" fill="none">
          <!-- 1. Escuadra triangular verde lima a la izquierda -->
          <polygon points="14,52 14,2 62,52" fill="#A3E635" stroke="#4D7C0F" stroke-width="1.8" />
          <polygon points="23,44 23,22 44,44" fill="#0d4a2e" stroke="#4D7C0F" stroke-width="1.5" />

          <!-- 2. Transportador semicircular celeste -->
          <path d="M68 52 A28 28 0 0 1 124 52 Z" fill="#38BDF8" stroke="#0369A1" stroke-width="1.8" />
          <path d="M80 52 A16 16 0 0 1 112 52 Z" fill="#0d4a2e" stroke="#0369A1" stroke-width="1.5" />

          <!-- 3. Regla amarilla horizontal -->
          <rect x="120" y="44" width="92" height="8" rx="1.5" fill="#FACC15" stroke="#A16207" stroke-width="1.4" />

          <!-- 4. Tizas sueltas (blanca, celeste, amarilla, verde, rosada) sobre la repisa -->
          <rect x="275" y="45" width="16" height="6" rx="2" fill="#FFFFFF" />
          <rect x="296" y="46" width="13" height="6" rx="2" fill="#38BDF8" />
          <rect x="315" y="45" width="16" height="6" rx="2" fill="#FACC15" />
          <rect x="336" y="43" width="22" height="6" rx="2" transform="rotate(-12 336 43)" fill="#4ADE80" />
          <rect x="352" y="46" width="20" height="6" rx="2" transform="rotate(8 352 46)" fill="#F472B6" />

          <!-- 5. Compás rojo y verde a la derecha -->
          <g transform="translate(445, 6)">
            <rect x="15" y="0" width="6" height="10" rx="2" fill="#A3E635" stroke="#3F6212" stroke-width="1.2" />
            <circle cx="18" cy="11" r="5" fill="#A3E635" stroke="#3F6212" stroke-width="1.2" />
            <path d="M16 15 L2 44" stroke="#F43F5E" stroke-width="4.5" stroke-linecap="round" />
            <path d="M20 15 L33 44" stroke="#F43F5E" stroke-width="4.5" stroke-linecap="round" />
            <rect x="30" y="26" width="6" height="19" rx="2" fill="#34D399" stroke="#065F46" stroke-width="1.2" />
          </g>

          <!-- Tablón frontal de madera de la repisa -->
          <rect x="0" y="51" width="520" height="8" rx="3" fill="#A06B35" stroke="#5C3A18" stroke-width="1.5" />
        </svg>
      </div>
    </div>
  </div>
</template>
