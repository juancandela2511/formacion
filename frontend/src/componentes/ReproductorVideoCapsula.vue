<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ReproductorVideoCapsula.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Reproductor de **Videos Animados Explicativos** (y videos externos MP4/iframe):
  - Renderiza un **video animado real en HD (1280×720) a 60 FPS** sobre HTML5
    `<canvas>` con:
      1. Personaje presentador animado (parpadeo, boca sincronizada al hablar,
         gestos y ondas de audio en vivo).
      2. Escenas visuales animadas (`intro_personaje`, `pasos_flujo`,
         `alerta_vs_bien`, `resumen_meta`) con diagramas de flujo, flechas que
         se dibujan solas, comparativas animadas y anillos de progreso.
      3. Subtítulos sincronizados cortos y claros para cualquier persona.
      4. Exportación real a archivo de video **`.webm`** (`MediaRecorder` +
         `canvas.captureStream(30)`).
  - **PAUSA INTERACTIVA OBLIGATORIA AL 50% SIN RECORTES**:
      La pregunta se muestra en flujo completo (sin `absolute inset-0` ni
      recorte por altura) para que nunca se corte el enunciado, las opciones
      ni el botón de continuar.
============================================================================= -->

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
  TipoAnimacionEscena,
  TipoVisualTema,
} from '../tipos/modelos'

const props = defineProps<{
  titulo: string
  urlVideo?: string
  formatoSalida?: FormatoSalidaContenido
  escenas?: EscenaVideoCapsula[]
  preguntaPausaMitad?: PreguntaJuegoClasico | null
}>()

const modoFormato = computed<FormatoSalidaContenido>(() => props.formatoSalida || 'video')

const ANCHO_VIDEO = 1280
const ALTO_VIDEO = 720

const canvasRef = ref<HTMLCanvasElement | null>(null)
const contenedorPlayerRef = ref<HTMLElement | null>(null)
const videoHtmlRef = ref<HTMLVideoElement | null>(null)

const indiceEscena = ref(0)
const reproduciendo = ref(false)
const vozActiva = ref(true)
const progresoEscena = ref(0)
const hablandoActualmente = ref(false)
const videoTerminado = ref(false)

// Exportación a archivo de video real (.webm)
const grabandoWebm = ref(false)
const progresoGrabacion = ref(0)
const mensajeVideo = ref('')

// Estado de la Pausa Interactiva Obligatoria al 50%
const pausaPreguntaActiva = ref(false)
const preguntaSuperada = ref(false)
const opcionSeleccionada = ref<number | null>(null)
const intentoFallido = ref(false)

let rafId: number | null = null
let ultimoTimestamp = 0
let tiempoAnimacionGlobal = 0

const listaEscenasOriginal = computed<EscenaVideoCapsula[]>(() =>
  Array.isArray(props.escenas) ? props.escenas : [],
)

function limpiarAbreviaturasHora(texto: string): string {
  return String(texto || '')
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\s+/g, ' ')
    .trim()
}

// En modo 'video' unificamos siempre en UN SOLO VIDEO CORTO CONTINUO sin partirlo en escenas
const listaEscenas = computed<EscenaVideoCapsula[]>(() => {
  const base = listaEscenasOriginal.value
  if (base.length === 0) return []
  if (modoFormato.value !== 'video' || base.length === 1) {
    return base
  }

  const oracionesVistas = new Set<string>()
  const narracionesUnidas: string[] = []
  const puntosUnicos: string[] = []
  let ejemploSimple = ''
  let visualDetectado: TipoVisualTema | undefined
  let etiquetaA = ''
  let etiquetaB = ''

  for (const esc of base) {
    const nar = limpiarAbreviaturasHora(esc.narracion || '')
    if (nar) {
      const clave = nar.toLowerCase()
      if (!oracionesVistas.has(clave)) {
        oracionesVistas.add(clave)
        narracionesUnidas.push(/[.!?]$/.test(nar) ? nar : `${nar}.`)
      }
    }
    for (const p of esc.puntos_clave || []) {
      const limpio = limpiarAbreviaturasHora(p)
      if (
        limpio &&
        !puntosUnicos.some((existente) => existente.toLowerCase() === limpio.toLowerCase()) &&
        puntosUnicos.length < 4
      ) {
        puntosUnicos.push(limpio)
      }
    }
    if (!ejemploSimple && esc.ejemplo_simple) {
      ejemploSimple = limpiarAbreviaturasHora(esc.ejemplo_simple)
    }
    if (!visualDetectado && esc.visual_tema && esc.visual_tema !== 'general') {
      visualDetectado = esc.visual_tema
      etiquetaA = esc.etiqueta_a || ''
      etiquetaB = esc.etiqueta_b || ''
    }
  }

  const narracionCompleta = narracionesUnidas.join(' ')
  const totalPalabras = narracionCompleta.split(/\s+/).filter(Boolean).length
  const duracionCalculada = Math.max(14, Math.min(38, Math.ceil(totalPalabras / 2.25) + 3))

  return [
    {
      numero: 1,
      titulo: limpiarAbreviaturasHora(props.titulo || base[0].titulo || 'Resumen Clave'),
      narracion: narracionCompleta,
      puntos_clave: puntosUnicos.slice(0, 3),
      ejemplo_simple: ejemploSimple || undefined,
      duracion_segundos: duracionCalculada,
      tipo_animacion: 'intro_personaje',
      visual_tema: visualDetectado || base[0].visual_tema || 'general',
      etiqueta_a: etiquetaA || base[0].etiqueta_a,
      etiqueta_b: etiquetaB || base[0].etiqueta_b,
    },
  ]
})

const escenaActual = computed<EscenaVideoCapsula | null>(
  () => listaEscenas.value[indiceEscena.value] || null,
)

const duracionTotalSegundos = computed(() =>
  listaEscenas.value.reduce((acc, e) => acc + Math.max(8, Number(e.duracion_segundos || 16)), 0),
)

const tiempoTranscurridoSegundos = computed(() => {
  let total = 0
  for (let i = 0; i < indiceEscena.value; i++) {
    total += Math.max(8, Number(listaEscenas.value[i]?.duracion_segundos || 16))
  }
  const durAct = Math.max(8, Number(escenaActual.value?.duracion_segundos || 16))
  return Math.min(duracionTotalSegundos.value, total + (progresoEscena.value / 100) * durAct)
})

const porcentajeGlobalVideo = computed(() => {
  if (duracionTotalSegundos.value <= 0) return 0
  return Math.max(0, Math.min(100, (tiempoTranscurridoSegundos.value / duracionTotalSegundos.value) * 100))
})

const porcentajeMarcadorPausa = computed(() => {
  if (!preguntaEfectiva.value || duracionTotalSegundos.value <= 0) return 0
  return Math.max(5, Math.min(95, (segundoPausaObjetivo.value / duracionTotalSegundos.value) * 100))
})

