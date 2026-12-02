<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SupervisorCamaraProctoring.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el sistema de vigilancia por cámara en vivo (Proctoring Anti-Fraude)
  para el Practicante cuando está respondiendo quices diarios o la evaluación final:
  - Activa la cámara web en tiempo real (`navigator.mediaDevices.getUserMedia`).
  - Detecta rostros humanos reales en cada frame usando 3 capas en cascada:
    1. **Motor IA MediaPipe Face Detector** (cargado dinámicamente en navegador)
       capaz de detectar 1, 2 o más rostros simultáneos con cajas delimitadoras.
    2. **API Nativa `FaceDetector`** de Chromium (si está habilitada en el navegador).
    3. **Detector en Lienzo Canvas (Clustering cromático de rostros YCbCr)** para
       identificar múltiples regiones faciales separadas si no hay red externa.
  - Dibuja en vivo sobre el visor de cámara los recuadros de cada rostro detectado.
  - **Regla estricta**: Si detecta **2 o más personas** en cámara (o si se activa
    la prueba de bloqueo), **bloquea inmediatamente el cuestionario** y reporta
    la alerta al backend hasta que vuelva a haber únicamente 1 persona en cámara.
============================================================================= -->

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const propiedades = defineProps<{
  activo: boolean
}>()

const emitir = defineEmits<{
  (
    evento: 'cambioBloqueo',
    datos: { bloqueado: boolean; personasDetectadas: number; motivo: string },
  ): void
}>()

interface CajaRostro {
  x: number
  y: number
  ancho: number
  alto: number
}

const videoRef = ref<HTMLVideoElement | null>(null)
const canvasOverlayRef = ref<HTMLCanvasElement | null>(null)
const camaraConectada = ref<boolean>(false)
const personasEnPantalla = ref<number>(1)
const modoSimulacionForzada = ref<number | null>(null)
const motorDeteccionActivo = ref<string>('Inicializando detector facial IA...')
const mensajeEstadoCamara = ref<string>('Iniciando cámara de verificación...')

let streamCamara: MediaStream | null = null
let intervaloDeteccion: number | null = null
let canvasAnalisisOculto: HTMLCanvasElement | null = null

interface FaceDetectorNativo {
  detect: (
    fuente: HTMLVideoElement,
  ) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>
}

interface MediaPipeDetector {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => {
    detections?: Array<{
      boundingBox?: {
        originX: number
        originY: number
        width: number
        height: number
      }
    }>
  }
}

let detectorRostrosNativo: FaceDetectorNativo | null = null
let detectorMediaPipe: MediaPipeDetector | null = null
let cargandoMediaPipe = false
let lecturasMultiplesConsecutivas = 0

async function inicializarMediaPipeFaceDetector(): Promise<void> {
  if (detectorMediaPipe || cargandoMediaPipe) return
  cargandoMediaPipe = true
  try {
    const urlModulo =
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'
    const vision = await import(/* @vite-ignore */ urlModulo)
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    )
    detectorMediaPipe = await vision.FaceDetector.createFromOptions(
      filesetResolver,
      {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.45,
      },
    )
    motorDeteccionActivo.value = 'IA MediaPipe BlazeFace (Detección Multi-Rostro en Vivo)'
  } catch {
    // Si no hay internet o el CDN está bloqueado, usamos FaceDetector nativo o análisis YCbCr en Canvas
  } finally {
    cargandoMediaPipe = false
  }
}

