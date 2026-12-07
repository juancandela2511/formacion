<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/EditorBloqueJuegos.vue
---------------------------------------------------------------------------------
Subcomponente del Constructor de Bloques encargado de los editores de bloques
de tipo juego:
  - juego_ordenar (lista de pasos ordenados)
  - juego_emparejar (parejas concepto-definición)
  - juego_reto (escenario, opciones A..D y retroalimentación)
  - juego_cartas (parejas de memoria)
  - juego_culebrita (pregunta, opciones numeradas y explicación)
============================================================================= -->

<script setup lang="ts">
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'

defineProps<{
  bloque: BloqueContenidoInteractivo
}>()
</script>

<template>
  <!-- Editor Bloque Juego: Ordenar Pasos -->
  <div v-if="bloque.tipo === 'juego_ordenar'" class="space-y-2">
    <p class="text-[11px] font-bold text-slate-500">
      Define los pasos en el orden correcto (al Aprendiz le aparecerán desordenados para que juegue a ordenarlos):
    </p>
    <div
      v-for="(_, pIdx) in bloque.pasos_orden_correcto"
      :key="pIdx"
      class="flex items-center gap-2"
    >
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">
        {{ pIdx + 1 }}
      </span>
      <input
        v-model="bloque.pasos_orden_correcto![pIdx]"
        type="text"
        class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
      />
      <button
        v-if="bloque.pasos_orden_correcto!.length > 2"
        type="button"
        @click="bloque.pasos_orden_correcto!.splice(pIdx, 1)"
        class="flex h-6 w-6 items-center justify-center rounded-full bg-rose-50 text-rose-600"
      >
        ✕
      </button>
    </div>
    <button
      type="button"
      @click="bloque.pasos_orden_correcto!.push(`Paso ${bloque.pasos_orden_correcto!.length + 1}`)"
      class="rounded-full border border-indigo-200 bg-white px-3.5 py-1 text-xs font-extrabold text-[#26287A]"
    >
      + Agregar paso
    </button>
  </div>

  <!-- Editor Bloque Juego: Emparejar Conceptos -->
  <div v-else-if="bloque.tipo === 'juego_emparejar'" class="space-y-2">
    <p class="text-[11px] font-bold text-slate-500">
      Define las parejas Concepto ↔ Acción correcta para el juego de relacionar:
    </p>
    <div
      v-for="(par, parIdx) in bloque.pares"
      :key="parIdx"
      class="grid gap-2 sm:grid-cols-12"
    >
      <input
        v-model="par.concepto"
        type="text"
        placeholder="Concepto / Aplicativo..."
        class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold sm:col-span-5"
      />
      <input
        v-model="par.definicion"
        type="text"
        placeholder="Acción o definición correspondiente..."
        class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs sm:col-span-6"
      />
      <button
        v-if="bloque.pares!.length > 2"
        type="button"
        @click="bloque.pares!.splice(parIdx, 1)"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 sm:col-span-1"
      >
        ✕
      </button>
    </div>
    <button
      type="button"
      @click="bloque.pares!.push({ concepto: '', definicion: '' })"
      class="rounded-full border border-emerald-200 bg-white px-3.5 py-1 text-xs font-extrabold text-emerald-800"
    >
      + Agregar pareja
    </button>
  </div>

  <!-- Editor Bloque Juego: Reto Rápido -->
  <div v-else-if="bloque.tipo === 'juego_reto'" class="space-y-2">
    <textarea
      v-model="bloque.contenido"
      rows="2"
      placeholder="Escenario o caso que enfrenta el aprendiz (opcional)..."
      class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
    ></textarea>
    <div
      v-for="(_, opIdx) in bloque.opciones"
      :key="opIdx"
      class="flex items-center gap-2"
    >
      <button
        type="button"
        @click="bloque.indice_correcto = opIdx"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black"
        :class="bloque.indice_correcto === opIdx ? 'border-emerald-600 bg-emerald-500 text-white' : 'border-slate-300 bg-white text-slate-600'"
        title="Marcar como respuesta correcta"
      >
        {{ ['A', 'B', 'C', 'D'][opIdx] }}
      </button>
      <input
        v-model="bloque.opciones![opIdx]"
        type="text"
        class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
      />
    </div>
    <input
      v-model="bloque.explicacion"
      type="text"
      placeholder="Retroalimentación cuando el aprendiz responda..."
      class="w-full rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
    />
  </div>

  <!-- Editor Bloque Juego: Memoria de Cartas -->
  <div v-else-if="bloque.tipo === 'juego_cartas'" class="space-y-2.5">
    <p class="text-[11px] font-bold text-slate-500">
      Define las parejas para el juego de memoria (Concepto ↔ Definición / Acción). Al jugar se mezclarán boca abajo:
    </p>
    <div
      v-for="(par, parIdx) in bloque.pares"
      :key="parIdx"
      class="grid gap-2 sm:grid-cols-12"
    >
      <input
        v-model="par.concepto"
        type="text"
        placeholder="Concepto o término (Carta A)..."
        class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold sm:col-span-5"
      />
      <input
        v-model="par.definicion"
        type="text"
        placeholder="Definición o acción (Carta B)..."
        class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs sm:col-span-6"
      />
      <button
        v-if="bloque.pares!.length > 2"
        type="button"
        @click="bloque.pares!.splice(parIdx, 1)"
        class="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 sm:col-span-1"
      >
        ✕
      </button>
    </div>
    <button
      type="button"
      @click="bloque.pares!.push({ concepto: '', definicion: '' })"
      class="rounded-full border border-teal-300 bg-white px-3.5 py-1 text-xs font-extrabold text-teal-800"
    >
      + Agregar pareja de cartas
    </button>
  </div>

  <!-- Editor Bloque Juego: Culebrita Operativa -->
  <div v-else-if="bloque.tipo === 'juego_culebrita'" class="space-y-2.5">
    <p class="text-[11px] font-bold text-slate-500">
      Define la pregunta u objetivo y las 3 opciones de respuesta en el tablero:
    </p>
    <textarea
      v-model="bloque.contenido"
      rows="2"
      placeholder="Pregunta o reto operativo (ej: ¿Qué documento acredita la entrega conforme?)..."
      class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
    ></textarea>
    <div
      v-for="(_, opIdx) in bloque.opciones"
      :key="opIdx"
      class="flex items-center gap-2"
    >
      <button
        type="button"
        @click="bloque.indice_correcto = opIdx"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black"
        :class="bloque.indice_correcto === opIdx ? 'border-emerald-600 bg-emerald-500 text-white' : 'border-slate-300 bg-white text-slate-600'"
        title="Marcar como respuesta correcta"
      >
        {{ opIdx + 1 }}
      </button>
      <input
        v-model="bloque.opciones![opIdx]"
        type="text"
        placeholder="Opción de respuesta..."
        class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
      />
    </div>
    <input
      v-model="bloque.explicacion"
      type="text"
      placeholder="Explicación al capturar la respuesta correcta..."
      class="w-full rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
    />
  </div>
</template>
