// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/publicar_capsula_video_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la publicación dual de una cápsula audiovisual IA (Feed de Videos
//   y/o bloque de Contenido por Bloques para un día específico).
//
// ¿Con qué otros archivos se conecta?
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Consumido por: `./usar_estudio_capsulas_video_ia.ts`.
// ==============================================================================

import { clienteApi } from '../../servicios/cliente_api'
import type {
  AreaCapacitacion,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import type { BorradorVideoIa } from './tipos_y_fuentes_creador'

export interface DatosPublicacionCapsulaVideo {
  borrador: BorradorVideoIa
  formatoPorDefecto: FormatoSalidaContenido
  videoAreaId: number
  nombreAreaFinal: string
  videoDia: number
  areas: AreaCapacitacion[]
  promptOrigen: string
  creadoPor: string
  rolesNotificacion: string[]
  titulo: string
  descripcion: string
  publicarEnFeed: boolean
  subirADia: boolean
  preguntaManual: PreguntaJuegoClasico | null
}

// Publica la cápsula supervisada en el Feed de Videos y/o en la biblioteca del día seleccionado.
export async function ejecutarPublicacionCapsulaVideo(
  p: DatosPublicacionCapsulaVideo,
): Promise<void> {
  const formatoFinal = p.borrador.formato_salida || p.formatoPorDefecto

  if (p.publicarEnFeed) {
    await clienteApi.crearPublicacionVideo({
      area_id: p.videoAreaId,
      nombre_area: p.nombreAreaFinal,
      dia_organigrama: p.videoDia,
      titulo: p.titulo,
      descripcion: p.descripcion,
      prompt_origen: p.promptOrigen,
      url_video: p.borrador.url_video,
      origen_video: p.borrador.origen_video,
      formato_salida: formatoFinal,
      escenas_video: p.borrador.escenas_video,
      pregunta_pausa_mitad: p.preguntaManual,
      duracion_estimada_segundos: p.borrador.duracion_estimada_segundos,
      creado_por: p.creadoPor,
      audiencia_roles: [...p.rolesNotificacion],
    })
  }

  if (p.subirADia && p.videoDia > 0) {
    await clienteApi.crearContenidoBloques({
      area_id: p.videoAreaId || p.areas[0]?.id || 1,
      nombre_area: p.nombreAreaFinal,
      dia_organigrama: p.videoDia,
      tema: p.titulo,
      titulo: p.titulo,
      creado_por: p.creadoPor,
      retroalimentar_ia: false,
      audiencia_roles: p.publicarEnFeed ? ['ninguno'] : [...p.rolesNotificacion],
      bloques: [
        {
          id: `video_${Date.now()}`,
          tipo: 'video',
          subtitulo: p.titulo,
          contenido: p.descripcion,
          url_recurso: p.borrador.url_video || '',
          formato_salida: formatoFinal,
          escenas_video: p.borrador.escenas_video,
          pregunta_pausa_mitad: p.preguntaManual,
        },
      ],
    })
  }
}