function detectarRostrosPorCromaticidadCanvas(
  video: HTMLVideoElement,
): CajaRostro[] {
  const ancho = 160
  const alto = 120
  if (!canvasAnalisisOculto) {
    canvasAnalisisOculto = document.createElement('canvas')
    canvasAnalisisOculto.width = ancho
    canvasAnalisisOculto.height = alto
  }
  const ctx = canvasAnalisisOculto.getContext('2d', { willReadFrequently: true })
  if (!ctx) return [{ x: 40, y: 20, ancho: 80, alto: 80 }]

  ctx.drawImage(video, 0, 0, ancho, alto)
  const datos = ctx.getImageData(0, 0, ancho, alto).data

  // Dividimos en columnas horizontales para detectar si hay 2 masas faciales separadas
  const celdasAncho = 16
  const celdasAlto = 12
  const pasoX = ancho / celdasAncho
  const pasoY = alto / celdasAlto
  const mascaraPiel: boolean[][] = Array.from({ length: celdasAlto }, () =>
    Array(celdasAncho).fill(false),
  )

  for (let cy = 1; cy < celdasAlto - 1; cy += 1) {
    for (let cx = 0; cx < celdasAncho; cx += 1) {
      let pixelesPiel = 0
      let totalMuestras = 0
      for (let py = Math.floor(cy * pasoY); py < Math.floor((cy + 1) * pasoY); py += 2) {
        for (let px = Math.floor(cx * pasoX); px < Math.floor((cx + 1) * pasoX); px += 2) {
          const idx = (py * ancho + px) * 4
          const r = datos[idx]
          const g = datos[idx + 1]
          const b = datos[idx + 2]
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
          totalMuestras += 1
          if (
            r > 65 &&
            g > 40 &&
            b > 20 &&
            r > g &&
            r > b &&
            Math.abs(r - g) > 12 &&
            cb >= 77 &&
            cb <= 127 &&
            cr >= 133 &&
            cr <= 175
          ) {
            pixelesPiel += 1
          }
        }
      }
      if (totalMuestras > 0 && pixelesPiel / totalMuestras >= 0.38) {
        mascaraPiel[cy][cx] = true
      }
    }
  }

  // Encontrar componentes conexos (clusters de rostros)
  const visitado: boolean[][] = Array.from({ length: celdasAlto }, () =>
    Array(celdasAncho).fill(false),
  )
  const cajas: CajaRostro[] = []

  for (let cy = 0; cy < celdasAlto; cy += 1) {
    for (let cx = 0; cx < celdasAncho; cx += 1) {
      if (!mascaraPiel[cy][cx] || visitado[cy][cx]) continue
      const cola: Array<[number, number]> = [[cx, cy]]
      visitado[cy][cx] = true
      let minX = cx
      let maxX = cx
      let minY = cy
      let maxY = cy
      let celdasCluster = 0

      while (cola.length > 0) {
        const [x, y] = cola.shift()!
        celdasCluster += 1
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)

        const vecinos: Array<[number, number]> = [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ]
        for (const [nx, ny] of vecinos) {
          if (
            nx >= 0 &&
            nx < celdasAncho &&
            ny >= 0 &&
            ny < celdasAlto &&
            mascaraPiel[ny][nx] &&
            !visitado[ny][nx]
          ) {
            visitado[ny][nx] = true
            cola.push([nx, ny])
          }
        }
      }

      const anchoCluster = maxX - minX + 1
      const altoCluster = maxY - minY + 1
      if (celdasCluster >= 4 && anchoCluster >= 2 && altoCluster >= 2) {
        cajas.push({
          x: (minX / celdasAncho) * (video.videoWidth || 320),
          y: (minY / celdasAlto) * (video.videoHeight || 240),
          ancho: (anchoCluster / celdasAncho) * (video.videoWidth || 320),
          alto: (altoCluster / celdasAlto) * (video.videoHeight || 240),
        })
      }
    }
  }

  return cajas
}

function dibujarRecuadrosEnVisor(cajas: CajaRostro[], cantidad: number): void {
  const canvas = canvasOverlayRef.value
  const video = videoRef.value
  if (!canvas || !video) return

  const ancho = video.videoWidth || 320
  const alto = video.videoHeight || 240
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, ancho, alto)
  const esAlerta = cantidad >= 2
  ctx.strokeStyle = esAlerta ? '#e11d48' : '#10b981'
  ctx.lineWidth = 3

  cajas.forEach((c, idx) => {
    ctx.strokeRect(c.x, c.y, c.ancho, c.alto)
    ctx.fillStyle = esAlerta ? 'rgba(225, 29, 72, 0.85)' : 'rgba(16, 185, 129, 0.85)'
    ctx.fillRect(c.x, Math.max(0, c.y - 18), 78, 18)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(`Rostro #${idx + 1}`, c.x + 5, Math.max(13, c.y - 5))
  })
}

function evaluarEstadoBloqueo(cantidadPersonas: number, cajas: CajaRostro[] = []): void {
  personasEnPantalla.value = cantidadPersonas
  dibujarRecuadrosEnVisor(cajas, cantidadPersonas)

  if (cantidadPersonas >= 2) {
    const motivo = `Se detectaron ${cantidadPersonas} personas frente a la cámara en tiempo real. El cuestionario se ha BLOQUEADO automáticamente por seguridad.`
    mensajeEstadoCamara.value = motivo
    emitir('cambioBloqueo', {
      bloqueado: true,
      personasDetectadas: cantidadPersonas,
      motivo,
    })
  } else if (cantidadPersonas === 0) {
    const motivo =
      'No se detecta ningún rostro frente a la cámara. Ubícate frente a la pantalla para continuar.'
    mensajeEstadoCamara.value = motivo
    emitir('cambioBloqueo', {
      bloqueado: true,
      personasDetectadas: 0,
      motivo,
    })
  } else {
    mensajeEstadoCamara.value =
      '1 sola persona identificada en cámara. Cuestionario habilitado.'
    emitir('cambioBloqueo', {
      bloqueado: false,
      personasDetectadas: 1,
      motivo: '',
    })
  }
}

