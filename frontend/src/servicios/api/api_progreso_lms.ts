// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_progreso_lms.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Agrupa los endpoints LMS de progreso real por módulo/lección, emisión de
//   certificados descargables y análisis pedagógico de documentos con IA.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `URL_BASE_API` y `peticionHttp` desde: `./http_base.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import { URL_BASE_API, peticionHttp } from './http_base'

export interface ResumenProgresoAprendiz {
  usuario_id: number
  total_completados: number
  total_recursos: number
  porcentaje_avance: number
  sesiones_evaluacion: number
  promedio_evaluaciones: number
  mejor_puntaje_final?: number
  puntaje_minimo_aprobacion_final?: number
  elegible_certificado: boolean
  items: Array<{
    recurso_tipo: string
    recurso_id: string
    titulo: string
    fecha_completado: string
  }>
}

export const apiProgresoLms = {
  /** Registra un recurso/módulo completado por el aprendiz. */
  registrarProgresoModulo(datos: {
    usuario_id: number
    recurso_tipo: string
    recurso_id: string
    titulo?: string
    dia_organigrama?: number
    puntaje_obtenido?: number
  }) {
    return peticionHttp<{ registrado: boolean; resumen: ResumenProgresoAprendiz }>(
      '/api/progreso/completar',
      { method: 'POST', body: JSON.stringify(datos) },
    )
  },

  /** Obtiene el avance general y elegibilidad de certificado del aprendiz. */
  obtenerProgresoUsuario(usuarioId: number) {
    return peticionHttp<ResumenProgresoAprendiz>(`/api/progreso/usuario/${usuarioId}`)
  },

  /** Devuelve la URL imprimible/descargable del certificado corporativo. */
  obtenerUrlCertificadoUsuario(usuarioId: number): string {
    return `${URL_BASE_API}/api/progreso/certificado/${usuarioId}`
  },
}
