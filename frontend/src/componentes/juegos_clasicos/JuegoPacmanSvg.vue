<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoPacmanSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Pac-Man en HTML5 Canvas 2D a 60 FPS: laberinto neón
  brillante, Pac-Man animado con boca giratoria según dirección, fantasmas con
  falda ondulada y ojos direccionados, esferas brillantes y partículas.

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
  x: 5, y: 4, dx: 1, dy: 0, puntaje: 0, vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover', feedback: '',
  fantasmas: [
    { x: 1, y: 1, dx: 1, dy: 0, color: '#fb7185' },
    { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' },
  ],
  orbes: [{ id: 1, idx: 0, x: 1, y: 7 }, { id: 2, idx: 1, x: 9, y: 1 }, { id: 3, idx: 2, x: 5, y: 7 }],
})

const particulas: ParticulaArcade[] = []
let timerId: number | null = null
let rafId: number | null = null
let tiempo = 0

const esPared = (x: number, y: number): boolean =>
  y < 0 || y >= MAPA.length || x < 0 || x >= MAPA[0].length || MAPA[y][x] === 1

function detenerTimer(): void {
  if (timerId !== null) { window.clearInterval(timerId); timerId = null }
}

/** Renderiza el laberinto neón, fantasmas clásicos y Pac-Man rotatorio. */
function dibujarLaberinto(): void {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  tiempo += 0.14
  const C = 40
  ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, 440, 360)

  // Paredes neón y puntos de energía
  for (let r = 0; r < MAPA.length; r++) {
    for (let c = 0; c < MAPA[0].length; c++) {
      if (MAPA[r][c] === 1) {
        trazarRectRedondeado(ctx, c * C + 3, r * C + 3, C - 6, C - 6, 8)
        ctx.fillStyle = '#0f172a'; ctx.fill()
        ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2.2; ctx.stroke()
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)'
        ctx.beginPath(); ctx.arc(c * C + 20, r * C + 20, 2.5, 0, Math.PI * 2); ctx.fill()
      }
    }
  }

  // Orbes dorados pulsantes 1, 2, 3
  const pulso = 1 + Math.sin(tiempo * 0.8) * 0.08
  for (const o of pacman.orbes) {
    const ox = o.x * C + 20, oy = o.y * C + 20
    ctx.save()
    ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 12
    const g = ctx.createRadialGradient(ox - 4, oy - 4, 2, ox, oy, 15 * pulso)
    g.addColorStop(0, '#fef08a'); g.addColorStop(1, '#d97706')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, 14 * pulso, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#0f172a'; ctx.font = '900 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center'
    ctx.fillText(String(o.id), ox, oy + 5)
  }

  // Fantasmas clásicos con falda ondulada y ojos direccionados
  for (const f of pacman.fantasmas) {
    const fx = f.x * C + 20, fy = f.y * C + 20
    ctx.save(); ctx.fillStyle = f.color
    ctx.beginPath(); ctx.arc(fx, fy - 2, 13, Math.PI, 0)
    ctx.lineTo(fx + 13, fy + 13)
    for (let k = 2; k >= -2; k--) {
      const wave = Math.sin(tiempo + k) * 2
      ctx.lineTo(fx + k * 5.2, fy + 10 + (k % 2 === 0 ? 3 : -2) + wave)
    }
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(fx - 4.5, fy - 3, 3.6, 0, Math.PI * 2); ctx.arc(fx + 4.5, fy - 3, 3.6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#0f172a'
    ctx.beginPath(); ctx.arc(fx - 4.5 + f.dx * 1.5, fy - 3 + f.dy * 1.5, 1.8, 0, Math.PI * 2); ctx.arc(fx + 4.5 + f.dx * 1.5, fy - 3 + f.dy * 1.5, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  // Pac-Man con boca animada rotando según dirección
  const px = pacman.x * C + 20, py = pacman.y * C + 20
  const angDir = Math.atan2(pacman.dy, pacman.dx)
  const apertura = Math.abs(Math.sin(tiempo * 1.1)) * 0.42 + 0.06
  ctx.save(); ctx.translate(px, py); ctx.rotate(angDir)
  ctx.shadowColor = '#facc15'; ctx.shadowBlur = 10
  ctx.fillStyle = '#facc15'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 14.5, apertura, Math.PI * 2 - apertura); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(2, -7, 2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  actualizarYDibujarParticulas(ctx, particulas)
  rafId = window.requestAnimationFrame(dibujarLaberinto)
}

function iniciar(): void {
  detenerTimer(); indicePregunta.value = 0; pacman.x = 5; pacman.y = 4; pacman.dx = 1; pacman.dy = 0
  pacman.puntaje = 0; pacman.vidas = 3; pacman.estado = 'jugando'
  pacman.feedback = 'Come la esfera dorada (1, 2 o 3) con la respuesta correcta.'
  pacman.fantasmas = [{ x: 1, y: 1, dx: 1, dy: 0, color: '#fb7185' }, { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' }]
  let tick = 0
  timerId = window.setInterval(() => {
    if (pacman.estado !== 'jugando') return
    tick += 1
    if (!esPared(pacman.x + pacman.dx, pacman.y + pacman.dy)) { pacman.x += pacman.dx; pacman.y += pacman.dy }
    if (tick % 2 === 0) {
      const dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]
      for (const f of pacman.fantasmas) {
        if (!esPared(f.x + f.dx, f.y + f.dy) && Math.random() > 0.25) { f.x += f.dx; f.y += f.dy }
        else {
          const v = dirs.filter((d) => !esPared(f.x + d.dx, f.y + d.dy))
          if (v.length) { const d = v[Math.floor(Math.random() * v.length)]; f.dx = d.dx; f.dy = d.dy; f.x += d.dx; f.y += d.dy }
        }
      }
    }
    if (pacman.fantasmas.some((f) => f.x === pacman.x && f.y === pacman.y)) {
      pacman.vidas -= 1; pacman.x = 5; pacman.y = 4; reproducirSonidoArcade('error')
      pacman.feedback = 'Un fantasma te alcanzó.'
      if (pacman.vidas <= 0) { pacman.estado = 'gameover'; detenerTimer() }
      return
    }
    const orbe = pacman.orbes.find((o) => o.x === pacman.x && o.y === pacman.y)
    if (orbe) {
      const preg = preguntaActual.value
      if (orbe.idx === preg.indice_correcto) {
        pacman.puntaje += 120; reproducirSonidoArcade('moneda')
        crearExplosionParticulas(particulas, orbe.x * 40 + 20, orbe.y * 40 + 20, ['#facc15', '#34d399', '#ffffff'], 22)
        pacman.feedback = `¡Correcto! ${preg.explicacion || preg.opciones[orbe.idx]}`
        if (indicePregunta.value + 1 < props.preguntas.length) { indicePregunta.value += 1; pacman.x = 5; pacman.y = 4 }
        else { pacman.estado = 'victoria'; reproducirSonidoArcade('victoria'); detenerTimer() }
      } else {
        pacman.vidas -= 1; pacman.x = 5; pacman.y = 4; reproducirSonidoArcade('error')
        pacman.feedback = 'Esfera incorrecta. Intenta de nuevo.'
        if (pacman.vidas <= 0) { pacman.estado = 'gameover'; detenerTimer() }
      }
    }
  }, 220)
}

function girar(dx: number, dy: number): void { if (pacman.estado === 'listo') iniciar(); pacman.dx = dx; pacman.dy = dy }
function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || pacman.estado !== 'jugando') return
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); girar(0, -1) }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); girar(0, 1) }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); girar(-1, 0) }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); girar(1, 0) }
}

