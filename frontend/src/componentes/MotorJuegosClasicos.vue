<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/MotorJuegosClasicos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Ejecuta 100% en el navegador del cliente (HTML5/SVG/JS ligero, sin carga
  sobre el servidor de 8 GB de RAM) las 7 plantillas clásicas de juegos
  educativos solicitadas:
    1. Tipo Mario (Plataformas)  -> `juego_mario`
    2. Pac-Man Operativo         -> `juego_pacman`
    3. Culebrita (Snake)         -> `juego_culebrita`
    4. Tetris Operativo          -> `juego_tetris`
    5. Sopa de Letras            -> `juego_sopa_letras`
    6. Crucigrama                -> `juego_crucigrama`
    7. Ahorcado                  -> `juego_ahorcado`
  Se usa tanto en la Vista Previa obligatoria del Formador como en la sección
  de Juegos de los Aprendices. Cero emojis (100% SVG).
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { BloqueContenidoInteractivo, PreguntaJuegoClasico } from '../tipos/modelos'

const props = defineProps<{
  bloque: BloqueContenidoInteractivo
  modoVistaPrevia?: boolean
}>()

// Lista unificada de preguntas para juegos arcade (Mario, Pac-Man, Culebrita, Tetris)
const preguntasLista = computed<PreguntaJuegoClasico[]>(() => {
  if (Array.isArray(props.bloque.preguntas_juego) && props.bloque.preguntas_juego.length > 0) {
    return props.bloque.preguntas_juego
  }
  const ops =
    Array.isArray(props.bloque.opciones) && props.bloque.opciones.length >= 2
      ? props.bloque.opciones
      : ['Aplicar protocolo verificado', 'Omitir registro', 'Cerrar sin validar']
  return [
    {
      pregunta: props.bloque.contenido || props.bloque.subtitulo || 'Selecciona la respuesta correcta',
      opciones: ops.slice(0, 3),
      indice_correcto: Number(props.bloque.indice_correcto || 0),
      explicacion: props.bloque.explicacion || '',
    },
  ]
})

const indicePregunta = ref(0)
const preguntaActual = computed<PreguntaJuegoClasico>(
  () => preguntasLista.value[indicePregunta.value] || preguntasLista.value[0],
)

let timersActivos: number[] = []
function limpiarTimers(): void {
  for (const id of timersActivos) {
    window.clearInterval(id)
  }
  timersActivos = []
}

// ============================================================================
// 1. JUEGO TIPO MARIO (PLATAFORMAS 2D EN SVG)
// ============================================================================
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

