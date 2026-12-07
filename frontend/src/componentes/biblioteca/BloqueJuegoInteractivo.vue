<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/BloqueJuegoInteractivo.vue
---------------------------------------------------------------------------------
Renderizador de bloques de juegos interactivos no clásicos dentro de la arena:
  - juego_ordenar (reordenamiento de pasos y validación)
  - juego_emparejar (selección concepto ↔ definición)
  - juego_reto (escenario, opciones A..D y explicación)
  - juego_cartas (delegado a JuegoMemoriaCartas.vue)
============================================================================= -->

<script setup lang="ts">
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'
import JuegoMemoriaCartas from './JuegoMemoriaCartas.vue'
import type {
  EstadoJuegoCartas,
  EstadoJuegoEmparejar,
  EstadoJuegoOrdenar,
  EstadoJuegoReto,
} from './tiposBiblioteca'

defineProps<{
  bloque: BloqueContenidoInteractivo
  estadoOrdenar?: EstadoJuegoOrdenar
  estadoEmparejar?: EstadoJuegoEmparejar
  estadoReto?: EstadoJuegoReto
  estadoCartas?: EstadoJuegoCartas
}>()

const emit = defineEmits<{
  (e: 'moverPaso', idx: number, dir: -1 | 1): void
  (e: 'verificarOrden'): void
  (e: 'seleccionarConcepto', idx: number): void
  (e: 'seleccionarDefinicion', indiceOriginal: number): void
  (e: 'responderReto', opcionIdx: number): void
  (e: 'voltearCarta', indiceCarta: number): void
  (e: 'reiniciarCartas'): void
}>()
</script>

<template>
  <!-- Escenario del reto / simulador de decisiones -->
  <p
    v-if="bloque.tipo === 'juego_reto' && bloque.contenido"
    class="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs font-semibold leading-relaxed text-slate-800"
  >
    {{ bloque.contenido }}
  </p>

  <!-- 1. Ordenar Pasos -->
  <div v-if="bloque.tipo === 'juego_ordenar' && estadoOrdenar" class="space-y-3">
    <div class="space-y-2">
      <div
        v-for="(paso, pIdx) in estadoOrdenar.pasos"
        :key="pIdx"
        class="flex items-center justify-between gap-3 rounded-full border bg-white px-4 py-2.5 text-xs font-semibold shadow-sm transition"
        :class="
          estadoOrdenar.verificado
            ? paso === bloque.pasos_orden_correcto?.[pIdx]
              ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
              : 'border-rose-400 bg-rose-50 text-rose-950'
            : 'border-slate-200 text-slate-800'
        "
      >
        <div class="flex items-center gap-2.5">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">
            {{ pIdx + 1 }}
          </span>
          <span>{{ paso }}</span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            :disabled="pIdx === 0"
            @click="emit('moverPaso', pIdx, -1)"
            title="Subir paso"
            class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 disabled:opacity-30"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
          </button>
          <button
            type="button"
            :disabled="pIdx === estadoOrdenar.pasos.length - 1"
            @click="emit('moverPaso', pIdx, 1)"
            title="Bajar paso"
            class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 disabled:opacity-30"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
          </button>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
      <button
        type="button"
        @click="emit('verificarOrden')"
        class="inline-flex items-center gap-1.5 rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
        <span>Comprobar Orden</span>
      </button>

      <span
        v-if="estadoOrdenar.verificado"
        class="rounded-full px-4 py-1 text-xs font-black"
        :class="estadoOrdenar.esCorrecto ? 'bg-emerald-500 text-white' : 'bg-rose-100 text-rose-800'"
      >
        {{ estadoOrdenar.esCorrecto ? 'Orden Correcto Completado' : 'Algunos pasos no están en la posición correcta, intenta de nuevo' }}
      </span>
    </div>
  </div>

  <!-- 2. Emparejar Conceptos -->
  <div v-else-if="bloque.tipo === 'juego_emparejar' && estadoEmparejar" class="space-y-3">
    <p class="text-xs font-semibold text-slate-500">
      Selecciona primero un concepto a la izquierda y luego su pareja correcta a la derecha:
    </p>

    <div class="grid gap-3 md:grid-cols-2">
      <div class="space-y-2">
        <button
          v-for="(par, cIdx) in bloque.pares"
          :key="cIdx"
          type="button"
          @click="emit('seleccionarConcepto', cIdx)"
          class="flex w-full items-center justify-between rounded-full border px-4 py-2.5 text-left text-xs font-extrabold transition"
          :class="
            estadoEmparejar.emparejados.includes(cIdx)
              ? 'border-emerald-400 bg-emerald-500 text-white'
              : estadoEmparejar.conceptoElegido === cIdx
                ? 'border-[#26287A] bg-[#26287A] text-white ring-4 ring-indigo-100'
                : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
          "
        >
          <span>{{ par.concepto }}</span>
          <svg v-if="estadoEmparejar.emparejados.includes(cIdx)" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
        </button>
      </div>

      <div class="space-y-2">
        <button
          v-for="(def, dIdx) in estadoEmparejar.definicionesDesordenadas"
          :key="dIdx"
          type="button"
          @click="emit('seleccionarDefinicion', def.indiceOriginal)"
          class="flex w-full items-center justify-between rounded-full border px-4 py-2.5 text-left text-xs font-semibold transition"
          :class="
            estadoEmparejar.emparejados.includes(def.indiceOriginal)
              ? 'border-emerald-400 bg-emerald-100 text-emerald-950 font-extrabold'
              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
          "
        >
          <span>{{ def.texto }}</span>
        </button>
      </div>
    </div>

    <p v-if="estadoEmparejar.errorTemporal" class="rounded-full bg-rose-50 px-4 py-1.5 text-xs font-extrabold text-rose-700">
      Esa pareja no coincide, intenta con otra opción.
    </p>
    <p
      v-if="bloque.pares && estadoEmparejar.emparejados.length === bloque.pares.length"
      class="rounded-full bg-emerald-500 px-4 py-1.5 text-center text-xs font-black text-white"
    >
      Juego Completado: Todas las parejas fueron relacionadas correctamente
    </p>
  </div>

  <!-- 3. Reto Rápido -->
  <div v-else-if="bloque.tipo === 'juego_reto' && estadoReto" class="space-y-2.5">
    <button
      v-for="(op, opIdx) in bloque.opciones"
      :key="opIdx"
      type="button"
      @click="emit('responderReto', opIdx)"
      class="flex w-full items-center gap-3 rounded-full border px-4 py-2.5 text-left text-xs font-bold transition"
      :class="
        estadoReto.respondido
          ? opIdx === bloque.indice_correcto
            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
            : estadoReto.opcionElegida === opIdx
              ? 'border-rose-400 bg-rose-50 text-rose-900'
              : 'border-slate-200 bg-white text-slate-500'
          : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
      "
    >
      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-black text-[#26287A]">
        {{ ['A', 'B', 'C', 'D'][opIdx] }}
      </span>
      <span>{{ op }}</span>
    </button>

    <p
      v-if="estadoReto.respondido && bloque.explicacion"
      class="rounded-2xl border border-indigo-200 bg-white p-3.5 text-xs font-semibold text-slate-700"
    >
      {{ bloque.explicacion }}
    </p>
  </div>

  <!-- 4. Memoria de Cartas -->
  <JuegoMemoriaCartas
    v-else-if="bloque.tipo === 'juego_cartas' && estadoCartas"
    :bloque="bloque"
    :estado="estadoCartas"
    @voltear="emit('voltearCarta', $event)"
    @reiniciar="emit('reiniciarCartas')"
  />
</template>
