// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/proctoring/usar_proctoring_camara.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que administra el ciclo de vida de la cámara web, la detección
//   multi-motor de rostros (MediaPipe, FaceDetector nativo y fallback YCbCr) y
//   la evaluación estricta de bloqueo antifraude.
//
// ¿Con qué otros archivos se conecta?
//   - Usa utilidades de: `./analizador_fotogramas_camara.ts`.
//   - Consumido por: `../SupervisorCamaraProctoring.vue`.
// ==============================================================================

import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import {
  cargarMediaPipeDetector,
  crearFaceDetectorNativo,
  detectarRostrosPorCromaticidadCanvas,
  dibujarRecuadrosEnVisor,
  type CajaRostro,
  type FaceDetectorNativo,
  type MediaPipeDetector,
} from './analizador_fotogramas_camara'

export interface EventoBloqueoProctoring {
  bloqueado: boolean
  personasDetectadas: number
  motivo: string
}

// Gestiona el streaming de cámara y notifica cambios de bloqueo cuando no hay exactamente 1 rostro.
export function usarProctoringCamara(
  activo: () => boolean,
  onCambioBloqueo: (datos: EventoBloqueoProctoring) => void,
): {
  videoRef: Ref<HTMLVideoElement | null>
  canvasOverlayRef: Ref<HTMLCanvasElement | null>
  camaraConectada: Ref<boolean>
  camaraDenegada: Ref<boolean>
  personasEnPantalla: Ref<number>
  motorDeteccionActivo: Ref<string>
  mensajeEstadoCamara: Ref<string>
  iniciarCamara: () => Promise<void>
} {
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

  // Evalúa el número de rostros detectados, dibuja recuadros y emite el estado de bloqueo.
  function evaluarEstadoBloqueo(cantidad: number, cajas: CajaRostro[] = []): void {
    personasEnPantalla.value = cantidad
    dibujarRecuadrosEnVisor(canvasOverlayRef.value, videoRef.value, cajas, cantidad)

    if (cantidad >= 2) {
      const motivo = `Se detectaron ${cantidad} personas frente a la cámara. El cuestionario se ha BLOQUEADO por seguridad.`
      mensajeEstadoCamara.value = motivo
      onCambioBloqueo({ bloqueado: true, personasDetectadas: cantidad, motivo })
    } else if (cantidad === 0) {
      const motivo =
        'No se detecta ningún rostro frente a la cámara. Ubícate frente a la pantalla con buena iluminación.'
      mensajeEstadoCamara.value = motivo
      onCambioBloqueo({ bloqueado: true, personasDetectadas: 0, motivo })
    } else {
      mensajeEstadoCamara.value = '1 sola persona identificada en cámara. Cuestionario habilitado.'
      onCambioBloqueo({ bloqueado: false, personasDetectadas: 1, motivo: '' })
    }
  }

  // Analiza el fotograma actual con cascada de detectores: MediaPipe -> Nativo -> YCbCr.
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

  // Detiene el intervalo de análisis y libera las pistas activas de la cámara web.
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

  let tokenInicioCamara = 0
  let desmontado = false

  // Solicita permisos de cámara, inicializa los detectores y arranca el muestreo periódico.
  async function iniciarCamara(): Promise<void> {
    const tokenActual = ++tokenInicioCamara
    detenerCamara()
    if (desmontado || !activo()) return
    camaraDenegada.value = false
    mensajeEstadoCamara.value = 'Solicitando acceso obligatorio a cámara web...'

    cargarMediaPipeDetector().then((det) => {
      if (det && !desmontado && tokenActual === tokenInicioCamara) {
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
      const nuevoStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      })
      if (desmontado || !activo() || tokenActual !== tokenInicioCamara) {
        nuevoStream.getTracks().forEach((t) => t.stop())
        return
      }
      streamCamara = nuevoStream
      if (videoRef.value) {
        videoRef.value.srcObject = streamCamara
        await videoRef.value.play().catch(() => {})
      }
      camaraConectada.value = true
      analizarFrameDeVideo()
      intervaloDeteccion = window.setInterval(analizarFrameDeVideo, 650)
    } catch {
      if (desmontado || tokenActual !== tokenInicioCamara) return
      camaraConectada.value = false
      camaraDenegada.value = true
      personasEnPantalla.value = 0
      const motivo =
        'Cámara bloqueada o no detectada. Concede permisos de cámara en el navegador para habilitar la evaluación.'
      mensajeEstadoCamara.value = motivo
      onCambioBloqueo({ bloqueado: true, personasDetectadas: 0, motivo })
    }
  }

  watch(activo, (nuevo) => (nuevo ? iniciarCamara() : detenerCamara()))
  onMounted(() => {
    if (activo()) iniciarCamara()
  })
  onBeforeUnmount(() => {
    desmontado = true
    tokenInicioCamara += 1
    detenerCamara()
  })

  return {
    videoRef,
    canvasOverlayRef,
    camaraConectada,
    camaraDenegada,
    personasEnPantalla,
    motorDeteccionActivo,
    mensajeEstadoCamara,
    iniciarCamara,
  }
}
