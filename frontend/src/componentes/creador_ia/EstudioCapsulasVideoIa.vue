<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/EstudioCapsulasVideoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Gestiona el flujo completo de creación de Cápsulas de Video, Diapositivas e
  Infografías asistidas por IA (selección de fuente documental o archivo local,
  llamada a `clienteApi.generarVideoIa`, previsualización obligatoria y
  publicación en el Feed de Videos y/o Contenido por Bloques).

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde `../../servicios/cliente_api`.
  - Importa `SelectorFuenteConocimientoIa` y `PanelVistaPreviaVideoIa`.
  - Es utilizado por `CreadorContenidoIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AreaCapacitacion,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'
import PanelVistaPreviaVideoIa from './PanelVistaPreviaVideoIa.vue'
import SelectorFuenteConocimientoIa from './SelectorFuenteConocimientoIa.vue'
import {
  esUrlVideoDirecto,
  type BorradorVideoIa,
  type ModoFuenteContenido,
  type TarjetaContenidoDisponible,
} from './tipos_y_fuentes_creador'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
const props = defineProps<{
  areas: AreaCapacitacion[]
  tarjetas: TarjetaContenidoDisponible[]
  cargandoTarjetas: boolean
}>()

const emit = defineEmits<{
  (e: 'recargarTarjetas'): void
  (e: 'videoPublicado', mensaje: string): void
  (e: 'error', mensaje: string): void
}>()

const { usuarioActual } = usarSesionUsuario()

// [BLOQUE 3 - ESTADO REACTIVO Y ACCIONES API]:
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

const modosFuenteVideo: Array<{ id: ModoFuenteContenido; etiqueta: string }> = [
  { id: 'solo_prompt', etiqueta: '1. Texto propio' },
  { id: 'material_especifico', etiqueta: '2. Tarjeta IA' },
  { id: 'arrastrar_archivo', etiqueta: '3. Archivo PDF/TXT' },
  { id: 'link_web', etiqueta: '4. Desde Link' },
]

const areaVideoActual = computed(
  () => props.areas.find((a) => a.id === videoAreaId.value) || null,
)
const tarjetaVideoActiva = computed(
  () => props.tarjetas.find((t) => t.uid === tarjetaVideoUid.value) || null,
)

const puedeGenerar = computed(() => {
  if (generandoVideo.value) return false
  if (modoFuenteVideo.value === 'solo_prompt') return promptVideo.value.trim().length > 0
  if (modoFuenteVideo.value === 'material_especifico') return Boolean(tarjetaVideoUid.value)
  if (modoFuenteVideo.value === 'arrastrar_archivo') return textoArchivoLocal.value.trim().length > 0
  if (modoFuenteVideo.value === 'link_web') return urlVideoExterno.value.trim().length > 0
  return true
})

function alSeleccionarTarjeta(t: TarjetaContenidoDisponible): void {
  tarjetaVideoUid.value = t.uid
  materialVideoId.value = t.material_id
  if (!tituloVideoInput.value.trim()) tituloVideoInput.value = t.titulo_documento
}

async function generarVistaPreviaVideo(): Promise<void> {
  emit('error', '')
  const urlLimpia = urlVideoExterno.value.trim()
  const urlEsVideoValido = esUrlVideoDirecto(urlLimpia)

  if (modoFuenteVideo.value === 'link_web' && urlEsVideoValido && formatoSalidaVideo.value === 'video') {
    borradorVideo.value = {
      titulo: tituloVideoInput.value.trim() || `Video Formativo — ${areaVideoActual.value?.nombre_area || 'General'}`,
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
        : modoFuenteVideo.value === 'material_especifico' && tarjetaVideoActiva.value && !materialVideoId.value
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
      nombre_area: areaVideoActual.value?.nombre_area || tarjetaVideoActiva.value?.nombre_area || 'General',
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
    emit('error', e instanceof Error ? e.message : 'No se pudo generar la vista previa.')
  } finally {
    generandoVideo.value = false
  }
}

async function confirmarPublicacion(datos: {
  titulo: string
  descripcion: string
  publicarEnFeed: boolean
  subirADia: boolean
  preguntaManual: PreguntaJuegoClasico | null
}): Promise<void> {
  if (!borradorVideo.value) return
  publicandoVideo.value = true
  emit('error', '')
  try {
    const formatoFinal = borradorVideo.value.formato_salida || formatoSalidaVideo.value
    const nombreAreaFinal = areaVideoActual.value?.nombre_area || 'General'

    if (datos.publicarEnFeed) {
      await clienteApi.crearPublicacionVideo({
        area_id: videoAreaId.value,
        nombre_area: nombreAreaFinal,
        dia_organigrama: videoDia.value,
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        prompt_origen: promptVideo.value.trim(),
        url_video: borradorVideo.value.url_video,
        origen_video: borradorVideo.value.origen_video,
        formato_salida: formatoFinal,
        escenas_video: borradorVideo.value.escenas_video,
        pregunta_pausa_mitad: datos.preguntaManual,
        duracion_estimada_segundos: borradorVideo.value.duracion_estimada_segundos,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        audiencia_roles: [...rolesNotifVideo.value],
      })
    }

    if (datos.subirADia && videoDia.value > 0) {
      await clienteApi.crearContenidoBloques({
        area_id: videoAreaId.value || props.areas[0]?.id || 1,
        nombre_area: nombreAreaFinal,
        dia_organigrama: videoDia.value,
        tema: datos.titulo,
        titulo: datos.titulo,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        retroalimentar_ia: false,
        audiencia_roles: datos.publicarEnFeed ? ['ninguno'] : [...rolesNotifVideo.value],
        bloques: [
          {
            id: `video_${Date.now()}`,
            tipo: 'video',
            subtitulo: datos.titulo,
            contenido: datos.descripcion,
            url_recurso: borradorVideo.value.url_video || '',
            formato_salida: formatoFinal,
            escenas_video: borradorVideo.value.escenas_video,
            pregunta_pausa_mitad: datos.preguntaManual,
          },
        ],
      })
    }

    const tituloPublicado = datos.titulo
    borradorVideo.value = null
    tituloVideoInput.value = ''
    promptVideo.value = ''
    queHacerVideoInput.value = ''
    urlVideoExterno.value = ''
    emit('videoPublicado', `«${tituloPublicado}» publicado correctamente.`)
  } catch (e) {
    emit('error', e instanceof Error ? e.message : 'Error al publicar la cápsula.')
  } finally {
    publicandoVideo.value = false
  }
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL ESTUDIO DE VIDEOS Y CÁPSULAS]: -->
<template>
  <div class="grid gap-6 xl:grid-cols-12">
    <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5">
      <h4 class="text-sm font-black text-slate-900">Paso 1 · Configurar Video, Diapositiva o Foto</h4>

      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Área destino (opcional)</label>
          <select v-model.number="videoAreaId" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-bold">
            <option :value="0">General (Sin área específica)</option>
            <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan (opcional)</label>
          <select v-model.number="videoDia" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-extrabold text-[#26287A]">
            <option :value="0">Sin día (Solo Publicaciones)</option>
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
        </div>
      </div>

      <div class="space-y-1.5 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
        <label class="block text-[11px] font-black uppercase tracking-wider text-emerald-950">Formato de salida</label>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" @click="formatoSalidaVideo = 'video'" class="rounded-full px-3 py-1.5 text-xs font-black transition" :class="formatoSalidaVideo === 'video' ? 'bg-emerald-600 text-white shadow' : 'border border-slate-200 bg-white text-slate-700'">Video Animado</button>
          <button type="button" @click="formatoSalidaVideo = 'diapositiva'" class="rounded-full px-3 py-1.5 text-xs font-black transition" :class="formatoSalidaVideo === 'diapositiva' ? 'bg-sky-600 text-white shadow' : 'border border-slate-200 bg-white text-slate-700'">Diapositiva</button>
          <button type="button" @click="formatoSalidaVideo = 'foto'" class="rounded-full px-3 py-1.5 text-xs font-black transition" :class="formatoSalidaVideo === 'foto' ? 'bg-indigo-700 text-white shadow' : 'border border-slate-200 bg-white text-slate-700'">Infografía</button>
        </div>
      </div>

      <SelectorFuenteConocimientoIa
        v-model:modo-fuente="modoFuenteVideo"
        v-model:texto-archivo-adjunto="textoArchivoLocal"
        :modos-disponibles="modosFuenteVideo"
        :tarjetas="tarjetas"
        :tarjeta-seleccionada-uid="tarjetaVideoUid"
        :cargando-tarjetas="cargandoTarjetas"
        :dia-seleccionado="videoDia"
        :nombre-archivo-adjunto="nombreArchivoLocal"
        @seleccionar-tarjeta="alSeleccionarTarjeta"
        @recargar-tarjetas="emit('recargarTarjetas')"
        @archivo-procesado="nombreArchivoLocal = $event.nombre; textoArchivoLocal = $event.texto"
        @error-archivo="emit('error', $event)"
      >
        <template #camposExtra>
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-700">Título personalizado</label>
            <input v-model="tituloVideoInput" type="text" placeholder="Ej: Protocolo de escalamiento SLA" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold" />
          </div>

          <div v-if="modoFuenteVideo === 'solo_prompt'">
            <label class="mb-1 block text-[11px] font-bold text-slate-700">Información o texto base</label>
            <textarea v-model="promptVideo" rows="3" placeholder="Pega o escribe aquí el protocolo que la IA explicará..." class="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs"></textarea>
          </div>

          <div v-else-if="modoFuenteVideo === 'link_web'">
            <label class="mb-1 block text-[11px] font-bold text-slate-700">Enlace web, MP4 o YouTube</label>
            <input v-model="urlVideoExterno" type="url" placeholder="https://..." class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs" />
          </div>

          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-700">Instrucción pedagógica (opcional)</label>
            <textarea v-model="queHacerVideoInput" rows="2" placeholder="Ej: Resúmelo paso a paso con ejemplos operativos claros..." class="w-full rounded-2xl border border-slate-300 bg-white p-2.5 text-xs"></textarea>
          </div>
        </template>
      </SelectorFuenteConocimientoIa>

      <button
        type="button"
        :disabled="!puedeGenerar"
        @click="generarVistaPreviaVideo"
        class="flex w-full items-center justify-center gap-2 rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
      >
        <span v-if="generandoVideo" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
        <span>{{ generandoVideo ? 'Analizando material y estructurando escenas...' : 'Generar Vista Previa' }}</span>
      </button>
    </div>

    <PanelVistaPreviaVideoIa
      :borrador="borradorVideo"
      :video-dia="videoDia"
      :publicando="publicandoVideo"
      v-model:roles-notificacion="rolesNotifVideo"
      @descartar="borradorVideo = null"
      @publicar="confirmarPublicacion"
      @error-validacion="emit('error', $event)"
    />
  </div>
</template>