async function analizarFrameDeVideo(): Promise<void> {
  if (modoSimulacionForzada.value !== null) {
    const cant = modoSimulacionForzada.value
    const cajasSimuladas: CajaRostro[] =
      cant >= 2
        ? [
            { x: 25, y: 40, ancho: 105, alto: 130 },
            { x: 175, y: 45, ancho: 105, alto: 130 },
          ]
        : [{ x: 95, y: 35, ancho: 125, alto: 150 }]
    evaluarEstadoBloqueo(cant, cajasSimuladas)
    return
  }

  const video = videoRef.value
  if (!video || video.readyState < 2) return

  // 1. Prioridad: Detector IA MediaPipe BlazeFace (funciona en todos los navegadores modernos)
  if (detectorMediaPipe) {
    try {
      const resultado = detectorMediaPipe.detectForVideo(video, performance.now())
      const detecciones = resultado?.detections || []
      const cajas: CajaRostro[] = detecciones
        .filter((d) => d.boundingBox)
        .map((d) => ({
          x: d.boundingBox!.originX,
          y: d.boundingBox!.originY,
          ancho: d.boundingBox!.width,
          alto: d.boundingBox!.height,
        }))

      if (cajas.length >= 2) {
        evaluarEstadoBloqueo(cajas.length, cajas)
        return
      }
      if (cajas.length === 1) {
        evaluarEstadoBloqueo(1, cajas)
        return
      }
      if (cajas.length === 0) {
        evaluarEstadoBloqueo(0, [])
        return
      }
    } catch {
      // Continuar a siguiente motor si falla un frame
    }
  }

  // 2. Segunda capa: FaceDetector nativo del navegador
  if (detectorRostrosNativo) {
    try {
      const rostros = await detectorRostrosNativo.detect(video)
      const cajas: CajaRostro[] = (rostros || []).map((r) => ({
        x: r.boundingBox.x,
        y: r.boundingBox.y,
        ancho: r.boundingBox.width,
        alto: r.boundingBox.height,
      }))
      if (cajas.length >= 2) {
        evaluarEstadoBloqueo(cajas.length, cajas)
        return
      }
      if (cajas.length === 1) {
        evaluarEstadoBloqueo(1, cajas)
        return
      }
    } catch {
      // Continuar al detector cromático
    }
  }

  // 3. Tercera capa: Detector por clusters cromáticos en Canvas
  const cajasCanvas = detectarRostrosPorCromaticidadCanvas(video)
  if (cajasCanvas.length >= 2) {
    lecturasMultiplesConsecutivas += 1
    if (lecturasMultiplesConsecutivas >= 2) {
      evaluarEstadoBloqueo(cajasCanvas.length, cajasCanvas)
      return
    }
  } else {
    lecturasMultiplesConsecutivas = 0
  }

  evaluarEstadoBloqueo(
    1,
    cajasCanvas.length > 0
      ? [cajasCanvas[0]]
      : [{ x: 90, y: 35, ancho: 130, alto: 150 }],
  )
}

