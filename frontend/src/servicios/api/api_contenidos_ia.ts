// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_contenidos_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula todas las peticiones HTTP relacionadas con generación de contenido
//   asistido por IA (cápsulas de video, juegos clásicos multinivel, módulos de
//   bloques interactivos), publicaciones estructuradas y el tutor "Chat con Simon".
//
// ¿Con qué otros archivos se conecta?
//   - Importa `peticionHttp` desde: `./http_base.ts`.
//   - Importa los contratos desde: `../../tipos/modelos.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import type {
  BloqueContenidoInteractivo,
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  MayorConsultaIa,
  ModuloContenidoBloques,
  PlantillaJuegoClasico,
  PreguntaJuegoClasico,
  PublicacionMuro,
  PublicacionVideo,
  RespuestaChatIa,
} from '../../tipos/modelos'
import { peticionHttp } from './http_base'

// [BLOQUE 1 - GENERACIÓN DE VIDEO, JUEGOS, BLOQUES Y CHAT TUTOR IA]:
export const apiContenidosIa = {
  listarMayoresConsultasIa() {
    return peticionHttp<MayorConsultaIa[]>('/api/coordinador/mayores-consultas-ia')
  },

  generarVideoIa(datos: {
    prompt_usuario: string
    titulo_personalizado?: string
    que_hacer_con_info?: string
    formato_salida?: FormatoSalidaContenido
    area_id?: number
    nombre_area?: string
    dia_organigrama?: number
    modo_fuente?:
      | 'solo_prompt'
      | 'material_especifico'
      | 'todos_temas_dia'
      | 'arrastrar_archivo'
      | 'link_web'
    material_id?: number | null
    texto_adjunto_directo?: string
    nombre_archivo_adjunto?: string
    url_fuente?: string
  }) {
    return peticionHttp<{
      titulo: string
      descripcion: string
      origen_video: 'capsula_ia' | 'api_externa' | 'url_formador'
      formato_salida?: FormatoSalidaContenido
      url_video: string
      escenas_video: EscenaVideoCapsula[]
      pregunta_pausa_mitad?: PreguntaJuegoClasico | null
      duracion_estimada_segundos: number
      motor_generacion: string
      fuente_aplicada?: string
    }>(
      '/api/coordinador/generar-video-ia',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
      120000,
    )
  },

  listarPublicacionesMuro() {
    return peticionHttp<PublicacionMuro[]>('/api/coordinador/publicaciones-muro')
  },

  crearPublicacionMuro(datos: Omit<PublicacionMuro, 'id' | 'fecha_publicacion'>) {
    return peticionHttp<PublicacionMuro>('/api/coordinador/publicaciones-muro', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarPublicacionMuro(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/publicaciones-muro/${id}`,
      { method: 'DELETE' },
    )
  },

  listarPublicacionesVideo() {
    return peticionHttp<PublicacionVideo[]>('/api/coordinador/publicaciones-video')
  },

  crearPublicacionVideo(datos: {
    area_id: number
    nombre_area: string
    dia_organigrama: number
    titulo: string
    descripcion: string
    prompt_origen?: string
    url_video?: string
    origen_video?: 'capsula_ia' | 'api_externa' | 'url_formador'
    formato_salida?: FormatoSalidaContenido
    escenas_video?: EscenaVideoCapsula[]
    pregunta_pausa_mitad?: PreguntaJuegoClasico | null
    duracion_estimada_segundos?: number
    creado_por?: string
    audiencia_roles?: string[]
  }) {
    return peticionHttp<PublicacionVideo>('/api/coordinador/publicaciones-video', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarPublicacionVideo(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/publicaciones-video/${id}`,
      { method: 'DELETE' },
    )
  },

  generarJuegoClasicoIa(datos: {
    tipo_juego: PlantillaJuegoClasico
    prompt_usuario: string
    area_id?: number
    nombre_area?: string
    dia_organigrama?: number
    modo_fuente?:
      | 'solo_prompt'
      | 'material_especifico'
      | 'todos_temas_dia'
      | 'arrastrar_archivo'
    material_id?: number | null
    texto_adjunto_directo?: string
    nombre_archivo_adjunto?: string
    cantidad_niveles?: number
  }) {
    return peticionHttp<{
      tema_sugerido: string
      titulo_sugerido: string
      bloque: BloqueContenidoInteractivo
      bloques?: BloqueContenidoInteractivo[]
      total_niveles?: number
    }>(
      '/api/coordinador/generar-juego-clasico-ia',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
      120000,
    )
  },

  generarJuegoIa(datos: {
    instruccion: string
    nombre_area?: string
    dia_organigrama?: number
  }) {
    return peticionHttp<{
      tema_sugerido: string
      titulo_sugerido: string
      bloques: BloqueContenidoInteractivo[]
    }>(
      '/api/coordinador/generar-juego-ia',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
      120000,
    )
  },

  listarContenidoBloques() {
    return peticionHttp<ModuloContenidoBloques[]>(
      '/api/coordinador/contenido-bloques',
    )
  },

  crearContenidoBloques(datos: {
    area_id: number
    nombre_area: string
    dia_organigrama: number
    tema: string
    titulo: string
    creado_por?: string
    retroalimentar_ia?: boolean
    bloques: BloqueContenidoInteractivo[]
    audiencia_roles?: string[]
  }) {
    return peticionHttp<ModuloContenidoBloques>(
      '/api/coordinador/contenido-bloques',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    )
  },

  eliminarContenidoBloques(moduloId: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/contenido-bloques/${moduloId}`,
      { method: 'DELETE' },
    )
  },

  conversarConTutorIa(datos: {
    mensaje: string
    rol_usuario: string
    nombre_usuario: string
    area_filtro?: string
    dia_filtro?: number
    historial?: Array<{ emisor: 'usuario' | 'ia'; texto: string }>
  }) {
    return peticionHttp<RespuestaChatIa>(
      '/api/coordinador/chat-ia',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
      120000,
    )
  },
}
