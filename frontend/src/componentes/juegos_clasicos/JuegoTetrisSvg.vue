<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoTetrisSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Tetris (tablero 10x14) acompañado de retos operativos de
  bonificación que despejan la fila inferior al responder correctamente.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y PIEZAS TETRIS]:
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()

const FORMAS = [
  { color: '#38bdf8', celdas: [[1, 1, 1, 1]] },
  { color: '#facc15', celdas: [[1, 1], [1, 1]] },
  { color: '#a855f7', celdas: [[0, 1, 0], [1, 1, 1]] },
  { color: '#34d399', celdas: [[0, 1, 1], [1, 1, 0]] },
  { color: '#f97316', celdas: [[1, 0, 0], [1, 1, 1]] },
]

const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const tetris = reactive({
  cols: 10,
  filas: 14,
  tablero: Array.from({ length: 14 }, () => Array(10).fill('')) as string[][],
  pieza: { x: 3, y: 0, color: '#38bdf8', celdas: [[1, 1, 1, 1]] as number[][] },
  puntaje: 0,
  lineas: 0,
  retosSuperados: 0,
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

// [BLOQUE 2 - FÍSICA DE TABLERO Y RETOS DE BONO]:
function nuevaPieza(): void {
  const f = FORMAS[Math.floor(Math.random() * FORMAS.length)]
  tetris.pieza = { x: 3, y: 0, color: f.color, celdas: f.celdas.map((r) => [...r]) }
}

function colisiona(nx: number, ny: number, celdas: number[][]): boolean {
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (!celdas[r][c]) continue
      const tx = nx + c
      const ty = ny + r
      if (tx < 0 || tx >= tetris.cols || ty >= tetris.filas) return true
      if (ty >= 0 && tetris.tablero[ty][tx]) return true
    }
  }
  return false
}

function fijarPieza(): void {
  const { x, y, color, celdas } = tetris.pieza
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (celdas[r][c] && y + r >= 0 && y + r < tetris.filas) {
        tetris.tablero[y + r][x + c] = color
      }
    }
  }
  for (let r = tetris.filas - 1; r >= 0; r--) {
    if (tetris.tablero[r].every((cel) => cel !== '')) {
      tetris.tablero.splice(r, 1)
      tetris.tablero.unshift(Array(tetris.cols).fill(''))
      tetris.lineas += 1
      tetris.puntaje += 100
      r += 1
    }
  }
  nuevaPieza()
  if (colisiona(tetris.pieza.x, tetris.pieza.y, tetris.pieza.celdas)) {
    tetris.estado = 'gameover'
    detenerTimer()
  }
}

function iniciar(): void {
  detenerTimer()
  indicePregunta.value = 0
  tetris.tablero = Array.from({ length: tetris.filas }, () => Array(tetris.cols).fill(''))
  tetris.puntaje = 0
  tetris.lineas = 0
  tetris.retosSuperados = 0
  tetris.estado = 'jugando'
  tetris.feedback = 'Encaja piezas y responde los retos a la derecha para ganar bonos.'
  nuevaPieza()

  timerId = window.setInterval(() => {
    if (tetris.estado !== 'jugando') return
    if (!colisiona(tetris.pieza.x, tetris.pieza.y + 1, tetris.pieza.celdas)) {
      tetris.pieza.y += 1
    } else {
      fijarPieza()
    }
  }, 500)
}

function mover(dx: number, dy: number): void {
  if (tetris.estado === 'listo') iniciar()
  if (tetris.estado !== 'jugando') return
  if (!colisiona(tetris.pieza.x + dx, tetris.pieza.y + dy, tetris.pieza.celdas)) {
    tetris.pieza.x += dx
    tetris.pieza.y += dy
  } else if (dy > 0) {
    fijarPieza()
  }
}

function rotar(): void {
  if (tetris.estado !== 'jugando') return
  const m = tetris.pieza.celdas
  const rotada = m[0].map((_, idx) => m.map((row) => row[idx]).reverse())
  if (!colisiona(tetris.pieza.x, tetris.pieza.y, rotada)) tetris.pieza.celdas = rotada
}

