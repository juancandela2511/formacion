<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/EstudioCapsulasVideoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Interfaz de creación de Cápsulas de Video, Diapositivas e Infografías
  asistidas por IA, conectada a `PanelVistaPreviaVideoIa` para la supervisión y
  publicación obligatoria.

¿Con qué otros archivos se conecta?
  - Usa la lógica del estudio desde: `./usar_estudio_capsulas_video_ia.ts`.
  - Importa `SelectorFuenteConocimientoIa` y `PanelVistaPreviaVideoIa`.
  - Es utilizado por `CreadorContenidoIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import type { AreaCapacitacion } from '../../tipos/modelos'
import PanelVistaPreviaVideoIa from './PanelVistaPreviaVideoIa.vue'
import SelectorFuenteConocimientoIa from './SelectorFuenteConocimientoIa.vue'
import type { TarjetaContenidoDisponible } from './tipos_y_fuentes_creador'
import { usarEstudioCapsulasVideoIa } from './usar_estudio_capsulas_video_ia'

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

const {
  videoAreaId,
  videoDia,
  formatoSalidaVideo,
  modoFuenteVideo,
  tarjetaVideoUid,
  tituloVideoInput,
  promptVideo,
  queHacerVideoInput,
  urlVideoExterno,
  nombreArchivoLocal,
  textoArchivoLocal,
  generandoVideo,
  publicandoVideo,
  rolesNotifVideo,
  borradorVideo,
  modosFuenteVideo,
  puedeGenerar,
  alSeleccionarTarjeta,
  generarVistaPreviaVideo,
  confirmarPublicacion,
} = usarEstudioCapsulasVideoIa(
  () => props.areas,
  () => props.tarjetas,
  {
    onPublicado: (msg) => emit('videoPublicado', msg),
    onError: (msg) => emit('error', msg),
  },
)
</script>

<!-- [BLOQUE 2 - INTERFAZ DEL ESTUDIO DE VIDEOS Y CÁPSULAS]: -->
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
