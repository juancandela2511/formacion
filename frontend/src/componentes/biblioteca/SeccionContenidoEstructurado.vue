<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionContenidoEstructurado.vue
---------------------------------------------------------------------------------
Sección 0 de la Biblioteca: Visualización del Contenido Estructurado por Día.
  - Resumen de totales (Materiales, Videos y Juegos)
  - Agrupación cronológica por día (D1..D12 y General) con accesos directos a
    cada material, video o actividad interactiva
============================================================================= -->

<script setup lang="ts">
import type { ModuloContenidoBloques } from '../../tipos/modelos'
import type { GrupoDiaEstructurado } from './tiposBiblioteca'
import {
  categoriaJuegoDeModulo,
  resumenExtractoDocumento,
} from './utilidadesBiblioteca'

defineProps<{
  totalDocumentos: number
  totalVideos: number
  totalJuegos: number
  gruposPorDia: GrupoDiaEstructurado[]
}>()

const emit = defineEmits<{
  (e: 'abrirDocumento', doc: ModuloContenidoBloques): void
  (e: 'abrirVideos'): void
  (e: 'abrirJuego', juego: ModuloContenidoBloques): void
}>()
</script>

<template>
  <div class="space-y-5">
    <!-- Resumen de estructura -->
    <div class="grid gap-3 sm:grid-cols-3">
      <div class="flex items-center gap-3 rounded-[1.75rem] border border-indigo-200 bg-white p-4 shadow-xs">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-black text-[#26287A]">
          {{ totalDocumentos }}
        </span>
        <div>
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Materiales y Enlaces</p>
          <p class="text-xs font-bold text-slate-700">Guías, lecturas y recursos</p>
        </div>
      </div>
      <div class="flex items-center gap-3 rounded-[1.75rem] border border-sky-200 bg-white p-4 shadow-xs">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sm font-black text-sky-700">
          {{ totalVideos }}
        </span>
        <div>
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Videos y Multimedia</p>
          <p class="text-xs font-bold text-slate-700">Cápsulas explicativas</p>
        </div>
      </div>
      <div class="flex items-center gap-3 rounded-[1.75rem] border border-emerald-200 bg-white p-4 shadow-xs">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-black text-emerald-700">
          {{ totalJuegos }}
        </span>
        <div>
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Juegos Interactivos</p>
          <p class="text-xs font-bold text-slate-700">Prácticas y retos activos</p>
        </div>
      </div>
    </div>

    <div
      v-if="gruposPorDia.length === 0"
      class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"
    >
      <p class="text-sm font-black text-slate-700">No hay contenido estructurado para este filtro.</p>
      <p class="mt-1 text-xs text-slate-500">
        Prueba cambiando el día, el área o el buscador superior, o crea un nuevo material, video o juego.
      </p>
    </div>

    <div v-else class="space-y-5">
      <div
        v-for="grupo in gruposPorDia"
        :key="grupo.dia"
        class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white shadow-sm">
              {{ grupo.dia > 0 ? `D${grupo.dia}` : 'GEN' }}
            </span>
            <div>
              <h3 class="text-base font-black text-slate-900">{{ grupo.etiqueta }}</h3>
              <p class="text-[11px] font-semibold text-slate-500">
                {{ grupo.documentos.length }} material(es) · {{ grupo.videos.length }} video(s) · {{ grupo.juegos.length }} juego(s)
              </p>
            </div>
          </div>
          <span class="rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-black text-[#26287A]">
            {{ grupo.total }} elemento(s) estructurado(s)
          </span>
        </div>

        <div class="mt-5 space-y-5">
          <!-- Paso 1: Materiales -->
          <div v-if="grupo.documentos.length > 0" class="space-y-2.5">
            <div class="flex items-center gap-2">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-[#26287A] text-[10px] font-black text-white">1</span>
              <h4 class="text-xs font-black uppercase tracking-wider text-[#26287A]">
                Material de Estudio y Enlaces ({{ grupo.documentos.length }})
              </h4>
            </div>
            <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              <div
                v-for="doc in grupo.documentos"
                :key="`est_doc_${doc.id}`"
                class="flex flex-col justify-between rounded-[1.5rem] border border-indigo-100 bg-indigo-50/35 p-4 transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black uppercase text-white">Material</span>
                    <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {{ doc.nombre_area || 'General' }}
                    </span>
                  </div>
                  <h4 class="mt-2 text-xs font-black text-slate-900">{{ doc.titulo }}</h4>
                  <p class="mt-0.5 text-[11px] font-semibold text-[#26287A]">{{ doc.tema }}</p>
                  <p class="mt-1.5 line-clamp-2 text-[11px] text-slate-600">{{ resumenExtractoDocumento(doc) }}</p>
                </div>
                <button
                  type="button"
                  @click="emit('abrirDocumento', doc)"
                  class="mt-3 w-full rounded-full bg-[#26287A] py-2 text-[11px] font-black text-white transition hover:bg-[#1d2063]"
                >
                  Ver material →
                </button>
              </div>
            </div>
          </div>

          <!-- Paso 2: Videos -->
          <div v-if="grupo.videos.length > 0" class="space-y-2.5">
            <div class="flex items-center gap-2">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[10px] font-black text-white">2</span>
              <h4 class="text-xs font-black uppercase tracking-wider text-sky-800">
                Videos Explicativos ({{ grupo.videos.length }})
              </h4>
            </div>
            <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              <div
                v-for="vid in grupo.videos"
                :key="`est_vid_${vid.id}`"
                class="flex flex-col justify-between rounded-[1.5rem] border border-sky-100 bg-sky-50/40 p-4 transition hover:border-sky-300 hover:bg-white hover:shadow-sm"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">Video</span>
                    <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {{ vid.nombre_area || 'General' }}
                    </span>
                  </div>
                  <h4 class="mt-2 text-xs font-black text-slate-900">{{ vid.titulo }}</h4>
                  <p class="mt-1.5 line-clamp-2 text-[11px] text-slate-600">
                    {{ vid.descripcion || 'Recurso audiovisual explicativo.' }}
                  </p>
                </div>
                <button
                  type="button"
                  @click="emit('abrirVideos')"
                  class="mt-3 w-full rounded-full bg-sky-600 py-2 text-[11px] font-black text-white transition hover:bg-sky-700"
                >
                  Ver video →
                </button>
              </div>
            </div>
          </div>

          <!-- Paso 3: Juegos -->
          <div v-if="grupo.juegos.length > 0" class="space-y-2.5">
            <div class="flex items-center gap-2">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">3</span>
              <h4 class="text-xs font-black uppercase tracking-wider text-emerald-800">
                Actividades y Juegos Interactivos ({{ grupo.juegos.length }})
              </h4>
            </div>
            <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              <div
                v-for="juego in grupo.juegos"
                :key="`est_jue_${juego.id}`"
                class="flex flex-col justify-between rounded-[1.5rem] border border-emerald-100 bg-emerald-50/40 p-4 transition hover:border-emerald-300 hover:bg-white hover:shadow-sm"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">Juego</span>
                    <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {{ juego.nombre_area || 'General' }}
                    </span>
                  </div>
                  <h4 class="mt-2 text-xs font-black text-slate-900">{{ juego.titulo }}</h4>
                  <p class="mt-0.5 text-[11px] font-semibold text-emerald-800">{{ juego.tema }}</p>
                  <div class="mt-1.5 flex flex-wrap gap-1">
                    <span
                      v-for="cat in categoriaJuegoDeModulo(juego)"
                      :key="cat.id"
                      class="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                      :class="cat.clase"
                    >
                      {{ cat.etiqueta }}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  @click="emit('abrirJuego', juego)"
                  class="mt-3 w-full rounded-full bg-emerald-600 py-2 text-[11px] font-black text-white transition hover:bg-emerald-700"
                >
                  Abrir juego →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