function iniciarMario(): void {
  limpiarTimers()
  indicePregunta.value = 0
  mario.x = 42
  mario.y = 186
  mario.vy = 0
  mario.enSuelo = true
  mario.puntaje = 0
  mario.vidas = 3
  mario.estado = 'jugando'
  mario.feedback = 'Muévete con A/D o Flechas y salta con W/Espacio debajo del bloque A, B o C correcto.'
  mario.bloquesGolpeados = []

  const id = window.setInterval(() => {
    if (mario.estado !== 'jugando') return
    if (mario.movIzq) mario.x = Math.max(16, mario.x - 6)
    if (mario.movDer) mario.x = Math.min(436, mario.x + 6)

    // Gravedad y salto
    if (!mario.enSuelo || mario.vy !== 0) {
      mario.y += mario.vy
      mario.vy += 1.35

      // Colisión cabeza contra bloques A, B, C
      if (mario.vy < 0 && mario.y <= 144 && mario.y >= 118) {
        for (const blq of bloquesMario) {
          if (mario.x + 22 > blq.x && mario.x < blq.x + 42 && !mario.bloquesGolpeados.includes(blq.idx)) {
            mario.vy = 2
            evaluarBloqueMario(blq.idx)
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
  timersActivos.push(id)
}

function saltarMario(): void {
  if (mario.estado === 'listo') iniciarMario()
  if (mario.estado === 'jugando' && mario.enSuelo) {
    mario.vy = -14.5
    mario.enSuelo = false
  }
}

function moverMarioPaso(dx: number): void {
  if (mario.estado === 'listo') iniciarMario()
  if (mario.estado !== 'jugando') return
  mario.x = Math.min(436, Math.max(16, mario.x + dx))
}

function evaluarBloqueMario(idx: number): void {
  const preg = preguntaActual.value
  if (idx === preg.indice_correcto) {
    mario.puntaje += 100
    mario.feedback = `Correcto: ${preg.explicacion || preg.opciones[idx]}`
    if (indicePregunta.value + 1 < preguntasLista.value.length) {
      indicePregunta.value += 1
      mario.bloquesGolpeados = []
      mario.x = 42
    } else {
      mario.estado = 'victoria'
      limpiarTimers()
    }
  } else {
    mario.bloquesGolpeados.push(idx)
    mario.vidas -= 1
    mario.feedback = 'Bloque incorrecto. Intenta con otra opción.'
    if (mario.vidas <= 0) {
      mario.estado = 'gameover'
      limpiarTimers()
    }
  }
}

// ============================================================================
// 2. JUEGO PAC-MAN OPERATIVO (LABERINTO 11x9 EN SVG)
// ============================================================================
const MAPA_PACMAN = [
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

const pacman = reactive({
  x: 5,
  y: 4,
  dx: 1,
  dy: 0,
  bocaAbierta: true,
  puntaje: 0,
  vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
  fantasmas: [
    { x: 1, y: 1, dx: 1, dy: 0, color: '#f43f5e' },
    { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' },
  ],
  orbes: [
    { id: 1, idx: 0, x: 1, y: 7 },
    { id: 2, idx: 1, x: 9, y: 1 },
    { id: 3, idx: 2, x: 5, y: 7 },
  ],
})

function esParedPacman(x: number, y: number): boolean {
  if (y < 0 || y >= MAPA_PACMAN.length || x < 0 || x >= MAPA_PACMAN[0].length) return true
  return MAPA_PACMAN[y][x] === 1
}

function iniciarPacman(): void {
  limpiarTimers()
  indicePregunta.value = 0
  pacman.x = 5
  pacman.y = 4
  pacman.dx = 1
  pacman.dy = 0
  pacman.puntaje = 0
  pacman.vidas = 3
  pacman.estado = 'jugando'
  pacman.feedback = 'Come la esfera dorada (1, 2 o 3) con la respuesta correcta evitando los fantasmas.'
  pacman.fantasmas = [
    { x: 1, y: 1, dx: 1, dy: 0, color: '#f43f5e' },
    { x: 9, y: 7, dx: -1, dy: 0, color: '#38bdf8' },
  ]

  let tick = 0
  const id = window.setInterval(() => {
    if (pacman.estado !== 'jugando') return
    tick += 1
    pacman.bocaAbierta = !pacman.bocaAbierta

    const nx = pacman.x + pacman.dx
    const ny = pacman.y + pacman.dy
    if (!esParedPacman(nx, ny)) {
      pacman.x = nx
      pacman.y = ny
    }

    // Movimiento de fantasmas cada 2 ticks
    if (tick % 2 === 0) {
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ]
      for (const f of pacman.fantasmas) {
        if (!esParedPacman(f.x + f.dx, f.y + f.dy) && Math.random() > 0.25) {
          f.x += f.dx
          f.y += f.dy
        } else {
          const validas = dirs.filter((d) => !esParedPacman(f.x + d.dx, f.y + d.dy))
          if (validas.length) {
            const d = validas[Math.floor(Math.random() * validas.length)]
            f.dx = d.dx
            f.dy = d.dy
            f.x += d.dx
            f.y += d.dy
          }
        }
      }
    }

    // Colisión con fantasma
    if (pacman.fantasmas.some((f) => f.x === pacman.x && f.y === pacman.y)) {
      pacman.vidas -= 1
      pacman.x = 5
      pacman.y = 4
      pacman.feedback = 'Un fantasma te alcanzó. ¡Esquívalos para llegar a la respuesta!'
      if (pacman.vidas <= 0) {
        pacman.estado = 'gameover'
        limpiarTimers()
      }
      return
    }

    // Colisión con orbes 1, 2, 3
    const orbe = pacman.orbes.find((o) => o.x === pacman.x && o.y === pacman.y)
    if (orbe) {
      const preg = preguntaActual.value
      if (orbe.idx === preg.indice_correcto) {
        pacman.puntaje += 120
        pacman.feedback = `Correcto: ${preg.explicacion || preg.opciones[orbe.idx]}`
        if (indicePregunta.value + 1 < preguntasLista.value.length) {
          indicePregunta.value += 1
          pacman.x = 5
          pacman.y = 4
        } else {
          pacman.estado = 'victoria'
          limpiarTimers()
        }
      } else {
        pacman.vidas -= 1
        pacman.x = 5
        pacman.y = 4
        pacman.feedback = 'Esa esfera no era la respuesta correcta. Intenta de nuevo.'
        if (pacman.vidas <= 0) {
          pacman.estado = 'gameover'
          limpiarTimers()
        }
      }
    }
  }, 240)
  timersActivos.push(id)
}

function girarPacman(dx: number, dy: number): void {
  if (pacman.estado === 'listo') iniciarPacman()
  pacman.dx = dx
  pacman.dy = dy
}

// ============================================================================
// 3. JUEGO CULEBRITA (SNAKE 14x14 EN SVG)
// ============================================================================
const snake = reactive({
  tamano: 14,
  cuerpo: [
    { x: 5, y: 7 },
    { x: 4, y: 7 },
    { x: 3, y: 7 },
  ],
  dir: { x: 1, y: 0 },
  sigDir: { x: 1, y: 0 },
  comidas: [
    { id: 1, idx: 0, x: 11, y: 3 },
    { id: 2, idx: 1, x: 11, y: 10 },
    { id: 3, idx: 2, x: 3, y: 11 },
  ],
  puntaje: 0,
  vidas: 3,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
})

function reubicarComidasSnake(): void {
  const usadas = new Set(snake.cuerpo.map((s) => `${s.x},${s.y}`))
  snake.comidas.forEach((c) => {
    let x = 2
    let y = 2
    let intentos = 0
    do {
      x = Math.floor(Math.random() * snake.tamano)
      y = Math.floor(Math.random() * snake.tamano)
      intentos += 1
    } while (usadas.has(`${x},${y}`) && intentos < 50)
    c.x = x
    c.y = y
    usadas.add(`${x},${y}`)
  })
}

function iniciarSnake(): void {
  limpiarTimers()
  indicePregunta.value = 0
  snake.cuerpo = [
    { x: 5, y: 7 },
    { x: 4, y: 7 },
    { x: 3, y: 7 },
  ]
  snake.dir = { x: 1, y: 0 }
  snake.sigDir = { x: 1, y: 0 }
  snake.puntaje = 0
  snake.vidas = 3
  snake.estado = 'jugando'
  snake.feedback = 'Dirige la culebrita hacia el número (1, 2 o 3) de la respuesta correcta.'
  reubicarComidasSnake()

  const id = window.setInterval(() => {
    if (snake.estado !== 'jugando') return
    snake.dir = { ...snake.sigDir }
    const cab = snake.cuerpo[0]
    const nx = (cab.x + snake.dir.x + snake.tamano) % snake.tamano
    const ny = (cab.y + snake.dir.y + snake.tamano) % snake.tamano

    if (snake.cuerpo.some((seg) => seg.x === nx && seg.y === ny)) {
      snake.vidas -= 1
      snake.cuerpo = [
        { x: 5, y: 7 },
        { x: 4, y: 7 },
        { x: 3, y: 7 },
      ]
      if (snake.vidas <= 0) {
        snake.estado = 'gameover'
        limpiarTimers()
      }
      return
    }

    snake.cuerpo.unshift({ x: nx, y: ny })
    const comida = snake.comidas.find((c) => c.x === nx && c.y === ny)
    if (comida) {
      const preg = preguntaActual.value
      if (comida.idx === preg.indice_correcto) {
        snake.puntaje += 100
        snake.feedback = `Correcto: ${preg.explicacion || preg.opciones[comida.idx]}`
        if (indicePregunta.value + 1 < preguntasLista.value.length) {
          indicePregunta.value += 1
          reubicarComidasSnake()
        } else {
          snake.estado = 'victoria'
          limpiarTimers()
        }
      } else {
        snake.cuerpo.pop()
        snake.vidas -= 1
        snake.feedback = 'Opción incorrecta. Busca el número que corresponde al protocolo.'
        reubicarComidasSnake()
        if (snake.vidas <= 0) {
          snake.estado = 'gameover'
          limpiarTimers()
        }
      }
    } else {
      snake.cuerpo.pop()
    }
  }, 190)
  timersActivos.push(id)
}

function girarSnake(dx: number, dy: number): void {
  if (snake.estado === 'listo') iniciarSnake()
  if (dx === -snake.dir.x && dy === -snake.dir.y) return
  snake.sigDir = { x: dx, y: dy }
}

// ============================================================================
// 4. JUEGO TETRIS OPERATIVO (10x14 + RETOS DE BONO)
// ============================================================================
const FORMAS_TETRIS = [
  { color: '#38bdf8', celdas: [[1, 1, 1, 1]] },
  { color: '#facc15', celdas: [[1, 1], [1, 1]] },
  { color: '#a855f7', celdas: [[0, 1, 0], [1, 1, 1]] },
  { color: '#34d399', celdas: [[0, 1, 1], [1, 1, 0]] },
  { color: '#f97316', celdas: [[1, 0, 0], [1, 1, 1]] },
]

const tetris = reactive({
  cols: 10,
  filas: 14,
  tablero: Array.from({ length: 14 }, () => Array(10).fill('')) as string[][],
  pieza: { x: 3, y: 0, color: '#38bdf8', celdas: [[1, 1, 1, 1]] as number[][] },
  puntaje: 0,
  lineas: 0,
  retosSuperados: 0,
  estado: 'listo' as 'listo' | 'jugando' | 'victoria' | 'gameover',
  feedback: '',
})

function nuevaPiezaTetris(): void {
  const f = FORMAS_TETRIS[Math.floor(Math.random() * FORMAS_TETRIS.length)]
  tetris.pieza = {
    x: 3,
    y: 0,
    color: f.color,
    celdas: f.celdas.map((r) => [...r]),
  }
}

function colisionaTetris(nx: number, ny: number, celdas: number[][]): boolean {
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (!celdas[r][c]) continue
      const tx = nx + c
      const ty = ny + r
      if (tx < 0 || tx >= tetris.cols || ty >= tetris.filas) return true
      if (ty >= 0 && tetris.tablero[ty][tx]) return true
    }
  }
  return false
}

function fijarPiezaTetris(): void {
  const { x, y, color, celdas } = tetris.pieza
  for (let r = 0; r < celdas.length; r++) {
    for (let c = 0; c < celdas[r].length; c++) {
      if (celdas[r][c] && y + r >= 0 && y + r < tetris.filas) {
        tetris.tablero[y + r][x + c] = color
      }
    }
  }
  // Limpiar líneas completas
  for (let r = tetris.filas - 1; r >= 0; r--) {
    if (tetris.tablero[r].every((cel) => cel !== '')) {
      tetris.tablero.splice(r, 1)
      tetris.tablero.unshift(Array(tetris.cols).fill(''))
      tetris.lineas += 1
      tetris.puntaje += 100
      r += 1
    }
  }
  nuevaPiezaTetris()
  if (colisionaTetris(tetris.pieza.x, tetris.pieza.y, tetris.pieza.celdas)) {
    tetris.estado = 'gameover'
    limpiarTimers()
  }
}

function iniciarTetris(): void {
  limpiarTimers()
  indicePregunta.value = 0
  tetris.tablero = Array.from({ length: tetris.filas }, () => Array(tetris.cols).fill(''))
  tetris.puntaje = 0
  tetris.lineas = 0
  tetris.retosSuperados = 0
  tetris.estado = 'jugando'
  tetris.feedback = 'Encaja piezas y responde los retos a la derecha para ganar bonos y despejar filas.'
  nuevaPiezaTetris()

  const id = window.setInterval(() => {
    if (tetris.estado !== 'jugando') return
    if (!colisionaTetris(tetris.pieza.x, tetris.pieza.y + 1, tetris.pieza.celdas)) {
      tetris.pieza.y += 1
    } else {
      fijarPiezaTetris()
    }
  }, 500)
  timersActivos.push(id)
}

function moverTetris(dx: number, dy: number): void {
  if (tetris.estado === 'listo') iniciarTetris()
  if (tetris.estado !== 'jugando') return
  if (!colisionaTetris(tetris.pieza.x + dx, tetris.pieza.y + dy, tetris.pieza.celdas)) {
    tetris.pieza.x += dx
    tetris.pieza.y += dy
  } else if (dy > 0) {
    fijarPiezaTetris()
  }
}

function rotarTetris(): void {
  if (tetris.estado !== 'jugando') return
  const m = tetris.pieza.celdas
  const rotada = m[0].map((_, idx) => m.map((row) => row[idx]).reverse())
  if (!colisionaTetris(tetris.pieza.x, tetris.pieza.y, rotada)) {
    tetris.pieza.celdas = rotada
  }
}

function responderRetoTetris(opIdx: number): void {
  if (tetris.estado === 'listo') iniciarTetris()
  const preg = preguntaActual.value
  if (opIdx === preg.indice_correcto) {
    tetris.puntaje += 150
    tetris.retosSuperados += 1
    // Bono: despeja la fila inferior
    tetris.tablero.pop()
    tetris.tablero.unshift(Array(tetris.cols).fill(''))
    tetris.feedback = `Bono activado (+150 pts y fila despejada): ${preg.explicacion || preg.opciones[opIdx]}`
    if (indicePregunta.value + 1 < preguntasLista.value.length) {
      indicePregunta.value += 1
    } else {
      tetris.estado = 'victoria'
      limpiarTimers()
    }
  } else {
    tetris.feedback = 'Respuesta incorrecta en el reto. Sigue intentando sin dejar llenar el tablero.'
  }
}

const tableroTetrisCombinado = computed(() => {
  const copia = tetris.tablero.map((r) => [...r])
  if (tetris.estado === 'jugando') {
    const { x, y, color, celdas } = tetris.pieza
    for (let r = 0; r < celdas.length; r++) {
      for (let c = 0; c < celdas[r].length; c++) {
        if (celdas[r][c] && y + r >= 0 && y + r < tetris.filas && x + c >= 0 && x + c < tetris.cols) {
          copia[y + r][x + c] = color
        }
      }
    }
  }
  return copia
})

// ============================================================================
// 5. JUEGO SOPA DE LETRAS (10x10 INTERACTIVO)
// ============================================================================
const sopa = reactive({
  tamano: 10,
  matriz: [] as string[][],
  palabras: [] as string[],
  encontradas: [] as string[],
  celdasEncontradas: {} as Record<string, boolean>,
  seleccionInicio: null as { r: number; c: number } | null,
  feedback: '',
})

function inicializarSopa(): void {
  const palabrasLimpias = (props.bloque.palabras_sopa?.length
    ? props.bloque.palabras_sopa
    : ['PROTOCOLO', 'CLIENTE', 'GESTION', 'CONTROL', 'SERVICIO']
  )
    .map((w) =>
      String(w)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-ZÑ]/g, ''),
    )
    .filter((w) => w.length >= 3 && w.length <= 10)
    .slice(0, 6)

  const n = 10
  const grid: string[][] = Array.from({ length: n }, () => Array(n).fill(''))
  const colocadas: string[] = []

  palabrasLimpias.forEach((pal, idx) => {
    const esVertical = idx % 2 === 1
    let puesta = false
    for (let intento = 0; intento < 40 && !puesta; intento++) {
      const r = esVertical
        ? Math.floor(Math.random() * (n - pal.length + 1))
        : (idx * 2 + intento) % n
      const c = esVertical
        ? (idx * 2 + intento) % n
        : Math.floor(Math.random() * (n - pal.length + 1))

      let cabe = true
      for (let k = 0; k < pal.length; k++) {
        const rr = esVertical ? r + k : r
        const cc = esVertical ? c : c + k
        if (grid[rr][cc] && grid[rr][cc] !== pal[k]) {
          cabe = false
          break
        }
      }
      if (cabe) {
        for (let k = 0; k < pal.length; k++) {
          const rr = esVertical ? r + k : r
          const cc = esVertical ? c : c + k
          grid[rr][cc] = pal[k]
        }
        colocadas.push(pal)
        puesta = true
      }
    }
  })

  const letras = 'ABCDEFGHILMNOPRSTUVZ'
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!grid[r][c]) {
        grid[r][c] = letras[Math.floor(Math.random() * letras.length)]
      }
    }
  }

  sopa.matriz = grid
  sopa.palabras = colocadas
  sopa.encontradas = []
  sopa.celdasEncontradas = {}
  sopa.seleccionInicio = null
  sopa.feedback = 'Haz clic en la primera letra y luego en la última letra de cada palabra.'
}

