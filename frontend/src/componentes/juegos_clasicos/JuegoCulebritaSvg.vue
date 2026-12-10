<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoCulebritaSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Culebrita (Snake) en HTML5 Canvas 2D a 60 FPS: serpiente
  orgánica con cuerpo suave degradado, cabeza con ojos expresivos y lengua
  animada, manzanas brillantes con hoja y explosiones de partículas.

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
  type ParticulaArcade,
} from './motor_arcade_canvas'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const snake = reactive({
  tamano: 14,
  cuerpo: [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }],
  dir: { x: 1, y: 0 }, sigDir: { x: 1, y: 0 },
  comidas: [{ id: 1, idx: 0, x: 11, y: 3 }, { id: 2, idx: 1, x: 11, y: 10 }, { id: 3, idx: 2, x: 3, y: 11 }],
  puntaje: 0, vidas: 3, estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover', feedback: '',
})

const particulas: ParticulaArcade[] = []
let timerId: number | null = null
let rafId: number | null = null
let tiempo = 0

function detenerTimer(): void {
  if (timerId !== null) { window.clearInterval(timerId); timerId = null }
}

function reubicarComidas(): void {
  const usadas = new Set(snake.cuerpo.map((s) => `${s.x},${s.y}`))
  snake.comidas.forEach((c) => {
    let x = 2, y = 2
    for (let i = 0; i < 60; i++) {
      x = Math.floor(Math.random() * snake.tamano); y = Math.floor(Math.random() * snake.tamano)
      if (!usadas.has(`${x},${y}`)) break
    }
    c.x = x; c.y = y; usadas.add(`${x},${y}`)
  })
}

