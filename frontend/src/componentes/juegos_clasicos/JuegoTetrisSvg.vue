<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoTetrisSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Tetris en HTML5 Canvas 2D con piezas cristalinas 3D
  biseladas, sombra guía (ghost piece), explosiones de partículas al limpiar
  líneas y retos operativos de bonificación.

¿Con qué otros archivos se conecta?
  - Importa utilidades desde `./motor_arcade_canvas.ts`.
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'
import {
  actualizarYDibujarParticulas,
  crearExplosionParticulas,
  reproducirSonidoArcade,
  trazarRectRedondeado,
  type ParticulaArcade,
} from './motor_arcade_canvas'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const FORMAS = [
  { color: '#38bdf8', celdas: [[1, 1, 1, 1]] },
  { color: '#facc15', celdas: [[1, 1], [1, 1]] },
  { color: '#c084fc', celdas: [[0, 1, 0], [1, 1, 1]] },
  { color: '#34d399', celdas: [[0, 1, 1], [1, 1, 0]] },
  { color: '#fb923c', celdas: [[1, 0, 0], [1, 1, 1]] },
  { color: '#f43f5e', celdas: [[1, 1, 0], [0, 1, 1]] },
]

const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])
const tetris = reactive({
  cols: 10, filas: 14,
  tablero: Array.from({ length: 14 }, () => Array(10).fill('')) as string[][],
  pieza: { x: 3, y: 0, color: '#38bdf8', celdas: [[1, 1, 1, 1]] as number[][] },
  puntaje: 0, lineas: 0, retosSuperados: 0,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover', feedback: '',
})

const particulas: ParticulaArcade[] = []
let timerId: number | null = null
let rafId: number | null = null

function detenerTimer(): void { if (timerId !== null) { window.clearInterval(timerId); timerId = null } }
function nuevaPieza(): void {
  const f = FORMAS[Math.floor(Math.random() * FORMAS.length)]
  tetris.pieza = { x: 3, y: 0, color: f.color, celdas: f.celdas.map((r) => [...r]) }
}

function colisiona(nx: number, ny: number, celdas: number[][]): boolean {
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (!celdas[r][c]) continue
      const tx = nx + c, ty = ny + r
      if (tx < 0 || tx >= tetris.cols || ty >= tetris.filas) return true
      if (ty >= 0 && tetris.tablero[ty][tx]) return true
    }
  }
  return false
}

/** Dibuja una gema biselada 3D para cada bloque de Tetris. */
function dibujarGema(ctx: CanvasRenderingContext2D, x: number, y: number, tam: number, color: string, fantasma = false): void {
  const px = x * tam + 1.5, py = y * tam + 1.5, w = tam - 3
  trazarRectRedondeado(ctx, px, py, w, w, 5)
  if (fantasma) {
    ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1
    return
  }
  ctx.fillStyle = color; ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px + 3, py + 2, w - 6, 4)
  ctx.fillStyle = 'rgba(15,23,42,0.28)'; ctx.fillRect(px + 2, py + w - 5, w - 4, 3.5)
}

function dibujarTablero(): void {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  const T = 26, W = tetris.cols * T, H = tetris.filas * T
  ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = 'rgba(148,163,184,0.09)'; ctx.lineWidth = 1
  for (let c = 0; c <= tetris.cols; c++) { ctx.beginPath(); ctx.moveTo(c * T, 0); ctx.lineTo(c * T, H); ctx.stroke() }
  for (let r = 0; r <= tetris.filas; r++) { ctx.beginPath(); ctx.moveTo(0, r * T); ctx.lineTo(W, r * T); ctx.stroke() }

  for (let r = 0; r < tetris.filas; r++) {
    for (let c = 0; c < tetris.cols; c++) {
      if (tetris.tablero[r][c]) dibujarGema(ctx, c, r, T, tetris.tablero[r][c])
    }
  }

  if (tetris.estado === 'jugando') {
    let gy = tetris.pieza.y
    while (!colisiona(tetris.pieza.x, gy + 1, tetris.pieza.celdas)) gy += 1
    for (let r = 0; r < tetris.pieza.celdas.length; r++) {
      for (let c = 0; c < tetris.pieza.celdas[r].length; c++) {
        if (!tetris.pieza.celdas[r][c]) continue
        if (gy + r >= 0) dibujarGema(ctx, tetris.pieza.x + c, gy + r, T, tetris.pieza.color, true)
        if (tetris.pieza.y + r >= 0) dibujarGema(ctx, tetris.pieza.x + c, tetris.pieza.y + r, T, tetris.pieza.color)
      }
    }
  }

  actualizarYDibujarParticulas(ctx, particulas)
  rafId = window.requestAnimationFrame(dibujarTablero)
}

