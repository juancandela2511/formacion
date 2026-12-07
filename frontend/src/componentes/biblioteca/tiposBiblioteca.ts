/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/tiposBiblioteca.ts
 * ----------------------------------------------------------------------------
 * Tipos, interfaces y constantes compartidas del módulo Biblioteca de Contenido.
 * Centraliza los tipos de secciones, filtros de actividades, estructuras de
 * agrupación diaria y estados reactivos de los juegos interactivos por bloques.
 * ========================================================================= */

import type {
  ModuloContenidoBloques,
  PublicacionVideo,
} from '../../tipos/modelos'

/** Secciones navegables dentro de la Biblioteca de Contenido. */
export type SeccionBiblioteca =
  | 'muro_publicaciones'
  | 'documentos_estudio'
  | 'publicaciones_video'
  | 'juegos_interactivos'
  | 'evaluaciones'
  | 'crear_contenido'

/** Filtros disponibles para la sección de actividades interactivas y juegos. */
export type FiltroTipoActividad =
  | 'todas'
  | 'juego_mario'
  | 'juego_pacman'
  | 'juego_culebrita'
  | 'juego_tetris'
  | 'juego_sopa_letras'
  | 'juego_crucigrama'
  | 'juego_ahorcado'
  | 'otros'

/** Agrupación diaria utilizada en la vista de Contenido Estructurado. */
export interface GrupoDiaEstructurado {
  dia: number
  etiqueta: string
  documentos: ModuloContenidoBloques[]
  videos: PublicacionVideo[]
  juegos: ModuloContenidoBloques[]
  total: number
}

/** Tarjeta resumida de material para el selector de Quiz Diario por tema específico. */
export interface MaterialTarjetaItem {
  id: number
  dia_organigrama: number
  nombre_area: string
  tema_especifico: string
  titulo_documento: string
}

/** Estado individual de una carta en el juego de Memoria de Cartas. */
export interface CartaMemoria {
  id: string
  parIndice: number
  tipo: 'concepto' | 'definicion'
  texto: string
  volteada: boolean
  emparejada: boolean
}

/** Estado reactivo del juego de Ordenar Pasos. */
export interface EstadoJuegoOrdenar {
  pasos: string[]
  verificado: boolean
  esCorrecto: boolean
}

/** Estado reactivo del juego de Emparejar Conceptos. */
export interface EstadoJuegoEmparejar {
  conceptoElegido: number | null
  definicionesDesordenadas: Array<{ texto: string; indiceOriginal: number }>
  emparejados: number[]
  errorTemporal: boolean
}

/** Estado reactivo del juego de Reto Rápido. */
export interface EstadoJuegoReto {
  opcionElegida: number | null
  respondido: boolean
}

/** Estado reactivo del juego de Memoria de Cartas. */
export interface EstadoJuegoCartas {
  cartas: CartaMemoria[]
  indicesVolteados: number[]
  movimientos: number
  parejasEncontradas: number
  bloqueado: boolean
  completado: boolean
}

/** Etiqueta visual de categoría de juego asociada a un módulo. */
export interface EtiquetaCategoriaJuego {
  id: string
  etiqueta: string
  clase: string
}

/** Tipos de bloque clasificados como material de estudio. */
export const TIPOS_BLOQUE_ESTUDIO = new Set([
  'texto',
  'lectura',
  'pdf',
  'imagen',
  'video',
  'link_externo',
])

/** Tipos de juego ejecutados por el motor de 7 juegos clásicos. */
export const TIPOS_JUEGOS_CLASICOS_MOTOR = new Set([
  'juego_mario',
  'juego_pacman',
  'juego_culebrita',
  'juego_tetris',
  'juego_sopa_letras',
  'juego_crucigrama',
  'juego_ahorcado',
])

/** Opciones del selector visual de mecánicas de juego. */
export const FILTROS_JUEGOS_CLASICOS: Array<{
  id: FiltroTipoActividad
  etiqueta: string
}> = [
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
