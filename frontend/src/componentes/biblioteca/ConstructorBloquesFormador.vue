<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/ConstructorBloquesFormador.vue
---------------------------------------------------------------------------------
Interfaz del Constructor Manual de Contenido por Bloques para Formadores:
  - Barra de botones para agregar bloques de estudio y juegos
  - Panel de generación rápida de juegos con IA y recursos externos
  - Datos generales del módulo, lista de EditorBloqueItem y controles de publicación
  - Delega su lógica de estado y API en useConstructorBloques.ts
============================================================================= -->

<script setup lang="ts">
import type {
  AreaCapacitacion,
  ModuloContenidoBloques,
  TipoBloqueInteractivo,
} from '../../tipos/modelos'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'
import EditorBloqueItem from './EditorBloqueItem.vue'
import { useConstructorBloques } from './useConstructorBloques'

const props = defineProps<{
  areasFuente: AreaCapacitacion[]
  nombreCreador: string
}>()

const emit = defineEmits<{
  (e: 'publicado', payload: { modulo: ModuloContenidoBloques; mensaje: string }): void
  (e: 'mensajeExito', msg: string): void
  (e: 'mensajeError', msg: string): void
}>()

const {
  nuevaAreaId,
  nuevoDia,
  nuevoTema,
  nuevoTitulo,
  retroalimentarIaConBloques,
  rolesNotifBloques,
  guardandoModulo,
  instruccionJuegoIa,
  generandoJuegoIa,
  bloquesBorrador,
  agregarNuevoBloque,
  eliminarBloqueBorrador,
  moverBloqueBorrador,
  cargarArchivoEnBloque,
  generarJuegoConIa,
  guardarModuloPorBloques,
} = useConstructorBloques(
  () => props.areasFuente,
  () => props.nombreCreador,
  {
    onPublicado: (payload) => emit('publicado', payload),
    onMensajeExito: (msg) => emit('mensajeExito', msg),
    onMensajeError: (msg) => emit('mensajeError', msg),
  },
)

