// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/notificaciones_muro.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define los contratos TypeScript de avisos corporativos, segmentación de
//   destinatarios por rol/área/persona y trazabilidad de confirmación de lectura
//   tanto desde la barra superior web como desde la App PC de escritorio.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `frontend/src/tipos/modelos.ts`.
//   - Usado por: `CampanaNotificacionesBarra.vue`, `PanelNotificacionesEscritorio.vue`
//     y `ModuloVisualizacionPublicaciones.vue`.
// ==============================================================================

// [BLOQUE 1 - SEGMENTACIÓN Y CATEGORÍAS DE AVISOS]:
// Define criterios de audiencia y clasificación operativa de notificaciones.
export type AudienciaPublicacionTipo = 'todos' | 'dia' | 'area' | 'tema' | 'personas'
export type AdjuntoPublicacionTipo = 'solo_texto' | 'imagen' | 'material'
export type CategoriaNotificacionPc = 'publicacion' | 'contenido_actualizado' | 'incidencia'

export interface EnlaceContenido {
  id: number
  titulo: string
  descripcion: string
  texto_boton: string
  url_destino: string
  creado_por: string
  fecha_creacion: string
}

export interface PublicacionMuro {
  id: number
  titulo: string
  texto: string
  categoria_notificacion?: CategoriaNotificacionPc
  imagen_base64?: string
  nombre_imagen?: string
  tipo_adjunto: AdjuntoPublicacionTipo
  referencia_id?: number | null
  referencia_titulo?: string
  audiencia_tipo: AudienciaPublicacionTipo
  audiencia_dia?: number | null
  audiencia_area?: string
  audiencia_tema?: string
  audiencia_personas: string[]
  audiencia_roles?: string[]
  creado_por: string
  fecha_publicacion: string
}

// [BLOQUE 2 - TRAZABILIDAD DE CONFIRMACIÓN DE LECTURA]:
// Registra quién ya confirmó un aviso y quién sigue pendiente por confirmar.
export interface ConfirmacionLecturaUsuario {
  id: number
  notificacion_clave: string
  usuario_id: number
  identificador_acceso: string
  nombre_completo: string
  rol: string
  origen_confirmacion: 'app_pc' | 'web' | string
  fecha_confirmacion: string
}

export interface DestinatarioPendienteLectura {
  usuario_id: number
  identificador_acceso: string
  nombre_completo: string
  rol: string
  area: string
}

export interface ItemVisualizacionPublicacion {
  clave: string
  origen_tabla: 'muro' | 'evento'
  origen_id: number
  categoria_notificacion: CategoriaNotificacionPc
  titulo: string
  texto: string
  audiencia_tipo: AudienciaPublicacionTipo | string
  audiencia_dia?: number | null
  audiencia_area?: string
  audiencia_personas: string[]
  audiencia_roles?: string[]
  creado_por: string
  fecha: string
  confirmada?: boolean
  fecha_confirmacion?: string | null
  confirmados: ConfirmacionLecturaUsuario[]
  pendientes: DestinatarioPendienteLectura[]
  total_confirmados: number
  total_destinatarios: number
  porcentaje_lectura: number
}

export interface RespuestaVisualizacionPublicaciones {
  total_publicaciones: number
  total_confirmaciones_globales: number
  publicaciones: ItemVisualizacionPublicacion[]
}