function pulsarCeldaSopa(r: number, c: number): void {
  if (!sopa.seleccionInicio) {
    sopa.seleccionInicio = { r, c }
    return
  }
  const inicio = sopa.seleccionInicio
  sopa.seleccionInicio = null

  const dr = Math.sign(r - inicio.r)
  const dc = Math.sign(c - inicio.c)
  const esLineaRecta = inicio.r === r || inicio.c === c
  if (!esLineaRecta) {
    sopa.feedback = 'Selecciona en línea recta (horizontal o vertical).'
    return
  }

  const celdas: Array<{ r: number; c: number }> = []
  let cr = inicio.r
  let cc = inicio.c
  while (true) {
    celdas.push({ r: cr, c: cc })
    if (cr === r && cc === c) break
    cr += dr
    cc += dc
  }

  const palabraFormada = celdas.map((p) => sopa.matriz[p.r][p.c]).join('')
  const palabraInvertida = palabraFormada.split('').reverse().join('')
  const match = sopa.palabras.find(
    (w) => (w === palabraFormada || w === palabraInvertida) && !sopa.encontradas.includes(w),
  )

  if (match) {
    sopa.encontradas.push(match)
    for (const cel of celdas) {
      sopa.celdasEncontradas[`${cel.r}_${cel.c}`] = true
    }
    sopa.feedback =
      sopa.encontradas.length === sopa.palabras.length
        ? '¡Excelente! Encontraste todas las palabras clave.'
        : `¡Encontraste «${match}»! Faltan ${sopa.palabras.length - sopa.encontradas.length}.`
  } else {
    sopa.feedback = `«${palabraFormada}» no coincide con ninguna palabra pendiente.`
  }
}

