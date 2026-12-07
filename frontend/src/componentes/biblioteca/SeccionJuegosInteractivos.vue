<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionJuegosInteractivos.vue
---------------------------------------------------------------------------------
Sección 3 de la Biblioteca: Actividades Interactivas y Juegos.
  - Selector visual de las 7 plantillas clásicas + Cartas y Secuencias
  - Columna izquierda: tarjetas de juegos disponibles filtrados
  - Columna derecha: arena interactiva que delega los 7 juegos clásicos a
    MotorJuegosClasicos.vue y los juegos por bloques a BloqueJuegoInteractivo.vue
============================================================================= -->

<script setup lang="ts">
import type { BloqueContenidoInteractivo, ModuloContenidoBloques } from '../../tipos/modelos'
import MotorJuegosClasicos from '../MotorJuegosClasicos.vue'
import BloqueJuegoInteractivo from './BloqueJuegoInteractivo.vue'
import {
  FILTROS_JUEGOS_CLASICOS,
  type EstadoJuegoCartas,
  type EstadoJuegoEmparejar,
  type EstadoJuegoOrdenar,
  type EstadoJuegoReto,
  type FiltroTipoActividad,
} from './tiposBiblioteca'
import {
  categoriaJuegoDeModulo,
  esJuegoMotorClasico,
  nombreCortoJuego,
  obtenerBloquesJuego,
} from './utilidadesBiblioteca'

const props = defineProps<{
  esFormador: boolean
  filtroTipoActividad: FiltroTipoActividad
  juegosFiltrados: ModuloContenidoBloques[]
  moduloActivo: ModuloContenidoBloques | null
  estadoJuegosOrdenar: Record<string, EstadoJuegoOrdenar>
  estadoJuegosEmparejar: Record<string, EstadoJuegoEmparejar>
  estadoJuegosReto: Record<string, EstadoJuegoReto>
  estadoJuegosCartas: Record<string, EstadoJuegoCartas>
}>()

const emit = defineEmits<{
  (e: 'update:filtroTipoActividad', val: FiltroTipoActividad): void
  (e: 'abrirCrearContenido'): void
  (e: 'abrirModulo', mod: ModuloContenidoBloques): void
  (e: 'eliminarModulo', id: number): void
  (e: 'moverPaso', bloqueId: string, idx: number, dir: -1 | 1): void
  (e: 'verificarOrden', bloque: BloqueContenidoInteractivo): void
  (e: 'seleccionarConcepto', bloqueId: string, idx: number): void
  (e: 'seleccionarDefinicion', bloqueId: string, indiceOriginal: number): void
  (e: 'responderReto', bloqueId: string, opcionIdx: number): void
  (e: 'voltearCarta', bloqueId: string, indiceCarta: number): void
  (e: 'reiniciarCartas', bloque: BloqueContenidoInteractivo): void
}>()

/** Obtiene los bloques de juego visibles de un módulo según el filtro actual. */
function bloquesJuegoVisibles(mod: ModuloContenidoBloques): BloqueContenidoInteractivo[] {
  return obtenerBloquesJuego(mod, props.filtroTipoActividad)
}
</script>

