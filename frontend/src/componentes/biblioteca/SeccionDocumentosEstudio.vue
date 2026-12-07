<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionDocumentosEstudio.vue
---------------------------------------------------------------------------------
Sección 1 de la Biblioteca: Material de Retroalimentación y Enlaces.
  - Si hay un módulo en lectura, muestra VisorDocumentoEstudio.vue
  - Si no, muestra la cuadrícula de tarjetas de contenido de estudio con
    badges de día/área/transversalidad, extracto, chips de recursos, palabras
    clave y botón de acceso inferior
============================================================================= -->

<script setup lang="ts">
import type { ModuloContenidoBloques } from '../../tipos/modelos'
import VisorDocumentoEstudio from './VisorDocumentoEstudio.vue'
import {
  etiquetaBotonAccionDocumento,
  obtenerBloquesEstudio,
  resumenExtractoDocumento,
} from './utilidadesBiblioteca'

defineProps<{
  modulosDocumentos: ModuloContenidoBloques[]
  moduloEnLectura: ModuloContenidoBloques | null
  esFormador: boolean
}>()

const emit = defineEmits<{
  (e: 'abrirDocumento', modulo: ModuloContenidoBloques): void
  (e: 'cerrarDocumento'): void
  (e: 'eliminarModulo', id: number): void
}>()

/** Devuelve la etiqueta legible de un chip de recurso según el tipo de bloque. */
function etiquetaChipRecurso(tipo: string): string {
  if (tipo === 'pdf') return 'Documento PDF'
  if (tipo === 'imagen') return 'Infografía'
  if (tipo === 'video') return 'Video'
  if (tipo === 'link_externo') return 'Enlace Web'
  return 'Guía de Lectura'
}

/** Extrae hasta 4 etiquetas limpias de la cadena de palabras clave del módulo. */
function extraerTags(palabrasClave?: string): string[] {
  if (!palabrasClave) return []
  return palabrasClave
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 4)
}
</script>

<template>
  <div class="space-y-6">
    <VisorDocumentoEstudio
      v-if="moduloEnLectura"
      :modulo="moduloEnLectura"
      @cerrar="emit('cerrarDocumento')"
    />

    <div v-else>
      <div
        v-if="modulosDocumentos.length === 0"
        class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"
      >
        <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
          <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
        </div>
        <h4 class="mt-3 text-sm font-black text-slate-800">Sin contenido de estudio en este filtro</h4>
        <p class="mt-1 text-xs text-slate-500">
          Cambia el filtro de área o día, o pide al Formador que suba material para este tema.
        </p>
      </div>

      <div v-else class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <article
          v-for="mod in modulosDocumentos"
          :key="mod.id"
          class="flex flex-col justify-between rounded-[2rem] border border-slate-200/90 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg"
        >
          <div>
            <!-- Cabecera de Badges -->
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-[11px] font-black text-white shadow-xs">
                  D{{ mod.dia_organigrama }}
                </span>
                <span class="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-black uppercase text-[#26287A]">
                  {{ mod.nombre_area }}
                </span>
                <span
                  v-if="mod.es_transversal"
                  class="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900"
                >
                  Transversal
                </span>
                <span
                  v-if="mod.tipo_documento_objetivo"
                  class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-600"
                >
                  {{ mod.tipo_documento_objetivo }}
                </span>
              </div>

              <button
                v-if="esFormador"
                type="button"
                @click.stop="emit('eliminarModulo', mod.id)"
                title="Eliminar contenido"
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <p class="mt-4 text-[11px] font-black uppercase tracking-wider text-emerald-700">
              Contenido de: {{ mod.tema }}
            </p>
            <h4 class="mt-1 text-base font-black leading-snug text-slate-900">
              {{ mod.titulo }}
            </h4>
            <p v-if="mod.subtema" class="mt-1 text-xs font-bold text-[#26287A]">
              Subtema: {{ mod.subtema }}
            </p>

            <p class="mt-2.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
              {{ resumenExtractoDocumento(mod) }}
            </p>

            <!-- Chips de recursos incluidos -->
            <div class="mt-4 flex flex-wrap gap-1.5">
              <span
                v-for="b in obtenerBloquesEstudio(mod)"
                :key="b.id"
                class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-700"
              >
                <svg v-if="b.tipo === 'pdf'" class="h-3 w-3 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>
                <svg v-else-if="b.tipo === 'imagen'" class="h-3 w-3 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>
                <svg v-else-if="b.tipo === 'video'" class="h-3 w-3 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                <svg v-else-if="b.tipo === 'link_externo'" class="h-3 w-3 text-cyan-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>
                <svg v-else class="h-3 w-3 text-[#26287A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                <span>{{ etiquetaChipRecurso(b.tipo) }}</span>
              </span>
            </div>

            <!-- Palabras clave -->
            <div v-if="mod.palabras_clave" class="mt-2.5 flex flex-wrap gap-1">
              <span
                v-for="tag in extraerTags(mod.palabras_clave)"
                :key="tag"
                class="rounded-full bg-indigo-50/70 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
              >
                #{{ tag }}
              </span>
            </div>
          </div>

          <div class="mt-5 border-t border-slate-100 pt-4">
            <button
              type="button"
              @click="emit('abrirDocumento', mod)"
              class="flex w-full items-center justify-between gap-2 rounded-full bg-[#26287A] px-5 py-3 text-left text-xs font-black text-white shadow-md transition hover:bg-[#1b1f63] active:scale-[0.99]"
            >
              <span class="truncate">{{ etiquetaBotonAccionDocumento(mod) }}</span>
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </button>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