function responderReto(opIdx: number): void {
  if (tetris.estado === 'listo') iniciar()
  const preg = preguntaActual.value
  if (opIdx === preg.indice_correcto) {
    tetris.puntaje += 150
    tetris.retosSuperados += 1
    tetris.tablero.pop()
    tetris.tablero.unshift(Array(tetris.cols).fill(''))
    tetris.feedback = `Bono (+150 pts): ${preg.explicacion || preg.opciones[opIdx]}`
    if (indicePregunta.value + 1 < props.preguntas.length) {
      indicePregunta.value += 1
    } else {
      tetris.estado = 'victoria'
      detenerTimer()
    }
  } else {
    tetris.feedback = 'Respuesta incorrecta en el reto.'
  }
}

const tableroCombinado = computed(() => {
  const copia = tetris.tablero.map((r) => [...r])
  if (tetris.estado === 'jugando') {
    const { x, y, color, celdas } = tetris.pieza
    for (let r = 0; r < celdas.length; r++) {
      for (let c = 0; c < celdas[r].length; c++) {
        if (celdas[r][c] && y + r >= 0 && y + r < tetris.filas && x + c >= 0 && x + c < tetris.cols) {
          copia[y + r][x + c] = color
        }
      }
    }
  }
  return copia
})

function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tetris.estado !== 'jugando') return
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); mover(-1, 0) }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); mover(1, 0) }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); mover(0, 1) }
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); rotar() }
}

watch(() => props.preguntas, () => { detenerTimer(); tetris.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => { detenerTimer(); window.removeEventListener('keydown', onKeyDown) })
</script>

<!-- [BLOQUE 3 - TABLERO Y RETOS]: -->
<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span class="text-sky-300">Puntaje: {{ tetris.puntaje }}</span>
        <span class="text-emerald-300">Líneas: {{ tetris.lineas }}</span>
        <span class="text-amber-300">Retos: {{ tetris.retosSuperados }}/{{ preguntas.length }}</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-sky-500 px-4 py-1.5 text-xs font-black text-slate-950">
        {{ tetris.estado === 'jugando' ? 'Reiniciar Tetris' : 'Iniciar Tetris' }}
      </button>
    </div>

    <div class="grid gap-5 md:grid-cols-12">
      <div class="flex flex-col items-center gap-3 md:col-span-6">
        <div class="relative w-full max-w-[260px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 p-1 shadow-xl">
          <div class="grid grid-cols-10 gap-0.5">
            <template v-for="(fila, r) in tableroCombinado" :key="r">
              <div v-for="(color, c) in fila" :key="`${r}-${c}`" class="aspect-square rounded-[3px]" :style="{ backgroundColor: color || '#1e293b' }"></div>
            </template>
          </div>
          <div v-if="tetris.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center text-white">
            <h4 class="text-sm font-black text-sky-300">{{ tetris.estado === 'victoria' ? '¡TETRIS COMPLETADO!' : tetris.estado === 'gameover' ? 'TABLERO LLENO' : 'TETRIS OPERATIVO' }}</h4>
            <button type="button" @click="iniciar" class="mt-3 rounded-full bg-sky-400 px-5 py-2 text-xs font-black text-slate-950">Jugar</button>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" @click="mover(-1, 0)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">←</button>
          <button type="button" @click="rotar" class="rounded-full bg-[#26287A] px-4 py-1.5 text-xs font-black text-white">Rotar</button>
          <button type="button" @click="mover(0, 1)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">↓</button>
          <button type="button" @click="mover(1, 0)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">→</button>
        </div>
      </div>

      <div class="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs md:col-span-6">
        <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-black text-white">RETO BONO {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <p class="font-black text-slate-900">{{ preguntaActual.pregunta }}</p>
        <div class="space-y-2">
          <button
            v-for="(op, idx) in preguntaActual.opciones"
            :key="idx"
            type="button"
            @click="responderReto(idx)"
            class="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left font-bold text-slate-800 hover:border-indigo-400 hover:bg-indigo-50"
          >
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">{{ ['A', 'B', 'C'][idx] }}</span>
            <span>{{ op }}</span>
          </button>
        </div>
        <p v-if="tetris.feedback" class="rounded-xl bg-white p-2.5 text-[11px] font-semibold text-slate-700">{{ tetris.feedback }}</p>
      </div>
    </div>
  </div>
</template>