watch(() => props.preguntas, () => { detenerTimer(); pacman.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => { window.addEventListener('keydown', onKeyDown); rafId = window.requestAnimationFrame(dibujarLaberinto) })
onBeforeUnmount(() => { detenerTimer(); if (rafId) cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown) })
</script>

<template>
  <div class="space-y-3.5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Reto {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-amber-300">Puntaje: {{ pacman.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ '♥'.repeat(Math.max(0, pacman.vidas)) }}</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300">{{ pacman.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Pac-Man' }}</button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
      <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
      <div class="mt-2 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">{{ idx + 1 }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[440px] overflow-hidden rounded-2xl border-4 border-indigo-900 bg-slate-950 shadow-2xl">
      <canvas ref="canvasRef" width="440" height="360" class="block w-full" />
      <div v-if="pacman.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/82 p-5 text-center text-white">
        <h4 class="text-base font-black text-amber-300">{{ pacman.estado === 'victoria' ? '¡LABERINTO SUPERADO!' : pacman.estado === 'gameover' ? 'FIN DE PARTIDA' : 'PAC-MAN NEÓN' }}</h4>
        <p class="mt-1 max-w-xs text-xs text-slate-200">{{ pacman.feedback || 'Muévete con flechas/WASD hacia la esfera correcta.' }}</p>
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
