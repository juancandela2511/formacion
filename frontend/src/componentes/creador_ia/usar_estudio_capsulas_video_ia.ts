// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/usar_estudio_capsulas_video_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que centraliza el estado reactivo y la generación de vista previa
//   IA de Cápsulas de Video, Diapositivas e Infografías, delegando la publicación
//   dual a `./publicar_capsula_video_ia.ts`.
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarSesionUsuario`, `clienteApi` y `ejecutarPublicacionCapsulaVideo`.
//   - Consumido por: `./EstudioCapsulasVideoIa.vue`.
// ==============================================================================

import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AreaCapacitacion,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import { ejecutarPublicacionCapsulaVideo } from './publicar_capsula_video_ia'
import {
  esUrlVideoDirecto,
  type BorradorVideoIa,
  type ModoFuenteContenido,
  type TarjetaContenidoDisponible,
} from './tipos_y_fuentes_creador'

const MODOS_FUENTE_VIDEO: Array<{ id: ModoFuenteContenido; etiqueta: string }> = [
  { id: 'solo_prompt', etiqueta: '1. Texto propio' },
  { id: 'material_especifico', etiqueta: '2. Tarjeta IA' },
  { id: 'arrastrar_archivo', etiqueta: '3. Archivo PDF/TXT' },
  { id: 'link_web', etiqueta: '4. Desde Link' },
]

// Encapsula el flujo de generación y publicación de cápsulas audiovisuales IA.
export function usarEstudioCapsulasVideoIa(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerTarjetas: () => TarjetaContenidoDisponible[],
  callbacks: { onPublicado: (mensaje: string) => void; onError: (mensaje: string) => void },
) {
  const { usuarioActual } = usarSesionUsuario()

  const videoAreaId = ref<number>(0)
  const videoDia = ref<number>(0)
  const formatoSalidaVideo = ref<FormatoSalidaContenido>('video')
  const modoFuenteVideo = ref<ModoFuenteContenido>('material_especifico')
  const materialVideoId = ref<number>(0)
  const tarjetaVideoUid = ref<string>('')
  const tituloVideoInput = ref('')
  const promptVideo = ref('')
  const queHacerVideoInput = ref('')
  const urlVideoExterno = ref('')
  const nombreArchivoLocal = ref('')
  const textoArchivoLocal = ref('')
  const generandoVideo = ref(false)
  const publicandoVideo = ref(false)
  const rolesNotifVideo = ref<string[]>(['aprendiz'])
  const borradorVideo = ref<BorradorVideoIa | null>(null)

  const areaVideoActual = computed(
    () => obtenerAreas().find((a) => a.id === videoAreaId.value) || null,
  )
  const tarjetaVideoActiva = computed(
    () => obtenerTarjetas().find((t) => t.uid === tarjetaVideoUid.value) || null,
  )

  // Verifica que la fuente seleccionada tenga datos suficientes antes de invocar la IA.
  const puedeGenerar = computed(() => {
    if (generandoVideo.value) return false
    if (modoFuenteVideo.value === 'solo_prompt') return promptVideo.value.trim().length > 0
    if (modoFuenteVideo.value === 'material_especifico') return Boolean(tarjetaVideoUid.value)
    if (modoFuenteVideo.value === 'arrastrar_archivo') return textoArchivoLocal.value.trim().length > 0
    if (modoFuenteVideo.value === 'link_web') return urlVideoExterno.value.trim().length > 0
    return true
  })

  // Selecciona una tarjeta IA y autocompleta el título si estaba vacío.
  function alSeleccionarTarjeta(t: TarjetaContenidoDisponible): void {
    tarjetaVideoUid.value = t.uid
    materialVideoId.value = t.material_id
    if (!tituloVideoInput.value.trim()) tituloVideoInput.value = t.titulo_documento
  }

  // Genera el borrador de escenas/diapositivas/infografía o enlaza un video externo directo.
  async function generarVistaPreviaVideo(): Promise<void> {
    callbacks.onError('')
    const urlLimpia = urlVideoExterno.value.trim()
    const urlEsVideoValido = esUrlVideoDirecto(urlLimpia)

    if (
      modoFuenteVideo.value === 'link_web' &&
      urlEsVideoValido &&
      formatoSalidaVideo.value === 'video'
    ) {
      borradorVideo.value = {
        titulo:
          tituloVideoInput.value.trim() ||
          `Video Formativo — ${areaVideoActual.value?.nombre_area || 'General'}`,
        descripcion: queHacerVideoInput.value.trim() || 'Material audiovisual publicado por el Formador.',
        origen_video: 'url_formador',
        formato_salida: 'video',
        url_video: urlLimpia,
        escenas_video: [],
        duracion_estimada_segundos: 60,
        motor_generacion: 'Video externo / MP4 / YouTube',
      }
      return
    }

    generandoVideo.value = true
    try {
      const textoAdjunto =
        modoFuenteVideo.value === 'arrastrar_archivo'
          ? textoArchivoLocal.value.trim()
          : modoFuenteVideo.value === 'material_especifico' &&
              tarjetaVideoActiva.value &&
              !materialVideoId.value
            ? tarjetaVideoActiva.value.contenido_texto
            : ''
      const nombreAdjunto =
        modoFuenteVideo.value === 'arrastrar_archivo'
          ? nombreArchivoLocal.value
          : modoFuenteVideo.value === 'material_especifico' && tarjetaVideoActiva.value
            ? tarjetaVideoActiva.value.titulo_documento
            : ''

      const res = await clienteApi.generarVideoIa({
        prompt_usuario: promptVideo.value.trim(),
        titulo_personalizado: tituloVideoInput.value.trim(),
        que_hacer_con_info: queHacerVideoInput.value.trim(),
        formato_salida: formatoSalidaVideo.value,
        area_id: videoAreaId.value,
        nombre_area:
          areaVideoActual.value?.nombre_area || tarjetaVideoActiva.value?.nombre_area || 'General',
        dia_organigrama: videoDia.value,
        modo_fuente: modoFuenteVideo.value,
        material_id: modoFuenteVideo.value === 'material_especifico' ? materialVideoId.value : null,
        texto_adjunto_directo: textoAdjunto,
        nombre_archivo_adjunto: nombreAdjunto,
        url_fuente: modoFuenteVideo.value === 'link_web' && !urlEsVideoValido ? urlLimpia : '',
      })

      borradorVideo.value = {
        ...res,
        formato_salida: formatoSalidaVideo.value,
        url_video: urlEsVideoValido ? urlLimpia : res.url_video,
        origen_video: urlEsVideoValido ? 'api_externa' : res.origen_video,
      }
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'No se pudo generar la vista previa.')
    } finally {
      generandoVideo.value = false
    }
  }

  // Publica la cápsula supervisada y reinicia los campos del formulario tras el éxito.
  async function confirmarPublicacion(datos: {
    titulo: string
    descripcion: string
    publicarEnFeed: boolean
    subirADia: boolean
    preguntaManual: PreguntaJuegoClasico | null
  }): Promise<void> {
    if (!borradorVideo.value) return
    publicandoVideo.value = true
    callbacks.onError('')
    try {
      await ejecutarPublicacionCapsulaVideo({
        borrador: borradorVideo.value,
        formatoPorDefecto: formatoSalidaVideo.value,
        videoAreaId: videoAreaId.value,
        nombreAreaFinal: areaVideoActual.value?.nombre_area || 'General',
        videoDia: videoDia.value,
        areas: obtenerAreas(),
        promptOrigen: promptVideo.value.trim(),
        creadoPor: usuarioActual.value?.nombre_completo || 'Formador',
        rolesNotificacion: rolesNotifVideo.value,
        ...datos,
      })
      const tituloPublicado = datos.titulo
      borradorVideo.value = null
      tituloVideoInput.value = ''
      promptVideo.value = ''
      queHacerVideoInput.value = ''
      urlVideoExterno.value = ''
      callbacks.onPublicado(`«${tituloPublicado}» publicado correctamente.`)
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'Error al publicar la cápsula.')
    } finally {
      publicandoVideo.value = false
    }
  }

  return {
    videoAreaId, videoDia, formatoSalidaVideo, modoFuenteVideo, tarjetaVideoUid,
    tituloVideoInput, promptVideo, queHacerVideoInput, urlVideoExterno,
    nombreArchivoLocal, textoArchivoLocal, generandoVideo, publicandoVideo,
    rolesNotifVideo, borradorVideo, modosFuenteVideo: MODOS_FUENTE_VIDEO,
    puedeGenerar, alSeleccionarTarjeta, generarVistaPreviaVideo, confirmarPublicacion,
  }
}