// ============================================================================
// 6. JUEGO CRUCIGRAMA INTERACTIVO
// ============================================================================
const crucigrama = reactive({
  items: [] as Array<{ numero: number; palabra: string; pista: string; entrada: string[]; resuelta: boolean }>,
  feedback: '',
})

function inicializarCrucigrama(): void {
  const fuente = props.bloque.pistas_crucigrama?.length
    ? props.bloque.pistas_crucigrama
    : [
        { palabra: 'PROTOCOLO', pista: 'Secuencia oficial para atender un procedimiento.' },
        { palabra: 'CLIENTE', pista: 'Destinatario final de nuestra gestión operativa.' },
        { palabra: 'REGISTRO', pista: 'Evidencia documentada que garantiza trazabilidad.' },
      ]

  crucigrama.items = fuente.slice(0, 5).map((item, idx) => {
    const pal = String(item.palabra)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-ZÑ]/g, '')
    return {
      numero: idx + 1,
      palabra: pal,
      pista: item.pista,
      entrada: Array(pal.length).fill(''),
      resuelta: false,
    }
  })
  crucigrama.feedback = 'Completa cada fila según su pista y pulsa Comprobar Crucigrama.'
}

function comprobarCrucigrama(): void {
  let aciertos = 0
  for (const item of crucigrama.items) {
    const escrita = item.entrada.join('').toUpperCase()
    item.resuelta = escrita === item.palabra
    if (item.resuelta) aciertos += 1
  }
  crucigrama.feedback =
    aciertos === crucigrama.items.length
      ? '¡Crucigrama completado al 100%!'
      : `Llevas ${aciertos} de ${crucigrama.items.length} palabras correctas. Revisa las marcadas.`
}

function revelarPistaCrucigrama(idx: number): void {
  const item = crucigrama.items[idx]
  if (!item) return
  const pos = item.entrada.findIndex((ch, i) => ch.toUpperCase() !== item.palabra[i])
  if (pos >= 0) {
    item.entrada[pos] = item.palabra[pos]
  }
}

// ============================================================================
// 7. JUEGO AHORCADO INTERACTIVO (SVG + TECLADO ESPAÑOL)
// ============================================================================
const ALFABETO_ES = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('')

const ahorcado = reactive({
  palabra: 'PROTOCOLO',
  pista: '',
  usadas: [] as string[],
  errores: 0,
  maxErrores: 6,
})

