<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoCulebritaSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Culebrita (Snake 14x14) sobre SVG en el que cada comida
  numerada representa una opción de respuesta operativa.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()

const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const snake = reactive({
  tamano: 14,
  cuerpo: [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }],
  dir: { x: 1, y: 0 },
  sigDir: { x: 1, y: 0 },
  comidas: [
    { id: 1, idx: 0, x: 11, y: 3 },
    { id: 2, idx: 1, x: 11, y: 10 },
    { id: 3, idx: 2, x: 3, y: 11 },
  ],
  puntaje: 0,
  vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
})

let timerId: number | null = null
function detenerTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

// [BLOQUE 2 - MOTOR DEL TABLERO SNAKE]:
function reubicarComidas(): void {
  const usadas = new Set(snake.cuerpo.map((s) => `${s.x},${s.y}`))
  snake.comidas.forEach((c) => {
    let x = 2
    let y = 2
    for (let i = 0; i < 50; i++) {
      x = Math.floor(Math.random() * snake.tamano)
      y = Math.floor(Math.random() * snake.tamano)
      if (!usadas.has(`${x},${y}`)) break
    }
    c.x = x
    c.y = y
    usadas.add(`${x},${y}`)
  })
}

function iniciar(): void {
  detenerTimer()
  indicePregunta.value = 0
  snake.cuerpo = [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }]
  snake.dir = { x: 1, y: 0 }
  snake.sigDir = { x: 1, y: 0 }
  snake.puntaje = 0
  snake.vidas = 3
  snake.estado = 'jugando'
  snake.feedback = 'Dirige la culebrita hacia el número (1, 2 o 3) de la respuesta correcta.'
  reubicarComidas()

  timerId = window.setInterval(() => {
    if (snake.estado !== 'jugando') return
    snake.dir = { ...snake.sigDir }
    const cab = snake.cuerpo[0]
    const nx = (cab.x + snake.dir.x + snake.tamano) % snake.tamano
    const ny = (cab.y + snake.dir.y + snake.tamano) % snake.tamano

    if (snake.cuerpo.some((seg) => seg.x === nx && seg.y === ny)) {
      snake.vidas -= 1
      snake.cuerpo = [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }]
      if (snake.vidas <= 0) { snake.estado = 'gameover'; detenerTimer() }
      return
    }

    snake.cuerpo.unshift({ x: nx, y: ny })
    const comida = snake.comidas.find((c) => c.x === nx && c.y === ny)
    if (comida) {
      const preg = preguntaActual.value
      if (comida.idx === preg.indice_correcto) {
        snake.puntaje += 100
        snake.feedback = `Correcto: ${preg.explicacion || preg.opciones[comida.idx]}`
        if (indicePregunta.value + 1 < props.preguntas.length) {
          indicePregunta.value += 1
          reubicarComidas()
        } else {
          snake.estado = 'victoria'
          detenerTimer()
        }
      } else {
        snake.cuerpo.pop()
        snake.vidas -= 1
        snake.feedback = 'Opción incorrecta. Busca el número que corresponde al protocolo.'
        reubicarComidas()
        if (snake.vidas <= 0) { snake.estado = 'gameover'; detenerTimer() }
      }
    } else {
      snake.cuerpo.pop()
    }
  }, 190)
}

function girar(dx: number, dy: number): void {
  if (snake.estado === 'listo') iniciar()
  if (dx === -snake.dir.x && dy === -snake.dir.y) return
  snake.sigDir = { x: dx, y: dy }
}

function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || snake.estado !== 'jugando') return
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); girar(0, -1) }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); girar(0, 1) }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); girar(-1, 0) }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); girar(1, 0) }
}

watch(() => props.preguntas, () => { detenerTimer(); snake.estado = 'listo'; indicePregunta.value = 0; reubicarComidas() })
onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => { detenerTimer(); window.removeEventListener('keydown', onKeyDown) })
</script>

<!-- [BLOQUE 3 - ESCENARIO SVG Y CRUCETA]: -->
<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Ronda {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-emerald-400">Puntaje: {{ snake.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ snake.vidas }}/3</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950">
        {{ snake.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Culebrita' }}
      </button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
      <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
      <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-amber-300">{{ idx + 1 }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[390px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 shadow-xl">
      <svg viewBox="0 0 420 420" class="w-full">
        <g v-for="c in snake.comidas" :key="c.id">
          <circle :cx="c.x * 30 + 15" :cy="c.y * 30 + 15" r="12" fill="#f59e0b" stroke="#fef3c7" stroke-width="2" />
          <text :x="c.x * 30 + 15" :y="c.y * 30 + 19" text-anchor="middle" font-size="11" font-weight="900" fill="#0f172a">{{ c.id }}</text>
        </g>
        <rect v-for="(seg, idx) in snake.cuerpo" :key="idx" :x="seg.x * 30 + 2" :y="seg.y * 30 + 2" width="26" height="26" rx="7" :fill="idx === 0 ? '#4f46e5' : '#10b981'" />
      </svg>

      <div v-if="snake.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-5 text-center text-white">
        <h4 class="text-base font-black text-emerald-400">
          {{ snake.estado === 'victoria' ? '¡MISIÓN CUMPLIDA!' : snake.estado === 'gameover' ? 'FIN DE PARTIDA' : 'CULEBRITA OPERATIVA' }}
        </h4>
        <p class="mt-1 max-w-xs text-xs text-slate-200">{{ snake.feedback || 'Captura el número de la opción correcta.' }}</p>
        <button type="button" @click="iniciar" class="mt-3 rounded-full bg-emerald-500 px-6 py-2 text-xs font-black text-slate-950">Comenzar</button>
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
