<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoMarioSvg.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego educativo tipo Plataformas 2D (Mario) sobre SVG para responder retos
  operativos saltando debajo del bloque A, B o C correcto.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'

const props = defineProps<{ preguntas: PreguntaJuegoClasico[] }>()

// [BLOQUE 2 - ESTADO FÍSICO Y LÓGICA DEL PLATAFORMERO]:
const indicePregunta = ref(0)
const preguntaActual = computed(() => props.preguntas[indicePregunta.value] || props.preguntas[0])

const mario = reactive({
  x: 42,
  y: 186,
  vy: 0,
  enSuelo: true,
  puntaje: 0,
  vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
  bloquesGolpeados: [] as number[],
  movIzq: false,
  movDer: false,
})

const bloquesMario = [
  { idx: 0, x: 115, y: 112, letra: 'A' },
  { idx: 1, x: 225, y: 112, letra: 'B' },
  { idx: 2, x: 335, y: 112, letra: 'C' },
]

let timerId: number | null = null
function detenerTimer(): void {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

function evaluarBloque(idx: number): void {
  const preg = preguntaActual.value
  if (idx === preg.indice_correcto) {
    mario.puntaje += 100
    mario.feedback = `Correcto: ${preg.explicacion || preg.opciones[idx]}`
    if (indicePregunta.value + 1 < props.preguntas.length) {
      indicePregunta.value += 1
      mario.bloquesGolpeados = []
      mario.x = 42
    } else {
      mario.estado = 'victoria'
      detenerTimer()
    }
  } else {
    mario.bloquesGolpeados.push(idx)
    mario.vidas -= 1
    mario.feedback = 'Bloque incorrecto. Intenta con otra opción.'
    if (mario.vidas <= 0) {
      mario.estado = 'gameover'
      detenerTimer()
    }
  }
}

function iniciar(): void {
  detenerTimer()
  indicePregunta.value = 0
  mario.x = 42
  mario.y = 186
  mario.vy = 0
  mario.enSuelo = true
  mario.puntaje = 0
  mario.vidas = 3
  mario.estado = 'jugando'
  mario.feedback = 'Muévete con A/D o Flechas y salta con W/Espacio debajo del bloque correcto.'
  mario.bloquesGolpeados = []

  timerId = window.setInterval(() => {
    if (mario.estado !== 'jugando') return
    if (mario.movIzq) mario.x = Math.max(16, mario.x - 6)
    if (mario.movDer) mario.x = Math.min(436, mario.x + 6)
    if (!mario.enSuelo || mario.vy !== 0) {
      mario.y += mario.vy
      mario.vy += 1.35
      if (mario.vy < 0 && mario.y <= 144 && mario.y >= 118) {
        for (const blq of bloquesMario) {
          if (mario.x + 22 > blq.x && mario.x < blq.x + 42 && !mario.bloquesGolpeados.includes(blq.idx)) {
            mario.vy = 2
            evaluarBloque(blq.idx)
            break
          }
        }
      }
      if (mario.y >= 186) {
        mario.y = 186
        mario.vy = 0
        mario.enSuelo = true
      }
    }
  }, 32)
}

function saltar(): void {
  if (mario.estado === 'listo') iniciar()
  if (mario.estado === 'jugando' && mario.enSuelo) {
    mario.vy = -14.5
    mario.enSuelo = false
  }
}

function moverPaso(dx: number): void {
  if (mario.estado === 'listo') iniciar()
  if (mario.estado === 'jugando') mario.x = Math.min(436, Math.max(16, mario.x + dx))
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

watch(() => props.preguntas, () => { detenerTimer(); mario.estado = 'listo'; indicePregunta.value = 0 })
onMounted(() => { window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp) })
onBeforeUnmount(() => { detenerTimer(); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp) })
</script>

<!-- [BLOQUE 3 - ESCENARIO Y CONTROLES]: -->
<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
      <div class="flex items-center gap-4 text-xs font-bold">
        <span>Nivel {{ indicePregunta + 1 }}/{{ preguntas.length }}</span>
        <span class="text-amber-300">Puntaje: {{ mario.puntaje }}</span>
        <span class="text-rose-400">Vidas: {{ mario.vidas }}/3</span>
      </div>
      <button type="button" @click="iniciar" class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400">
        {{ mario.estado === 'jugando' ? 'Reiniciar Nivel' : 'Iniciar Plataformas' }}
      </button>
    </div>

    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
      <p class="font-black text-[#26287A]">Pregunta {{ indicePregunta + 1 }}: {{ preguntaActual.pregunta }}</p>
      <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
        <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">{{ ['A', 'B', 'C'][idx] }}</span>
          <span>{{ op }}</span>
        </div>
      </div>
    </div>

    <div class="relative mx-auto max-w-[520px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-sky-400 shadow-xl">
      <svg viewBox="0 0 480 260" class="w-full">
        <rect width="480" height="220" fill="#38bdf8" />
        <ellipse cx="90" cy="48" rx="34" ry="14" fill="#ffffff" opacity="0.85" />
        <ellipse cx="320" cy="40" rx="40" ry="15" fill="#ffffff" opacity="0.85" />
        <rect x="0" y="218" width="480" height="42" fill="#b45309" />
        <rect x="0" y="214" width="480" height="8" fill="#16a34a" />
        <line x1="448" y1="88" x2="448" y2="214" stroke="#f8fafc" stroke-width="4" />
        <polygon points="448,90 422,102 448,114" fill="#10b981" />

        <g v-for="blq in bloquesMario" :key="blq.idx">
          <rect :x="blq.x" :y="blq.y" width="42" height="36" rx="6" :fill="mario.bloquesGolpeados.includes(blq.idx) ? '#94a3b8' : '#f59e0b'" stroke="#78350f" stroke-width="3" />
          <text :x="blq.x + 21" :y="blq.y + 24" text-anchor="middle" font-size="16" font-weight="900" fill="#0f172a">{{ blq.letra }}</text>
        </g>

        <g :transform="`translate(${mario.x}, ${mario.y})`">
          <rect x="4" y="0" width="20" height="10" rx="4" fill="#dc2626" />
          <rect x="5" y="10" width="18" height="10" rx="3" fill="#fde68a" />
          <rect x="3" y="20" width="22" height="10" rx="3" fill="#26287A" />
        </g>
      </svg>

      <div v-if="mario.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-5 text-center text-white backdrop-blur-xs">
        <h4 class="text-base font-black">
          {{ mario.estado === 'victoria' ? '¡NIVEL COMPLETADO!' : mario.estado === 'gameover' ? 'INTENTA DE NUEVO' : 'TIPO MARIO OPERATIVO' }}
        </h4>
        <p class="mt-1 max-w-sm text-xs text-slate-200">{{ mario.feedback || 'Salta bajo el bloque A, B o C correcto.' }}</p>
        <button type="button" @click="iniciar" class="mt-3 rounded-full bg-emerald-500 px-6 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400">
          {{ mario.estado === 'listo' ? 'Jugar Ahora' : 'Volver a Jugar' }}
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-3">
      <button type="button" @click="moverPaso(-26)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 shadow-xs hover:bg-slate-100">← Izquierda</button>
      <button type="button" @click="saltar" class="rounded-full bg-[#26287A] px-6 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1d2068]">Saltar (Espacio)</button>
      <button type="button" @click="moverPaso(26)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 shadow-xs hover:bg-slate-100">Derecha →</button>
    </div>
  </div>
</template>
