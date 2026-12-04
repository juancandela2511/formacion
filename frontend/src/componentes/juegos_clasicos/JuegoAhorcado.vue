<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoAhorcado.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Juego del Ahorcado en SVG vectorial con alfabeto español completo, pista de
  concepto operativo e intentos progresivos.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - ESTADO Y LÓGICA DEL AHORCADO]:
import { computed, reactive, watch } from 'vue'
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'

const props = defineProps<{ bloque: BloqueContenidoInteractivo }>()
const ALFABETO_ES = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('')

const ahorcado = reactive({
  palabra: 'PROTOCOLO',
  pista: '',
  usadas: [] as string[],
  errores: 0,
  maxErrores: 6,
})

function inicializar(): void {
  const pal = String(props.bloque.palabra_ahorcado || 'PROTOCOLO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ]/g, '')
  ahorcado.palabra = pal || 'PROTOCOLO'
  ahorcado.pista =
    props.bloque.pista_ahorcado || props.bloque.contenido || 'Descubre el término clave del módulo.'
  ahorcado.usadas = []
  ahorcado.errores = 0
}

const estado = computed<'jugando' | 'victoria' | 'gameover'>(() => {
  if (ahorcado.errores >= ahorcado.maxErrores) return 'gameover'
  return ahorcado.palabra.split('').every((ch) => ahorcado.usadas.includes(ch)) ? 'victoria' : 'jugando'
})

function elegirLetra(letra: string): void {
  if (estado.value !== 'jugando' || ahorcado.usadas.includes(letra)) return
  ahorcado.usadas.push(letra)
  if (!ahorcado.palabra.includes(letra)) ahorcado.errores += 1
}

watch(() => props.bloque, inicializar, { deep: true, immediate: true })
</script>

<!-- [BLOQUE 2 - HORCA SVG Y TECLADO]: -->
<template>
  <div class="grid gap-5 md:grid-cols-12">
    <div class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 md:col-span-4">
      <svg viewBox="0 0 180 180" class="h-44 w-44">
        <line x1="20" y1="165" x2="140" y2="165" stroke="#334155" stroke-width="5" stroke-linecap="round" />
        <line x1="50" y1="165" x2="50" y2="20" stroke="#334155" stroke-width="5" stroke-linecap="round" />
        <line x1="50" y1="20" x2="115" y2="20" stroke="#334155" stroke-width="5" stroke-linecap="round" />
        <line x1="115" y1="20" x2="115" y2="42" stroke="#64748b" stroke-width="3" />
        <circle v-if="ahorcado.errores >= 1" cx="115" cy="58" r="16" fill="none" stroke="#e11d48" stroke-width="4" />
        <line v-if="ahorcado.errores >= 2" x1="115" y1="74" x2="115" y2="116" stroke="#e11d48" stroke-width="4" />
        <line v-if="ahorcado.errores >= 3" x1="115" y1="86" x2="92" y2="104" stroke="#e11d48" stroke-width="4" />
        <line v-if="ahorcado.errores >= 4" x1="115" y1="86" x2="138" y2="104" stroke="#e11d48" stroke-width="4" />
        <line v-if="ahorcado.errores >= 5" x1="115" y1="116" x2="96" y2="144" stroke="#e11d48" stroke-width="4" />
        <line v-if="ahorcado.errores >= 6" x1="115" y1="116" x2="134" y2="144" stroke="#e11d48" stroke-width="4" />
      </svg>
      <p class="mt-2 text-xs font-black" :class="ahorcado.errores >= 4 ? 'text-rose-600' : 'text-slate-600'">
        Intentos restantes: {{ ahorcado.maxErrores - ahorcado.errores }} / {{ ahorcado.maxErrores }}
      </p>
    </div>

    <div class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:col-span-8">
      <div class="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
        <span class="font-black uppercase text-[#26287A]">Pista:</span>
        <p class="mt-0.5 font-semibold text-slate-800">{{ ahorcado.pista }}</p>
      </div>

      <div class="flex flex-wrap justify-center gap-2 py-2">
        <span
          v-for="(ch, idx) in ahorcado.palabra.split('')"
          :key="idx"
          class="flex h-11 w-9 items-center justify-center rounded-xl border-b-4 text-lg font-black"
          :class="ahorcado.usadas.includes(ch) || estado !== 'jugando' ? 'border-[#26287A] bg-indigo-50 text-[#26287A]' : 'border-slate-300 bg-slate-100 text-transparent'"
        >
          {{ ahorcado.usadas.includes(ch) || estado !== 'jugando' ? ch : '_' }}
        </span>
      </div>

      <div class="flex flex-wrap justify-center gap-1.5">
        <button
          v-for="letra in ALFABETO_ES"
          :key="letra"
          type="button"
          :disabled="ahorcado.usadas.includes(letra) || estado !== 'jugando'"
          @click="elegirLetra(letra)"
          class="flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-black transition disabled:opacity-40"
          :class="
            ahorcado.usadas.includes(letra)
              ? ahorcado.palabra.includes(letra)
                ? 'border-emerald-500 bg-emerald-500 text-white'
                : 'border-rose-300 bg-rose-100 text-rose-800'
              : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#26287A] hover:bg-indigo-50'
          "
        >
          {{ letra }}
        </button>
      </div>

      <div
        v-if="estado !== 'jugando'"
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs"
        :class="estado === 'victoria' ? 'border-emerald-400 bg-emerald-50 text-emerald-950' : 'border-rose-300 bg-rose-50 text-rose-950'"
      >
        <div>
          <p class="font-black">{{ estado === 'victoria' ? '¡Palabra descubierta!' : `La palabra era: ${ahorcado.palabra}` }}</p>
          <p v-if="bloque.explicacion" class="mt-0.5 opacity-90">{{ bloque.explicacion }}</p>
        </div>
        <button type="button" @click="inicializar" class="rounded-full bg-slate-900 px-4 py-1.5 font-black text-white">Reintentar</button>
      </div>
    </div>
  </div>
</template>
