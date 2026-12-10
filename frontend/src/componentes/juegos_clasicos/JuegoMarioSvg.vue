<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoMarioSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego de plataformas 2D ilustrado en HTML5 Canvas 2D a 60 FPS: personaje
  animado con gorra y piernas en movimiento, colinas, nubes, tubería, bandera,
  bloques sorpresa 3D con rebote y explosión de monedas/partículas.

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
const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const mario = reactive({
  x: 48, y: 204, vy: 0, enSuelo: true, mirando: 1, paso: 0,
  puntaje: 0, vidas: 3, estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '', bloquesGolpeados: [] as number[], movIzq: false, movDer: false,
})

const bloques = [
  { idx: 0, x: 118, y: 112, letra: 'A', rebote: 0 },
  { idx: 1, x: 238, y: 112, letra: 'B', rebote: 0 },
  { idx: 2, x: 358, y: 112, letra: 'C', rebote: 0 },
]
const particulas: ParticulaArcade[] = []
let rafId: number | null = null
let tiempo = 0

function evaluarBloque(idx: number): void {
  const preg = preguntaActual.value
  const blq = bloques[idx]
  blq.rebote = -10
  if (idx === preg.indice_correcto) {
    mario.puntaje += 100
    reproducirSonidoArcade('moneda')
    crearExplosionParticulas(particulas, blq.x + 24, blq.y, ['#fbbf24', '#34d399', '#ffffff'], 24)
    mario.feedback = `¡Correcto! ${preg.explicacion || preg.opciones[idx]}`
    if (indicePregunta.value + 1 < props.preguntas.length) {
      indicePregunta.value += 1
      mario.bloquesGolpeados = []
      mario.x = 48
    } else {
      mario.estado = 'victoria'
      reproducirSonidoArcade('victoria')
    }
  } else {
    mario.bloquesGolpeados.push(idx)
    mario.vidas -= 1
    reproducirSonidoArcade('error')
    crearExplosionParticulas(particulas, blq.x + 24, blq.y + 20, ['#f43f5e', '#fb7185'], 14)
    mario.feedback = 'Bloque incorrecto. Prueba con otra opción.'
    if (mario.vidas <= 0) mario.estado = 'gameover'
  }
}

/** Dibuja el escenario ilustrado y el personaje animado en Canvas 2D. */
function dibujarEscena(): void {
  const ctx = canvasRef.value?.getContext('2d')
  if (!ctx) return
  tiempo += 0.04
  const W = 520, H = 280

  const cielo = ctx.createLinearGradient(0, 0, 0, 232)
  cielo.addColorStop(0, '#0284c7'); cielo.addColorStop(0.65, '#38bdf8'); cielo.addColorStop(1, '#bae6fd')
  ctx.fillStyle = cielo; ctx.fillRect(0, 0, W, H)

  // Nubes animadas
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 190 + tiempo * 12) % (W + 100)) - 50
    const cy = 42 + (i % 2) * 22
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.arc(cx + 18, cy - 6, 20, 0, Math.PI * 2); ctx.arc(cx + 38, cy, 15, 0, Math.PI * 2); ctx.fill()
  }

  // Colinas con volumen
  ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(110, 240, 88, Math.PI, 0); ctx.fill()
  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(380, 246, 105, Math.PI, 0); ctx.fill()

  // Tubería clásica derecha
  const gradTubo = ctx.createLinearGradient(452, 0, 496, 0)
  gradTubo.addColorStop(0, '#15803d'); gradTubo.addColorStop(0.35, '#4ade80'); gradTubo.addColorStop(1, '#14532d')
  ctx.fillStyle = gradTubo; ctx.fillRect(458, 184, 34, 48)
  trazarRectRedondeado(ctx, 452, 174, 46, 14, 4); ctx.fill(); ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2; ctx.stroke()

  // Suelo de ladrillo y césped
  ctx.fillStyle = '#92400e'; ctx.fillRect(0, 232, W, 48)
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.5
  for (let gx = 0; gx < W; gx += 26) { ctx.strokeRect(gx, 240, 26, 20); ctx.strokeRect(gx - 13, 260, 26, 20) }
  ctx.fillStyle = '#22c55e'; ctx.fillRect(0, 228, W, 10)
  ctx.fillStyle = '#4ade80'; ctx.fillRect(0, 228, W, 3)

  // Bloques sorpresa 3D A, B, C
  for (const blq of bloques) {
    if (blq.rebote < 0) blq.rebote += 1.5
    const by = blq.y + blq.rebote
    const usado = mario.bloquesGolpeados.includes(blq.idx)
    const grad = ctx.createLinearGradient(blq.x, by, blq.x, by + 42)
    grad.addColorStop(0, usado ? '#94a3b8' : '#fde047')
    grad.addColorStop(1, usado ? '#64748b' : '#d97706')
    trazarRectRedondeado(ctx, blq.x, by, 48, 42, 8); ctx.fillStyle = grad; ctx.fill()
    ctx.strokeStyle = usado ? '#475569' : '#78350f'; ctx.lineWidth = 2.5; ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.fillRect(blq.x + 6, by + 4, 36, 4)
    ctx.fillStyle = '#0f172a'; ctx.font = '900 18px "Segoe UI", sans-serif'; ctx.textAlign = 'center'
    ctx.fillText(blq.letra, blq.x + 24, by + 28)
  }

  // Héroe ilustrado (cabeza, gorra, ojos, overol, piernas animadas)
  ctx.save()
  ctx.translate(mario.x + 16, mario.y)
  if (mario.mirando < 0) ctx.scale(-1, 1)
  const oscPie = mario.enSuelo && (mario.movIzq || mario.movDer) ? Math.sin(mario.paso) * 5 : 0
  ctx.fillStyle = '#451a03'
  ctx.beginPath(); ctx.ellipse(-5 + oscPie, 24, 6, 4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(6 - oscPie, 24, 6, 4, 0, 0, Math.PI * 2); ctx.fill()
  trazarRectRedondeado(ctx, -10, 6, 20, 16, 6); ctx.fillStyle = '#1d4ed8'; ctx.fill()
  ctx.fillStyle = '#ef4444'; ctx.fillRect(-10, 6, 20, 7)
  ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, 14, 2, 0, Math.PI * 2); ctx.arc(4, 14, 2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fed7aa'; ctx.beginPath(); ctx.arc(0, -3, 10, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(4, -5, 1.8, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#451a03'; ctx.fillRect(1, -1, 8, 2.5)
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -8, 10.5, Math.PI, 0); ctx.fill()
  ctx.fillRect(-2, -10, 15, 4)
  ctx.restore()

  actualizarYDibujarParticulas(ctx, particulas)
}

