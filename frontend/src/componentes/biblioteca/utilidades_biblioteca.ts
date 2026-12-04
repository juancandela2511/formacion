// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/utilidades_biblioteca.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza tipos auxiliares, constantes de filtrado y funciones puras de
//   clasificación, embebido multimedia y agrupación diaria (D1–D12) para la
//   biblioteca de contenidos del aprendiz y formador.
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos desde `../../tipos/modelos`.
//   - Es consumido por `BibliotecaContenidoAprendiz.vue` y todos los subcomponentes
//     de la carpeta `componentes/biblioteca/`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y TIPOS DE NAVEGACIÓN INTERNA]:
import type {
  BloqueContenidoInteractivo,
  ModuloContenidoBloques,
  PublicacionVideo,
  TipoBloqueInteractivo,
} from '../../tipos/modelos'

export type SeccionBiblioteca =
  | 'muro_publicaciones'
  | 'documentos_estudio'
  | 'publicaciones_video'
  | 'juegos_interactivos'
  | 'evaluaciones'
  | 'crear_contenido'

export type FiltroActividadJuego =
  | 'todas'
  | 'juego_mario'
  | 'juego_pacman'
  | 'juego_culebrita'
  | 'juego_tetris'
  | 'juego_sopa_letras'
  | 'juego_crucigrama'
  | 'juego_ahorcado'
  | 'otros'

export interface GrupoDiaEstructurado {
  dia: number
  etiqueta: string
  documentos: ModuloContenidoBloques[]
  videos: PublicacionVideo[]
  juegos: ModuloContenidoBloques[]
  total: number
}

export interface CartaMemoria {
  id: string
  parIndice: number
  tipo: 'concepto' | 'definicion'
  texto: string
  volteada: boolean
  emparejada: boolean
}

// [BLOQUE 2 - CONSTANTES DE CLASIFICACIÓN DE BLOQUES Y JUEGOS]:
export const TIPOS_BLOQUE_ESTUDIO = new Set<string>([
  'texto',
  'lectura',
  'pdf',
  'imagen',
  'video',
  'link_externo',
])

export const TIPOS_JUEGOS_CLASICOS_MOTOR = new Set<string>([
  'juego_mario',
  'juego_pacman',
  'juego_culebrita',
  'juego_tetris',
  'juego_sopa_letras',
  'juego_crucigrama',
  'juego_ahorcado',
])

export const FILTROS_JUEGOS_CLASICOS: Array<{ id: FiltroActividadJuego; etiqueta: string }> = [
  { id: 'todas', etiqueta: 'Todos' },
  { id: 'juego_mario', etiqueta: 'Tipo Mario' },
  { id: 'juego_pacman', etiqueta: 'Pac-Man' },
  { id: 'juego_culebrita', etiqueta: 'Culebrita' },
  { id: 'juego_tetris', etiqueta: 'Tetris' },
  { id: 'juego_sopa_letras', etiqueta: 'Sopa de Letras' },
  { id: 'juego_crucigrama', etiqueta: 'Crucigrama' },
  { id: 'juego_ahorcado', etiqueta: 'Ahorcado' },
  { id: 'otros', etiqueta: 'Cartas y Secuencias' },
]

// [BLOQUE 3 - FUNCIONES DE EXTRACCIÓN Y ETIQUETADO DE MÓDULOS]:
export function obtenerBloquesEstudio(modulo: ModuloContenidoBloques): BloqueContenidoInteractivo[] {
  return (modulo.bloques || []).filter((b) => TIPOS_BLOQUE_ESTUDIO.has(b.tipo))
}

export function esJuegoMotorClasico(tipo: string): boolean {
  return TIPOS_JUEGOS_CLASICOS_MOTOR.has(tipo)
}

export function nombreCortoJuego(tipo: string): string {
  const mapa: Record<string, string> = {
    juego_mario: 'Tipo Mario',
    juego_pacman: 'Pac-Man',
    juego_culebrita: 'Culebrita',
    juego_tetris: 'Tetris',
    juego_sopa_letras: 'Sopa de Letras',
    juego_crucigrama: 'Crucigrama',
    juego_ahorcado: 'Ahorcado',
    juego_cartas: 'Memoria de Cartas',
    juego_ordenar: 'Ordenar Pasos',
    juego_emparejar: 'Emparejar',
    juego_reto: 'Reto Operativo',
    juego_simulacion: 'Simulación Operativa',
  }
  return mapa[tipo] || 'Actividad Interactiva'
}