function inicializarAhorcado(): void {
  const pal = String(props.bloque.palabra_ahorcado || 'PROTOCOLO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ]/g, '')
  ahorcado.palabra = pal || 'PROTOCOLO'
  ahorcado.pista = props.bloque.pista_ahorcado || props.bloque.contenido || 'Descubre el término clave del módulo.'
  ahorcado.usadas = []
  ahorcado.errores = 0
}

const estadoAhorcado = computed<'jugando' | 'victoria' | 'gameover'>(() => {
  if (ahorcado.errores >= ahorcado.maxErrores) return 'gameover'
  const completa = ahorcado.palabra.split('').every((ch) => ahorcado.usadas.includes(ch))
  return completa ? 'victoria' : 'jugando'
})

function elegirLetraAhorcado(letra: string): void {
  if (estadoAhorcado.value !== 'jugando' || ahorcado.usadas.includes(letra)) return
  ahorcado.usadas.push(letra)
  if (!ahorcado.palabra.includes(letra)) {
    ahorcado.errores += 1
  }
}

// ============================================================================
// CICLO DE VIDA Y CONTROL POR TECLADO
// ============================================================================
function reiniciarSegunTipo(): void {
  limpiarTimers()
  indicePregunta.value = 0
  if (props.bloque.tipo === 'juego_mario') {
    mario.estado = 'listo'
    mario.x = 42
    mario.y = 186
    mario.vidas = 3
    mario.puntaje = 0
    mario.bloquesGolpeados = []
  } else if (props.bloque.tipo === 'juego_pacman') {
    pacman.estado = 'listo'
    pacman.x = 5
    pacman.y = 4
    pacman.vidas = 3
    pacman.puntaje = 0
  } else if (props.bloque.tipo === 'juego_culebrita') {
    snake.estado = 'listo'
    snake.vidas = 3
    snake.puntaje = 0
    reubicarComidasSnake()
  } else if (props.bloque.tipo === 'juego_tetris') {
    tetris.estado = 'listo'
    tetris.tablero = Array.from({ length: tetris.filas }, () => Array(tetris.cols).fill(''))
  } else if (props.bloque.tipo === 'juego_sopa_letras') {
    inicializarSopa()
  } else if (props.bloque.tipo === 'juego_crucigrama') {
    inicializarCrucigrama()
  } else if (props.bloque.tipo === 'juego_ahorcado') {
    inicializarAhorcado()
  }
}

function manejarTeclaDown(e: KeyboardEvent): void {
  const tag = (e.target as HTMLElement)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

  const key = e.key
  if (props.bloque.tipo === 'juego_mario' && mario.estado === 'jugando') {
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') { e.preventDefault(); mario.movIzq = true }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') { e.preventDefault(); mario.movDer = true }
    if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ') { e.preventDefault(); saltarMario() }
  } else if (props.bloque.tipo === 'juego_pacman' && pacman.estado === 'jugando') {
    if (key === 'ArrowUp' || key === 'w' || key === 'W') { e.preventDefault(); girarPacman(0, -1) }
    if (key === 'ArrowDown' || key === 's' || key === 'S') { e.preventDefault(); girarPacman(0, 1) }
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') { e.preventDefault(); girarPacman(-1, 0) }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') { e.preventDefault(); girarPacman(1, 0) }
  } else if (props.bloque.tipo === 'juego_culebrita' && snake.estado === 'jugando') {
    if (key === 'ArrowUp' || key === 'w' || key === 'W') { e.preventDefault(); girarSnake(0, -1) }
    if (key === 'ArrowDown' || key === 's' || key === 'S') { e.preventDefault(); girarSnake(0, 1) }
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') { e.preventDefault(); girarSnake(-1, 0) }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') { e.preventDefault(); girarSnake(1, 0) }
  } else if (props.bloque.tipo === 'juego_tetris' && tetris.estado === 'jugando') {
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') { e.preventDefault(); moverTetris(-1, 0) }
    if (key === 'ArrowRight' || key === 'd' || key === 'D') { e.preventDefault(); moverTetris(1, 0) }
    if (key === 'ArrowDown' || key === 's' || key === 'S') { e.preventDefault(); moverTetris(0, 1) }
    if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ') { e.preventDefault(); rotarTetris() }
  }
}

function manejarTeclaUp(e: KeyboardEvent): void {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') mario.movIzq = false
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') mario.movDer = false
}

watch(() => props.bloque, () => reiniciarSegunTipo(), { deep: true, immediate: true })

onMounted(() => {
  window.addEventListener('keydown', manejarTeclaDown)
  window.addEventListener('keyup', manejarTeclaUp)
})

onBeforeUnmount(() => {
  limpiarTimers()
  window.removeEventListener('keydown', manejarTeclaDown)
  window.removeEventListener('keyup', manejarTeclaUp)
})
</script>