<template>
  <div class="space-y-6">
    <!-- Selector Visual de las 7 Plantillas Clásicas + Cartas/Secuencias -->
    <div class="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p class="text-[10px] font-black uppercase tracking-wider text-emerald-700">Catálogo de Juegos Educativos (Ejecución ligera en navegador)</p>
          <h4 class="text-sm font-black text-slate-900">Filtra por mecánica clásica: Mario, Pac-Man, Culebrita, Tetris, Sopa de Letras, Crucigrama o Ahorcado</h4>
        </div>
        <button
          v-if="esFormador"
          type="button"
          @click="emit('abrirCrearContenido')"
          class="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-black text-white hover:bg-emerald-700"
        >
          + Crear Nuevo Juego con IA
        </button>
      </div>

      <div class="mt-3.5 flex flex-wrap gap-2">
        <button
          v-for="flt in FILTROS_JUEGOS_CLASICOS"
          :key="flt.id"
          type="button"
          @click="emit('update:filtroTipoActividad', flt.id)"
          class="rounded-full px-4 py-1.5 text-xs font-black transition"
          :class="filtroTipoActividad === flt.id ? 'bg-[#26287A] text-white shadow-sm ring-2 ring-indigo-200' : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'"
        >
          {{ flt.etiqueta }}
        </button>
      </div>
    </div>

    <div class="grid gap-7 xl:grid-cols-12">
      <!-- Columna Izquierda (4 cols): Tarjetas de Juegos Disponibles -->
      <aside class="space-y-3.5 xl:col-span-4">
        <div
          v-for="mod in juegosFiltrados"
          :key="mod.id"
          @click="emit('abrirModulo', mod)"
          class="cursor-pointer rounded-[2rem] border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
          :class="moduloActivo?.id === mod.id ? 'border-emerald-600 bg-gradient-to-br from-emerald-50/80 to-white ring-2 ring-emerald-200 shadow-md' : 'border-slate-200/90 bg-white shadow-sm'"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">D{{ mod.dia_organigrama }}</span>
              <span class="rounded-full bg-indigo-50 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">{{ mod.nombre_area }}</span>
            </div>

            <div class="flex items-center gap-1.5">
              <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-900">
                {{ bloquesJuegoVisibles(mod).length }} {{ bloquesJuegoVisibles(mod).length === 1 ? 'juego' : 'juegos' }}
              </span>
              <button
                v-if="esFormador"
                type="button"
                @click.stop="emit('eliminarModulo', mod.id)"
                title="Eliminar juego"
                class="flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          </div>

          <p class="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">Tema: {{ mod.tema }}</p>
          <h4 class="mt-0.5 text-sm font-black text-slate-900">{{ mod.titulo }}</h4>

          <div class="mt-3 flex flex-wrap gap-1.5">
            <span
              v-for="cat in categoriaJuegoDeModulo(mod)"
              :key="cat.id"
              class="rounded-full border px-2.5 py-0.5 text-[10px] font-black"
              :class="cat.clase"
            >
              {{ cat.etiqueta }}
            </span>
          </div>

          <button
            type="button"
            @click.stop="emit('abrirModulo', mod)"
            class="mt-4 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
            :class="moduloActivo?.id === mod.id ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-900 text-white hover:bg-[#26287A]'"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>{{ moduloActivo?.id === mod.id ? 'Jugando ahora' : 'Iniciar Actividad' }}</span>
          </button>
        </div>

        <div v-if="juegosFiltrados.length === 0" class="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          No hay actividades interactivas creadas para este filtro todavía.
        </div>
      </aside>

      <!-- Columna Derecha (8 cols): Arena Interactiva Exclusiva de Juegos -->
      <div class="xl:col-span-8">
        <div
          v-if="moduloActivo && bloquesJuegoVisibles(moduloActivo).length > 0"
          class="space-y-6 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8"
        >
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div class="flex items-center gap-3.5">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-black text-white shadow-md ring-4 ring-emerald-100">
                D{{ moduloActivo.dia_organigrama }}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[11px] font-black text-[#26287A]">{{ moduloActivo.nombre_area }}</span>
                  <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-black text-emerald-900">Tema: {{ moduloActivo.tema }}</span>
                </div>
                <h2 class="mt-1 text-lg font-black text-slate-900">{{ moduloActivo.titulo }}</h2>
              </div>
            </div>
          </div>

          <div class="space-y-6">
            <div
              v-for="(bloque, bIdx) in bloquesJuegoVisibles(moduloActivo)"
              :key="bloque.id"
              class="rounded-[2rem] border border-slate-200/90 bg-slate-50/70 p-6 shadow-sm"
            >
              <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">{{ bIdx + 1 }}</span>
                  <h4 class="text-sm font-black text-slate-900">{{ bloque.subtitulo }}</h4>
                </div>
                <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">{{ nombreCortoJuego(bloque.tipo) }}</span>
              </div>

              <MotorJuegosClasicos v-if="esJuegoMotorClasico(bloque.tipo)" :bloque="bloque" />
              <BloqueJuegoInteractivo
                v-else
                :bloque="bloque"
                :estado-ordenar="estadoJuegosOrdenar[bloque.id]"
                :estado-emparejar="estadoJuegosEmparejar[bloque.id]"
                :estado-reto="estadoJuegosReto[bloque.id]"
                :estado-cartas="estadoJuegosCartas[bloque.id]"
                @mover-paso="(idx, dir) => emit('moverPaso', bloque.id, idx, dir)"
                @verificar-orden="emit('verificarOrden', bloque)"
                @seleccionar-concepto="(idx) => emit('seleccionarConcepto', bloque.id, idx)"
                @seleccionar-definicion="(idxOrig) => emit('seleccionarDefinicion', bloque.id, idxOrig)"
                @responder-reto="(opIdx) => emit('responderReto', bloque.id, opIdx)"
                @voltear-carta="(cIdx) => emit('voltearCarta', bloque.id, cIdx)"
                @reiniciar-cartas="emit('reiniciarCartas', bloque)"
              />
            </div>
          </div>
        </div>

        <div v-else class="flex min-h-[340px] flex-col items-center justify-center rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-10 text-center">
          <div class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </div>
          <h4 class="mt-3 text-sm font-black text-slate-900">Selecciona una actividad interactiva</h4>
          <p class="mt-1 max-w-sm text-xs text-slate-500">Elige uno de los juegos publicados en la columna izquierda para comenzar a jugar directamente en tu navegador.</p>
        </div>
      </div>
    </div>
  </div>
</template>
