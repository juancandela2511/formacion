// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_notificaciones.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona los endpoints HTTP de notificaciones en tiempo real (campana de la
//   barra superior y App PC de escritorio), confirmación de lectura por usuario
//   y tablero de seguimiento de confirmaciones para Formadores y Veladores.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `URL_BASE_API` y `peticionHttp` desde: `./http_base.ts`.
//   - Importa los contratos desde: `../../tipos/modelos.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import type {
  CategoriaNotificacionPc,
  ConfirmacionLecturaUsuario,
  ItemVisualizacionPublicacion,
  PublicacionMuro,
  RespuestaVisualizacionPublicaciones,
} from '../../tipos/modelos'
import { URL_BASE_API, peticionHttp } from './http_base'

// [BLOQUE 1 - NOTIFICACIONES WEB/PC Y TRAZABILIDAD DE LECTURA]:
export const apiNotificaciones = {
  obtenerUrlDescargaAppPc(): string {
    return `${URL_BASE_API}/api/coordinador/descargar-app-pc`
  },

  obtenerVisualizacionPublicaciones() {
    return peticionHttp<RespuestaVisualizacionPublicaciones>(
      '/api/coordinador/visualizacion-publicaciones',
    )
  },

  listarNotificacionesPendientesUsuario(usuarioId: number, identificador = '') {
    const q = new URLSearchParams({
      usuario_id: String(usuarioId),
      identificador,
    }).toString()
    return peticionHttp<{
      usuario_id: number
      nombre_completo: string
      notificaciones: ItemVisualizacionPublicacion[]
    }>(`/api/coordinador/notificaciones-pendientes?${q}`)
  },

  listarMisNotificaciones(usuarioId: number, identificador = '') {
    const q = new URLSearchParams({
      usuario_id: String(usuarioId),
      identificador,
    }).toString()
    return peticionHttp<{
      usuario_id: number
      nombre_completo: string
      total_pendientes: number
      total_confirmadas: number
      notificaciones: ItemVisualizacionPublicacion[]
    }>(`/api/coordinador/mis-notificaciones?${q}`)
  },

  confirmarLecturaNotificacion(
    clave: string,
    datos: {
      usuario_id: number
      identificador_acceso: string
      nombre_completo: string
      rol: string
      origen_confirmacion?: 'app_pc' | 'web'
    },
  ) {
    return peticionHttp<{
      confirmado: boolean
      confirmacion: ConfirmacionLecturaUsuario
    }>(
      `/api/coordinador/notificaciones/${encodeURIComponent(clave)}/confirmar-lectura`,
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    )
  },

  enviarNotificacionAlertaPc(datos: {
    titulo: string
    texto: string
    categoria_notificacion: CategoriaNotificacionPc
    audiencia_tipo?: string
    audiencia_area?: string
    audiencia_dia?: number | null
    audiencia_personas?: string[]
    audiencia_roles?: string[]
    creado_por?: string
  }) {
    return peticionHttp<PublicacionMuro>(
      '/api/coordinador/notificaciones-alerta',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    )
  },

  eliminarNotificacion(clave: string) {
    return peticionHttp<{ eliminado: boolean; clave: string }>(
      `/api/coordinador/notificaciones/${encodeURIComponent(clave)}`,
      { method: 'DELETE' },
    )
  },
}
