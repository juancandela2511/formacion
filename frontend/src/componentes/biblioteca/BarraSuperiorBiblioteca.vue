<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/BarraSuperiorBiblioteca.vue
---------------------------------------------------------------------------------
Barra superior de navegación y filtros de la Biblioteca de Contenido:
  - Muestra título y contador dinámico según la sección activa
  - Filtros de área, búsqueda por tema y botón de acceso al constructor manual
  - Pestañas internas (Contenido Estructurado, Material, Videos, Juegos,
    Evaluaciones, Crear Contenido IA)
  - Medallones circulares de los 12 días (D1..D12) con conteo por día
============================================================================= -->

<script setup lang="ts">
import { computed } from 'vue'
import type { AreaCapacitacion } from '../../tipos/modelos'
import type { SeccionBiblioteca } from './tiposBiblioteca'

const props = defineProps<{
  seccionActiva: SeccionBiblioteca
  ocultarPestanasInternas: boolean
  esFormador: boolean
  mostrarConstructorBloques: boolean
  areasFuente: AreaCapacitacion[]
  areaFiltro: string
  busquedaTema: string
  diaFiltro: number
  totalDocumentos: number
  totalVideosFiltrados: number
  totalVideosPublicados: number
  totalJuegos: number
  conteoPorDia: (dia: number) => number
}>()

const emit = defineEmits<{
  (e: 'update:seccionActiva', val: SeccionBiblioteca): void
  (e: 'update:areaFiltro', val: string): void
  (e: 'update:busquedaTema', val: string): void
  (e: 'update:diaFiltro', val: number): void
  (e: 'update:mostrarConstructorBloques', val: boolean): void
}>()

/** Título principal mostrado en la cabecera según la sección activa. */
const tituloSeccion = computed(() => {
  const titulos: Record<SeccionBiblioteca, string> = {
    muro_publicaciones: 'Contenido Estructurado',
    documentos_estudio: '1. Material de Retroalimentación y Enlaces',
    publicaciones_video: '2. Videos y Cápsulas Explicativas',
    juegos_interactivos: '3. Actividades Interactivas y Juegos',
    evaluaciones: '4. Evaluaciones (Diarias y Final)',
    crear_contenido: 'Crear Contenido y Juegos con IA',
  }
  return titulos[props.seccionActiva]
})

/** Subtítulo contextual mostrado bajo el título de la sección activa. */
const subtituloSeccion = computed(() => {
  if (props.seccionActiva === 'muro_publicaciones') {
    return 'Visualización organizada de materiales, videos y juegos publicados por día, área y tema'
  }
  if (props.seccionActiva === 'documentos_estudio') {
    return `${props.totalDocumentos} material(es) y enlaces disponibles`
  }
  if (props.seccionActiva === 'publicaciones_video') {
    return `${props.totalVideosFiltrados} video(s) explicativos publicados`
  }
  if (props.seccionActiva === 'juegos_interactivos') {
    return `${props.totalJuegos} actividad(es) interactivas listas para jugar`
  }
  if (props.seccionActiva === 'evaluaciones') {
    return 'Evaluaciones diarias opcionales por día o tema específico y Evaluación Final siempre disponible'
  }
  return 'Generador de videos explicativos y 7 plantillas clásicas de juegos con vista previa obligatoria'
})

/** Cambia a la pestaña de creación con IA cerrando el constructor manual si estaba abierto. */
function abrirCrearContenidoIa(): void {
  emit('update:seccionActiva', 'crear_contenido')
  emit('update:mostrarConstructorBloques', false)
}
</script>

