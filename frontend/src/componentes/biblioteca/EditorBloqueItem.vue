<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/EditorBloqueItem.vue
---------------------------------------------------------------------------------
Tarjeta de edición de un bloque individual dentro del Constructor de Bloques:
  - Encabezado con número de orden, etiqueta de tipo y botones subir/bajar/borrar
  - Editores para texto, PDF/imagen (con carga de archivo) y video/link externo
  - Delega los bloques de tipo juego a EditorBloqueJuegos.vue
============================================================================= -->

<script setup lang="ts">
import { computed } from 'vue'
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'
import EditorBloqueJuegos from './EditorBloqueJuegos.vue'

const props = defineProps<{
  bloque: BloqueContenidoInteractivo
  indice: number
  totalBloques: number
}>()

const emit = defineEmits<{
  (e: 'mover', direccion: -1 | 1): void
  (e: 'eliminar'): void
  (e: 'cargarArchivo', evento: Event): void
}>()

/** Devuelve la etiqueta descriptiva del tipo de bloque en el encabezado. */
const etiquetaTipo = computed(() => {
  const mapa: Record<string, string> = {
    texto: 'Bloque de Texto',
    pdf: 'Bloque PDF',
    imagen: 'Bloque Imagen',
    video: 'Bloque Video',
    link_externo: 'Link Externo',
    juego_ordenar: 'Juego: Ordenar Pasos',
    juego_emparejar: 'Juego: Emparejar Conceptos',
  }
  return mapa[props.bloque.tipo] || 'Juego: Reto Rápido'
})
</script>

<template>
  <div class="rounded-[1.85rem] border border-slate-200 bg-slate-50/80 p-5">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
      <div class="flex items-center gap-2">
        <span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
          {{ indice + 1 }}
        </span>
        <span class="rounded-full bg-white px-3 py-0.5 text-[11px] font-black uppercase text-[#26287A] shadow-sm">
          {{ etiquetaTipo }}
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          :disabled="indice === 0"
          @click="emit('mover', -1)"
          title="Subir bloque"
          class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
        </button>
        <button
          type="button"
          :disabled="indice === totalBloques - 1"
          @click="emit('mover', 1)"
          title="Bajar bloque"
          class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <button
          v-if="totalBloques > 1"
          type="button"
          @click="emit('eliminar')"
          title="Eliminar bloque"
          class="flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
    </div>

    <div class="mt-3 space-y-3">
      <input
        v-model="bloque.subtitulo"
        type="text"
        placeholder="Título o instrucción de este bloque..."
        class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900"
      />

      <!-- Editor Bloque Texto -->
      <textarea
        v-if="bloque.tipo === 'texto'"
        v-model="bloque.contenido"
        rows="3"
        placeholder="Escribe el contenido o protocolo de este bloque..."
        class="w-full rounded-3xl border border-slate-300 bg-white p-3.5 text-xs"
      ></textarea>

      <!-- Editor Bloque PDF o Imagen -->
      <div v-else-if="bloque.tipo === 'pdf' || bloque.tipo === 'imagen'" class="space-y-2.5">
        <input
          type="file"
          :accept="bloque.tipo === 'pdf' ? '.pdf' : 'image/*'"
          @change="emit('cargarArchivo', $event)"
          class="block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-1.5 file:text-xs file:font-extrabold file:text-white"
        />
        <p v-if="bloque.nombre_archivo" class="text-xs font-bold text-emerald-800">
          Archivo cargado: {{ bloque.nombre_archivo }}
        </p>
        <textarea
          v-model="bloque.contenido"
          rows="2"
          placeholder="Notas o indicaciones sobre este archivo..."
          class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
        ></textarea>
      </div>

      <!-- Editor Bloque Video / Link externo -->
      <div v-else-if="bloque.tipo === 'video' || bloque.tipo === 'link_externo'" class="space-y-2.5">
        <input
          v-model="bloque.url_recurso"
          type="url"
          :placeholder="bloque.tipo === 'video' ? 'Pega el link del video (YouTube, Vimeo, Google Drive o .mp4)...' : 'Pega el link del artículo, documento o sitio externo...'"
          class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900"
        />
        <textarea
          v-model="bloque.contenido"
          rows="2"
          placeholder="Qué debe observar o leer el aprendiz (también alimenta a la IA)..."
          class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
        ></textarea>
      </div>

      <!-- Editores de Bloques de Juego -->
      <EditorBloqueJuegos v-else :bloque="bloque" />
    </div>
  </div>
</template>