function fijarPieza(): void {
  const { x, y, color, celdas } = tetris.pieza
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (celdas[r][c] && y + r >= 0 && y + r < tetris.filas) tetris.tablero[y + r][x + c] = color
    }
  }
  for (let r = tetris.filas - 1; r >= 0; r--) {
    if (tetris.tablero[r].every((cel) => cel !== '')) {
      tetris.tablero.splice(r, 1); tetris.tablero.unshift(Array(tetris.cols).fill(''))
      tetris.lineas += 1; tetris.puntaje += 100; reproducirSonidoArcade('linea')
      crearExplosionParticulas(particulas, 130, r * 26 + 13, ['#38bdf8', '#facc15', '#34d399'], 24)
      r += 1
    }
  }
  nuevaPieza()
  if (colisiona(tetris.pieza.x, tetris.pieza.y, tetris.pieza.celdas)) { tetris.estado = 'gameover'; reproducirSonidoArcade('error'); detenerTimer() }
}

function iniciar(): void {
  detenerTimer(); indicePregunta.value = 0
  tetris.tablero = Array.from({ length: tetris.filas }, () => Array(tetris.cols).fill(''))
  tetris.puntaje = 0; tetris.lineas = 0; tetris.retosSuperados = 0; tetris.estado = 'jugando'
  tetris.feedback = 'Encaja piezas y responde los retos a la derecha para ganar bonos.'
  nuevaPieza()
  timerId = window.setInterval(() => {
    if (tetris.estado !== 'jugando') return
    if (!colisiona(tetris.pieza.x, tetris.pieza.y + 1, tetris.pieza.celdas)) tetris.pieza.y += 1
    else fijarPieza()
  }, 480)
}

function mover(dx: number, dy: number): void {
  if (tetris.estado === 'listo') iniciar()
  if (tetris.estado !== 'jugando') return
  if (!colisiona(tetris.pieza.x + dx, tetris.pieza.y + dy, tetris.pieza.celdas)) { tetris.pieza.x += dx; tetris.pieza.y += dy }
  else if (dy > 0) fijarPieza()
}
function rotar(): void {
  if (tetris.estado !== 'jugando') return
  const m = tetris.pieza.celdas
  const rot = m[0].map((_, idx) => m.map((row) => row[idx]).reverse())
  if (!colisiona(tetris.pieza.x, tetris.pieza.y, rot)) { tetris.pieza.celdas = rot; reproducirSonidoArcade('salto') }
}

function responderReto(opIdx: number): void {
  if (tetris.estado === 'listo') iniciar()
  const preg = preguntaActual.value
  if (opIdx === preg.indice_correcto) {
    tetris.puntaje += 150; tetris.retosSuperados += 1; reproducirSonidoArcade('moneda')
    tetris.tablero.pop(); tetris.tablero.unshift(Array(tetris.cols).fill(''))
    crearExplosionParticulas(particulas, 130, 340, ['#34d399', '#38bdf8', '#facc15'], 26)
    tetris.feedback = `¡Bono +150 pts! ${preg.explicacion || preg.opciones[opIdx]}`
    if (indicePregunta.value + 1 < props.preguntas.length) indicePregunta.value += 1
    else { tetris.estado = 'victoria'; reproducirSonidoArcade('victoria'); detenerTimer() }
  } else { reproducirSonidoArcade('error'); tetris.feedback = 'Respuesta incorrecta en el reto.' }
}

function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tetris.estado !== 'jugando') return
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); mover(-1, 0) }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); mover(1, 0) }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); mover(0, 1) }
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); rotar() }
}

watch(() => props.preguntas, () => { detenerTimer(); tetris.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => { window.addEventListener('keydown', onKeyDown); rafId = window.requestAnimationFrame(dibujarTablero) })
onBeforeUnmount(() => { detenerTimer(); if (rafId) cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown) })
</script>

<template>
  <div class="space-y-3.5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span class="text-sky-300">Puntaje: {{ tetris.puntaje }}</span>
        <span class="text-emerald-300">Líneas: {{ tetris.lineas }}</span>
        <span class="text-amber-300">Retos: {{ tetris.retosSuperados }}/{{ preguntas.length }}</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-sky-500 px-4 py-1.5 text-xs font-black text-slate-950">{{ tetris.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Tetris' }}</button>
    </div>

    <div class="grid gap-5 md:grid-cols-12">
      <div class="flex flex-col items-center gap-3 md:col-span-6">
        <div class="relative w-full max-w-[268px] overflow-hidden rounded-2xl border-4 border-indigo-900 bg-slate-950 shadow-2xl">
          <canvas ref="canvasRef" width="260" height="364" class="block w-full" />
          <div v-if="tetris.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/82 p-4 text-center text-white">
            <h4 class="text-sm font-black text-sky-300">{{ tetris.estado === 'victoria' ? '¡TETRIS COMPLETADO!' : tetris.estado === 'gameover' ? 'TABLERO LLENO' : 'TETRIS CRISTAL 3D' }}</h4>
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
          <button v-for="(op, idx) in preguntaActual.opciones" :key="idx" type="button" @click="responderReto(idx)" class="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left font-bold text-slate-800 hover:border-indigo-400 hover:bg-indigo-50">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">{{ ['A', 'B', 'C'][idx] }}</span>
            <span>{{ op }}</span>
          </button>
        </div>
        <p v-if="tetris.feedback" class="rounded-xl bg-white p-2.5 text-[11px] font-semibold text-slate-700">{{ tetris.feedback }}</p>
      </div>
    </div>
  </div>
</template>