function formatearTiempo(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

const preguntaEfectiva = computed<PreguntaJuegoClasico | null>(() => {
  if (
    props.preguntaPausaMitad &&
    String(props.preguntaPausaMitad.pregunta || '').trim().length >= 3 &&
    Array.isArray(props.preguntaPausaMitad.opciones) &&
    props.preguntaPausaMitad.opciones.some((o) => String(o || '').trim().length > 0)
  ) {
    return props.preguntaPausaMitad
  }
  return null
})

const segundoPausaObjetivo = computed<number>(() => {
  if (!preguntaEfectiva.value) return 0
  const sp = Number(preguntaEfectiva.value.segundo_pausa || 0)
  if (sp > 0) return Math.min(duracionTotalSegundos.value, sp)
  return Math.max(1, Math.round(duracionTotalSegundos.value * 0.5))
})

const embedExterno = computed<{ tipo: 'iframe' | 'video' | 'ninguno'; src: string }>(() => {
  const url = String(props.urlVideo || '').trim()
  if (!url) return { tipo: 'ninguno', src: '' }
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return { tipo: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` }
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { tipo: 'video', src: url }
  if (listaEscenas.value.length > 0) return { tipo: 'ninguno', src: '' }
  return { tipo: 'iframe', src: url }
})

// ============================================================================
// UTILIDADES DE DIBUJO VECTORIAL ANIMADO EN CANVAS HD (1280×720)
// ============================================================================
function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  return 1 - Math.pow(1 - t, 3)
}

function easeOutBack(x: number): number {
  const t = Math.max(0, Math.min(1, x))
  const c1 = 1.5
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function dibujarRectRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radio = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radio, y)
  ctx.arcTo(x + w, y, x + w, y + h, radio)
  ctx.arcTo(x + w, y + h, x, y + h, radio)
  ctx.arcTo(x, y + h, x, y, radio)
  ctx.arcTo(x, y, x + w, y, radio)
  ctx.closePath()
}

function envolverTexto(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxAncho: number,
  maxLineas = 3,
): string[] {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return []
  const lineas: string[] = []
  let lineaActual = palabras[0]

  for (let i = 1; i < palabras.length; i++) {
    const prueba = `${lineaActual} ${palabras[i]}`
    if (ctx.measureText(prueba).width <= maxAncho) {
      lineaActual = prueba
    } else {
      lineas.push(lineaActual)
      lineaActual = palabras[i]
      if (lineas.length === maxLineas - 1) {
        // Unir resto en la última línea y acortar limpiamente si excede
        const resto = [lineaActual, ...palabras.slice(i + 1)].join(' ')
        let finalLinea = resto
        while (ctx.measureText(finalLinea).width > maxAncho && finalLinea.length > 6) {
          finalLinea = finalLinea.slice(0, -1)
        }
        if (finalLinea.length < resto.length) {
          finalLinea = `${finalLinea.replace(/\s+\S*$/, '').trim()}...`
        }
        lineas.push(finalLinea)
        return lineas
      }
    }
  }
  lineas.push(lineaActual)
  return lineas
}

function resolverVisualTemaEscena(escena: EscenaVideoCapsula): {
  visual: TipoVisualTema
  etiquetaA: string
  etiquetaB: string
  esHorario: boolean
} {
  const textoCompleto = `${props.titulo || ''} ${escena.titulo || ''} ${escena.narracion || ''} ${(escena.puntos_clave || []).join(' ')}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const esHorario = /(franja horaria|zona horaria|horario|hora|utc|diferencia)/.test(textoCompleto)
  const tieneCol = /\bcolombia\b/.test(textoCompleto)
  const tieneEsp = /\bespana\b/.test(textoCompleto)

  if (
    escena.visual_tema === 'planeta_conexiones' ||
    /(planeta|mundo|tierra|franja horaria|zona horaria|colombia|espana|pais|internacional|utc|global)/.test(
      textoCompleto,
    )
  ) {
    return {
      visual: 'planeta_conexiones',
      etiquetaA: escena.etiqueta_a || (tieneCol ? 'Colombia' : 'Origen'),
      etiquetaB: escena.etiqueta_b || (tieneEsp ? 'España' : 'Destino'),
      esHorario,
    }
  }
  if (
    escena.visual_tema === 'seguridad_alerta' ||
    /(phishing|seguridad|fraude|contrasena|alerta|riesgo|estafa)/.test(textoCompleto)
  ) {
    return { visual: 'seguridad_alerta', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (
    escena.visual_tema === 'atencion_comunicacion' ||
    /(cliente|llamada|atencion|soporte|correo|chat|comunicacion|venta)/.test(textoCompleto)
  ) {
    return { visual: 'atencion_comunicacion', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (
    escena.visual_tema === 'proceso_datos' ||
    /(excel|tabla|dato|datos|metrica|sistema|reporte|grafico|formula)/.test(textoCompleto)
  ) {
    return { visual: 'proceso_datos', etiquetaA: '', etiquetaB: '', esHorario }
  }
  return { visual: 'general', etiquetaA: '', etiquetaB: '', esHorario }
}

function dibujarPlanetaConexiones(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radio: number,
  t: number,
  etiquetaA: string,
  etiquetaB: string,
  esHorario: boolean,
): void {
  ctx.save()

  // Halo atmosférico brillante
  const gradAtm = ctx.createRadialGradient(cx, cy, radio * 0.75, cx, cy, radio * 1.4)
  gradAtm.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradAtm.addColorStop(0.6, 'rgba(14, 165, 233, 0.14)')
  gradAtm.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradAtm
  ctx.beginPath()
  ctx.arc(cx, cy, radio * 1.4, 0, Math.PI * 2)
  ctx.fill()

  // Esfera del planeta (océano)
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radio, 0, Math.PI * 2)
  ctx.clip()

  const gradMar = ctx.createRadialGradient(
    cx - radio * 0.35,
    cy - radio * 0.35,
    radio * 0.15,
    cx,
    cy,
    radio,
  )
  gradMar.addColorStop(0, '#38bdf8')
  gradMar.addColorStop(0.55, '#0284c7')
  gradMar.addColorStop(1, '#0f172a')
  ctx.fillStyle = gradMar
  ctx.fillRect(cx - radio, cy - radio, radio * 2, radio * 2)

  // Continentes estilizados con ligero giro continuo
  const giro = Math.sin(t * 0.7) * 14
  ctx.fillStyle = '#34d399'
  ctx.globalAlpha = 0.85

  // América del Norte / Centro / Sur (lado izquierdo)
  ctx.beginPath()
  ctx.ellipse(cx - 56 + giro * 0.5, cy - 36, 28, 34, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx - 42 + giro * 0.5, cy + 36, 22, 42, 0.25, 0, Math.PI * 2)
  ctx.fill()

  // Europa y África (lado derecho)
  ctx.beginPath()
  ctx.ellipse(cx + 46 + giro * 0.5, cy - 42, 30, 22, 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(cx + 50 + giro * 0.5, cy + 26, 28, 44, -0.1, 0, Math.PI * 2)
  ctx.fill()

  // Líneas de meridianos / paralelos sutiles
  ctx.globalAlpha = 0.22
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineWidth = 1.5
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath()
    ctx.ellipse(cx, cy, Math.max(12, Math.abs(i * 34 + giro * 0.4)), radio, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(cx - radio, cy)
  ctx.lineTo(cx + radio, cy)
  ctx.stroke()

  ctx.restore()

  // Borde del planeta
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, radio, 0, Math.PI * 2)
  ctx.stroke()

  // Puntos de conexión (ej. Colombia a la izquierda, España a la derecha)
  const pAx = cx - radio * 0.36
  const pAy = cy + radio * 0.14
  const pBx = cx + radio * 0.36
  const pBy = cy - radio * 0.32
  const ctrlX = cx
  const ctrlY = cy - radio * 0.95

  // Arco curvo brillante entre A y B
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.4)'
  ctx.lineWidth = 3
  ctx.setLineDash([7, 6])
  ctx.beginPath()
  ctx.moveTo(pAx, pAy)
  ctx.quadraticCurveTo(ctrlX, ctrlY, pBx, pBy)
  ctx.stroke()
  ctx.setLineDash([])

  // Pulso viajando de Origen -> Destino
  const u = (t * 0.55) % 1
  const inv = 1 - u
  const pulseX = inv * inv * pAx + 2 * inv * u * ctrlX + u * u * pBx
  const pulseY = inv * inv * pAy + 2 * inv * u * ctrlY + u * u * pBy

  ctx.fillStyle = '#fde047'
  ctx.beginPath()
  ctx.arc(pulseX, pulseY, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(253, 224, 71, 0.35)'
  ctx.beginPath()
  ctx.arc(pulseX, pulseY, 14, 0, Math.PI * 2)
  ctx.fill()

  // Pin A y Pin B con etiquetas
  const dibujarPin = (px: number, py: number, texto: string, color: string, arriba: boolean) => {
    const pulso = 10 + Math.sin(t * 4.5) * 4
    ctx.fillStyle = `${color}44`
    ctx.beginPath()
    ctx.arc(px, py, pulso, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(px, py, 6.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif'
    const anchoTag = Math.max(78, ctx.measureText(texto).width + 22)
    const tx = px - anchoTag / 2
    const ty = arriba ? py - 38 : py + 14
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
    dibujarRectRedondeado(ctx, tx, ty, anchoTag, 26, 13)
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.fillText(texto, px, ty + 18)
    ctx.textAlign = 'left'
  }

  dibujarPin(pAx, pAy, etiquetaA, '#34d399', false)
  dibujarPin(pBx, pBy, etiquetaB, '#facc15', true)

  // Si es sobre franja horaria, mostramos reloj animado en la parte inferior del planeta
  if (esHorario) {
    const rx = cx
    const ry = cy + radio + 32
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'
    dibujarRectRedondeado(ctx, rx - 122, ry - 20, 244, 40, 20)
    ctx.fill()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Mini reloj analógico girando
    const rcx = rx - 94
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(rcx, ry, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(rcx, ry)
    ctx.lineTo(rcx + Math.cos(t * 2.5 - Math.PI / 2) * 7, ry + Math.sin(t * 2.5 - Math.PI / 2) * 7)
    ctx.moveTo(rcx, ry)
    ctx.lineTo(rcx + Math.cos(t * 0.6 - Math.PI / 2) * 5, ry + Math.sin(t * 0.6 - Math.PI / 2) * 5)
    ctx.stroke()

    ctx.fillStyle = '#e0f2fe'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText('DIFERENCIA HORARIA ACTIVA', rx - 74, ry + 5)
  }

  ctx.restore()
}

function dibujarIlustracionTematica(
  ctx: CanvasRenderingContext2D,
  escena: EscenaVideoCapsula,
  cx: number,
  cy: number,
  t: number,
  hablando: boolean,
): void {
  const info = resolverVisualTemaEscena(escena)
  if (info.visual === 'planeta_conexiones') {
    dibujarPlanetaConexiones(ctx, cx, cy - 12, 128, t, info.etiquetaA, info.etiquetaB, info.esHorario)
    return
  }

  if (info.visual === 'seguridad_alerta') {
    ctx.save()
    const pulso = 1 + Math.sin(t * 3.5) * 0.04
    ctx.translate(cx, cy)
    ctx.scale(pulso, pulso)
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)'
    ctx.beginPath()
    ctx.arc(0, 0, 125, 0, Math.PI * 2)
    ctx.fill()
    // Escudo
    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, -84)
    ctx.lineTo(74, -52)
    ctx.quadraticCurveTo(72, 34, 0, 86)
    ctx.quadraticCurveTo(-72, 34, -74, -52)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Check interno
    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 8
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-26, 2)
    ctx.lineTo(-6, 22)
    ctx.lineTo(30, -20)
    ctx.stroke()
    ctx.restore()
    return
  }

  if (info.visual === 'proceso_datos') {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
    dibujarRectRedondeado(ctx, -135, -100, 270, 200, 26)
    ctx.fill()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)'
    ctx.lineWidth = 2.5
    ctx.stroke()
    const alturas = [65, 110, 85, 132]
    const colores = ['#38bdf8', '#34d399', '#818cf8', '#facc15']
    alturas.forEach((h, i) => {
      const animH = h * (0.75 + 0.25 * Math.sin(t * 3 + i))
      ctx.fillStyle = colores[i]
      dibujarRectRedondeado(ctx, -98 + i * 54, 66 - animH, 34, animH, 10)
      ctx.fill()
    })
    ctx.restore()
    return
  }

  if (info.visual === 'atencion_comunicacion') {
    ctx.save()
    ctx.translate(cx, cy)
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 - i * 0.1})`
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, 72 + i * 26 + Math.sin(t * 4 - i) * 5, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#0284c7'
    dibujarRectRedondeado(ctx, -84, -46, 168, 92, 26)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 3; i++) {
      const yDot = Math.sin(t * 6 + i * 0.9) * 6
      ctx.beginPath()
      ctx.arc(-34 + i * 34, yDot, 9, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    return
  }

  dibujarPersonajeAnimado(ctx, cx, cy, 1.05, t, hablando)
}

function dibujarPersonajeAnimado(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  escala: number,
  t: number,
  hablando: boolean,
): void {
  ctx.save()
  const flotacion = Math.sin(t * 2.4) * 7
  ctx.translate(cx, cy + flotacion)
  ctx.scale(escala, escala)

  // Halo energético animado detrás del presentador
  const pulsoHalo = 1 + Math.sin(t * 3.2) * 0.05
  const gradHalo = ctx.createRadialGradient(0, -10, 20, 0, -10, 145 * pulsoHalo)
  gradHalo.addColorStop(0, 'rgba(56, 189, 248, 0.35)')
  gradHalo.addColorStop(0.6, 'rgba(99, 102, 241, 0.14)')
  gradHalo.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = gradHalo
  ctx.beginPath()
  ctx.arc(0, -10, 145 * pulsoHalo, 0, Math.PI * 2)
  ctx.fill()

  // Base circular flotante
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'
  ctx.beginPath()
  ctx.ellipse(0, 128 - flotacion * 0.4, 72, 14, 0, 0, Math.PI * 2)
  ctx.fill()

  // Cuerpo / torso moderno
  const gradCuerpo = ctx.createLinearGradient(-55, 20, 55, 115)
  gradCuerpo.addColorStop(0, '#38bdf8')
  gradCuerpo.addColorStop(1, '#2563eb')
  ctx.fillStyle = gradCuerpo
  dibujarRectRedondeado(ctx, -58, 22, 116, 94, 42)
  ctx.fill()

  // Detalle de cuello/camisa blanca
  ctx.fillStyle = '#e0f2fe'
  ctx.beginPath()
  ctx.moveTo(-22, 22)
  ctx.lineTo(0, 54)
  ctx.lineTo(22, 22)
  ctx.closePath()
  ctx.fill()

  // Insignia luminosa en el pecho
  ctx.fillStyle = '#34d399'
  ctx.beginPath()
  ctx.arc(24, 62, 8, 0, Math.PI * 2)
  ctx.fill()

  // Brazo izquierdo relajado
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 18
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-54, 46)
  ctx.quadraticCurveTo(-82, 74, -68, 102)
  ctx.stroke()

  // Brazo derecho animado señalando los conceptos
  const gestoBrazo = Math.sin(t * 4.2) * (hablando ? 14 : 4)
  ctx.beginPath()
  ctx.moveTo(54, 46)
  ctx.quadraticCurveTo(96, 36 + gestoBrazo * 0.5, 112, 10 + gestoBrazo)
  ctx.stroke()

  // Mano señalando
  ctx.fillStyle = '#fde68a'
  ctx.beginPath()
  ctx.arc(114, 8 + gestoBrazo, 13, 0, Math.PI * 2)
  ctx.fill()

  // Cabeza con suave inclinación
  const inclinacion = Math.sin(t * 1.8) * 0.05
  ctx.save()
  ctx.translate(0, -34)
  ctx.rotate(inclinacion)

  // Cabello / contorno superior
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(0, -8, 56, Math.PI, Math.PI * 2)
  ctx.fill()

  // Rostro
  ctx.fillStyle = '#fef3c7'
  ctx.beginPath()
  ctx.arc(0, 0, 50, 0, Math.PI * 2)
  ctx.fill()

  // Flequillo amigable
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(-8, -32, 34, Math.PI * 1.05, Math.PI * 1.92)
  ctx.fill()

  // Parpadeo natural cada ~3.5 segundos
  const cicloParpadeo = t % 3.6
  const parpadeando = cicloParpadeo > 3.45 && cicloParpadeo < 3.57

  ctx.fillStyle = '#0f172a'
  if (parpadeando) {
    ctx.lineWidth = 3.5
    ctx.strokeStyle = '#0f172a'
    ctx.beginPath()
    ctx.moveTo(-25, -4)
    ctx.lineTo(-11, -4)
    ctx.moveTo(11, -4)
    ctx.lineTo(25, -4)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(-18, -5, 6.2, 0, Math.PI * 2)
    ctx.arc(18, -5, 6.2, 0, Math.PI * 2)
    ctx.fill()
    // Brillo en los ojos
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(-16, -7, 2.2, 0, Math.PI * 2)
    ctx.arc(20, -7, 2.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Mejillas suaves
  ctx.fillStyle = 'rgba(244, 114, 182, 0.28)'
  ctx.beginPath()
  ctx.ellipse(-30, 8, 8, 5, 0, 0, Math.PI * 2)
  ctx.ellipse(30, 8, 8, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Boca animada al hablar o sonrisa amigable
  if (hablando) {
    const apertura = 4 + Math.abs(Math.sin(t * 14)) * 9
    ctx.fillStyle = '#be123c'
    ctx.beginPath()
    ctx.ellipse(0, 19, 13, apertura, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.strokeStyle = '#9f1239'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 12, 13, 0.18 * Math.PI, 0.82 * Math.PI)
    ctx.stroke()
  }

  // Diadema / micrófono de guía
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(0, -4, 53, Math.PI * 1.08, Math.PI * 1.92)
  ctx.stroke()
  ctx.fillStyle = '#0284c7'
  dibujarRectRedondeado(ctx, -58, -14, 10, 24, 5)
  ctx.fill()
  dibujarRectRedondeado(ctx, 48, -14, 10, 24, 5)
  ctx.fill()

  ctx.restore()

  // Bombillo de idea flotando arriba del presentador
  const yIdea = -126 + Math.sin(t * 3.5) * 6
  ctx.save()
  ctx.translate(64, yIdea)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)'
  ctx.beginPath()
  ctx.arc(0, 0, 28, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#facc15'
  ctx.beginPath()
  ctx.arc(0, -3, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#94a3b8'
  dibujarRectRedondeado(ctx, -6, 10, 12, 7, 3)
  ctx.fill()
  // Rayos de luz
  ctx.strokeStyle = '#fde047'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + t * 0.8
    ctx.beginPath()
    ctx.moveTo(Math.cos(ang) * 19, -3 + Math.sin(ang) * 19)
    ctx.lineTo(Math.cos(ang) * 25, -3 + Math.sin(ang) * 25)
    ctx.stroke()
  }
  ctx.restore()

  ctx.restore()
}

function dibujarEcualizadorVoz(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  activo: boolean,
): void {
  const barras = 9
  const anchoBarra = 5
  const espacio = 5
  for (let i = 0; i < barras; i++) {
    const altura = activo
      ? 6 + Math.abs(Math.sin(t * 9 + i * 0.85)) * 22
      : 5
    ctx.fillStyle = activo ? '#34d399' : 'rgba(148, 163, 184, 0.4)'
    dibujarRectRedondeado(ctx, x + i * (anchoBarra + espacio), y - altura / 2, anchoBarra, altura, 3)
    ctx.fill()
  }
}

function resolverTipoAnimacion(escena: EscenaVideoCapsula, idx: number): TipoAnimacionEscena {
  if (
    escena.tipo_animacion === 'intro_personaje' ||
    escena.tipo_animacion === 'pasos_flujo' ||
    escena.tipo_animacion === 'alerta_vs_bien' ||
    escena.tipo_animacion === 'resumen_meta'
  ) {
    return escena.tipo_animacion
  }
  const orden: TipoAnimacionEscena[] = [
    'intro_personaje',
    'pasos_flujo',
    'alerta_vs_bien',
    'resumen_meta',
  ]
  return orden[idx % orden.length]
}

function obtenerSubtituloActivo(narracion: string, progreso01: number): string {
  const texto = limpiarAbreviaturasHora(narracion)
  if (!texto) return ''
  // Solo separamos por oraciones completas (jamás por comas ni a mitad de explicación)
  const oraciones = texto
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/)
    .map((f) => f.trim())
    .filter(Boolean)
  if (oraciones.length <= 1) return texto
  // Distribuir proporcionalmente según la longitud real en palabras de cada oración
  const pesos = oraciones.map((o) => Math.max(4, o.split(/\s+/).length))
  const pesoTotal = pesos.reduce((a, b) => a + b, 0)
  const objetivo = Math.max(0, Math.min(0.999, progreso01)) * pesoTotal
  let acumulado = 0
  for (let i = 0; i < oraciones.length; i++) {
    acumulado += pesos[i]
    if (objetivo <= acumulado) return oraciones[i]
  }
  return oraciones[oraciones.length - 1]
}

function dibujarFrameVideo(
  escena: EscenaVideoCapsula,
  idxEscena: number,
  progreso01: number,
  t: number,
  mostrarHablando: boolean,
): void {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = ANCHO_VIDEO
  const H = ALTO_VIDEO
  const tipo = resolverTipoAnimacion(escena, idxEscena)
  const entrada = easeOutCubic(Math.min(1, progreso01 / 0.14))

  // 1. FONDO DINÁMICO ANIMADO
  const paletas: Record<TipoAnimacionEscena, [string, string, string]> = {
    intro_personaje: ['#171449', '#1e293b', '#0f172a'],
    pasos_flujo: ['#0c353d', '#132a4a', '#0b1326'],
    alerta_vs_bien: ['#1a224d', '#1e293b', '#0f172a'],
    resumen_meta: ['#064034', '#0f2942', '#0b1326'],
  }
  const [c1, c2, c3] = paletas[tipo]
  const gradFondo = ctx.createLinearGradient(0, 0, W, H)
  gradFondo.addColorStop(0, c1)
  gradFondo.addColorStop(0.55, c2)
  gradFondo.addColorStop(1, c3)
  ctx.fillStyle = gradFondo
  ctx.fillRect(0, 0, W, H)

  // Cuadrícula sutil en movimiento
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)'
  ctx.lineWidth = 1
  const desplazamientoGrid = (t * 18) % 64
  for (let gx = -64; gx < W + 64; gx += 64) {
    ctx.beginPath()
    ctx.moveTo(gx + desplazamientoGrid, 0)
    ctx.lineTo(gx + desplazamientoGrid, H)
    ctx.stroke()
  }
  for (let gy = 0; gy < H; gy += 64) {
    ctx.beginPath()
    ctx.moveTo(0, gy)
    ctx.lineTo(W, gy)
    ctx.stroke()
  }

  // Partículas luminosas flotantes
  for (let i = 0; i < 14; i++) {
    const px = ((i * 197 + t * (16 + (i % 4) * 6)) % (W + 80)) - 40
    const py = 90 + ((i * 89) % (H - 220)) + Math.sin(t * 1.4 + i) * 18
    const r = 4 + (i % 4) * 4
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(52, 211, 153, 0.14)'
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // 2. BARRA SUPERIOR HUD DEL VIDEO
  ctx.save()
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
  dibujarRectRedondeado(ctx, 42, 28, 315, 42, 21)
  ctx.fill()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Punto animado "LIVE / ANIMADO"
  const pulsoDot = 0.6 + 0.4 * Math.sin(t * 5)
  ctx.fillStyle = `rgba(52, 211, 153, ${pulsoDot})`
  ctx.beginPath()
  ctx.arc(66, 49, 6, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#e2e8f0'
  ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif'
  const etiquetaHud =
    modoFormato.value === 'diapositiva'
      ? `DIAPOSITIVA ${idxEscena + 1} / ${listaEscenas.value.length}`
      : 'VIDEO CORTO EXPLICATIVO'
  ctx.fillText(etiquetaHud, 84, 55)

  // Indicador de voz en la esquina superior derecha
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
  dibujarRectRedondeado(ctx, W - 210, 28, 168, 42, 21)
  ctx.fill()
  dibujarEcualizadorVoz(ctx, W - 190, 49, t, mostrarHablando)
  ctx.fillStyle = mostrarHablando ? '#6ee7b7' : '#94a3b8'
  ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(mostrarHablando ? 'NARRANDO' : 'LISTO', W - 96, 54)
  ctx.restore()

  // 3. TÍTULO CINÉTICO DE LA ESCENA
  ctx.save()
  ctx.globalAlpha = entrada
  const yTitulo = 122 + (1 - entrada) * 24
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 38px "Plus Jakarta Sans", system-ui, sans-serif'
  const lineasTitulo = envolverTexto(ctx, escena.titulo, W - 120, 2)
  lineasTitulo.forEach((lin, i) => {
    ctx.fillText(lin, 56, yTitulo + i * 44)
  })
  // Línea de acento animada debajo del título
  const anchoLinea = 220 * easeOutCubic(Math.min(1, progreso01 / 0.22))
  const gradAcento = ctx.createLinearGradient(56, 0, 280, 0)
  gradAcento.addColorStop(0, '#34d399')
  gradAcento.addColorStop(1, '#38bdf8')
  ctx.fillStyle = gradAcento
  dibujarRectRedondeado(ctx, 56, yTitulo + (lineasTitulo.length - 1) * 44 + 14, anchoLinea, 6, 3)
  ctx.fill()
  ctx.restore()

  // 4. CONTENIDO ANIMADO ESPECÍFICO DE CADA TIPO DE ESCENA
  const puntos = Array.isArray(escena.puntos_clave) ? escena.puntos_clave.slice(0, 3) : []

  if (tipo === 'intro_personaje') {
    // Izquierda: Ilustración temática animada (planeta, seguridad, datos, comunicación o presentador)
    ctx.save()
    ctx.globalAlpha = entrada
    dibujarIlustracionTematica(ctx, escena, 225, 375, t, mostrarHablando)
    ctx.restore()

    // Derecha: Tarjetas visuales apareciendo en secuencia fluida sin cortar ideas
    puntos.forEach((punto, idx) => {
      const inicio = 0.05 + idx * 0.24
      const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.18)))
      if (progreso01 < inicio) return

      const cardX = 430 + (1 - prog) * 55
      const cardY = 198 + idx * 112
      const cardW = 795
      const cardH = 98
      const esActivo =
        progreso01 >= inicio && (idx === puntos.length - 1 || progreso01 < inicio + 0.28)

      ctx.save()
      ctx.globalAlpha = Math.min(1, prog)
      ctx.fillStyle = esActivo ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.09)'
      dibujarRectRedondeado(ctx, cardX, cardY, cardW, cardH, 22)
      ctx.fill()
      ctx.strokeStyle = esActivo ? '#38bdf8' : 'rgba(255, 255, 255, 0.18)'
      ctx.lineWidth = esActivo ? 2.5 : 1.5
      ctx.stroke()

      // Medallón numérico animado
      ctx.fillStyle = esActivo ? '#34d399' : '#38bdf8'
      ctx.beginPath()
      ctx.arc(cardX + 44, cardY + cardH / 2, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = '900 19px "Plus Jakarta Sans", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`0${idx + 1}`, cardX + 44, cardY + cardH / 2 + 7)
      ctx.textAlign = 'left'

      // Texto completo auto-ajustado hasta 3 líneas para no truncar ideas
      const tamFuente = punto.length > 95 ? 17 : punto.length > 65 ? 19 : 21
      const interlineado = tamFuente + 6
      ctx.fillStyle = '#f8fafc'
      ctx.font = `700 ${tamFuente}px "Plus Jakarta Sans", system-ui, sans-serif`
      const lineasP = envolverTexto(ctx, punto, cardW - 108, 3)
      const altoBloqueTexto = (lineasP.length - 1) * interlineado
      const baseTextY = cardY + cardH / 2 - altoBloqueTexto / 2 + 6
      lineasP.forEach((l, li) => ctx.fillText(l, cardX + 84, baseTextY + li * interlineado))
      ctx.restore()
    })

    // Nota adicional inferior si existe y cabe limpio
    if (escena.ejemplo_simple && puntos.length <= 2 && progreso01 > 0.58) {
      const progEj = easeOutCubic((progreso01 - 0.58) / 0.16)
      ctx.save()
      ctx.globalAlpha = progEj
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)'
      dibujarRectRedondeado(ctx, 430, 442, 795, 76, 18)
      ctx.fill()
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#6ee7b7'
      ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif'
      const lsEj = envolverTexto(ctx, `CLAVE: ${escena.ejemplo_simple}`, 748, 2)
      lsEj.forEach((l, li) => ctx.fillText(l, 454, (lsEj.length > 1 ? 474 : 486) + li * 23))
      ctx.restore()
    }
  } else if (tipo === 'pasos_flujo') {
    // DIAGRAMA ANIMADO DE FLUJO PASO A PASO (1 -> 2 -> 3)
    const totalPasos = Math.max(1, puntos.length)
    const anchoPaso = 340
    const separacion = 68
    const anchoTotal = totalPasos * anchoPaso + (totalPasos - 1) * separacion
    const inicioX = (W - anchoTotal) / 2
    const centroY = 305

    // Flechas animadas conectando los círculos
    for (let i = 0; i < totalPasos - 1; i++) {
      const x1 = inicioX + i * (anchoPaso + separacion) + anchoPaso / 2 + 46
      const x2 = inicioX + (i + 1) * (anchoPaso + separacion) + anchoPaso / 2 - 46
      const progFlecha = easeOutCubic((progreso01 - (0.18 + i * 0.28)) / 0.2)

      // Línea base tenue
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(x1, centroY)
      ctx.lineTo(x2, centroY)
      ctx.stroke()

      // Línea luminosa progresiva
      if (progFlecha > 0) {
        const xActual = x1 + (x2 - x1) * progFlecha
        ctx.strokeStyle = '#34d399'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(x1, centroY)
        ctx.lineTo(xActual, centroY)
        ctx.stroke()

        // Punto de energía viajando
        ctx.fillStyle = '#a7f3d0'
        ctx.beginPath()
        ctx.arc(xActual, centroY, 8, 0, Math.PI * 2)
        ctx.fill()

        // Punta de flecha al completar
        if (progFlecha > 0.92) {
          ctx.fillStyle = '#34d399'
          ctx.beginPath()
          ctx.moveTo(x2 + 6, centroY)
          ctx.lineTo(x2 - 12, centroY - 11)
          ctx.lineTo(x2 - 12, centroY + 11)
          ctx.closePath()
          ctx.fill()
        }
      }
    }

    // Tarjetas y nodos de cada paso
    puntos.forEach((paso, idx) => {
      const inicio = idx * 0.28
      const prog = easeOutBack(Math.max(0, Math.min(1, (progreso01 - inicio) / 0.2)))
      const activo = progreso01 >= inicio && (idx === totalPasos - 1 || progreso01 < inicio + 0.3)
      const px = inicioX + idx * (anchoPaso + separacion)
      const cx = px + anchoPaso / 2

      ctx.save()
      ctx.globalAlpha = Math.max(0.25, prog)

      // Halo pulsante del paso activo
      if (activo) {
        const rHalo = 54 + Math.sin(t * 5) * 6
        ctx.fillStyle = 'rgba(52, 211, 153, 0.25)'
        ctx.beginPath()
        ctx.arc(cx, centroY, rHalo, 0, Math.PI * 2)
        ctx.fill()
      }

      // Círculo del número de paso
      ctx.fillStyle = activo ? '#34d399' : '#38bdf8'
      ctx.beginPath()
      ctx.arc(cx, centroY, 42, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0f172a'
      ctx.font = '900 32px "Plus Jakarta Sans", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(String(idx + 1), cx, centroY + 11)

      // Tarjeta descriptiva del paso debajo
      const cardY = 372 + (1 - Math.min(1, prog)) * 30
      ctx.fillStyle = activo ? 'rgba(52, 211, 153, 0.18)' : 'rgba(255, 255, 255, 0.08)'
      dibujarRectRedondeado(ctx, px, cardY, anchoPaso, 178, 26)
      ctx.fill()
      ctx.strokeStyle = activo ? '#34d399' : 'rgba(255, 255, 255, 0.16)'
      ctx.lineWidth = activo ? 3 : 1.5
      ctx.stroke()

      ctx.fillStyle = activo ? '#6ee7b7' : '#7dd3fc'
      ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif'
      ctx.fillText(`PASO ${idx + 1}`, cx, cardY + 34)

      ctx.fillStyle = '#ffffff'
      ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif'
      const lineasPaso = envolverTexto(ctx, paso, anchoPaso - 42, 3)
      lineasPaso.forEach((l, li) => {
        ctx.fillText(l, cx, cardY + 74 + li * 30)
      })
      ctx.textAlign = 'left'
      ctx.restore()
    })
  } else if (tipo === 'alerta_vs_bien') {
    // COMPARATIVA VISUAL ANIMADA: EVITA ESTO vs HAZLO ASÍ
    const listaEvitar =
      escena.evitar && escena.evitar.length > 0
        ? escena.evitar.slice(0, 2)
        : ['Saltarse pasos clave', 'Improvisar sin verificar']
    const listaHacer =
      escena.hacer && escena.hacer.length > 0
        ? escena.hacer.slice(0, 2)
        : puntos.slice(0, 2).length > 0
          ? puntos.slice(0, 2)
          : ['Seguir el orden paso a paso', 'Confirmar el cierre correcto']

    // Panel Izquierdo (EVITA ESTO)
    const pIzq = easeOutCubic(Math.min(1, progreso01 / 0.24))
    ctx.save()
    ctx.globalAlpha = pIzq
    const xIzq = 58 - (1 - pIzq) * 50
    ctx.fillStyle = 'rgba(244, 63, 94, 0.13)'
    dibujarRectRedondeado(ctx, xIzq, 210, 530, 355, 30)
    ctx.fill()
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)'
    ctx.lineWidth = 2.5
    ctx.stroke()

    // Encabezado rojo con icono X vectorial
    ctx.fillStyle = '#f43f5e'
    ctx.beginPath()
    ctx.arc(xIzq + 48, 258, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(xIzq + 39, 249)
    ctx.lineTo(xIzq + 57, 267)
    ctx.moveTo(xIzq + 57, 249)
    ctx.lineTo(xIzq + 39, 267)
    ctx.stroke()

    ctx.fillStyle = '#fda4af'
    ctx.font = '900 22px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText('EVITA ESTO', xIzq + 84, 266)

    listaEvitar.forEach((item, idx) => {
      const pi = easeOutCubic((progreso01 - (0.14 + idx * 0.16)) / 0.18)
      if (pi <= 0) return
      ctx.save()
      ctx.globalAlpha = pi
      const iy = 308 + idx * 116
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
      dibujarRectRedondeado(ctx, xIzq + 26, iy, 478, 96, 20)
      ctx.fill()
      ctx.fillStyle = '#ffe4e6'
      ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif'
      const ls = envolverTexto(ctx, item, 434, 2)
      ls.forEach((l, li) => ctx.fillText(l, xIzq + 48, iy + (ls.length > 1 ? 42 : 56) + li * 28))
      ctx.restore()
    })
    ctx.restore()

    // Panel Derecho (HAZLO ASÍ)
    const pDer = easeOutCubic(Math.min(1, Math.max(0, (progreso01 - 0.18) / 0.24)))
    ctx.save()
    ctx.globalAlpha = pDer
    const xDer = 692 + (1 - pDer) * 50
    ctx.fillStyle = 'rgba(16, 185, 129, 0.15)'
    dibujarRectRedondeado(ctx, xDer, 210, 530, 355, 30)
    ctx.fill()
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)'
    ctx.lineWidth = 2.5
    ctx.stroke()

    // Encabezado verde con check vectorial
    ctx.fillStyle = '#10b981'
    ctx.beginPath()
    ctx.arc(xDer + 48, 258, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(xDer + 38, 259)
    ctx.lineTo(xDer + 45, 266)
    ctx.lineTo(xDer + 59, 250)
    ctx.stroke()

    ctx.fillStyle = '#6ee7b7'
    ctx.font = '900 22px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText('HAZLO ASÍ', xDer + 84, 266)

    listaHacer.forEach((item, idx) => {
      const pi = easeOutCubic((progreso01 - (0.32 + idx * 0.18)) / 0.18)
      if (pi <= 0) return
      ctx.save()
      ctx.globalAlpha = pi
      const iy = 308 + idx * 116
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
      dibujarRectRedondeado(ctx, xDer + 26, iy, 478, 96, 20)
      ctx.fill()
      ctx.fillStyle = '#d1fae5'
      ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif'
      const ls = envolverTexto(ctx, item, 434, 2)
      ls.forEach((l, li) => ctx.fillText(l, xDer + 48, iy + (ls.length > 1 ? 42 : 56) + li * 28))
      ctx.restore()
    })
    ctx.restore()

    // Medallón central animado VS
    const escalaVs = easeOutBack(Math.min(1, progreso01 / 0.25))
    ctx.save()
    ctx.translate(W / 2, 385)
    ctx.scale(escalaVs, escalaVs)
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.arc(0, 0, 38, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#facc15'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = '#fde047'
    ctx.font = '900 24px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('VS', 0, 9)
    ctx.textAlign = 'left'
    ctx.restore()
  } else {
    // RESUMEN META: Anillo animado de dominio + checklist con chulitos que se dibujan
    const cxAnillo = 240
    const cyAnillo = 385
    const radioAnillo = 112
    const avanceAnillo = easeOutCubic(Math.min(1, progreso01 / 0.78))

    ctx.save()
    // Pista del anillo
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.arc(cxAnillo, cyAnillo, radioAnillo, 0, Math.PI * 2)
    ctx.stroke()

    // Arco animado llenándose
    const gradAnillo = ctx.createLinearGradient(120, 260, 360, 500)
    gradAnillo.addColorStop(0, '#34d399')
    gradAnillo.addColorStop(1, '#38bdf8')
    ctx.strokeStyle = gradAnillo
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(
      cxAnillo,
      cyAnillo,
      radioAnillo,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * avanceAnillo,
    )
    ctx.stroke()

    // Estrella central con pulso
    const pulsoEstrella = 1 + Math.sin(t * 4) * 0.08
    ctx.save()
    ctx.translate(cxAnillo, cyAnillo - 14)
    ctx.scale(pulsoEstrella, pulsoEstrella)
    ctx.fillStyle = '#facc15'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 34 : 15
      const a = (i * Math.PI) / 5 - Math.PI / 2
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    ctx.fillStyle = '#ffffff'
    ctx.font = '900 28px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${Math.round(avanceAnillo * 100)}%`, cxAnillo, cyAnillo + 56)
    ctx.fillStyle = '#6ee7b7'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText('DOMINIO CLAVE', cxAnillo, cyAnillo + 78)
    ctx.textAlign = 'left'
    ctx.restore()

    // Checklist derecha
    puntos.forEach((punto, idx) => {
      const inicio = 0.08 + idx * 0.22
      const prog = easeOutCubic((progreso01 - inicio) / 0.18)
      if (prog <= 0) return

      const cardX = 430 + (1 - prog) * 45
      const cardY = 225 + idx * 112
      const cardW = 790
      const cardH = 92

      ctx.save()
      ctx.globalAlpha = prog
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)'
      dibujarRectRedondeado(ctx, cardX, cardY, cardW, cardH, 24)
      ctx.fill()
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'
      ctx.lineWidth = 2
      ctx.stroke()

      // Check verde animado
      ctx.fillStyle = '#10b981'
      ctx.beginPath()
      ctx.arc(cardX + 46, cardY + cardH / 2, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(cardX + 36, cardY + cardH / 2 + 1)
      ctx.lineTo(cardX + 43, cardY + cardH / 2 + 8)
      ctx.lineTo(cardX + 57, cardY + cardH / 2 - 8)
      ctx.stroke()

      ctx.fillStyle = '#f8fafc'
      ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif'
      const ls = envolverTexto(ctx, punto, cardW - 115, 2)
      ls.forEach((l, li) =>
        ctx.fillText(l, cardX + 88, cardY + (ls.length > 1 ? 39 : 54) + li * 28),
      )
      ctx.restore()
    })
  }

  // 5. SUBTÍTULOS SINCRONIZADOS CLAROS Y COMPLETOS (PARTE INFERIOR DEL VIDEO)
  const subtituloActual = obtenerSubtituloActivo(escena.narracion, progreso01)
  if (subtituloActual) {
    ctx.save()
    ctx.fillStyle = 'rgba(2, 6, 23, 0.84)'
    dibujarRectRedondeado(ctx, 44, H - 118, W - 88, 94, 22)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    const tamSub = subtituloActual.length > 120 ? 17 : subtituloActual.length > 82 ? 19 : 21
    const interSub = tamSub + 6
    ctx.fillStyle = '#f8fafc'
    ctx.font = `600 ${tamSub}px "Plus Jakarta Sans", system-ui, sans-serif`
    ctx.textAlign = 'center'
    const lineasSub = envolverTexto(ctx, subtituloActual, W - 136, 3)
    const altoSub = (lineasSub.length - 1) * interSub
    const ySub = H - 71 - altoSub / 2 + 6
    lineasSub.forEach((l, i) => ctx.fillText(l, W / 2, ySub + i * interSub))
    ctx.textAlign = 'left'
    ctx.restore()
  }

  // 6. BARRA DE PROGRESO FINA EN EL BORDE INFERIOR DEL FRAME
  const progresoGlobal =
    (idxEscena + Math.max(0, Math.min(1, progreso01))) / Math.max(1, listaEscenas.value.length)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.fillRect(0, H - 8, W, 8)
  ctx.fillStyle = '#34d399'
  ctx.fillRect(0, H - 8, W * progresoGlobal, 8)
}

function dibujarPosterInfografia(): void {
  const canvas = canvasRef.value
  const escena0 = listaEscenas.value[0]
  if (!canvas || !escena0) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = ANCHO_VIDEO
  const H = ALTO_VIDEO

  const grad = ctx.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#131642')
  grad.addColorStop(0.5, '#1e293b')
  grad.addColorStop(1, '#092e2e')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // Título superior
  ctx.fillStyle = '#34d399'
  ctx.font = '800 16px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('INFOGRAFÍA RESUMIDA', 56, 56)

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 36px "Plus Jakarta Sans", system-ui, sans-serif'
  const lsTit = envolverTexto(ctx, props.titulo || escena0.titulo, W - 120, 1)
  ctx.fillText(lsTit[0] || '', 56, 104)

  // Ilustración temática a la izquierda
  dibujarIlustracionTematica(ctx, escena0, 230, 390, 1.2, false)

  // Tarjetas con lo más importante de las escenas a la derecha
  const bloquesResumen = listaEscenas.value.slice(0, 4)
  bloquesResumen.forEach((esc, idx) => {
    const col = idx % 2
    const fila = Math.floor(idx / 2)
    const x = 445 + col * 395
    const y = 155 + fila * 255
    const w = 375
    const h = 232

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    dibujarRectRedondeado(ctx, x, y, w, h, 24)
    ctx.fill()
    ctx.strokeStyle = idx === 3 ? '#34d399' : 'rgba(56, 189, 248, 0.4)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}. ${esc.titulo.slice(0, 30).toUpperCase()}`, x + 22, y + 36)

    ctx.fillStyle = '#f8fafc'
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif'
    const puntos = (esc.puntos_clave || []).slice(0, 3)
    puntos.forEach((p, pi) => {
      const lp = envolverTexto(ctx, `• ${p}`, w - 44, 2)
      lp.forEach((l, li) => ctx.fillText(l, x + 22, y + 72 + pi * 48 + li * 20))
    })
  })
}

function pintarFrameActual(): void {
  if (modoFormato.value === 'foto') {
    dibujarPosterInfografia()
    return
  }
  if (!escenaActual.value) return
  const esPortadaInicial =
    modoFormato.value === 'diapositiva' ||
    (!reproduciendo.value && !grabandoWebm.value && progresoEscena.value === 0)
  const progresoVisual = esPortadaInicial ? 0.92 : progresoEscena.value / 100
  dibujarFrameVideo(
    escenaActual.value,
    indiceEscena.value,
    progresoVisual,
    tiempoAnimacionGlobal,
    reproduciendo.value && (hablandoActualmente.value || vozActiva.value),
  )
}

function descargarFotoPng(): void {
  if (!canvasRef.value) return
  dibujarPosterInfografia()
  const enlace = document.createElement('a')
  enlace.href = canvasRef.value.toDataURL('image/png')
  enlace.download = 'infografia-formacion.png'
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  mensajeVideo.value = 'Imagen infográfica (.png) descargada.'
}

// ============================================================================
// CONTROL DE VOZ Y REPRODUCCIÓN A 60 FPS
// ============================================================================
function detenerVoz(): void {
  hablandoActualmente.value = false
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

function narrarEscenaActual(): void {
  detenerVoz()
  if (!vozActiva.value || !escenaActual.value || grabandoWebm.value) return
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const narracionLimpia = limpiarAbreviaturasHora(escenaActual.value.narracion || '')
    const texto = narracionLimpia || limpiarAbreviaturasHora(escenaActual.value.titulo || '')
    if (!texto) return
    const utter = new SpeechSynthesisUtterance(texto)
    utter.lang = 'es-ES'
    utter.rate = 0.98
    utter.onstart = () => {
      hablandoActualmente.value = true
    }
    utter.onend = () => {
      hablandoActualmente.value = false
    }
    utter.onerror = () => {
      hablandoActualmente.value = false
    }
    window.speechSynthesis.speak(utter)
  }
}

function detenerBucleRaf(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function pausar(): void {
  reproduciendo.value = false
  detenerBucleRaf()
  detenerVoz()
  pintarFrameActual()
}

function activarPausaPregunta(): void {
  pausar()
  if (videoHtmlRef.value) {
    videoHtmlRef.value.pause()
  }
  pausaPreguntaActiva.value = true
  opcionSeleccionada.value = null
  intentoFallido.value = false
}

function bucleVideo60Fps(timestamp: number): void {
  if (!reproduciendo.value || !escenaActual.value) {
    detenerBucleRaf()
    return
  }

  if (ultimoTimestamp === 0) ultimoTimestamp = timestamp
  const deltaSeg = Math.min(0.1, (timestamp - ultimoTimestamp) / 1000)
  ultimoTimestamp = timestamp
  tiempoAnimacionGlobal += deltaSeg

  const durSeg = Math.max(8, Number(escenaActual.value.duracion_segundos || 16))
  progresoEscena.value += (deltaSeg / durSeg) * 100

  // PAUSA EN EL SEGUNDO EXACTO CONFIGURADO POR EL FORMADOR
  if (
    !grabandoWebm.value &&
    preguntaEfectiva.value &&
    !preguntaSuperada.value &&
    segundoPausaObjetivo.value > 0 &&
    tiempoTranscurridoSegundos.value >= segundoPausaObjetivo.value
  ) {
    pintarFrameActual()
    activarPausaPregunta()
    return
  }

  if (progresoEscena.value >= 100) {
    const siguienteIdx = indiceEscena.value + 1

    if (siguienteIdx < listaEscenas.value.length) {
      indiceEscena.value = siguienteIdx
      progresoEscena.value = 0
      narrarEscenaActual()
    } else if (vozActiva.value && hablandoActualmente.value && !grabandoWebm.value) {
      // Esperar a que termine la explicación hablada sin cortarla a la mitad
      progresoEscena.value = 99
    } else {
      progresoEscena.value = 100
      videoTerminado.value = true
      pintarFrameActual()
      pausar()
      return
    }
  }

  pintarFrameActual()
  rafId = requestAnimationFrame(bucleVideo60Fps)
}

function iniciarReproduccion(): void {
  if (listaEscenas.value.length === 0 || grabandoWebm.value) return
  if (pausaPreguntaActiva.value && !preguntaSuperada.value) return

  if (reproduciendo.value) {
    pausar()
    return
  }

  if (videoTerminado.value) {
    indiceEscena.value = 0
    progresoEscena.value = 0
    videoTerminado.value = false
  } else if (progresoEscena.value >= 100) {
    progresoEscena.value = 0
  }

  reproduciendo.value = true
  ultimoTimestamp = 0
  narrarEscenaActual()
  detenerBucleRaf()
  rafId = requestAnimationFrame(bucleVideo60Fps)
}

function reiniciarVideo(): void {
  pausar()
  indiceEscena.value = 0
  progresoEscena.value = 0
  videoTerminado.value = false
  tiempoAnimacionGlobal = 0
  nextTick(() => iniciarReproduccion())
}

function buscarEnBarraVideo(evento: MouseEvent): void {
  if (grabandoWebm.value || listaEscenas.value.length === 0) return
  const barra = evento.currentTarget as HTMLElement | null
  if (!barra) return
  const rect = barra.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.max(0, Math.min(0.99, (evento.clientX - rect.left) / rect.width))
  const segDestino = ratio * duracionTotalSegundos.value

  if (
    preguntaEfectiva.value &&
    !preguntaSuperada.value &&
    segundoPausaObjetivo.value > 0 &&
    segDestino >= segundoPausaObjetivo.value
  ) {
    progresoEscena.value = (segundoPausaObjetivo.value / Math.max(1, duracionTotalSegundos.value)) * 100
    pintarFrameActual()
    activarPausaPregunta()
    return
  }

  indiceEscena.value = 0
  progresoEscena.value = ratio * 100
  videoTerminado.value = false
  pintarFrameActual()
}

function irAEscena(idx: number): void {
  if (grabandoWebm.value) return
  const destino = Math.max(0, Math.min(listaEscenas.value.length - 1, idx))
  if (
    modoFormato.value === 'video' &&
    preguntaEfectiva.value &&
    !preguntaSuperada.value &&
    segundoPausaObjetivo.value > 0 &&
    tiempoInicioDeEscena(destino) >= segundoPausaObjetivo.value
  ) {
    activarPausaPregunta()
    return
  }
  indiceEscena.value = destino
  progresoEscena.value = 0
  videoTerminado.value = false
  pintarFrameActual()
  if (reproduciendo.value) narrarEscenaActual()
}

function responderPreguntaMitad(opIdx: number): void {
  if (!preguntaEfectiva.value) return
  opcionSeleccionada.value = opIdx
  if (opIdx === preguntaEfectiva.value.indice_correcto) {
    intentoFallido.value = false
    preguntaSuperada.value = true
  } else {
    intentoFallido.value = true
  }
}

function continuarDespuesDePregunta(): void {
  if (!preguntaSuperada.value) return
  pausaPreguntaActiva.value = false
  if (embedExterno.value.tipo === 'video' && videoHtmlRef.value) {
    videoHtmlRef.value.play().catch(() => {})
    return
  }
  nextTick(() => iniciarReproduccion())
}

function alActualizarTiempoVideo(): void {
  const v = videoHtmlRef.value
  if (!v || !preguntaEfectiva.value || preguntaSuperada.value || !v.duration) return
  const objetivo =
    preguntaEfectiva.value.segundo_pausa && preguntaEfectiva.value.segundo_pausa > 0
      ? Math.min(v.duration, preguntaEfectiva.value.segundo_pausa)
      : v.duration * 0.5
  if (v.currentTime >= objetivo) {
    v.currentTime = objetivo
    activarPausaPregunta()
  }
}

function alternarPantallaCompleta(): void {
  const el = contenedorPlayerRef.value
  if (!el) return
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  } else {
    el.requestFullscreen?.().catch(() => {})
  }
}

// ============================================================================
// EXPORTAR VIDEO ANIMADO REAL (.WEBM) DESDE EL CANVAS HD
// ============================================================================
async function exportarVideoWebm(): Promise<void> {
  if (grabandoWebm.value || !canvasRef.value || listaEscenas.value.length === 0) return
  if (typeof MediaRecorder === 'undefined' || !canvasRef.value.captureStream) {
    mensajeVideo.value = 'Tu navegador no soporta grabación directa de video .webm.'
    return
  }

  pausar()
  pausaPreguntaActiva.value = false
  mensajeVideo.value = ''
  grabandoWebm.value = true
  progresoGrabacion.value = 0

  try {
    const stream = canvasRef.value.captureStream(30)
    const tiposMime = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ]
    const mimeElegido = tiposMime.find((t) => MediaRecorder.isTypeSupported(t)) || ''
    const recorder = new MediaRecorder(
      stream,
      mimeElegido ? { mimeType: mimeElegido, videoBitsPerSecond: 3_500_000 } : undefined,
    )
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data)
    }

    const finGrabacion = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeElegido || 'video/webm' }))
    })

    recorder.start(200)

    const fps = 30
    const msFrame = 1000 / fps
    const totalEscenas = listaEscenas.value.length
    let tGrab = 0

    for (let sIdx = 0; sIdx < totalEscenas; sIdx++) {
      const esc = listaEscenas.value[sIdx]
      // Cada escena se renderiza fluida (máx 4.5s por escena para descarga ágil y video compacto)
      const durExportSeg = Math.min(4.8, Math.max(3.5, (esc.duracion_segundos || 10) * 0.45))
      const frames = Math.round(durExportSeg * fps)
      for (let f = 0; f < frames; f++) {
        const p01 = f / Math.max(1, frames - 1)
        tGrab += 1 / fps
        dibujarFrameVideo(esc, sIdx, p01, tGrab, true)
        progresoGrabacion.value = Math.round(((sIdx + p01) / totalEscenas) * 100)
        await new Promise((r) => setTimeout(r, msFrame))
      }
    }

    recorder.stop()
    const blob = await finGrabacion
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    const slug = String(props.titulo || 'video-animado')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42)
    enlace.href = url
    enlace.download = `${slug || 'video-animado'}.webm`
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    mensajeVideo.value = 'Video animado (.webm) descargado correctamente.'
  } catch {
    mensajeVideo.value = 'No se pudo exportar el archivo de video en este navegador.'
  } finally {
    grabandoWebm.value = false
    progresoGrabacion.value = 0
    pintarFrameActual()
  }
}