function bucleJuego(): void {
  if (mario.estado === 'jugando') {
    if (mario.movIzq) { mario.x = Math.max(12, mario.x - 4.4); mario.mirando = -1; mario.paso += 0.35 }
    if (mario.movDer) { mario.x = Math.min(420, mario.x + 4.4); mario.mirando = 1; mario.paso += 0.35 }
    if (!mario.enSuelo || mario.vy !== 0) {
      mario.y += mario.vy; mario.vy += 0.85
      if (mario.vy < 0 && mario.y <= 162 && mario.y >= 122) {
        for (const blq of bloques) {
          if (mario.x + 26 > blq.x && mario.x + 6 < blq.x + 48 && !mario.bloquesGolpeados.includes(blq.idx)) {
            mario.vy = 2; evaluarBloque(blq.idx); break
          }
        }
      }
      if (mario.y >= 204) { mario.y = 204; mario.vy = 0; mario.enSuelo = true }
    }
  }
  dibujarEscena()
  rafId = window.requestAnimationFrame(bucleJuego)
}

function iniciar(): void {
  indicePregunta.value = 0; mario.x = 48; mario.y = 204; mario.vy = 0; mario.enSuelo = true
  mario.puntaje = 0; mario.vidas = 3; mario.estado = 'jugando'; mario.bloquesGolpeados = []
  mario.feedback = 'Muévete con A/D o Flechas y salta con Espacio debajo del bloque correcto.'
}
function saltar(): void {
  if (mario.estado === 'listo') iniciar()
  if (mario.estado === 'jugando' && mario.enSuelo) { mario.vy = -12.6; mario.enSuelo = false; reproducirSonidoArcade('salto') }
}
function moverPaso(dx: number): void {
  if (mario.estado === 'listo') iniciar()
  if (mario.estado === 'jugando') { mario.x = Math.min(420, Math.max(12, mario.x + dx)); mario.mirando = dx >= 0 ? 1 : -1 }
}

function onKeyDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || mario.estado !== 'jugando') return
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); mario.movIzq = true }
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); mario.movDer = true }
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); saltar() }
}
function onKeyUp(e: KeyboardEvent): void {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') mario.movIzq = false
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') mario.movDer = false
}

watch(() => props.preguntas, () => { mario.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => { window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); rafId = window.requestAnimationFrame(bucleJuego) })
onBeforeUnmount(() => { if (rafId) cancelAnimationFrame(rafId); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp) })
</script>

<template>
  <div class="space-y-3.5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Reto {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-amber-300">Puntaje: {{ mario.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ '♥'.repeat(Math.max(0, mario.vidas)) }}</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400">
        {{ mario.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Plataformas' }}
      </button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
      <p class="font-black text-[#26287A]">Pregunta {{ indicePregunta + 1 }}: {{ preguntaActual.pregunta }}</p>
      <div class="mt-2 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">{{ ['A', 'B', 'C'][idx] }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[540px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-sky-500 shadow-2xl">
      <canvas ref="canvasRef" width="520" height="280" class="block w-full" />
      <div v-if="mario.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/78 p-5 text-center text-white backdrop-blur-xs">
        <h4 class="text-base font-black text-amber-300">{{ mario.estado === 'victoria' ? '¡NIVEL COMPLETADO!' : mario.estado === 'gameover' ? 'INTENTA DE NUEVO' : 'AVENTURA PLATAFORMAS' }}</h4>
        <p class="mt-1 max-w-sm text-xs text-slate-200">{{ mario.feedback || 'Salta debajo del bloque A, B o C correcto.' }}</p>
        <button type="button" @click="iniciar" class="mt-3 rounded-full bg-emerald-400 px-6 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300">{{ mario.estado === 'listo' ? 'Jugar Ahora' : 'Volver a Jugar' }}</button>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-3">
      <button type="button" @click="moverPaso(-32)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 hover:bg-slate-100">← Izquierda</button>
      <button type="button" @click="saltar" class="rounded-full bg-[#26287A] px-6 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1d2068]">Saltar (Espacio)</button>
      <button type="button" @click="moverPaso(32)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 hover:bg-slate-100">Derecha →</button>
    </div>
  </div>
</template>
