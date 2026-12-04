<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/juegos_clasicos/JuegoSopaLetras.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Genera y ejecuta una Sopa de Letras interactiva 10x10 a partir de las
  palabras clave del bloque de formación (`palabras_sopa`).

¿Con qué otros archivos se conecta?
  - Consumido por: `../MotorJuegosClasicos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - ESTADO Y GENERADOR DE TABLERO 10x10]:
import { reactive, watch } from 'vue'
import type { BloqueContenidoInteractivo } from '../../tipos/modelos'

const props = defineProps<{ bloque: BloqueContenidoInteractivo }>()

const sopa = reactive({
  matriz: [] as string[][],
  palabras: [] as string[],
  encontradas: [] as string[],
  celdasEncontradas: {} as Record<string, boolean>,
  seleccionInicio: null as { r: number; c: number } | null,
  feedback: '',
})

function inicializar(): void {
  const fuente = props.bloque.palabras_sopa?.length
    ? props.bloque.palabras_sopa
    : ['PROTOCOLO', 'CLIENTE', 'GESTION', 'CONTROL', 'SERVICIO']
  const palabrasLimpias = fuente
    .map((w) =>
      String(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-ZÑ]/g, ''),
    )
    .filter((w) => w.length >= 3 && w.length <= 10)
    .slice(0, 6)

  const n = 10
  const grid: string[][] = Array.from({ length: n }, () => Array(n).fill(''))
  const colocadas: string[] = []

  palabrasLimpias.forEach((pal, idx) => {
    const vert = idx % 2 === 1
    for (let intento = 0; intento < 40; intento++) {
      const r = vert ? Math.floor(Math.random() * (n - pal.length + 1)) : (idx * 2 + intento) % n
      const c = vert ? (idx * 2 + intento) % n : Math.floor(Math.random() * (n - pal.length + 1))
      let cabe = true
      for (let k = 0; k < pal.length; k++) {
        const rr = vert ? r + k : r
        const cc = vert ? c : c + k
        if (grid[rr][cc] && grid[rr][cc] !== pal[k]) { cabe = false; break }
      }
      if (cabe) {
        for (let k = 0; k < pal.length; k++) grid[vert ? r + k : r][vert ? c : c + k] = pal[k]
        colocadas.push(pal)
        break
      }
    }
  })

  const letras = 'ABCDEFGHILMNOPRSTUVZ'
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!grid[r][c]) grid[r][c] = letras[Math.floor(Math.random() * letras.length)]
    }
  }

  sopa.matriz = grid
  sopa.palabras = colocadas
  sopa.encontradas = []
  sopa.celdasEncontradas = {}
  sopa.seleccionInicio = null
  sopa.feedback = 'Haz clic en la primera letra y luego en la última letra de cada palabra.'
}

// [BLOQUE 2 - VALIDACIÓN DE TRAZO HORIZONTAL/VERTICAL]:
function pulsarCelda(r: number, c: number): void {
  if (!sopa.seleccionInicio) { sopa.seleccionInicio = { r, c }; return }
  const inicio = sopa.seleccionInicio
  sopa.seleccionInicio = null
  if (inicio.r !== r && inicio.c !== c) {
    sopa.feedback = 'Selecciona en línea recta horizontal o vertical.'
    return
  }

  const dr = Math.sign(r - inicio.r)
  const dc = Math.sign(c - inicio.c)
  const celdas: Array<{ r: number; c: number }> = []
  let cr = inicio.r
  let cc = inicio.c
  while (true) {
    celdas.push({ r: cr, c: cc })
    if (cr === r && cc === c) break
    cr += dr
    cc += dc
  }

  const formada = celdas.map((p) => sopa.matriz[p.r][p.c]).join('')
  const invertida = formada.split('').reverse().join('')
  const match = sopa.palabras.find(
    (w) => (w === formada || w === invertida) && !sopa.encontradas.includes(w),
  )

  if (match) {
    sopa.encontradas.push(match)
    celdas.forEach((cel) => (sopa.celdasEncontradas[`${cel.r}_${cel.c}`] = true))
    sopa.feedback =
      sopa.encontradas.length === sopa.palabras.length
        ? '¡Excelente! Encontraste todas las palabras clave.'
        : `¡Encontraste «${match}»! Faltan ${sopa.palabras.length - sopa.encontradas.length}.`
  } else {
    sopa.feedback = `«${formada}» no coincide con ninguna palabra pendiente.`
  }
}

watch(() => props.bloque, inicializar, { deep: true, immediate: true })
</script>

<!-- [BLOQUE 3 - CUADRÍCULA Y LISTA DE PALABRAS]: -->
<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
      <span class="font-black text-[#26287A]">Encontradas: {{ sopa.encontradas.length }} / {{ sopa.palabras.length }}</span>
      <button type="button" @click="inicializar" class="rounded-full border border-indigo-300 bg-white px-4 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50">
        Mezclar de nuevo
      </button>
    </div>

    <div class="grid gap-5 lg:grid-cols-12">
      <div class="mx-auto grid w-full max-w-[380px] grid-cols-10 gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:col-span-7">
        <template v-for="(fila, r) in sopa.matriz" :key="r">
          <button
            v-for="(letra, c) in fila"
            :key="`${r}-${c}`"
            type="button"
            @click="pulsarCelda(r, c)"
            class="flex aspect-square items-center justify-center rounded-lg text-xs font-black transition select-none"
            :class="
              sopa.celdasEncontradas[`${r}_${c}`]
                ? 'bg-emerald-500 text-white shadow-xs'
                : sopa.seleccionInicio?.r === r && sopa.seleccionInicio?.c === c
                  ? 'bg-[#26287A] text-white ring-2 ring-indigo-300'
                  : 'bg-slate-100 text-slate-800 hover:bg-indigo-100'
            "
          >
            {{ letra }}
          </button>
        </template>
      </div>

      <div class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs lg:col-span-5">
        <h5 class="font-black uppercase tracking-wider text-slate-500">Palabras por encontrar</h5>
        <div class="flex flex-wrap gap-2">
          <span
            v-for="pal in sopa.palabras"
            :key="pal"
            class="rounded-full px-3 py-1 font-black"
            :class="sopa.encontradas.includes(pal) ? 'bg-emerald-100 text-emerald-900 line-through' : 'bg-indigo-50 text-[#26287A]'"
          >
            {{ pal }}
          </span>
        </div>
        <p class="rounded-xl bg-slate-50 p-3 font-semibold text-slate-600">{{ sopa.feedback }}</p>
      </div>
    </div>
  </div>
</template>