watch(
  () => [props.escenas, props.urlVideo],
  () => {
    pausar()
    indiceEscena.value = 0
    progresoEscena.value = 0
    videoTerminado.value = false
    pausaPreguntaActiva.value = false
    preguntaSuperada.value = false
    opcionSeleccionada.value = null
    intentoFallido.value = false
    tiempoAnimacionGlobal = 0.6
    nextTick(() => pintarFrameActual())
  },
)

onMounted(() => {
  tiempoAnimacionGlobal = 0.6
  nextTick(() => pintarFrameActual())
})

onBeforeUnmount(() => pausar())
</script>

<template>
  <div
    ref="contenedorPlayerRef"
    class="rounded-[1.75rem] border border-slate-200 bg-slate-950 text-white shadow-lg"
  >
    <!-- ======================================================================
         PANTALLA DE PAUSA OBLIGATORIA AL 50% (EN FLUJO NORMAL — CERO RECORTES)
         Se muestra completa y expandible sin cortarse arriba ni abajo.
    ======================================================================= -->
    <div
      v-if="pausaPreguntaActiva && preguntaEfectiva"
      class="flex flex-col items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-[#151845] to-slate-950 p-5 sm:p-7"
    >
      <div class="w-full max-w-2xl space-y-4 rounded-[1.5rem] border-2 border-amber-400/80 bg-slate-900/95 p-5 shadow-2xl sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[10px] font-black uppercase text-slate-950">
            <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            Pausa al 50% · Pregunta Rápida
          </span>
          <span class="text-[11px] font-bold text-slate-300">
            Responde bien para continuar
          </span>
        </div>

        <h4 class="break-words text-sm font-black leading-snug text-white sm:text-base">
          {{ preguntaEfectiva.pregunta }}
        </h4>

        <div class="space-y-2.5">
          <button
            v-for="(op, idx) in preguntaEfectiva.opciones"
            :key="idx"
            type="button"
            :disabled="preguntaSuperada"
            @click="responderPreguntaMitad(idx)"
            class="btn-sin-capsula flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-xs font-bold leading-snug transition sm:text-sm"
            :class="
              preguntaSuperada && idx === preguntaEfectiva.indice_correcto
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                : opcionSeleccionada === idx && intentoFallido
                  ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                  : 'border-slate-700 bg-slate-800/85 text-slate-100 hover:border-amber-400 hover:bg-slate-800'
            "
          >
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-black text-amber-300">
              {{ ['A', 'B', 'C'][idx] }}
            </span>
            <span class="whitespace-normal break-words">{{ op }}</span>
          </button>
        </div>

        <div
          v-if="intentoFallido && !preguntaSuperada"
          class="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200"
        >
          Esa no es la correcta. Intenta con otra opción para seguir viendo el video.
        </div>

        <div
          v-if="preguntaSuperada"
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-4 text-xs text-emerald-100"
        >
          <div class="min-w-0 flex-1">
            <p class="font-black text-emerald-300">¡Correcto! Video desbloqueado.</p>
            <p v-if="preguntaEfectiva.explicacion" class="mt-0.5 break-words text-[11px] opacity-90">
              {{ preguntaEfectiva.explicacion }}
            </p>
          </div>
          <button
            type="button"
            @click="continuarDespuesDePregunta"
            class="shrink-0 rounded-full bg-emerald-400 px-5 py-2 text-xs font-black text-slate-950 shadow-md hover:bg-emerald-300"
          >
            Continuar Video →
          </button>
        </div>
      </div>
    </div>

    <!-- MODO 1: VIDEO EXTERNO MP4/WebM (oculto temporalmente durante pausa 50% para conservar tiempo) -->
    <div
      v-if="embedExterno.tipo === 'video'"
      v-show="!pausaPreguntaActiva"
      class="aspect-video w-full overflow-hidden rounded-[1.75rem] bg-black"
    >
      <video
        ref="videoHtmlRef"
        :src="embedExterno.src"
        controls
        @timeupdate="alActualizarTiempoVideo"
        @seeking="alActualizarTiempoVideo"
        class="h-full w-full"
      ></video>
    </div>

    <div
      v-else-if="embedExterno.tipo === 'iframe'"
      v-show="!pausaPreguntaActiva"
      class="aspect-video w-full overflow-hidden rounded-[1.75rem] bg-black"
    >
      <iframe
        :src="embedExterno.src"
        class="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowfullscreen
      ></iframe>
    </div>

    <!-- MODO 2: VIDEO ANIMADO HD (CANVAS 1280×720 A 60 FPS + EXPORTACIÓN .WEBM) -->
    <div v-else-if="escenaActual" v-show="!pausaPreguntaActiva" class="flex flex-col overflow-hidden rounded-[1.75rem]">
      <div class="relative aspect-video w-full bg-slate-950">
        <canvas
          ref="canvasRef"
          :width="ANCHO_VIDEO"
          :height="ALTO_VIDEO"
          @click="iniciarReproduccion"
          class="h-full w-full cursor-pointer object-contain"
        ></canvas>

        <!-- Botón central de Play cuando el video está pausado (solo en modo Video) -->
        <button
          v-if="modoFormato === 'video' && !reproduciendo && !grabandoWebm"
          type="button"
          @click="iniciarReproduccion"
          class="btn-sin-capsula absolute inset-0 flex flex-col items-center justify-center bg-slate-950/35 transition hover:bg-slate-950/20"
        >
          <span class="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-2xl ring-8 ring-emerald-400/25 transition hover:scale-105">
            <svg class="ml-1 h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          </span>
          <span class="mt-3 rounded-full bg-slate-950/80 px-4 py-1 text-xs font-black text-white">
            {{ videoTerminado ? 'Ver video animado de nuevo' : 'Reproducir Video Animado' }}
          </span>
        </button>

        <!-- Indicador durante exportación a .webm -->
        <div
          v-if="grabandoWebm"
          class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-xs"
        >
          <div class="rounded-2xl border border-emerald-400/50 bg-slate-900 px-6 py-4 text-center shadow-2xl">
            <p class="text-xs font-black text-emerald-300">
              Renderizando video animado (.webm)... {{ progresoGrabacion }}%
            </p>
            <div class="mt-2.5 h-2 w-56 overflow-hidden rounded-full bg-slate-700">
              <div
                class="h-full bg-emerald-400 transition-all duration-150"
                :style="{ width: `${progresoGrabacion}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Controles para Foto / Infografía -->
      <div v-if="modoFormato === 'foto'" class="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-xs sm:px-5">
        <span class="font-bold text-emerald-300">Formato: Foto / Infografía Resumida</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="descargarFotoPng"
            class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
          >
            Descargar Imagen (.png)
          </button>
          <button
            type="button"
            @click="alternarPantallaCompleta"
            class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
          >
            ⛶
          </button>
        </div>
      </div>

      <!-- Controles para Diapositivas -->
      <div v-else-if="modoFormato === 'diapositiva'" class="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-xs sm:px-5">
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="indiceEscena === 0"
            @click="irAEscena(indiceEscena - 1)"
            class="rounded-full border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
          >
            ← Anterior
          </button>
          <span class="font-mono text-xs font-black text-emerald-300">
            Diapositiva {{ indiceEscena + 1 }} / {{ listaEscenas.length }}
          </span>
          <button
            type="button"
            :disabled="indiceEscena >= listaEscenas.length - 1"
            @click="irAEscena(indiceEscena + 1)"
            class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 disabled:opacity-40"
          >
            Siguiente →
          </button>
        </div>
        <button
          type="button"
          @click="alternarPantallaCompleta"
          class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
        >
          ⛶
        </button>
      </div>

      <!-- Barra de Progreso Continua Única + Controles (Modo Video Corto Sin Partes) -->
      <div v-else class="space-y-2.5 bg-slate-900 px-4 py-3 sm:px-5">
        <div
          role="slider"
          tabindex="0"
          :aria-valuenow="Math.round(porcentajeGlobalVideo)"
          aria-valuemin="0"
          aria-valuemax="100"
          @click="buscarEnBarraVideo"
          class="relative h-2.5 w-full cursor-pointer overflow-hidden rounded-full bg-slate-700"
          title="Avance continuo del video"
        >
          <div
            class="h-full rounded-full bg-emerald-400 transition-all duration-100"
            :style="{ width: `${porcentajeGlobalVideo}%` }"
          ></div>
          <span
            v-if="preguntaEfectiva && !preguntaSuperada"
            class="pointer-events-none absolute top-0 bottom-0 w-1.5 bg-amber-400 shadow"
            :style="{ left: `${porcentajeMarcadorPausa}%` }"
          ></span>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              :disabled="grabandoWebm"
              @click="iniciarReproduccion"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <svg v-if="!reproduciendo" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <svg v-else class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
              <span>{{ reproduciendo ? 'Pausar' : 'Reproducir' }}</span>
            </button>

            <button
              type="button"
              :disabled="grabandoWebm"
              @click="reiniciarVideo"
              class="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              title="Reiniciar video"
            >
              ↺
            </button>

            <span class="font-mono text-[11px] font-bold text-slate-300">
              {{ formatearTiempo(tiempoTranscurridoSegundos) }} / {{ formatearTiempo(duracionTotalSegundos) }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <span
              v-if="preguntaEfectiva"
              class="rounded-full px-2.5 py-1 text-[10px] font-black"
              :class="preguntaSuperada ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'"
            >
              {{ preguntaSuperada ? '✓ Pregunta superada' : `Pregunta al ${segundoPausaObjetivo}s` }}
            </span>

            <button
              type="button"
              @click="vozActiva = !vozActiva; if (!vozActiva) detenerVoz()"
              class="rounded-full border px-3 py-1 text-[11px] font-bold"
              :class="
                vozActiva
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              "
            >
              {{ vozActiva ? 'Voz: ON' : 'Voz: OFF' }}
            </button>

            <button
              type="button"
              :disabled="grabandoWebm"
              @click="exportarVideoWebm"
              class="rounded-full border border-sky-400/40 bg-sky-500/20 px-3 py-1 text-[11px] font-black text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
              title="Descargar archivo de video animado .webm"
            >
              {{ grabandoWebm ? `${progresoGrabacion}%` : 'Descargar .webm' }}
            </button>

            <button
              type="button"
              @click="alternarPantallaCompleta"
              class="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              title="Pantalla completa"
            >
              ⛶
            </button>
          </div>
        </div>

        <p v-if="mensajeVideo" class="text-[11px] font-bold text-emerald-300">
          {{ mensajeVideo }}
        </p>
      </div>
    </div>
  </div>
</template>
