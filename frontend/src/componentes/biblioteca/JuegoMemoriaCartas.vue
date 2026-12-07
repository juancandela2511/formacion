<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/JuegoMemoriaCartas.vue
---------------------------------------------------------------------------------
Tablero interactivo del bloque de juego Memoria de Cartas:
  - Barra de estado con contador de movimientos, parejas encontradas y reinicio
  - Cuadrícula de cartas volteables (anverso Concepto/Definición, reverso ONTIME)
  - Banner de victoria al emparejar todas las cartas
============================================================================= -->

<script setup lang="ts">
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'
import type { EstadoJuegoCartas } from './tiposBiblioteca'

defineProps<{
  bloque: BloqueContenidoInteractivo
  estado: EstadoJuegoCartas
}>()

const emit = defineEmits<{
  (e: 'voltear', indiceCarta: number): void
  (e: 'reiniciar'): void
}>()
</script>

<template>
  <div class="space-y-4">
    <!-- Barra de Estado -->
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
      <div class="flex items-center gap-4 text-xs font-bold text-slate-700">
        <div class="flex items-center gap-1.5">
          <svg class="h-4 w-4 text-[#26287A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="9" rx="1.5"/><rect x="14" y="14" width="7" height="9" rx="1.5"/></svg>
          <span>Movimientos: <strong class="text-slate-900">{{ estado.movimientos }}</strong></span>
        </div>
        <div class="flex items-center gap-1.5">
          <svg class="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <span>Parejas: <strong class="text-emerald-700">{{ estado.parejasEncontradas }}</strong> / {{ (bloque.pares || []).length }}</span>
        </div>
      </div>

      <button
        type="button"
        @click="emit('reiniciar')"
        class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        <span>Barajar y Reiniciar</span>
      </button>
    </div>

    <p class="text-xs font-semibold text-slate-500">
      Haz clic sobre dos cartas para voltearlas y encontrar la correspondencia entre Concepto y Definición / Acción:
    </p>

    <!-- Tablero de Cartas -->
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      <div
        v-for="(carta, cIdx) in estado.cartas"
        :key="carta.id"
        @click="emit('voltear', cIdx)"
        class="group relative flex min-h-[115px] cursor-pointer items-center justify-center rounded-2xl border-2 p-3 text-center transition-all duration-300 select-none shadow-sm"
        :class="
          carta.emparejada
            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 scale-95 shadow-none'
            : carta.volteada
              ? 'border-[#26287A] bg-white text-slate-900 shadow-md ring-2 ring-indigo-200'
              : 'border-slate-200 bg-gradient-to-br from-[#26287A] to-indigo-900 text-white hover:border-indigo-400 hover:shadow-md'
        "
      >
        <div v-if="carta.volteada || carta.emparejada" class="flex h-full w-full flex-col items-center justify-between gap-2">
          <span
            class="rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider"
            :class="
              carta.emparejada
                ? 'bg-emerald-200 text-emerald-900'
                : carta.tipo === 'concepto'
                  ? 'bg-indigo-100 text-[#26287A]'
                  : 'bg-amber-100 text-amber-900'
            "
          >
            {{ carta.tipo === 'concepto' ? 'Concepto' : 'Definición' }}
          </span>
          <p class="line-clamp-4 text-xs font-black leading-snug">{{ carta.texto }}</p>
          <span v-if="carta.emparejada" class="text-emerald-600">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
          </span>
          <span v-else class="h-4"></span>
        </div>

        <div v-else class="flex flex-col items-center justify-center gap-1.5 text-indigo-100 transition-transform group-hover:scale-105">
          <div class="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/20">
            <svg class="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="9" rx="1.5"/><rect x="14" y="14" width="7" height="9" rx="1.5"/></svg>
          </div>
          <span class="text-[10px] font-black uppercase tracking-wider text-indigo-200">ONTIME</span>
        </div>
      </div>
    </div>

    <!-- Banner de Victoria -->
    <div
      v-if="estado.completado"
      class="flex flex-col items-center justify-between gap-3 rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 shadow-md sm:flex-row"
    >
      <div class="flex items-center gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div>
          <h5 class="text-xs font-black text-emerald-950">¡MEMORIA COMPLETADA CON ÉXITO!</h5>
          <p class="text-[11px] font-semibold text-emerald-800">
            Lograste emparejar todos los conceptos en {{ estado.movimientos }} movimientos.
          </p>
        </div>
      </div>
      <button
        type="button"
        @click="emit('reiniciar')"
        class="rounded-full bg-emerald-600 px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
      >
        Jugar de Nuevo
      </button>
    </div>
  </div>
</template>
