<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionPublicacionesVideo.vue
---------------------------------------------------------------------------------
Sección 2 de la Biblioteca: Publicaciones de Contenido (Videos y Cápsulas).
  - Estado vacío con botón de acceso al creador IA para Formadores
  - Muro de artículos de video con cabecera, eliminación y ReproductorVideoCapsula
============================================================================= -->

<script setup lang="ts">
import type { PublicacionVideo } from '../../tipos/modelos'
import ReproductorVideoCapsula from '../ReproductorVideoCapsula.vue'

defineProps<{
  publicaciones: PublicacionVideo[]
  esFormador: boolean
}>()

const emit = defineEmits<{
  (e: 'abrirCrearContenido'): void
  (e: 'eliminarPublicacion', id: number): void
}>()
</script>

<template>
  <div class="space-y-5">
    <div
      v-if="publicaciones.length === 0"
      class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"
    >
      <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-50 text-sky-700">
        <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
      </div>
      <h4 class="mt-3 text-sm font-black text-slate-900">Aún no hay publicaciones de video en este filtro</h4>
      <p class="mt-1 text-xs text-slate-500">
        {{
          esFormador
            ? 'Usa la pestaña "Crear Contenido (IA)" para generar, previsualizar y publicar un video explicativo en 1 clic.'
            : 'Aquí aparecerán los videos y cápsulas explicativas que publique tu Formador.'
        }}
      </p>
      <button
        v-if="esFormador"
        type="button"
        @click="emit('abrirCrearContenido')"
        class="mt-4 rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1d2068]"
      >
        + Crear Primer Video con IA
      </button>
    </div>

    <div v-else class="mx-auto max-w-4xl space-y-6">
      <article
        v-for="pub in publicaciones"
        :key="pub.id"
        class="space-y-4 rounded-[2.25rem] border border-slate-200 bg-white p-6 shadow-md"
      >
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-black text-white shadow-sm">
              {{ pub.dia_organigrama > 0 ? `D${pub.dia_organigrama}` : 'PUB' }}
            </span>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full bg-indigo-50 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
                  {{ pub.nombre_area }}
                </span>
                <span class="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-900">
                  {{ pub.origen_video === 'capsula_ia' ? 'Video Animado IA' : 'Video Multimedia' }}
                </span>
                <span class="text-[11px] font-semibold text-slate-400">
                  Publicado por {{ pub.creado_por }}
                </span>
              </div>
              <h3 class="mt-1 text-base font-black text-slate-900">{{ pub.titulo }}</h3>
            </div>
          </div>

          <button
            v-if="esFormador"
            type="button"
            @click="emit('eliminarPublicacion', pub.id)"
            title="Eliminar publicación"
            class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <p class="text-xs leading-relaxed text-slate-700">{{ pub.descripcion }}</p>

        <ReproductorVideoCapsula
          :titulo="pub.titulo"
          :url-video="pub.url_video"
          :formato-salida="pub.formato_salida"
          :escenas="pub.escenas_video"
          :pregunta-pausa-mitad="pub.pregunta_pausa_mitad"
        />
      </article>
    </div>
  </div>
</template>
