<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/VisorDocumentoEstudio.vue
---------------------------------------------------------------------------------
Lector dedicado para un módulo de estudio seleccionado desde la cuadrícula de
documentos:
  - Cabecera con metadatos (día, área, transversalidad, tipo, tema, subtema)
  - Renderizado de bloques de estudio: Texto/Lectura, PDF con visor iframe y
    descarga, Imagen, Video (ReproductorVideoCapsula / iframe / video / link)
    y Enlace Externo
============================================================================= -->

<script setup lang="ts">
import type { ModuloContenidoBloques } from '../../tipos/modelos'
import ReproductorVideoCapsula from '../ReproductorVideoCapsula.vue'
import {
  dominioDe,
  normalizarUrl,
  obtenerBloquesEstudio,
  urlEmbebidaVideo,
  urlVisiblePdf,
} from './utilidadesBiblioteca'

defineProps<{
  modulo: ModuloContenidoBloques
}>()

const emit = defineEmits<{
  (e: 'cerrar'): void
}>()
</script>

<template>
  <div class="space-y-6 rounded-[2.25rem] border border-indigo-200 bg-white p-6 shadow-lg sm:p-8">
    <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
      <div class="flex items-center gap-3.5">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white shadow-md ring-4 ring-indigo-100">
          D{{ modulo.dia_organigrama }}
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[11px] font-black text-[#26287A]">
              {{ modulo.nombre_area }}
            </span>
            <span
              v-if="modulo.es_transversal"
              class="rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-black text-amber-900"
            >
              Transversal (Todas las áreas)
            </span>
            <span
              v-if="modulo.tipo_documento_objetivo"
              class="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-extrabold text-slate-700"
            >
              {{ modulo.tipo_documento_objetivo }}
            </span>
            <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-black text-emerald-900">
              Tema: {{ modulo.tema }}
            </span>
          </div>
          <h2 class="mt-1 text-lg font-black text-slate-900">{{ modulo.titulo }}</h2>
          <p v-if="modulo.subtema" class="text-xs font-semibold text-slate-500">
            Subtema / Proceso: {{ modulo.subtema }}
          </p>
        </div>
      </div>

      <button
        type="button"
        @click="emit('cerrar')"
        class="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-xs font-black text-slate-800 shadow-sm transition hover:bg-slate-100"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        <span>Volver a todos los contenidos</span>
      </button>
    </div>

    <!-- Bloques de Estudio -->
    <div class="space-y-5">
      <div
        v-for="(bloque, bIdx) in obtenerBloquesEstudio(modulo)"
        :key="bloque.id"
        class="rounded-[2rem] border border-slate-200/90 bg-slate-50/70 p-6 shadow-sm"
      >
        <div class="mb-3 flex items-center gap-2.5">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
            {{ bIdx + 1 }}
          </span>
          <h4 class="text-sm font-black text-slate-900">{{ bloque.subtitulo }}</h4>
        </div>

        <!-- 1. Texto / Lectura -->
        <div
          v-if="bloque.tipo === 'texto' || bloque.tipo === 'lectura'"
          class="whitespace-pre-line rounded-2xl border border-slate-200/80 bg-white p-5 text-xs leading-relaxed text-slate-700"
        >
          {{ bloque.contenido }}
        </div>

        <!-- 2. PDF -->
        <div v-else-if="bloque.tipo === 'pdf'" class="space-y-3">
          <div v-if="bloque.archivo_base64" class="flex flex-wrap items-center justify-between gap-2 rounded-full border border-rose-200 bg-rose-50/70 px-4 py-2.5">
            <span class="text-xs font-extrabold text-rose-950">{{ bloque.nombre_archivo || 'documento.pdf' }}</span>
            <a
              :href="bloque.archivo_base64"
              :download="bloque.nombre_archivo || `${bloque.subtitulo}.pdf`"
              class="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-black text-white shadow-sm hover:bg-rose-700"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>Descargar PDF</span>
            </a>
          </div>
          <iframe
            v-if="bloque.archivo_base64 && bloque.archivo_base64.startsWith('data:application/pdf')"
            :src="urlVisiblePdf(bloque.archivo_base64)"
            class="h-[520px] w-full rounded-2xl border border-slate-200 bg-white"
          ></iframe>
          <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
            {{ bloque.contenido }}
          </p>
        </div>

        <!-- 3. Imagen -->
        <div v-else-if="bloque.tipo === 'imagen'" class="space-y-3">
          <img
            v-if="bloque.archivo_base64"
            :src="bloque.archivo_base64"
            :alt="bloque.subtitulo"
            class="max-h-[460px] w-full rounded-2xl border border-slate-200 bg-white object-contain p-2"
          />
          <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
            {{ bloque.contenido }}
          </p>
        </div>

        <!-- 4. Video -->
        <div v-else-if="bloque.tipo === 'video'" class="space-y-3">
          <ReproductorVideoCapsula
            v-if="bloque.escenas_video && bloque.escenas_video.length > 0"
            :titulo="bloque.subtitulo"
            :url-video="bloque.url_recurso"
            :formato-salida="bloque.formato_salida"
            :escenas="bloque.escenas_video"
            :pregunta-pausa-mitad="bloque.pregunta_pausa_mitad"
          />
          <div v-else-if="urlEmbebidaVideo(bloque.url_recurso).tipo === 'iframe'" class="aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-black">
            <iframe
              :src="urlEmbebidaVideo(bloque.url_recurso).src"
              class="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowfullscreen
            ></iframe>
          </div>
          <video
            v-else-if="urlEmbebidaVideo(bloque.url_recurso).tipo === 'video'"
            :src="urlEmbebidaVideo(bloque.url_recurso).src"
            controls
            class="w-full rounded-2xl border border-slate-200 bg-black"
          ></video>
          <a
            v-if="!bloque.escenas_video?.length && bloque.url_recurso"
            :href="normalizarUrl(bloque.url_recurso)"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-extrabold text-sky-900 hover:bg-sky-100"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            <span>Abrir video en una pestaña nueva ({{ dominioDe(bloque.url_recurso) }})</span>
          </a>
          <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
            {{ bloque.contenido }}
          </p>
        </div>

        <!-- 5. Link Externo -->
        <div v-else-if="bloque.tipo === 'link_externo'" class="space-y-3">
          <a
            v-if="!bloque.escenas_video?.length && bloque.url_recurso"
            :href="normalizarUrl(bloque.url_recurso)"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center justify-between gap-3 rounded-full border border-cyan-200 bg-cyan-50/70 px-5 py-3 transition hover:bg-cyan-100"
          >
            <span class="flex items-center gap-2.5 text-xs font-extrabold text-cyan-950">
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span>{{ dominioDe(bloque.url_recurso) }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5 text-xs font-black text-cyan-900">
              <span>Abrir enlace externo</span>
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </span>
          </a>
          <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
            {{ bloque.contenido }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