<template>
  <div class="space-y-4">
    <!-- =======================================================================
         1. TIPO MARIO (PLATAFORMAS)
    ======================================================================== -->
    <div v-if="bloque.tipo === 'juego_mario'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
        <div class="flex items-center gap-4 text-xs font-bold">
          <span>Nivel {{ indicePregunta + 1 }}/{{ preguntasLista.length }}</span>
          <span class="text-amber-300">Puntaje: {{ mario.puntaje }}</span>
          <span class="text-rose-400">Vidas: {{ mario.vidas }}/3</span>
        </div>
        <button
          type="button"
          @click="iniciarMario"
          class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
        >
          {{ mario.estado === 'jugando' ? 'Reiniciar Nivel' : 'Iniciar Plataformas' }}
        </button>
      </div>

      <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
        <p class="font-black text-[#26287A]">Pregunta {{ indicePregunta + 1 }}: {{ preguntaActual.pregunta }}</p>
        <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
          <div
            v-for="(op, idx) in preguntaActual.opciones"
            :key="idx"
            class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800"
          >
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">
              {{ ['A', 'B', 'C'][idx] }}
            </span>
            <span>{{ op }}</span>
          </div>
        </div>
      </div>

      <div class="relative mx-auto max-w-[520px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-sky-400 shadow-xl">
        <svg viewBox="0 0 480 260" class="w-full">
          <!-- Cielo y nubes -->
          <rect width="480" height="220" fill="#38bdf8" />
          <ellipse cx="90" cy="48" rx="34" ry="14" fill="#ffffff" opacity="0.85" />
          <ellipse cx="320" cy="40" rx="40" ry="15" fill="#ffffff" opacity="0.85" />
          <!-- Suelo de ladrillo -->
          <rect x="0" y="218" width="480" height="42" fill="#b45309" />
          <rect x="0" y="214" width="480" height="8" fill="#16a34a" />
          <!-- Bandera de meta -->
          <line x1="448" y1="88" x2="448" y2="214" stroke="#f8fafc" stroke-width="4" />
          <polygon points="448,90 422,102 448,114" fill="#10b981" />

          <!-- Bloques flotantes A, B, C -->
          <g v-for="blq in bloquesMario" :key="blq.idx">
            <rect
              :x="blq.x"
              :y="blq.y"
              width="42"
              height="36"
              rx="6"
              :fill="mario.bloquesGolpeados.includes(blq.idx) ? '#94a3b8' : '#f59e0b'"
              stroke="#78350f"
              stroke-width="3"
            />
            <text
              :x="blq.x + 21"
              :y="blq.y + 24"
              text-anchor="middle"
              font-size="16"
              font-weight="900"
              fill="#0f172a"
            >
              {{ blq.letra }}
            </text>
          </g>

          <!-- Personaje Jugador -->
          <g :transform="`translate(${mario.x}, ${mario.y})`">
            <rect x="4" y="0" width="20" height="10" rx="4" fill="#dc2626" />
            <rect x="5" y="10" width="18" height="10" rx="3" fill="#fde68a" />
            <rect x="3" y="20" width="22" height="10" rx="3" fill="#26287A" />
          </g>
        </svg>

        <div
          v-if="mario.estado !== 'jugando'"
          class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 p-5 text-center text-white backdrop-blur-xs"
        >
          <h4 class="text-base font-black">
            {{ mario.estado === 'victoria' ? '¡NIVEL COMPLETADO!' : mario.estado === 'gameover' ? 'INTENTA DE NUEVO' : 'TIPO MARIO OPERATIVO' }}
          </h4>
          <p class="mt-1 max-w-sm text-xs text-slate-200">{{ mario.feedback || 'Salta bajo el bloque A, B o C correcto.' }}</p>
          <button
            type="button"
            @click="iniciarMario"
            class="mt-3 rounded-full bg-emerald-500 px-6 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
          >
            {{ mario.estado === 'listo' ? 'Jugar Ahora' : 'Volver a Jugar' }}
          </button>
        </div>
      </div>

      <p v-if="mario.feedback && mario.estado === 'jugando'" class="rounded-xl bg-slate-100 px-4 py-2 text-center text-xs font-bold text-slate-700">
        {{ mario.feedback }}
      </p>

      <!-- Controles táctiles -->
      <div class="flex flex-wrap items-center justify-center gap-3">
        <button type="button" @click="moverMarioPaso(-26)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 shadow-xs hover:bg-slate-100">← Izquierda</button>
        <button type="button" @click="saltarMario" class="rounded-full bg-[#26287A] px-6 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1d2068]">Saltar (Espacio)</button>
        <button type="button" @click="moverMarioPaso(26)" class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-black text-slate-800 shadow-xs hover:bg-slate-100">Derecha →</button>
      </div>
    </div>

    <!-- =======================================================================
         2. PAC-MAN OPERATIVO
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_pacman'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
        <div class="flex items-center gap-4 text-xs font-bold">
          <span>Reto {{ indicePregunta + 1 }}/{{ preguntasLista.length }}</span>
          <span class="text-amber-300">Puntaje: {{ pacman.puntaje }}</span>
          <span class="text-rose-400">Vidas: {{ pacman.vidas }}/3</span>
        </div>
        <button type="button" @click="iniciarPacman" class="rounded-full bg-amber-400 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300">
          {{ pacman.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Pac-Man' }}
        </button>
      </div>

      <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
        <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
        <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
          <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">{{ idx + 1 }}</span>
            <span>{{ op }}</span>
          </div>
        </div>
      </div>

      <div class="relative mx-auto max-w-[440px] overflow-hidden rounded-2xl border-4 border-indigo-900 bg-slate-950 shadow-xl">
        <svg viewBox="0 0 440 360" class="w-full">
          <g v-for="(fila, r) in MAPA_PACMAN" :key="r">
            <g v-for="(cel, c) in fila" :key="c">
              <rect v-if="cel === 1" :x="c * 40 + 2" :y="r * 40 + 2" width="36" height="36" rx="6" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1.5" />
              <circle v-else :cx="c * 40 + 20" :cy="r * 40 + 20" r="2.5" fill="#475569" />
            </g>
          </g>
          <!-- Orbes 1, 2, 3 -->
          <g v-for="o in pacman.orbes" :key="o.id">
            <circle :cx="o.x * 40 + 20" :cy="o.y * 40 + 20" r="14" fill="#f59e0b" stroke="#fef3c7" stroke-width="2" />
            <text :x="o.x * 40 + 20" :y="o.y * 40 + 25" text-anchor="middle" font-size="13" font-weight="900" fill="#0f172a">{{ o.id }}</text>
          </g>
          <!-- Fantasmas -->
          <g v-for="(f, idx) in pacman.fantasmas" :key="idx">
            <rect :x="f.x * 40 + 7" :y="f.y * 40 + 7" width="26" height="26" rx="10" :fill="f.color" />
            <circle :cx="f.x * 40 + 15" :cy="f.y * 40 + 17" r="3" fill="#fff" />
            <circle :cx="f.x * 40 + 25" :cy="f.y * 40 + 17" r="3" fill="#fff" />
          </g>
          <!-- Pac-Man -->
          <circle :cx="pacman.x * 40 + 20" :cy="pacman.y * 40 + 20" r="14" fill="#facc15" />
          <polygon v-if="pacman.bocaAbierta" :points="`${pacman.x * 40 + 20},${pacman.y * 40 + 20} ${pacman.x * 40 + 35},${pacman.y * 40 + 12} ${pacman.x * 40 + 35},${pacman.y * 40 + 28}`" fill="#020617" />
        </svg>

        <div v-if="pacman.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-5 text-center text-white">
          <h4 class="text-base font-black text-amber-300">
            {{ pacman.estado === 'victoria' ? '¡LABERINTO SUPERADO!' : pacman.estado === 'gameover' ? 'FIN DE LA PARTIDA' : 'PAC-MAN OPERATIVO' }}
          </h4>
          <p class="mt-1 max-w-xs text-xs text-slate-200">{{ pacman.feedback || 'Muévete con flechas/WASD hacia la respuesta correcta.' }}</p>
          <button type="button" @click="iniciarPacman" class="mt-3 rounded-full bg-amber-400 px-6 py-2 text-xs font-black text-slate-950">Comenzar</button>
        </div>
      </div>

      <div class="flex flex-col items-center gap-1.5">
        <button type="button" @click="girarPacman(0, -1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↑</button>
        <div class="flex gap-3">
          <button type="button" @click="girarPacman(-1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">←</button>
          <button type="button" @click="girarPacman(0, 1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↓</button>
          <button type="button" @click="girarPacman(1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">→</button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         3. CULEBRITA (SNAKE)
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_culebrita'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
        <div class="flex items-center gap-4 text-xs font-bold">
          <span>Ronda {{ indicePregunta + 1 }}/{{ preguntasLista.length }}</span>
          <span class="text-emerald-400">Puntaje: {{ snake.puntaje }}</span>
          <span class="text-rose-400">Vidas: {{ snake.vidas }}/3</span>
        </div>
        <button type="button" @click="iniciarSnake" class="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950">
          {{ snake.estado === 'jugando' ? 'Reiniciar' : 'Iniciar Culebrita' }}
        </button>
      </div>

      <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs">
        <p class="font-black text-[#26287A]">{{ preguntaActual.pregunta }}</p>
        <div class="mt-2.5 grid gap-2 sm:grid-cols-3">
          <div v-for="(op, idx) in preguntaActual.opciones" :key="idx" class="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 font-bold text-slate-800">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-amber-300">{{ idx + 1 }}</span>
            <span>{{ op }}</span>
          </div>
        </div>
      </div>

      <div class="relative mx-auto max-w-[390px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 shadow-xl">
        <svg viewBox="0 0 420 420" class="w-full">
          <g v-for="c in snake.comidas" :key="c.id">
            <circle :cx="c.x * 30 + 15" :cy="c.y * 30 + 15" r="12" fill="#f59e0b" stroke="#fef3c7" stroke-width="2" />
            <text :x="c.x * 30 + 15" :y="c.y * 30 + 19" text-anchor="middle" font-size="11" font-weight="900" fill="#0f172a">{{ c.id }}</text>
          </g>
          <rect v-for="(seg, idx) in snake.cuerpo" :key="idx" :x="seg.x * 30 + 2" :y="seg.y * 30 + 2" width="26" height="26" rx="7" :fill="idx === 0 ? '#4f46e5' : '#10b981'" />
        </svg>

        <div v-if="snake.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-5 text-center text-white">
          <h4 class="text-base font-black text-emerald-400">
            {{ snake.estado === 'victoria' ? '¡MISIÓN CUMPLIDA!' : snake.estado === 'gameover' ? 'FIN DE PARTIDA' : 'CULEBRITA OPERATIVA' }}
          </h4>
          <p class="mt-1 max-w-xs text-xs text-slate-200">{{ snake.feedback || 'Captura el número de la opción correcta.' }}</p>
          <button type="button" @click="iniciarSnake" class="mt-3 rounded-full bg-emerald-500 px-6 py-2 text-xs font-black text-slate-950">Comenzar</button>
        </div>
      </div>

      <div class="flex flex-col items-center gap-1.5">
        <button type="button" @click="girarSnake(0, -1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↑</button>
        <div class="flex gap-3">
          <button type="button" @click="girarSnake(-1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">←</button>
          <button type="button" @click="girarSnake(0, 1)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">↓</button>
          <button type="button" @click="girarSnake(1, 0)" class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white font-black">→</button>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         4. TETRIS OPERATIVO
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_tetris'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3.5 text-white">
        <div class="flex items-center gap-4 text-xs font-bold">
          <span class="text-sky-300">Puntaje: {{ tetris.puntaje }}</span>
          <span class="text-emerald-300">Líneas: {{ tetris.lineas }}</span>
          <span class="text-amber-300">Retos: {{ tetris.retosSuperados }}/{{ preguntasLista.length }}</span>
        </div>
        <button type="button" @click="iniciarTetris" class="rounded-full bg-sky-500 px-4 py-1.5 text-xs font-black text-slate-950">
          {{ tetris.estado === 'jugando' ? 'Reiniciar Tetris' : 'Iniciar Tetris' }}
        </button>
      </div>

      <div class="grid gap-5 md:grid-cols-12">
        <!-- Tablero Tetris -->
        <div class="flex flex-col items-center gap-3 md:col-span-6">
          <div class="relative w-full max-w-[260px] overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 p-1 shadow-xl">
            <div class="grid grid-cols-10 gap-0.5">
              <template v-for="(fila, r) in tableroTetrisCombinado" :key="r">
                <div
                  v-for="(color, c) in fila"
                  :key="`${r}-${c}`"
                  class="aspect-square rounded-[3px]"
                  :style="{ backgroundColor: color || '#1e293b' }"
                ></div>
              </template>
            </div>
            <div v-if="tetris.estado !== 'jugando'" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center text-white">
              <h4 class="text-sm font-black text-sky-300">
                {{ tetris.estado === 'victoria' ? '¡TETRIS COMPLETADO!' : tetris.estado === 'gameover' ? 'TABLERO LLENO' : 'TETRIS OPERATIVO' }}
              </h4>
              <button type="button" @click="iniciarTetris" class="mt-3 rounded-full bg-sky-400 px-5 py-2 text-xs font-black text-slate-950">Jugar</button>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button type="button" @click="moverTetris(-1, 0)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">←</button>
            <button type="button" @click="rotarTetris" class="rounded-full bg-[#26287A] px-4 py-1.5 text-xs font-black text-white">Rotar</button>
            <button type="button" @click="moverTetris(0, 1)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">↓</button>
            <button type="button" @click="moverTetris(1, 0)" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black">→</button>
          </div>
        </div>

        <!-- Panel de Retos para Despejar Filas -->
        <div class="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs md:col-span-6">
          <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-black text-white">
            RETO BONO {{ indicePregunta + 1 }}/{{ preguntasLista.length }} (DESPEJA FILA)
          </span>
          <p class="font-black text-slate-900">{{ preguntaActual.pregunta }}</p>
          <div class="space-y-2">
            <button
              v-for="(op, idx) in preguntaActual.opciones"
              :key="idx"
              type="button"
              @click="responderRetoTetris(idx)"
              class="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left font-bold text-slate-800 hover:border-indigo-400 hover:bg-indigo-50"
            >
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">
                {{ ['A', 'B', 'C'][idx] }}
              </span>
              <span>{{ op }}</span>
            </button>
          </div>
          <p v-if="tetris.feedback" class="rounded-xl bg-white p-2.5 text-[11px] font-semibold text-slate-700">
            {{ tetris.feedback }}
          </p>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         5. SOPA DE LETRAS
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_sopa_letras'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
        <span class="font-black text-[#26287A]">
          Encontradas: {{ sopa.encontradas.length }} / {{ sopa.palabras.length }}
        </span>
        <button type="button" @click="inicializarSopa" class="rounded-full border border-indigo-300 bg-white px-4 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50">
          Mezclar de nuevo
        </button>
      </div>

      <div class="grid gap-5 lg:grid-cols-12">
        <div class="mx-auto grid w-full max-w-[380px] grid-cols-10 gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:col-span-7">
          <template v-for="(fila, r) in sopa.matriz" :key="r">
            <button
              v-for="(letra, c) in fila"
              :key="`${r}-${c}`"
              type="button"
              @click="pulsarCeldaSopa(r, c)"
              class="flex aspect-square items-center justify-center rounded-lg text-xs font-black transition select-none"
              :class="
                sopa.celdasEncontradas[`${r}_${c}`]
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : sopa.seleccionInicio?.r === r && sopa.seleccionInicio?.c === c
                    ? 'bg-[#26287A] text-white ring-2 ring-indigo-300'
                    : 'bg-slate-100 text-slate-800 hover:bg-indigo-100'
              "
            >
              {{ letra }}
            </button>
          </template>
        </div>

        <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs lg:col-span-5">
          <h5 class="font-black uppercase tracking-wider text-slate-500">Palabras por encontrar</h5>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="pal in sopa.palabras"
              :key="pal"
              class="rounded-full px-3 py-1 font-black"
              :class="sopa.encontradas.includes(pal) ? 'bg-emerald-100 text-emerald-900 line-through' : 'bg-indigo-50 text-[#26287A]'"
            >
              {{ pal }}
            </span>
          </div>
          <p class="rounded-xl bg-slate-50 p-3 font-semibold text-slate-600">{{ sopa.feedback }}</p>
        </div>
      </div>
    </div>

    <!-- =======================================================================
         6. CRUCIGRAMA
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_crucigrama'" class="space-y-4">
      <div class="space-y-3">
        <div
          v-for="(item, idx) in crucigrama.items"
          :key="item.numero"
          class="rounded-2xl border p-4 text-xs transition"
          :class="item.resuelta ? 'border-emerald-400 bg-emerald-50/70' : 'border-slate-200 bg-white'"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-black text-slate-900">
              <span class="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#26287A] text-[11px] text-white">{{ item.numero }}</span>
              {{ item.pista }} ({{ item.palabra.length }} letras)
            </p>
            <button
              v-if="!item.resuelta"
              type="button"
              @click="revelarPistaCrucigrama(idx)"
              class="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
            >
              Pista (+1 letra)
            </button>
          </div>

          <div class="mt-3 flex flex-wrap gap-1.5">
            <input
              v-for="(_, lIdx) in item.entrada"
              :key="lIdx"
              v-model="item.entrada[lIdx]"
              type="text"
              maxlength="1"
              class="h-10 w-9 rounded-xl border-2 text-center text-sm font-black uppercase focus:border-[#26287A] focus:outline-none"
              :class="item.resuelta ? 'border-emerald-500 bg-emerald-100 text-emerald-950' : 'border-slate-300 bg-slate-50 text-slate-900'"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <button type="button" @click="comprobarCrucigrama" class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-sm hover:bg-[#1c2066]">
          Comprobar Crucigrama
        </button>
        <p class="text-xs font-bold text-slate-700">{{ crucigrama.feedback }}</p>
      </div>
    </div>

    <!-- =======================================================================
         7. AHORCADO
    ======================================================================== -->
    <div v-else-if="bloque.tipo === 'juego_ahorcado'" class="space-y-4">
      <div class="grid gap-5 md:grid-cols-12">
        <!-- Dibujo SVG de la Horca -->
        <div class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 md:col-span-4">
          <svg viewBox="0 0 180 180" class="h-44 w-44">
            <line x1="20" y1="165" x2="140" y2="165" stroke="#334155" stroke-width="5" stroke-linecap="round" />
            <line x1="50" y1="165" x2="50" y2="20" stroke="#334155" stroke-width="5" stroke-linecap="round" />
            <line x1="50" y1="20" x2="115" y2="20" stroke="#334155" stroke-width="5" stroke-linecap="round" />
            <line x1="115" y1="20" x2="115" y2="42" stroke="#64748b" stroke-width="3" />
            <!-- 6 partes progresivas -->
            <circle v-if="ahorcado.errores >= 1" cx="115" cy="58" r="16" fill="none" stroke="#e11d48" stroke-width="4" />
            <line v-if="ahorcado.errores >= 2" x1="115" y1="74" x2="115" y2="116" stroke="#e11d48" stroke-width="4" />
            <line v-if="ahorcado.errores >= 3" x1="115" y1="86" x2="92" y2="104" stroke="#e11d48" stroke-width="4" />
            <line v-if="ahorcado.errores >= 4" x1="115" y1="86" x2="138" y2="104" stroke="#e11d48" stroke-width="4" />
            <line v-if="ahorcado.errores >= 5" x1="115" y1="116" x2="96" y2="144" stroke="#e11d48" stroke-width="4" />
            <line v-if="ahorcado.errores >= 6" x1="115" y1="116" x2="134" y2="144" stroke="#e11d48" stroke-width="4" />
          </svg>
          <p class="mt-2 text-xs font-black" :class="ahorcado.errores >= 4 ? 'text-rose-600' : 'text-slate-600'">
            Intentos restantes: {{ ahorcado.maxErrores - ahorcado.errores }} / {{ ahorcado.maxErrores }}
          </p>
        </div>

        <!-- Palabra Oculta + Pista + Teclado -->
        <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:col-span-8">
          <div class="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
            <span class="font-black uppercase text-[#26287A]">Pista:</span>
            <p class="mt-0.5 font-semibold text-slate-800">{{ ahorcado.pista }}</p>
          </div>

          <div class="flex flex-wrap justify-center gap-2 py-2">
            <span
              v-for="(ch, idx) in ahorcado.palabra.split('')"
              :key="idx"
              class="flex h-11 w-9 items-center justify-center rounded-xl border-b-4 text-lg font-black"
              :class="
                ahorcado.usadas.includes(ch) || estadoAhorcado !== 'jugando'
                  ? 'border-[#26287A] bg-indigo-50 text-[#26287A]'
                  : 'border-slate-300 bg-slate-100 text-transparent'
              "
            >
              {{ ahorcado.usadas.includes(ch) || estadoAhorcado !== 'jugando' ? ch : '_' }}
            </span>
          </div>

          <div class="flex flex-wrap justify-center gap-1.5">
            <button
              v-for="letra in ALFABETO_ES"
              :key="letra"
              type="button"
              :disabled="ahorcado.usadas.includes(letra) || estadoAhorcado !== 'jugando'"
              @click="elegirLetraAhorcado(letra)"
              class="flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black transition disabled:opacity-40"
              :class="
                ahorcado.usadas.includes(letra)
                  ? ahorcado.palabra.includes(letra)
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-rose-300 bg-rose-100 text-rose-800'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#26287A] hover:bg-indigo-50'
              "
            >
              {{ letra }}
            </button>
          </div>

          <div
            v-if="estadoAhorcado !== 'jugando'"
            class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs"
            :class="estadoAhorcado === 'victoria' ? 'border-emerald-400 bg-emerald-50 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-950'"
          >
            <div>
              <p class="font-black">
                {{ estadoAhorcado === 'victoria' ? '¡Palabra descubierta!' : `La palabra era: ${ahorcado.palabra}` }}
              </p>
              <p v-if="bloque.explicacion" class="mt-0.5 opacity-90">{{ bloque.explicacion }}</p>
            </div>
            <button type="button" @click="inicializarAhorcado" class="rounded-full bg-slate-900 px-4 py-1.5 font-black text-white">
              Reintentar
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
