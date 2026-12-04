<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoCrucigrama.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Crucigrama interactivo por pistas operativas con validación por palabra y
  revelado asistido de letras.

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - ESTADO Y VALIDACIÓN]:
import { reactive, watch } from 'vue'
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'

const props = defineProps<{ bloque: BloqueContenidoInteractivo }>()

const crucigrama = reactive({
  items: [] as Array<{ numero: number; palabra: string; pista: string; entrada: string[]; resuelta: boolean }>,
  feedback: '',
})

function inicializar(): void {
  const fuente = props.bloque.pistas_crucigrama?.length
    ? props.bloque.pistas_crucigrama
    : [
        { palabra: 'PROTOCOLO', pista: 'Secuencia oficial para atender un procedimiento.' },
        { palabra: 'CLIENTE', pista: 'Destinatario final de nuestra gestión operativa.' },
        { palabra: 'REGISTRO', pista: 'Evidencia documentada que garantiza trazabilidad.' },
      ]

  crucigrama.items = fuente.slice(0, 5).map((item, idx) => {
    const pal = String(item.palabra)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-ZÑ]/g, '')
    return {
      numero: idx + 1,
      palabra: pal,
      pista: item.pista,
      entrada: Array(pal.length).fill(''),
      resuelta: false,
    }
  })
  crucigrama.feedback = 'Completa cada fila según su pista y pulsa Comprobar Crucigrama.'
}

function comprobar(): void {
  let aciertos = 0
  for (const item of crucigrama.items) {
    item.resuelta = item.entrada.join('').toUpperCase() === item.palabra
    if (item.resuelta) aciertos += 1
  }
  crucigrama.feedback =
    aciertos === crucigrama.items.length
      ? '¡Crucigrama completado al 100%!'
      : `Llevas ${aciertos} de ${crucigrama.items.length} palabras correctas.`
}

function revelarPista(idx: number): void {
  const item = crucigrama.items[idx]
  if (!item) return
  const pos = item.entrada.findIndex((ch, i) => ch.toUpperCase() !== item.palabra[i])
  if (pos >= 0) item.entrada[pos] = item.palabra[pos]
}

watch(() => props.bloque, inicializar, { deep: true, immediate: true })
</script>

<!-- [BLOQUE 2 - CASILLAS DE PALABRAS]: -->
<template>
  <div class="space-y-4">
    <div class="space-y-3">
      <div
        v-for="(item, idx) in crucigrama.items"
        :key="item.numero"
        class="rounded-2xl border p-4 text-xs transition"
        :class="item.resuelta ? 'border-emerald-400 bg-emerald-50/70' : 'border-slate-200 bg-white'"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-black text-slate-900">
            <span class="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#26287A] text-[11px] text-white">{{ item.numero }}</span>
            {{ item.pista }} ({{ item.palabra.length }} letras)
          </p>
          <button
            v-if="!item.resuelta"
            type="button"
            @click="revelarPista(idx)"
            class="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
          >
            Pista (+1 letra)
          </button>
        </div>

        <div class="mt-3 flex flex-wrap gap-1.5">
          <input
            v-for="(_, lIdx) in item.entrada"
            :key="lIdx"
            v-model="item.entrada[lIdx]"
            type="text"
            maxlength="1"
            class="h-10 w-9 rounded-xl border-2 text-center text-sm font-black uppercase focus:border-[#26287A] focus:outline-none"
            :class="item.resuelta ? 'border-emerald-500 bg-emerald-100 text-emerald-950' : 'border-slate-300 bg-slate-50 text-slate-900'"
          />
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <button type="button" @click="comprobar" class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-sm hover:bg-[#1c2066]">
        Comprobar Crucigrama
      </button>
      <p class="text-xs font-bold text-slate-700">{{ crucigrama.feedback }}</p>
    </div>
  </div>
</template>