export function obtenerBloquesJuegoFiltrados(
  modulo: ModuloContenidoBloques,
  filtro: FiltroActividadJuego,
): BloqueContenidoInteractivo[] {
  const juegos = (modulo.bloques || []).filter((b) => b.tipo.startsWith('juego_'))
  if (filtro === 'todas') return juegos
  if (filtro === 'otros') return juegos.filter((b) => !TIPOS_JUEGOS_CLASICOS_MOTOR.has(b.tipo))
  return juegos.filter((b) => b.tipo === filtro)
}

export function resumenExtractoDocumento(modulo: ModuloContenidoBloques): string {
  const estudio = obtenerBloquesEstudio(modulo)
  const bloqueTexto = estudio.find((b) => (b.contenido || '').trim().length > 0)
  if (bloqueTexto?.contenido) {
    const limpio = bloqueTexto.contenido.replace(/\s+/g, ' ').trim()
    return limpio.length > 140 ? `${limpio.slice(0, 140)}...` : limpio
  }
  const bloquePdf = estudio.find((b) => b.tipo === 'pdf')
  if (bloquePdf) return `Documento PDF oficial: ${bloquePdf.nombre_archivo || modulo.titulo}`
  if (estudio.some((b) => b.tipo === 'video')) {
    return `Recurso audiovisual de capacitación sobre ${modulo.tema}.`
  }
  if (estudio.some((b) => b.tipo === 'link_externo')) {
    return `Enlace externo de consulta sobre ${modulo.tema}.`
  }
  return `Material de estudio asignado al Día ${modulo.dia_organigrama} (${modulo.nombre_area}).`
}

export function etiquetaBotonAccionDocumento(modulo: ModuloContenidoBloques): string {
  const bloques = obtenerBloquesEstudio(modulo)
  if (bloques.some((b) => b.tipo === 'link_externo')) return 'Abrir enlace'
  if (bloques.some((b) => b.tipo === 'video')) return 'Ver video / material'
  return 'Ver material'
}

export function categoriaJuegoDeModulo(
  modulo: ModuloContenidoBloques,
): Array<{ id: string; etiqueta: string; clase: string }> {
  const vistos = new Set<string>()
  const etiquetas: Array<{ id: string; etiqueta: string; clase: string }> = []
  const clasesPorTipo: Record<string, string> = {
    juego_mario: 'bg-rose-100 text-rose-900 border-rose-200',
    juego_pacman: 'bg-amber-100 text-amber-900 border-amber-200',
    juego_culebrita: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    juego_tetris: 'bg-sky-100 text-sky-900 border-sky-200',
    juego_sopa_letras: 'bg-indigo-100 text-[#26287A] border-indigo-200',
    juego_crucigrama: 'bg-violet-100 text-violet-900 border-violet-200',
  }
  for (const b of modulo.bloques || []) {
    if (!b.tipo.startsWith('juego_') || vistos.has(b.tipo)) continue
    vistos.add(b.tipo)
    etiquetas.push({
      id: b.tipo,
      etiqueta: nombreCortoJuego(b.tipo),
      clase: clasesPorTipo[b.tipo] || 'bg-teal-100 text-teal-900 border-teal-200',
    })
  }
  return etiquetas
}

// [BLOQUE 4 - NORMALIZACIÓN DE ENLACES, VIDEOS Y AGRUPACIÓN POR DÍA]:
export function normalizarUrl(url?: string): string {
  const limpio = (url || '').trim()
  if (!limpio) return ''
  return /^https?:\/\//i.test(limpio) ? limpio : `https://${limpio}`
}

