// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/contenidos_juegos_video.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define las interfaces TypeScript para módulos de contenido interactivo por
//   bloques, plantillas de juegos clásicos multinivel y cápsulas de video IA.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `frontend/src/tipos/modelos.ts`.
//   - Usado por: `BibliotecaContenidoAprendiz.vue`, `CreadorContenidoIa.vue`,
//     `MotorJuegosClasicos.vue` y `ReproductorVideoCapsula.vue`.
// ==============================================================================

// [BLOQUE 1 - PLANTILLAS DE JUEGOS Y BLOQUES INTERACTIVOS]:
// Tipos de mecánicas gamificadas y bloques pedagógicos estructurados.
export type PlantillaJuegoClasico =
  | 'juego_mario'
  | 'juego_pacman'
  | 'juego_culebrita'
  | 'juego_tetris'
  | 'juego_sopa_letras'
  | 'juego_crucigrama'
  | 'juego_ahorcado'

export type TipoBloqueInteractivo =
  | 'texto'
  | 'lectura'
  | 'pdf'
  | 'imagen'
  | 'video'
  | 'link_externo'
  | 'juego_ordenar'
  | 'juego_emparejar'
  | 'juego_reto'
  | 'juego_simulacion'
  | 'juego_cartas'
  | PlantillaJuegoClasico

export type FormatoSalidaContenido = 'video' | 'diapositiva' | 'foto'

export interface PreguntaJuegoClasico {
  pregunta: string
  opciones: string[]
  indice_correcto: number
  explicacion?: string
  segundo_pausa?: number
}

export interface PistaCrucigramaItem {
  palabra: string
  pista: string
}

// [BLOQUE 2 - ESCENAS ANIMADAS DE VIDEO CÁPSULA IA]:
// Estructuras de animación visual, narración por voz e interacción en pausa.
export type TipoAnimacionEscena =
  | 'intro_personaje'
  | 'pasos_flujo'
  | 'alerta_vs_bien'
  | 'resumen_meta'

export type TipoVisualTema =
  | 'planeta_conexiones'
  | 'atencion_comunicacion'
  | 'proceso_datos'
  | 'seguridad_alerta'
  | 'general'

export interface EscenaVideoCapsula {
  tipo_animacion?: TipoAnimacionEscena
  visual_tema?: TipoVisualTema
  etiqueta_a?: string
  etiqueta_b?: string
  titulo: string
  narracion: string
  puntos_clave: string[]
  ejemplo_simple?: string
  hacer?: string[]
  evitar?: string[]
  duracion_segundos: number
  color_fondo?: string
}

// [BLOQUE 3 - BLOQUES DE CONTENIDO, MÓDULOS Y PUBLICACIONES DE VIDEO]:
// Entidades persistidas en PostgreSQL para formación estructurada por día.
export interface BloqueContenidoInteractivo {
  id: string
  tipo: TipoBloqueInteractivo
  subtitulo: string
  contenido?: string
  url_recurso?: string
  nombre_archivo?: string
  archivo_base64?: string
  pasos_orden_correcto?: string[]
  pares?: Array<{ concepto: string; definicion: string }>
  opciones?: string[]
  indice_correcto?: number
  explicacion?: string
  palabras_sopa?: string[]
  pistas_crucigrama?: PistaCrucigramaItem[]
  palabra_ahorcado?: string
  pista_ahorcado?: string
  preguntas_juego?: PreguntaJuegoClasico[]
  formato_salida?: FormatoSalidaContenido
  escenas_video?: EscenaVideoCapsula[]
  pregunta_pausa_mitad?: PreguntaJuegoClasico | null
}

export interface PublicacionVideo {
  id: number
  area_id: number
  nombre_area: string
  dia_organigrama: number
  titulo: string
  descripcion: string
  prompt_origen?: string
  url_video?: string
  origen_video: 'capsula_ia' | 'api_externa' | 'url_formador'
  formato_salida?: FormatoSalidaContenido
  escenas_video: EscenaVideoCapsula[]
  pregunta_pausa_mitad?: PreguntaJuegoClasico | null
  duracion_estimada_segundos: number
  creado_por: string
  fecha_publicacion: string
}

export interface ModuloContenidoBloques {
  id: number
  area_id: number
  nombre_area: string
  dia_organigrama: number
  tema: string
  titulo: string
  creado_por: string
  fecha_creacion: string
  retroalimenta_ia?: boolean
  material_ia_id?: number | null
  es_transversal?: boolean
  areas_aplicacion?: string[]
  subtema?: string
  palabras_clave?: string
  tipo_documento_objetivo?: string
  bloques: BloqueContenidoInteractivo[]
}