<template>
  <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
    <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
      <div class="flex items-center gap-3">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M12 2 2 7l10 5 10-5-10-5Z" />
            <path d="m2 17 10 5 10-5" />
            <path d="m2 12 10 5 10-5" />
          </svg>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">{{ tituloSeccion }}</h3>
          <p class="text-xs text-slate-500">{{ subtituloSeccion }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <select
          v-if="seccionActiva !== 'crear_contenido' && seccionActiva !== 'evaluaciones'"
          :value="areaFiltro"
          @change="emit('update:areaFiltro', ($event.target as HTMLSelectElement).value)"
          class="rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800"
        >
          <option value="">Todas las áreas</option>
          <option v-for="a in areasFuente" :key="a.id" :value="a.nombre_area">
            {{ a.nombre_area }}
          </option>
        </select>

        <div v-if="seccionActiva !== 'crear_contenido' && seccionActiva !== 'evaluaciones'" class="relative">
          <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            :value="busquedaTema"
            @input="emit('update:busquedaTema', ($event.target as HTMLInputElement).value)"
            type="search"
            placeholder="Buscar tema..."
            class="w-48 rounded-full border border-slate-300 bg-slate-50 py-2 pr-4 pl-9 text-xs font-semibold text-slate-800 sm:w-56"
          />
        </div>

        <button
          v-if="esFormador && seccionActiva !== 'crear_contenido'"
          type="button"
          @click="emit('update:mostrarConstructorBloques', !mostrarConstructorBloques)"
          class="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-slate-800 shadow-xs hover:bg-slate-50"
        >
          <span>{{ mostrarConstructorBloques ? 'Cerrar Editor Manual' : '+ Subir Bloque Manual' }}</span>
        </button>
      </div>
    </div>

    <!-- Pestañas internas -->
    <div
      v-if="!ocultarPestanasInternas"
      class="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"
    >
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="emit('update:seccionActiva', 'muro_publicaciones')"
          class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'muro_publicaciones' ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200' : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-900'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
          <span>Contenido Estructurado</span>
        </button>

        <button
          type="button"
          @click="emit('update:seccionActiva', 'documentos_estudio')"
          class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'documentos_estudio' ? 'bg-[#26287A] text-white shadow-md ring-2 ring-indigo-200' : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          <span>1. Material y Enlaces</span>
          <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ totalDocumentos }}</span>
        </button>

        <button
          type="button"
          @click="emit('update:seccionActiva', 'publicaciones_video')"
          class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'publicaciones_video' ? 'bg-sky-600 text-white shadow-md ring-2 ring-sky-200' : 'bg-slate-100 text-slate-700 hover:bg-sky-50 hover:text-sky-900'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          <span>2. Publicaciones (Videos)</span>
          <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ totalVideosPublicados }}</span>
        </button>

        <button
          type="button"
          @click="emit('update:seccionActiva', 'juegos_interactivos')"
          class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'juegos_interactivos' ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200' : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/></svg>
          <span>3. Juegos Interactivos</span>
          <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ totalJuegos }}</span>
        </button>

        <button
          type="button"
          @click="emit('update:seccionActiva', 'evaluaciones')"
          class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'evaluaciones' ? 'bg-slate-900 text-white shadow-md ring-2 ring-slate-300' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          <span>4. Evaluaciones</span>
        </button>

        <button
          v-if="esFormador"
          type="button"
          @click="abrirCrearContenidoIa"
          class="flex items-center gap-2 rounded-full px-5 py-2 text-xs font-black transition-all"
          :class="seccionActiva === 'crear_contenido' ? 'bg-gradient-to-r from-emerald-600 to-[#26287A] text-white shadow-md ring-2 ring-emerald-200' : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
          <span>Crear Contenido (IA)</span>
        </button>
      </div>
    </div>

    <!-- Medallones Circulares de los 12 Días -->
    <div class="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7 xl:grid-cols-13">
      <button
        type="button"
        @click="emit('update:diaFiltro', 0)"
        class="flex h-10 items-center justify-center rounded-full border text-xs font-black transition"
        :class="diaFiltro === 0 ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'"
      >
        Todos
      </button>
      <button
        v-for="d in 12"
        :key="d"
        type="button"
        @click="emit('update:diaFiltro', d)"
        class="flex h-10 items-center justify-center gap-1 rounded-full border text-xs font-black transition"
        :class="diaFiltro === d ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm' : conteoPorDia(d) > 0 ? 'border-indigo-300 bg-indigo-50/80 text-[#26287A]' : 'border-slate-200 bg-slate-50 text-slate-400'"
      >
        <span>D{{ d }}</span>
        <span v-if="conteoPorDia(d) > 0" class="text-[10px] opacity-80">({{ conteoPorDia(d) }})</span>
      </button>
    </div>
  </div>
</template>
