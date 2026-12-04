// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/proctoring/analizador_fotogramas_camara.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula los 3 motores en cascada de detección multi-rostro en navegador para
//   proctoring anti-fraude (MediaPipe BlazeFace, FaceDetector nativo de Chromium
//   y clustering cromático YCbCr en canvas offline), más el dibujado del visor.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../SupervisorCamaraProctoring.vue`.
// ==============================================================================

// [BLOQUE 1 - TIPOS Y MOTORES DISPONIBLES]:
export interface CajaRostro {
  x: number
  y: number
  ancho: number
  alto: number
}

export interface FaceDetectorNativo {
  detect: (fuente: HTMLVideoElement) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>
}

export interface MediaPipeDetector {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => {
    detections?: Array<{
      boundingBox?: { originX: number; originY: number; width: number; height: number }
    }>
  }
}

export async function cargarMediaPipeDetector(): Promise<MediaPipeDetector | null> {
  try {
    const urlModulo =
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'
    const vision = await import(/* @vite-ignore */ urlModulo)
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    )
    return await vision.FaceDetector.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
      },
      runningMode: 'VIDEO',
      minDetectionConfidence: 0.45,
    })
  } catch {
    return null
  }
}

export function crearFaceDetectorNativo(): FaceDetectorNativo | null {
  const ventana = window as unknown as {
    FaceDetector?: new (opciones?: {
      maxDetectedFaces?: number
      fastMode?: boolean
    }) => FaceDetectorNativo
  }
  if (typeof ventana.FaceDetector !== 'function') return null
  try {
    return new ventana.FaceDetector({ maxDetectedFaces: 5, fastMode: true })
  } catch {
    return null
  }
}

// [BLOQUE 2 - DETECCIÓN POR CLUSTERING CROMÁTICO YCbCr EN CANVAS]:
export function detectarRostrosPorCromaticidadCanvas(
  video: HTMLVideoElement,
  canvasOculto: HTMLCanvasElement,
): CajaRostro[] {
  const ancho = 160
  const alto = 120
  canvasOculto.width = ancho
  canvasOculto.height = alto
  const ctx = canvasOculto.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []

  ctx.drawImage(video, 0, 0, ancho, alto)
  const datos = ctx.getImageData(0, 0, ancho, alto).data
  const celdasX = 16
  const celdasY = 12
  const pasoX = ancho / celdasX
  const pasoY = alto / celdasY
  const mascara: boolean[][] = Array.from({ length: celdasY }, () => Array(celdasX).fill(false))

  for (let cy = 1; cy < celdasY - 1; cy += 1) {
    for (let cx = 0; cx < celdasX; cx += 1) {
      let piel = 0
      let muestras = 0
      for (let py = Math.floor(cy * pasoY); py < Math.floor((cy + 1) * pasoY); py += 2) {
        for (let px = Math.floor(cx * pasoX); px < Math.floor((cx + 1) * pasoX); px += 2) {
          const i = (py * ancho + px) * 4
          const r = datos[i]
          const g = datos[i + 1]
          const b = datos[i + 2]
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
          muestras += 1
          if (r > 65 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 12 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 175) {
            piel += 1
          }
        }
      }
      if (muestras > 0 && piel / muestras >= 0.38) mascara[cy][cx] = true
    }
  }

  return agruparClustersFaciales(mascara, celdasX, celdasY, video.videoWidth || 320, video.videoHeight || 240)
}

function agruparClustersFaciales(
  mascara: boolean[][],
  celdasX: number,
  celdasY: number,
  videoW: number,
  videoH: number,
): CajaRostro[] {
  const visitado: boolean[][] = Array.from({ length: celdasY }, () => Array(celdasX).fill(false))
  const cajas: CajaRostro[] = []

  for (let cy = 0; cy < celdasY; cy += 1) {
    for (let cx = 0; cx < celdasX; cx += 1) {
      if (!mascara[cy][cx] || visitado[cy][cx]) continue
      const cola: Array<[number, number]> = [[cx, cy]]
      visitado[cy][cx] = true
      let minX = cx
      let maxX = cx
      let minY = cy
      let maxY = cy
      let celdas = 0

      while (cola.length > 0) {
        const [x, y] = cola.shift()!
        celdas += 1
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Array<[number, number]>) {
          if (nx >= 0 && nx < celdasX && ny >= 0 && ny < celdasY && mascara[ny][nx] && !visitado[ny][nx]) {
            visitado[ny][nx] = true
            cola.push([nx, ny])
          }
        }
      }

      const w = maxX - minX + 1
      const h = maxY - minY + 1
      if (celdas >= 4 && w >= 2 && h >= 2) {
        cajas.push({
          x: (minX / celdasX) * videoW,
          y: (minY / celdasY) * videoH,
          ancho: (w / celdasX) * videoW,
          alto: (h / celdasY) * videoH,
        })
      }
    }
  }
  return cajas
}

// [BLOQUE 3 - DIBUJADO SOBRE OVERLAY DEL VISOR]:
export function dibujarRecuadrosEnVisor(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement | null,
  cajas: CajaRostro[],
  cantidad: number,
): void {
  if (!canvas || !video) return
  const ancho = video.videoWidth || 320
  const alto = video.videoHeight || 240
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, ancho, alto)
  const alerta = cantidad !== 1
  ctx.strokeStyle = alerta ? '#e11d48' : '#10b981'
  ctx.lineWidth = 3
  cajas.forEach((c, idx) => {
    ctx.strokeRect(c.x, c.y, c.ancho, c.alto)
    ctx.fillStyle = alerta ? 'rgba(225, 29, 72, 0.85)' : 'rgba(16, 185, 129, 0.85)'
    ctx.fillRect(c.x, Math.max(0, c.y - 18), 78, 18)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(`Rostro #${idx + 1}`, c.x + 5, Math.max(13, c.y - 5))
  })
}
