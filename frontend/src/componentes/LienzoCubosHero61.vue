<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/LienzoCubosHero61.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Monta en un contenedor de Vue 3 el motor WebGL 3D `WaveGridScene` de Originkit
  con ondas en el azul corporativo `#282D8C` y disparos automáticos (`poke`).

¿Con qué otros archivos se conecta?
  - Importa `WaveGridScene` desde: `frontend/src/componentes/motor_wave_grid.ts`.
  - Es utilizado por: `frontend/src/vistas/VistaInicioSesion.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { onBeforeUnmount, onMounted, ref, watch } from 'vue'`)
// importa los hooks de ciclo de vida de Vue 3.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { type ConfigWaveGrid, WaveGridScene } from './motor_wave_grid'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos las propiedades configurables de Wave Grid con el azul corporativo.
const propiedades = withDefaults(
  defineProps<{
    base?: string
    crest?: string
    grid?: number
    gap?: number
    amplitude?: number
    waveSpeed?: number
    trail?: number
    tilt?: number
    shadows?: boolean
    sizePercent?: number
    yaw?: number
    autoPoke?: boolean
  }>(),
  {
    base: '#FFFFFF',
    crest: '#282D8C',
    grid: 20,
    gap: 3,
    amplitude: 10,
    waveSpeed: 5,
    trail: 6,
    tilt: 9,
    shadows: true,
    sizePercent: 200,
    yaw: -32,
    autoPoke: true,
  },
)

const contenedorRef = ref<HTMLDivElement | null>(null)
let instanciaEscena: WaveGridScene | null = null
let observadorTamano: ResizeObserver | null = null
let temporizadorPoke: number | null = null

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí inicializamos la escena Three.js y lanzamos ondas automáticas cada 2.6 s.
function obtenerConfig(): ConfigWaveGrid {
  return {
    base: propiedades.base,
    crest: propiedades.crest,
    grid: propiedades.grid,
    gap: propiedades.gap,
    amplitude: propiedades.amplitude,
    waveSpeed: propiedades.waveSpeed,
    trail: propiedades.trail,
    tilt: propiedades.tilt,
    shadows: propiedades.shadows,
    sizePercent: propiedades.sizePercent,
    yaw: propiedades.yaw,
  }
}

function poke(canvas: HTMLCanvasElement, fx: number, fy: number) {
  const r = canvas.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return
  canvas.dispatchEvent(
    new PointerEvent('pointerdown', {
      clientX: r.left + r.width * fx,
      clientY: r.top + r.height * fy,
    }),
  )
}

onMounted(() => {
  const container = contenedorRef.value
  if (!container) return
  try {
    instanciaEscena = new WaveGridScene(container, obtenerConfig())
    instanciaEscena.setSize(container.clientWidth, container.clientHeight)
    instanciaEscena.start()

    observadorTamano = new ResizeObserver(() => {
      instanciaEscena?.setSize(container.clientWidth, container.clientHeight)
    })
    observadorTamano.observe(container)

    if (propiedades.autoPoke) {
      const canvas = container.querySelector('canvas')
      if (canvas) {
        setTimeout(() => poke(canvas, 0.62, 0.55), 120)
        temporizadorPoke = window.setInterval(
          () => poke(canvas, 0.5 + Math.random() * 0.45, 0.25 + Math.random() * 0.65),
          2600,
        )
      }
    }
  } catch {
    instanciaEscena = null
  }
})

watch(
  () => [propiedades.base, propiedades.crest],
  () => instanciaEscena?.updateConfig(obtenerConfig()),
)

onBeforeUnmount(() => {
  if (temporizadorPoke !== null) clearInterval(temporizadorPoke)
  observadorTamano?.disconnect()
  instanciaEscena?.dispose()
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el contenedor 100% responsivo donde Three.js inyecta el lienzo WebGL. -->
<template>
  <div
    ref="contenedorRef"
    role="img"
    aria-label="A grid of blocks rippling under the pointer"
    class="relative h-full w-full min-h-[160px] min-w-[160px] overflow-hidden"
  />
</template>
