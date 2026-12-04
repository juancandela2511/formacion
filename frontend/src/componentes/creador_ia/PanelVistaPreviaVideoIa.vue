<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/PanelVistaPreviaVideoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el Paso 2 y Paso 3 del generador de cápsulas audiovisuales IA:
  vista previa obligatoria en `ReproductorVideoCapsula`, constructor opcional de
  pregunta interactiva en segundo exacto, edición de título/descripción, destino
  de publicación y `SelectorDestinatariosNotificacion`.

¿Con qué otros archivos se conecta?
  - Importa `ReproductorVideoCapsula` desde `../ReproductorVideoCapsula.vue`.
  - Importa `SelectorDestinatariosNotificacion` desde `../SelectorDestinatariosNotificacion.vue`.
  - Es consumido por `EstudioCapsulasVideoIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref, watch } from 'vue'
import type { PreguntaJuegoClasico } from '../../tipos/modelos'
import ReproductorVideoCapsula from '../ReproductorVideoCapsula.vue'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'
import type { BorradorVideoIa } from './tipos_y_fuentes_creador'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
const props = defineProps<{
  borrador: BorradorVideoIa | null
  videoDia: number
  publicando: boolean
  rolesNotificacion: string[]
}>()

const emit = defineEmits<{
  (e: 'update:rolesNotificacion', roles: string[]): void
  (e: 'descartar'): void
  (
    e: 'publicar',
    datos: {
      titulo: string
      descripcion: string
      publicarEnFeed: boolean
      subirADia: boolean
      preguntaManual: PreguntaJuegoClasico | null
    },
  ): void
  (e: 'errorValidacion', mensaje: string): void
}>()

// [BLOQUE 3 - ESTADO DE EDICIÓN Y PREGUNTA EN SEGUNDO EXACTO]:
const tituloEditable = ref('')
const descripcionEditable = ref('')
const publicarEnFeed = ref(true)
const subirADia = ref(false)

const incluirPreguntaManual = ref(false)
const segundoPausaManual = ref<number>(15)
const preguntaManualTexto = ref('')
const opcionesManuales = ref<[string, string, string]>(['', '', ''])
const indiceCorrectoManual = ref<number>(0)

watch(
  () => props.borrador,
  (nuevo) => {
    if (!nuevo) return
    tituloEditable.value = nuevo.titulo
    descripcionEditable.value = nuevo.descripcion
    segundoPausaManual.value = Math.max(4, Math.round((nuevo.duracion_estimada_segundos || 30) / 2))
    subirADia.value = props.videoDia > 0
  },
  { immediate: true },
)

const preguntaManualConstruida = computed<PreguntaJuegoClasico | null>(() => {
  if (!incluirPreguntaManual.value) return null
  const p = preguntaManualTexto.value.trim()
  const ops = opcionesManuales.value.map((o) => o.trim())
  if (p.length < 3 || ops.some((o) => o.length === 0)) return null
  return {
    pregunta: p,
    opciones: ops,
    indice_correcto: indiceCorrectoManual.value,
    explicacion: '',
    segundo_pausa: Math.max(1, Number(segundoPausaManual.value || 10)),
  }
})

function solicitarPublicacion(): void {
  if (!props.borrador) return
  if (!publicarEnFeed.value && !(subirADia.value && props.videoDia > 0)) {
    emit('errorValidacion', 'Selecciona al menos un destino de publicación.')
    return
  }
  if (incluirPreguntaManual.value && !preguntaManualConstruida.value) {
    emit(
      'errorValidacion',
      'Completa el enunciado y las 3 opciones de la pregunta en pausa (o desactívala).',
    )
    return
  }
  emit('publicar', {
    titulo: tituloEditable.value.trim() || props.borrador.titulo,
    descripcion: descripcionEditable.value.trim() || props.borrador.descripcion,
    publicarEnFeed: publicarEnFeed.value,
    subirADia: subirADia.value && props.videoDia > 0,
    preguntaManual: preguntaManualConstruida.value,
  })
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DE VISTA PREVIA Y PUBLICACIÓN]: -->
<template>
  <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <h4 class="text-sm font-black text-slate-900">Paso 2 · Vista Previa Obligatoria antes de Publicar</h4>
      <div v-if="borrador" class="flex flex-wrap items-center gap-1.5">
        <span v-if="borrador.fuente_aplicada" class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-black text-[#26287A]">
          Fuente: {{ borrador.fuente_aplicada }}
        </span>
        <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[10px] font-black text-emerald-900">
          {{ borrador.motor_generacion }}
        </span>
      </div>
    </div>

    <template v-if="borrador">
      <ReproductorVideoCapsula
        :titulo="tituloEditable || borrador.titulo"
        :url-video="borrador.url_video"
        :formato-salida="borrador.formato_salida"
        :escenas="borrador.escenas_video"
        :pregunta-pausa-mitad="preguntaManualConstruida"
      />

      <!-- Pregunta manual en segundo exacto -->
      <div
        v-if="(borrador.formato_salida || 'video') === 'video'"
        class="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="flex cursor-pointer items-center gap-2 font-black text-amber-950">
            <input v-model="incluirPreguntaManual" type="checkbox" class="h-4 w-4 accent-amber-600" />
            <span>Agregar pregunta interactiva en un segundo exacto del video</span>
          </label>
          <span class="text-[11px] font-bold text-amber-800">
            Duración estimada: {{ borrador.duracion_estimada_segundos }}s
          </span>
        </div>

        <div v-if="incluirPreguntaManual" class="space-y-2.5 pt-1">
          <div class="grid gap-2.5 sm:grid-cols-12">
            <div class="sm:col-span-3">
              <label class="mb-1 block text-[10px] font-black uppercase text-amber-900">Segundo</label>
              <input
                v-model.number="segundoPausaManual"
                type="number"
                min="1"
                :max="borrador.duracion_estimada_segundos || 120"
                class="w-full rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-black text-slate-900"
              />
            </div>
            <div class="sm:col-span-9">
              <label class="mb-1 block text-[10px] font-black uppercase text-amber-900">Pregunta</label>
              <input
                v-model="preguntaManualTexto"
                type="text"
                placeholder="Escribe aquí la pregunta de verificación..."
                class="w-full rounded-full border border-amber-300 bg-white px-4 py-1.5 text-xs font-bold text-slate-900"
              />
            </div>
          </div>

          <div class="grid gap-2 sm:grid-cols-3">
            <div v-for="opIdx in [0, 1, 2]" :key="opIdx" class="space-y-1">
              <button
                type="button"
                @click="indiceCorrectoManual = opIdx"
                class="rounded-full px-2.5 py-0.5 text-[10px] font-black"
                :class="indiceCorrectoManual === opIdx ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-600'"
              >
                {{ indiceCorrectoManual === opIdx ? `Opción ${['A', 'B', 'C'][opIdx]} (Correcta)` : `Marcar ${['A', 'B', 'C'][opIdx]}` }}
              </button>
              <input
                v-model="opcionesManuales[opIdx]"
                type="text"
                :placeholder="`Opción ${['A', 'B', 'C'][opIdx]}...`"
                class="w-full rounded-full border px-3 py-1.5 text-[11px] font-semibold"
                :class="indiceCorrectoManual === opIdx ? 'border-emerald-400 bg-emerald-50 text-emerald-950' : 'border-slate-300 bg-white text-slate-700'"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Formulario final de publicación y audiencia -->
      <div class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div>
          <label class="mb-1 block text-[11px] font-black text-slate-600">Título de la publicación</label>
          <input v-model="tituloEditable" type="text" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold" />
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-black text-slate-600">Descripción breve para los aprendices</label>
          <textarea v-model="descripcionEditable" rows="2" class="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs"></textarea>
        </div>

        <div class="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <label class="flex cursor-pointer items-center gap-2 font-bold text-slate-800">
            <input v-model="publicarEnFeed" type="checkbox" class="h-4 w-4 accent-[#26287A]" />
            <span>Publicar en Feed de Videos</span>
          </label>
          <label v-if="videoDia > 0" class="flex cursor-pointer items-center gap-2 font-bold text-emerald-900">
            <input v-model="subirADia" type="checkbox" class="h-4 w-4 accent-emerald-600" />
            <span>Subir también al Día {{ videoDia }} (Material para Aprendices)</span>
          </label>
        </div>

        <SelectorDestinatariosNotificacion
          :model-value="rolesNotificacion"
          @update:model-value="emit('update:rolesNotificacion', $event)"
          :compacto="true"
          titulo="¿A quiénes les llega la notificación de esta cápsula?"
        />

        <div class="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            @click="emit('descartar')"
            class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Descartar
          </button>
          <button
            type="button"
            :disabled="publicando"
            @click="solicitarPublicacion"
            class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
          >
            {{ publicando ? 'Publicando...' : 'Paso 3 · Publicar Contenido' }}
          </button>
        </div>
      </div>
    </template>

    <div
      v-else
      class="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-xs text-slate-500"
    >
      <svg class="mb-2 h-8 w-8 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
      <p>Configura la fuente a la izquierda, elige <strong>Video, Diapositiva o Foto</strong> y pulsa <strong>Generar Vista Previa</strong>.</p>
    </div>
  </div>
</template>
