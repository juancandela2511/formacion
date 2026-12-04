<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoPacmanSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Pac-Man en laberinto 11x9 SVG con fantasmas autónomos y
  esferas numeradas 1, 2 y 3 vinculadas a preguntas operativas.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y LABERINTO]:
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()

const MAPA = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
]

const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const pacman = reactive({
  x: 5,
  y: 4,
  dx: 1,
  dy: 0,
  bocaAbierta: true,
  puntaje: 0,
  vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
  fantasmas: [
    { x: 1, y: 1, dx: 1, dy: 0, color: '#f43f5e' },
    { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' },
  ],
  orbes: [
    { id: 1, idx: 0, x: 1, y: 7 },
    { id: 2, idx: 1, x: 9, y: 1 },
    { id: 3, idx: 2, x: 5, y: 7 },
  ],
})

let timerId: number | null = null
function detenerTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

const esPared = (x: number, y: number): boolean =>
  y < 0 || y >= MAPA.length || x < 0 || x >= MAPA[0].length || MAPA[y][x] === 1

// [BLOQUE 2 - MOTOR DE LABERINTO Y COLISIONES]:
function iniciar(): void {
  detenerTimer()
  indicePregunta.value = 0
  pacman.x = 5
  pacman.y = 4
  pacman.dx = 1
  pacman.dy = 0
  pacman.puntaje = 0
  pacman.vidas = 3
  pacman.estado = 'jugando'
  pacman.feedback = 'Come la esfera dorada (1, 2 o 3) con la respuesta correcta.'
  pacman.fantasmas = [
    { x: 1, y: 1, dx: 1, dy: 0, color: '#f43f5e' },
    { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' },
  ]

  let tick = 0
  timerId = window.setInterval(() => {
    if (pacman.estado !== 'jugando') return
    tick += 1
    pacman.bocaAbierta = !pacman.bocaAbierta
    if (!esPared(pacman.x + pacman.dx, pacman.y + pacman.dy)) {
      pacman.x += pacman.dx
      pacman.y += pacman.dy
    }

    if (tick % 2 === 0) {
      const dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]
      for (const f of pacman.fantasmas) {
        if (!esPared(f.x + f.dx, f.y + f.dy) && Math.random() > 0.25) {
          f.x += f.dx
          f.y += f.dy
        } else {
          const validas = dirs.filter((d) => !esPared(f.x + d.dx, f.y + d.dy))
          if (validas.length) {
            const d = validas[Math.floor(Math.random() * validas.length)]
            f.dx = d.dx
            f.dy = d.dy
            f.x += d.dx
            f.y += d.dy
          }
        }
      }
    }

    if (pacman.fantasmas.some((f) => f.x === pacman.x && f.y === pacman.y)) {
      pacman.vidas -= 1
      pacman.x = 5
      pacman.y = 4
      pacman.feedback = 'Un fantasma te alcanzó.'
      if (pacman.vidas <= 0) { pacman.estado = 'gameover'; detenerTimer() }
      return
    }

    const orbe = pacman.orbes.find((o) => o.x === pacman.x && o.y === pacman.y)
    if (orbe) {
      const preg = preguntaActual.value
      if (orbe.idx === preg.indice_correcto) {
        pacman.puntaje += 120
        pacman.feedback = `Correcto: ${preg.explicacion || preg.opciones[orbe.idx]}`
        if (indicePregunta.value + 1 < props.preguntas.length) {
          indicePregunta.value += 1
          pacman.x = 5
          pacman.y = 4
        } else {
          pacman.estado = 'victoria'
          detenerTimer()
        }
      } else {
        pacman.vidas -= 1
        pacman.x = 5
        pacman.y = 4
        pacman.feedback = 'Esfera incorrecta. Intenta de nuevo.'
        if (pacman.vidas <= 0) { pacman.estado = 'gameover'; detenerTimer() }
      }
    }
  }, 240)
}

function girar(dx: number, dy: number): void {
  if (pacman.estado === 'listo') iniciar()
  pacman.dx = dx
  pacman.dy = dy
}

function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || pacman.estado !== 'jugando') return
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); girar(0, -1) }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); girar(0, 1) }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); girar(-1, 0) }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); girar(1, 0) }
}

watch(() => props.preguntas, () => { detenerTimer(); pacman.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => { detenerTimer(); window.removeEventListener('keydown', onKeyDown) })
</script>

<!-- [BLOQUE 3 - LABERINTO SVG Y BOTONERA]: -->
<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Reto {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-amber-300">Puntaje: {{ pacman.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ pacman.vidas }}/3</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300">
        {{ pacman.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Pac-Man' }}
      </button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
      <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
      <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">{{ idx + 1 }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[440px] overflow-hidden rounded-2xl border-4 border-indigo-900 bg-slate-950 shadow-xl">
      <svg viewBox="0 0 440 360" class="w-full">
        <g v-for="(fila, r) in MAPA" :key="r">
          <g v-for="(cel, c) in fila" :key="c">
            <rect v-if="cel === 1" :x="c * 40 + 2" :y="r * 40 + 2" width="36" height="36" rx="6" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1.5" />
            <circle v-else :cx="c * 40 + 20" :cy="r * 40 + 20" r="2.5" fill="#475569" />
          </g>
        </g>
        <g v-for="o in pacman.orbes" :key="o.id">
          <circle :cx="o.x * 40 + 20" :cy="o.y * 40 + 20" r="14" fill="#f59e0b" stroke="#fef3c7" stroke-width="2" />
          <text :x="o.x * 40 + 20" :y="o.y * 40 + 25" text-anchor="middle" font-size="13" font-weight="900" fill="#0f172a">{{ o.id }}</text>
        </g>
        <g v-for="(f, idx) in pacman.fantasmas" :key="idx">
          <rect :x="f.x * 40 + 7" :y="f.y * 40 + 7" width="26" height="26" rx="10" :fill="f.color" />
          <circle :cx="f.x * 40 + 15" :cy="f.y * 40 + 17" r="3" fill="#fff" />
          <circle :cx="f.x * 40 + 25" :cy="f.y * 40 + 17" r="3" fill="#fff" />
        </g>
        <circle :cx="pacman.x * 40 + 20" :cy="pacman.y * 40 + 20" r="14" fill="#facc15" />
        <polygon v-if="pacman.bocaAbierta" :points="`${pacman.x * 40 + 20},${pacman.y * 40 + 20} ${pacman.x * 40 + 35},${pacman.y * 40 + 12} ${pacman.x * 40 + 35},${pacman.y * 40 + 28}`" fill="#020617" />
      </svg>

      <div v-if="pacman.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-5 text-center text-white">
        <h4 class="text-base font-black text-amber-300">
          {{ pacman.estado === 'victoria' ? '¡LABERINTO SUPERADO!' : pacman.estado === 'gameover' ? 'FIN DE LA PARTIDA' : 'PAC-MAN OPERATIVO' }}
        </h4>
        <p class="mt-1 max-w-xs text-xs text-slate-200">{{ pacman.feedback || 'Muévete con flechas/WASD hacia la respuesta correcta.' }}</p>
        <button type="button" @click="iniciar" class="mt-3 rounded-full bg-amber-400 px-6 py-2 text-xs font-black text-slate-950">Comenzar</button>
      </div>
    </div>

    <div class="flex flex-col items-center gap-1.5">
      <button type="button" @click="girar(0, -1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↑</button>
      <div class="flex gap-3">
        <button type="button" @click="girar(-1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">←</button>
        <button type="button" @click="girar(0, 1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↓</button>
        <button type="button" @click="girar(1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">→</button>
      </div>
    </div>
  </div>
</template>
