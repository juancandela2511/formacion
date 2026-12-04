<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SupervisorCamaraProctoring.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Vigilancia biométrica por cámara web en tiempo real (Proctoring Anti-Fraude)
  durante quices diarios y evaluación final. Exige permisos reales de cámara y
  verifica estrictamente que haya exactamente 1 rostro frente a la pantalla;
  bloquea automáticamente si se deniega la cámara, si no hay rostro o si
  aparecen 2 o más personas.

¿Con qué otros archivos se conecta?
  - Delega detección facial y dibujo al módulo: `./proctoring/analizador_fotogramas_camara.ts`.
  - Consumido por: `../vistas/aprendiz/PantallaQuizProctoring.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  cargarMediaPipeDetector,
  crearFaceDetectorNativo,
  detectarRostrosPorCromaticidadCanvas,
  dibujarRecuadrosEnVisor,
  type CajaRostro,
  type FaceDetectorNativo,
  type MediaPipeDetector,
} from './proctoring/analizador_fotogramas_camara'

const propiedades = defineProps<{ activo: boolean }>()

const emitir = defineEmits<{
  (
    evento: 'cambioBloqueo',
    datos: { bloqueado: boolean; personasDetectadas: number; motivo: string },
  ): void
}>()

// [BLOQUE 2 - ESTADO DE CÁMARA Y DETECCIÓN]:
const videoRef = ref<HTMLVideoElement | null>(null)
const canvasOverlayRef = ref<HTMLCanvasElement | null>(null)
const camaraConectada = ref(false)
const camaraDenegada = ref(false)
const personasEnPantalla = ref(0)
const motorDeteccionActivo = ref('Inicializando detector facial IA...')
const mensajeEstadoCamara = ref('Solicitando permiso de cámara web...')

let streamCamara: MediaStream | null = null
let intervaloDeteccion: number | null = null
let canvasOculto: HTMLCanvasElement | null = null
let detectorMediaPipe: MediaPipeDetector | null = null
let detectorNativo: FaceDetectorNativo | null = null
let lecturasMultiplesConsecutivas = 0

// [BLOQUE 3 - EVALUACIÓN ESTRICTA DE BLOQUEO]:
function evaluarEstadoBloqueo(cantidad: number, cajas: CajaRostro[] = []): void {
  personasEnPantalla.value = cantidad
  dibujarRecuadrosEnVisor(canvasOverlayRef.value, videoRef.value, cajas, cantidad)

  if (cantidad >= 2) {
    const motivo = `Se detectaron ${cantidad} personas frente a la cámara. El cuestionario se ha BLOQUEADO por seguridad.`
    mensajeEstadoCamara.value = motivo
    emitir('cambioBloqueo', { bloqueado: true, personasDetectadas: cantidad, motivo })
  } else if (cantidad === 0) {
    const motivo =
      'No se detecta ningún rostro frente a la cámara. Ubícate frente a la pantalla con buena iluminación.'
    mensajeEstadoCamara.value = motivo
    emitir('cambioBloqueo', { bloqueado: true, personasDetectadas: 0, motivo })
  } else {
    mensajeEstadoCamara.value = '1 sola persona identificada en cámara. Cuestionario habilitado.'
    emitir('cambioBloqueo', { bloqueado: false, personasDetectadas: 1, motivo: '' })
  }
}

async function analizarFrameDeVideo(): Promise<void> {
  const video = videoRef.value
  if (!camaraConectada.value || !video || video.readyState < 2) return

  if (detectorMediaPipe) {
    try {
      const res = detectorMediaPipe.detectForVideo(video, performance.now())
      const cajas: CajaRostro[] = (res?.detections || [])
        .filter((d) => d.boundingBox)
        .map((d) => ({
          x: d.boundingBox!.originX,
          y: d.boundingBox!.originY,
          ancho: d.boundingBox!.width,
          alto: d.boundingBox!.height,
        }))
      evaluarEstadoBloqueo(cajas.length, cajas)
      return
    } catch {
      // Continuar a detector secundario
    }
  }

  if (detectorNativo) {
    try {
      const rostros = await detectorNativo.detect(video)
      const cajas = (rostros || []).map((r) => ({
        x: r.boundingBox.x,
        y: r.boundingBox.y,
        ancho: r.boundingBox.width,
        alto: r.boundingBox.height,
      }))
      evaluarEstadoBloqueo(cajas.length, cajas)
      return
    } catch {
      // Continuar a analizador YCbCr
    }
  }

  if (!canvasOculto) canvasOculto = document.createElement('canvas')
  const cajasCanvas = detectarRostrosPorCromaticidadCanvas(video, canvasOculto)
  if (cajasCanvas.length >= 2) {
    lecturasMultiplesConsecutivas += 1
    if (lecturasMultiplesConsecutivas >= 2) {
      evaluarEstadoBloqueo(cajasCanvas.length, cajasCanvas)
      return
    }
  } else {
    lecturasMultiplesConsecutivas = 0
  }
  evaluarEstadoBloqueo(cajasCanvas.length === 0 ? 0 : 1, cajasCanvas.slice(0, 1))
}

// [BLOQUE 4 - CICLO DE VIDA DE LA CÁMARA]:
async function iniciarCamara(): Promise<void> {
  detenerCamara()
  if (!propiedades.activo) return
  camaraDenegada.value = false
  mensajeEstadoCamara.value = 'Solicitando acceso obligatorio a cámara web...'

  cargarMediaPipeDetector().then((det) => {
    if (det) {
      detectorMediaPipe = det
      motorDeteccionActivo.value = 'IA MediaPipe BlazeFace (Multi-Rostro)'
    }
  })

  detectorNativo = crearFaceDetectorNativo()
  if (!detectorMediaPipe) {
    motorDeteccionActivo.value = detectorNativo
      ? 'FaceDetector Nativo del Navegador'
      : 'Escáner Facial Multi-Región en Vivo'
  }

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Navegador sin soporte de cámara web.')
    }
    streamCamara = await navigator.mediaDevices.getUserMedia({
      video: { width: 320, height: 240, facingMode: 'user' },
      audio: false,
    })
    if (videoRef.value) {
      videoRef.value.srcObject = streamCamara
      await videoRef.value.play().catch(() => {})
    }
    camaraConectada.value = true
    analizarFrameDeVideo()
    intervaloDeteccion = window.setInterval(analizarFrameDeVideo, 650)
  } catch {
    camaraConectada.value = false
    camaraDenegada.value = true
    personasEnPantalla.value = 0
    const motivo =
      'Cámara bloqueada o no detectada. Concede permisos de cámara en el navegador para habilitar la evaluación.'
    mensajeEstadoCamara.value = motivo
    emitir('cambioBloqueo', { bloqueado: true, personasDetectadas: 0, motivo })
  }
}

function detenerCamara(): void {
  if (intervaloDeteccion !== null) {
    clearInterval(intervaloDeteccion)
    intervaloDeteccion = null
  }
  if (streamCamara) {
    streamCamara.getTracks().forEach((t) => t.stop())
    streamCamara = null
  }
  camaraConectada.value = false
}

watch(
  () => propiedades.activo,
  (nuevo) => (nuevo ? iniciarCamara() : detenerCamara()),
)
onMounted(() => {
  if (propiedades.activo) iniciarCamara()
})
onBeforeUnmount(() => detenerCamara())
</script>

<!-- [BLOQUE 5 - VISOR DE PROCTORING EN VIVO]: -->
<template>
  <section
    class="rounded-[2.25rem] border p-5 shadow-md transition"
    :class="
      camaraDenegada || personasEnPantalla !== 1
        ? 'border-rose-400 bg-rose-50 text-rose-950'
        : 'border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/50 text-slate-800'
    "
  >
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <div class="relative h-24 w-36 overflow-hidden rounded-[1.5rem] border-2 border-slate-800 bg-slate-950 shadow-md ring-4 ring-emerald-200/60">
          <video ref="videoRef" autoplay playsinline muted class="h-full w-full object-cover"></video>
          <canvas ref="canvasOverlayRef" class="pointer-events-none absolute inset-0 h-full w-full object-cover"></canvas>
          <div class="absolute top-1.5 left-1.5 flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
            <span class="h-2 w-2 rounded-full" :class="personasEnPantalla === 1 ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500 animate-ping'"></span>
            <span>{{ personasEnPantalla }} {{ personasEnPantalla === 1 ? 'rostro' : 'rostros' }}</span>
          </div>
        </div>

        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black"
              :class="personasEnPantalla === 1 && !camaraDenegada ? 'bg-emerald-200 text-emerald-950' : 'bg-rose-600 text-white'"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>
                {{
                  camaraDenegada
                    ? 'CÁMARA REQUERIDA PARA EVALUAR'
                    : personasEnPantalla === 1
                      ? 'CÁMARA EN VIVO: 1 SOLA PERSONA'
                      : personasEnPantalla === 0
                        ? 'BLOQUEO: SIN ROSTRO EN CÁMARA'
                        : `BLOQUEO DE SEGURIDAD: ${personasEnPantalla} PERSONAS`
                }}
              </span>
            </span>
            <span class="rounded-full bg-slate-200/80 px-3 py-1 text-[10px] font-bold text-slate-700">
              Motor: {{ motorDeteccionActivo }}
            </span>
          </div>
          <p class="mt-1.5 text-xs font-bold">{{ mensajeEstadoCamara }}</p>
        </div>
      </div>

      <button
        v-if="camaraDenegada || !camaraConectada"
        type="button"
        @click="iniciarCamara"
        class="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-rose-700"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
          <path d="M21 2v6h-6" />
          <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
          <path d="M3 22v-6h6" />
          <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        </svg>
        <span>Reintentar Cámara</span>
      </button>
    </div>
  </section>
</template>
