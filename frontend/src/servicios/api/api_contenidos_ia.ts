// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_contenidos_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula las peticiones HTTP del muro de publicaciones y del tutor
//   conversacional "Chat con Simon".
//
// ¿Con qué otros archivos se conecta?
//   - Importa `peticionHttp` desde: `./http_base.ts`.
//   - Importa los contratos desde: `../../tipos/modelos.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import type {
  EnlaceContenido,
  MayorConsultaIa,
  PublicacionMuro,
  RespuestaChatIa,
} from '../../tipos/modelos'
import { peticionHttp } from './http_base'

// [BLOQUE 1 - MURO DE PUBLICACIONES Y CHAT TUTOR IA]:
export const apiContenidosIa = {
  listarEnlacesContenido() {
    return peticionHttp<EnlaceContenido[]>('/api/coordinador/enlaces-contenido')
  },

  crearEnlaceContenido(datos: {
    titulo: string
    descripcion: string
    texto_boton: string
    url_destino: string
    creado_por?: string
  }) {
    return peticionHttp<EnlaceContenido>('/api/coordinador/enlaces-contenido', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarEnlaceContenido(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/enlaces-contenido/${id}`,
      { method: 'DELETE' },
    )
  },

  listarMayoresConsultasIa() {
    return peticionHttp<MayorConsultaIa[]>('/api/coordinador/mayores-consultas-ia')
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