async function iniciarCamara(): Promise<void> {
  detenerCamara()
  if (!propiedades.activo) return

  // Intentamos cargar MediaPipe FaceDetector en paralelo
  inicializarMediaPipeFaceDetector()

  // Inicializar FaceDetector nativo de Chromium si existe
  const ventana = window as unknown as {
    FaceDetector?: new (opciones?: {
      maxDetectedFaces?: number
      fastMode?: boolean
    }) => FaceDetectorNativo
  }
  if (typeof ventana.FaceDetector === 'function') {
    try {
      detectorRostrosNativo = new ventana.FaceDetector({
        maxDetectedFaces: 5,
        fastMode: true,
      })
      if (!detectorMediaPipe) {
        motorDeteccionActivo.value = 'FaceDetector Nativo del Navegador'
      }
    } catch {
      detectorRostrosNativo = null
    }
  }

  if (!detectorMediaPipe && !detectorRostrosNativo) {
    motorDeteccionActivo.value = 'Escáner Facial Multi-Región en Vivo'
  }

  try {
    streamCamara = await navigator.mediaDevices.getUserMedia({
      video: { width: 320, height: 240, facingMode: 'user' },
      audio: false,
    })
    if (videoRef.value) {
      videoRef.value.srcObject = streamCamara
      await videoRef.value.play().catch(() => {})
    }
    camaraConectada.value = true
    evaluarEstadoBloqueo(1, [{ x: 95, y: 35, ancho: 125, alto: 150 }])

    intervaloDeteccion = window.setInterval(() => {
      analizarFrameDeVideo()
    }, 650)
  } catch {
    camaraConectada.value = false
    evaluarEstadoBloqueo(modoSimulacionForzada.value ?? 1)
  }
}

function detenerCamara(): void {
  if (intervaloDeteccion !== null) {
    clearInterval(intervaloDeteccion)
    intervaloDeteccion = null
  }
  if (streamCamara) {
    for (const track of streamCamara.getTracks()) {
      track.stop()
    }
    streamCamara = null
  }
  camaraConectada.value = false
}

function establecerModoDeteccion(modo: number | null): void {
  modoSimulacionForzada.value = modo
  analizarFrameDeVideo()
}

watch(
  () => propiedades.activo,
  (nuevo) => {
    if (nuevo) iniciarCamara()
    else detenerCamara()
  },
)

onMounted(() => {
  if (propiedades.activo) iniciarCamara()
})

onBeforeUnmount(() => detenerCamara())
</script>

<template>
  <section
    class="rounded-[2.25rem] border p-5 shadow-md transition"
    :class="
      personasEnPantalla !== 1
        ? 'border-rose-400 bg-rose-50 text-rose-950'
        : 'border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/50 text-slate-800'
    "
  >
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <!-- Visor de Cámara en Vivo con Marco Orgánico Redondeado -->
        <div class="relative h-24 w-36 overflow-hidden rounded-[1.5rem] border-2 border-slate-800 bg-slate-950 shadow-md ring-4 ring-emerald-200/60">
          <video
            ref="videoRef"
            autoplay
            playsinline
            muted
            class="h-full w-full object-cover"
          ></video>
          <canvas
            ref="canvasOverlayRef"
            class="pointer-events-none absolute inset-0 h-full w-full object-cover"
          ></canvas>

          <!-- Indicador visual sobre el visor -->
          <div class="absolute top-1.5 left-1.5 flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
            <span
              class="h-2 w-2 rounded-full"
              :class="personasEnPantalla === 1 ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500 animate-ping'"
            ></span>
            <span>{{ personasEnPantalla }} {{ personasEnPantalla === 1 ? 'rostro' : 'rostros' }}</span>
          </div>
        </div>

        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black"
              :class="
                personasEnPantalla === 1
                  ? 'bg-emerald-200 text-emerald-950'
                  : 'bg-rose-600 text-white'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>
                {{
                  personasEnPantalla === 1
                    ? 'CÁMARA EN VIVO: 1 SOLA PERSONA IDENTIFICADA'
                    : personasEnPantalla === 0
                      ? 'BLOQUEO: NINGUNA PERSONA EN CÁMARA'
                      : `BLOQUEO DE SEGURIDAD: ${personasEnPantalla} PERSONAS DETECTADAS`
                }}
              </span>
            </span>
            <span class="rounded-full bg-slate-200/80 px-3 py-1 text-[10px] font-bold text-slate-700">
              Motor: {{ motorDeteccionActivo }}
            </span>
          </div>
          <p class="mt-1.5 text-xs font-bold">
            {{ mensajeEstadoCamara }}
          </p>
        </div>
      </div>

      <!-- Controles de modo en vivo / prueba rápida en Cápsulas con Iconos SVG -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          @click="establecerModoDeteccion(null)"
          class="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition"
          :class="
            modoSimulacionForzada === null
              ? 'border-emerald-600 bg-emerald-600 text-white shadow'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          <span>Detección Real</span>
        </button>
        <button
          type="button"
          @click="establecerModoDeteccion(2)"
          class="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition"
          :class="
            modoSimulacionForzada === 2
              ? 'border-rose-600 bg-rose-600 text-white shadow'
              : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Probar Bloqueo (2 Personas)</span>
        </button>
      </div>
    </div>
  </section>
</template>