/** Renderiza tablero esmeralda, manzanas con brillo y serpiente orgánica. */
function dibujarSnake(): void {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  tiempo += 0.12
  const C = 30, S = 420

  const bg = ctx.createRadialGradient(S / 2, S / 2, 30, S / 2, S / 2, S * 0.72)
  bg.addColorStop(0, '#0f2922'); bg.addColorStop(1, '#020617')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S)

  // Cuadrícula sutil
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.08)'; ctx.lineWidth = 1
  for (let i = 0; i <= snake.tamano; i++) {
    ctx.beginPath(); ctx.moveTo(i * C, 0); ctx.lineTo(i * C, S); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i * C); ctx.lineTo(S, i * C); ctx.stroke()
  }

  // Manzanas brillantes con hoja y número 1, 2, 3
  for (const c of snake.comidas) {
    const cx = c.x * C + 15, cy = c.y * C + 16
    const pulso = 1 + Math.sin(tiempo + c.id) * 0.07
    ctx.save()
    ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 10
    const g = ctx.createRadialGradient(cx - 3, cy - 4, 2, cx, cy, 12 * pulso)
    g.addColorStop(0, '#fef08a'); g.addColorStop(0.5, '#f59e0b'); g.addColorStop(1, '#b45309')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 11.5 * pulso, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(cx + 4, cy - 11, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0f172a'; ctx.font = '900 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'
    ctx.fillText(String(c.id), cx, cy + 4)
  }

  // Cuerpo orgánico de cola a cabeza
  for (let i = snake.cuerpo.length - 1; i >= 0; i--) {
    const seg = snake.cuerpo[i]
    const sx = seg.x * C + 15, sy = seg.y * C + 15
    const ratio = 1 - i / Math.max(1, snake.cuerpo.length + 2)
    const r = i === 0 ? 13 : Math.max(7.5, 12 * ratio)
    const grad = ctx.createRadialGradient(sx - 3, sy - 3, 2, sx, sy, r)
    grad.addColorStop(0, i === 0 ? '#6ee7b7' : '#34d399')
    grad.addColorStop(1, i === 0 ? '#059669' : '#047857')
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill()

    if (i === 0) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(snake.dir.y, snake.dir.x))
      if (Math.sin(tiempo * 1.4) > 0.2) {
        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(19, 0); ctx.lineTo(22, -3); ctx.moveTo(19, 0); ctx.lineTo(22, 3); ctx.stroke()
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4, -5, 3.4, 0, Math.PI * 2); ctx.arc(4, 5, 3.4, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(5.5, -5, 1.7, 0, Math.PI * 2); ctx.arc(5.5, 5, 1.7, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
  }

  actualizarYDibujarParticulas(ctx, particulas)
  rafId = window.requestAnimationFrame(dibujarSnake)
}

function iniciar(): void {
  detenerTimer(); indicePregunta.value = 0
  snake.cuerpo = [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }]
  snake.dir = { x: 1, y: 0 }; snake.sigDir = { x: 1, y: 0 }
  snake.puntaje = 0; snake.vidas = 3; snake.estado = 'jugando'
  snake.feedback = 'Dirige la serpiente hacia la manzana (1, 2 o 3) correcta.'
  reubicarComidas()

  timerId = window.setInterval(() => {
    if (snake.estado !== 'jugando') return
    snake.dir = { ...snake.sigDir }
    const cab = snake.cuerpo[0]
    const nx = (cab.x + snake.dir.x + snake.tamano) % snake.tamano
    const ny = (cab.y + snake.dir.y + snake.tamano) % snake.tamano
    if (snake.cuerpo.some((seg) => seg.x === nx && seg.y === ny)) {
      snake.vidas -= 1; snake.cuerpo = [{ x: 5, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 7 }]
      reproducirSonidoArcade('error')
      if (snake.vidas <= 0) { snake.estado = 'gameover'; detenerTimer() }
      return
    }
    snake.cuerpo.unshift({ x: nx, y: ny })
    const comida = snake.comidas.find((c) => c.x === nx && c.y === ny)
    if (comida) {
      const preg = preguntaActual.value
      if (comida.idx === preg.indice_correcto) {
        snake.puntaje += 100; reproducirSonidoArcade('moneda')
        crearExplosionParticulas(particulas, nx * 30 + 15, ny * 30 + 15, ['#34d399', '#fbbf24', '#ffffff'], 22)
        snake.feedback = `¡Correcto! ${preg.explicacion || preg.opciones[comida.idx]}`
        if (indicePregunta.value + 1 < props.preguntas.length) { indicePregunta.value += 1; reubicarComidas() }
        else { snake.estado = 'victoria'; reproducirSonidoArcade('victoria'); detenerTimer() }
      } else {
        snake.cuerpo.pop(); snake.vidas -= 1; reproducirSonidoArcade('error')
        snake.feedback = 'Opción incorrecta. Intenta con otro número.'
        reubicarComidas()
        if (snake.vidas <= 0) { snake.estado = 'gameover'; detenerTimer() }
      }
    } else snake.cuerpo.pop()
  }, 185)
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
onMounted(() => { window.addEventListener('keydown', onKeyDown); rafId = window.requestAnimationFrame(dibujarSnake) })
onBeforeUnmount(() => { detenerTimer(); if (rafId) cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown) })
</script>

<template>
  <div class="space-y-3.5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Ronda {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-emerald-400">Puntaje: {{ snake.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ '♥'.repeat(Math.max(0, snake.vidas)) }}</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950">{{ snake.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Culebrita' }}</button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
      <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
      <div class="mt-2 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-amber-300">{{ idx + 1 }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[390px] overflow-hidden rounded-2xl border-4 border-emerald-900 bg-slate-950 shadow-2xl">
      <canvas ref="canvasRef" width="420" height="420" class="block w-full" />
      <div v-if="snake.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/82 p-5 text-center text-white">
        <h4 class="text-base font-black text-emerald-400">{{ snake.estado === 'victoria' ? '¡MISIÓN CUMPLIDA!' : snake.estado === 'gameover' ? 'FIN DE PARTIDA' : 'SERPIENTE ARCADE' }}</h4>
        <p class="mt-1 max-w-xs text-xs text-slate-200">{{ snake.feedback || 'Captura la manzana con el número de la respuesta correcta.' }}</p>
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
