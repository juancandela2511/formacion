// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/motor_arcade_canvas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Motor compartido de utilidades gráficas y de audio para los juegos arcade
//   HTML5 Canvas 2D: partículas brillantes, primitivas redondeadas, destellos
//   y efectos de sonido retro sintetizados con Web Audio API (sin archivos).
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `JuegoMarioSvg.vue`, `JuegoPacmanSvg.vue`,
//     `JuegoCulebritaSvg.vue` y `JuegoTetrisSvg.vue`.
// ==============================================================================

export interface ParticulaArcade {
  x: number
  y: number
  vx: number
  vy: number
  vida: number
  radio: number
  color: string
}

let audioCtx: AudioContext | null = null

/** Sintetiza efectos de sonido retro ligeros en el navegador sin archivos MP3. */
export function reproducirSonidoArcade(
  tipo: 'salto' | 'moneda' | 'error' | 'victoria' | 'linea',
): void {
  if (typeof window === 'undefined') return
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})

    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    const t = audioCtx.currentTime
    osc.connect(gain)
    gain.connect(audioCtx.destination)

    if (tipo === 'salto') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(260, t)
      osc.frequency.exponentialRampToValueAtTime(560, t + 0.12)
      gain.gain.setValueAtTime(0.12, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14)
      osc.start(t); osc.stop(t + 0.15)
    } else if (tipo === 'moneda' || tipo === 'linea') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(740, t)
      osc.frequency.setValueAtTime(1046, t + 0.07)
      gain.gain.setValueAtTime(0.14, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
      osc.start(t); osc.stop(t + 0.25)
    } else if (tipo === 'error') {
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(210, t)
      osc.frequency.linearRampToValueAtTime(110, t + 0.22)
      gain.gain.setValueAtTime(0.12, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
      osc.start(t); osc.stop(t + 0.25)
    } else {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(523, t)
      osc.frequency.setValueAtTime(659, t + 0.1)
      osc.frequency.setValueAtTime(784, t + 0.2)
      osc.frequency.setValueAtTime(1046, t + 0.3)
      gain.gain.setValueAtTime(0.15, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48)
      osc.start(t); osc.stop(t + 0.5)
    }
  } catch {
    /* silencioso si el navegador bloquea audio */
  }
}

/** Genera una explosión radial de partículas de color en (x, y). */
export function crearExplosionParticulas(
  lista: ParticulaArcade[],
  x: number,
  y: number,
  colores: string[],
  cantidad = 18,
): void {
  for (let i = 0; i < cantidad; i++) {
    const ang = (Math.PI * 2 * i) / cantidad + Math.random() * 0.4
    const vel = 1.6 + Math.random() * 3.8
    lista.push({
      x,
      y,
      vx: Math.cos(ang) * vel,
      vy: Math.sin(ang) * vel - 1.2,
      vida: 1,
      radio: 2.5 + Math.random() * 3.5,
      color: colores[i % colores.length],
    })
  }
}

/** Actualiza física y renderiza las partículas activas sobre un Canvas 2D. */
export function actualizarYDibujarParticulas(
  ctx: CanvasRenderingContext2D,
  lista: ParticulaArcade[],
): void {
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i]
    p.x += p.vx
    p.y += p.vy
    p.vy += 0.12
    p.vida -= 0.032
    if (p.vida <= 0) {
      lista.splice(i, 1)
      continue
    }
    ctx.save()
    ctx.globalAlpha = Math.max(0, p.vida)
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.radio * p.vida, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

/** Dibuja un rectángulo con esquinas redondeadas sobre Canvas 2D. */
export function trazarRectRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.arcTo(x + w, y, x + w, y + h, rad)
  ctx.arcTo(x + w, y + h, x, y + h, rad)
  ctx.arcTo(x, y + h, x, y, rad)
  ctx.arcTo(x, y, x + w, y, rad)
  ctx.closePath()
}