const BOTONES_BLOQUE: Array<{ tipo: TipoBloqueInteractivo; etiqueta: string; clase: string }> = [
  { tipo: 'texto', etiqueta: '+ Bloque Texto', clase: 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100' },
  { tipo: 'pdf', etiqueta: '+ Bloque PDF', clase: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100' },
  { tipo: 'imagen', etiqueta: '+ Bloque Imagen', clase: 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100' },
  { tipo: 'juego_ordenar', etiqueta: '+ Juego Ordenar Pasos', clase: 'border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100' },
  { tipo: 'juego_emparejar', etiqueta: '+ Juego Emparejar', clase: 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100' },
  { tipo: 'juego_reto', etiqueta: '+ Juego Reto', clase: 'border-purple-200 bg-purple-50 text-purple-900 hover:bg-purple-100' },
  { tipo: 'juego_cartas', etiqueta: '+ Juego Cartas', clase: 'border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100' },
  { tipo: 'juego_culebrita', etiqueta: '+ Juego Culebrita', clase: 'border-emerald-300 bg-emerald-100/70 font-black text-emerald-950 hover:bg-emerald-200/70' },
]
</script>

<template>
  <div class="rounded-[2.25rem] border-2 border-emerald-300 bg-white p-6 shadow-xl sm:p-8">
    <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
      <div class="flex items-center gap-3">
        <span class="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-4 ring-emerald-100">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
        </span>
        <h3 class="text-base font-black text-slate-900">Constructor de Contenido por Bloques (PDF, Texto, Imagen y Juegos)</h3>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="btn in BOTONES_BLOQUE"
          :key="btn.tipo"
          type="button"
          @click="agregarNuevoBloque(btn.tipo)"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold"
          :class="btn.clase"
        >
          <span>{{ btn.etiqueta }}</span>
        </button>
      </div>
    </div>

    <!-- Generador IA de Juegos -->
    <div class="mt-5 rounded-[1.85rem] border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-5">
      <div class="flex items-center gap-2.5">
        <span class="flex h-9 w-9 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 17v4M17 19h4"/></svg>
        </span>
        <div>
          <p class="text-sm font-black text-slate-900">Crear juego con IA</p>
          <p class="text-[11px] font-semibold text-slate-500">Describe el tema y la IA arma una lectura, un simulador de decisiones y juegos de ordenar y relacionar.</p>
        </div>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2.5">
        <input
          v-model="instruccionJuegoIa"
          type="text"
          placeholder="Ej: Créame un juego para enseñar cómo gestionar una incidencia de entrega demorada en Alina..."
          @keydown.enter.prevent="generarJuegoConIa"
          class="min-w-[260px] flex-1 rounded-full border border-indigo-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900"
        />
        <button
          type="button"
          :disabled="generandoJuegoIa"
          @click="generarJuegoConIa"
          class="inline-flex items-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
        >
          <span>{{ generandoJuegoIa ? 'Generando...' : 'Generar juego' }}</span>
        </button>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Agregar recurso:</span>
        <button type="button" @click="agregarNuevoBloque('video')" class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-extrabold text-sky-900 hover:bg-sky-100">+ Video (link)</button>
        <button type="button" @click="agregarNuevoBloque('link_externo')" class="inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3.5 py-1.5 text-xs font-extrabold text-cyan-900 hover:bg-cyan-100">+ Link externo / Lectura web</button>
      </div>
    </div>

    <!-- Datos Generales del Módulo -->
    <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Área</label>
        <select v-model.number="nuevaAreaId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-900">
          <option v-for="a in areasFuente" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Día (1 al 12)</label>
        <select v-model.number="nuevoDia" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-[#26287A]">
          <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
        </select>
      </div>
      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Tema Específico</label>
        <input v-model="nuevoTema" type="text" placeholder="Ej: Gestión de Incidencias XS..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
      </div>
      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Título de la Lección</label>
        <input v-model="nuevoTitulo" type="text" placeholder="Ej: Guía PDF + Juego Interactivo..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
      </div>
    </div>

    <!-- Lista de Bloques en Construcción -->
    <div class="mt-6 space-y-4">
      <EditorBloqueItem
        v-for="(bloque, idx) in bloquesBorrador"
        :key="bloque.id"
        :bloque="bloque"
        :indice="idx"
        :total-bloques="bloquesBorrador.length"
        @mover="moverBloqueBorrador(idx, $event)"
        @eliminar="eliminarBloqueBorrador(idx)"
        @cargar-archivo="cargarArchivoEnBloque(bloque, $event)"
      />
    </div>

    <div class="mt-5">
      <SelectorDestinatariosNotificacion
        v-model="rolesNotifBloques"
        titulo="¿A quiénes les llega la notificación de esta actividad/módulo?"
        descripcion="Elige qué roles deben recibir y confirmar esta actividad antes de publicarla."
      />
    </div>

    <div class="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
      <div class="flex items-center gap-3 rounded-full border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs">
        <button
          type="button"
          @click="retroalimentarIaConBloques = !retroalimentarIaConBloques"
          class="flex h-6 w-11 items-center rounded-full p-0.5 transition"
          :class="retroalimentarIaConBloques ? 'justify-end bg-emerald-600' : 'justify-start bg-slate-300'"
        >
          <span class="h-5 w-5 rounded-full bg-white shadow"></span>
        </button>
        <span class="font-extrabold text-emerald-950">
          {{ retroalimentarIaConBloques ? 'Retroalimentar IA con este contenido por bloques (Quices y Chat IA)' : 'Publicar solo para aprendices (Sin retroalimentar IA)' }}
        </span>
      </div>

      <button
        type="button"
        :disabled="guardandoModulo"
        @click="guardarModuloPorBloques"
        class="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-3 text-xs font-black text-white shadow-lg hover:bg-emerald-700 disabled:opacity-50"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
        <span>{{ guardandoModulo ? 'Subiendo...' : retroalimentarIaConBloques ? 'Subir Bloques y Retroalimentar IA' : 'Publicar Contenido por Bloques' }}</span>
      </button>
    </div>
  </div>
</template>