export function urlEmbebidaVideo(url?: string): { tipo: 'iframe' | 'video' | 'ninguno'; src: string } {
  const u = normalizarUrl(url)
  if (!u) return { tipo: 'ninguno', src: '' }
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i.exec(u)
  if (yt) return { tipo: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` }
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(u)
  if (vimeo) return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` }
  const drive = /drive\.google\.com\/file\/d\/([\w-]+)/i.exec(u)
  if (drive) return { tipo: 'iframe', src: `https://drive.google.com/file/d/${drive[1]}/preview` }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(u)) return { tipo: 'video', src: u }
  return { tipo: 'ninguno', src: u }
}

export function dominioDe(url?: string): string {
  try {
    return new URL(normalizarUrl(url)).hostname.replace(/^www\./, '')
  } catch {
    return url || ''
  }
}

export function agruparContenidoEstructuradoPorDia(
  documentos: ModuloContenidoBloques[],
  videos: PublicacionVideo[],
  juegos: ModuloContenidoBloques[],
): GrupoDiaEstructurado[] {
  const mapa = new Map<number, GrupoDiaEstructurado>()
  const obtenerGrupo = (diaRaw: number): GrupoDiaEstructurado => {
    const dia = Number(diaRaw || 0)
    if (!mapa.has(dia)) {
      mapa.set(dia, {
        dia,
        etiqueta: dia > 0 ? `Día ${dia}` : 'Contenido General (Sin día)',
        documentos: [],
        videos: [],
        juegos: [],
        total: 0,
      })
    }
    return mapa.get(dia)!
  }
  for (const doc of documentos) {
    const g = obtenerGrupo(Number(doc.dia_organigrama || 0))
    g.documentos.push(doc)
    g.total += 1
  }
  for (const vid of videos) {
    const g = obtenerGrupo(Number(vid.dia_organigrama || 0))
    g.videos.push(vid)
    g.total += 1
  }
  for (const j of juegos) {
    const g = obtenerGrupo(Number(j.dia_organigrama || 0))
    g.juegos.push(j)
    g.total += 1
  }
  return Array.from(mapa.values()).sort((a, b) => {
    if (a.dia === 0) return 1
    if (b.dia === 0) return -1
    return a.dia - b.dia
  })
}

export function crearBloqueInicialPorTipo(
  tipo: TipoBloqueInteractivo,
  secuencia: number,
): BloqueContenidoInteractivo {
  const id = `b_${Date.now()}_${secuencia}`
  if (tipo === 'pdf' || tipo === 'imagen') {
    return {
      id,
      tipo,
      subtitulo: tipo === 'pdf' ? 'Documento PDF de estudio' : 'Infografía o guía visual',
      contenido: '',
      nombre_archivo: '',
      archivo_base64: '',
    }
  }
  if (tipo === 'video' || tipo === 'link_externo') {
    return {
      id,
      tipo,
      subtitulo: tipo === 'video' ? 'Video explicativo del tema' : 'Recurso externo de consulta',
      url_recurso: '',
      contenido: '',
    }
  }
  if (tipo === 'juego_ordenar') {
    return {
      id,
      tipo,
      subtitulo: 'Juego: Ordena los pasos del procedimiento operativo',
      pasos_orden_correcto: ['Paso 1', 'Paso 2', 'Paso 3'],
    }
  }
  if (tipo === 'juego_emparejar' || tipo === 'juego_cartas') {
    return {
      id,
      tipo,
      subtitulo:
        tipo === 'juego_cartas'
          ? 'Juego de Memoria de Cartas: Empareja Conceptos y Acciones'
          : 'Juego: Relaciona cada concepto con su acción correcta',
      pares: [
        { concepto: '', definicion: '' },
        { concepto: '', definicion: '' },
      ],
    }
  }
  if (tipo === 'juego_reto' || tipo === 'juego_culebrita') {
    return {
      id,
      tipo,
      subtitulo:
        tipo === 'juego_culebrita'
          ? 'Culebrita Operativa: Conduce y Captura la Opción Correcta'
          : 'Reto rápido: ¿Cuál es la acción prioritaria?',
      contenido: '',
      opciones: ['', '', ''],
      indice_correcto: 0,
      explicacion: '',
    }
  }
  return { id, tipo: 'texto', subtitulo: 'Explicación o protocolo del tema', contenido: '' }
}
