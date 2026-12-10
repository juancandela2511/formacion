<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/MotorJuegosClasicos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Enrutador arcade moderno con marco visual mejorado y división automática por
  niveles progresivos (bloques de 3 retos por nivel cuando hay mucho contenido)
  para las 7 plantillas clásicas: Mario, Pac-Man, Culebrita, Tetris, Sopa de
  Letras, Crucigrama y Ahorcado.

¿Con qué otros archivos se conecta?
  - Submódulos en: `./juegos_clasicos/`.
  - Utilizado por: `creador_ia/` y `BibliotecaContenidoAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { BloqueContenidoInteractivo, PreguntaJuegoClasico } from '../tipos/modelos'
import JuegoAhorcado from './juegos_clasicos/JuegoAhorcado.vue'
import JuegoCrucigrama from './juegos_clasicos/JuegoCrucigrama.vue'
import JuegoCulebritaSvg from './juegos_clasicos/JuegoCulebritaSvg.vue'
import JuegoMarioSvg from './juegos_clasicos/JuegoMarioSvg.vue'
import JuegoPacmanSvg from './juegos_clasicos/JuegoPacmanSvg.vue'
import JuegoSopaLetras from './juegos_clasicos/JuegoSopaLetras.vue'
import JuegoTetrisSvg from './juegos_clasicos/JuegoTetrisSvg.vue'

const props = defineProps<{
  bloque: BloqueContenidoInteractivo
  modoVistaPrevia?: boolean
}>()

const nivelActual = ref(0)

/** Normaliza las preguntas del juego y las agrupa en niveles de máximo 3 retos. */
const preguntasLista = computed<PreguntaJuegoClasico[]>(() => {
  if (Array.isArray(props.bloque.preguntas_juego) && props.bloque.preguntas_juego.length > 0) {
    return props.bloque.preguntas_juego
  }
  const ops =
    Array.isArray(props.bloque.opciones) && props.bloque.opciones.length >= 2
      ? props.bloque.opciones
      : ['Aplicar protocolo verificado', 'Omitir registro', 'Cerrar sin validar']
  return [
    {
      pregunta: props.bloque.contenido || props.bloque.subtitulo || 'Selecciona la respuesta correcta',
      opciones: ops.slice(0, 3),
      indice_correcto: Number(props.bloque.indice_correcto || 0),
      explicacion: props.bloque.explicacion || '',
    },
  ]
})

const nivelesPreguntas = computed<PreguntaJuegoClasico[][]>(() => {
  const todas = preguntasLista.value
  if (todas.length <= 3) return [todas]
  const grupos: PreguntaJuegoClasico[][] = []
  for (let i = 0; i < todas.length; i += 3) grupos.push(todas.slice(i, i + 3))
  return grupos
})

const preguntasNivelActivo = computed<PreguntaJuegoClasico[]>(
  () => nivelesPreguntas.value[nivelActual.value] || preguntasLista.value,
)

watch(() => props.bloque.id, () => { nivelActual.value = 0 })
</script>

<template>
  <div class="overflow-hidden rounded-3xl border border-indigo-500/30 bg-gradient-to-b from-slate-950 via-[#0f172a] to-slate-900 p-4 text-white shadow-xl">
    <!-- Cabecera HUD arcade con selector de niveles -->
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
      <div class="flex items-center gap-2">
        <span class="rounded-full bg-indigo-500/20 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-300">
          Modo Arcade · Nivel {{ nivelActual + 1 }} / {{ nivelesPreguntas.length }}
        </span>
        <span class="text-xs font-bold text-slate-300">{{ bloque.subtitulo || 'Práctica Interactiva' }}</span>
      </div>

      <div v-if="nivelesPreguntas.length > 1" class="flex flex-wrap gap-1.5">
        <button
          v-for="(_, idx) in nivelesPreguntas"
          :key="idx"
          type="button"
          @click="nivelActual = idx"
          class="rounded-full px-3 py-1 text-[11px] font-black transition"
          :class="nivelActual === idx ? 'bg-emerald-400 text-slate-950 shadow' : 'bg-white/10 text-slate-200 hover:bg-white/20'"
        >
          Nivel {{ idx + 1 }}
        </button>
      </div>
    </div>

    <!-- Juego activo del nivel seleccionado -->
    <div class="rounded-2xl bg-white/95 p-3 text-slate-900">
      <JuegoMarioSvg v-if="bloque.tipo === 'juego_mario'" :key="`m_${nivelActual}`" :preguntas="preguntasNivelActivo" />
      <JuegoPacmanSvg v-else-if="bloque.tipo === 'juego_pacman'" :key="`p_${nivelActual}`" :preguntas="preguntasNivelActivo" />
      <JuegoCulebritaSvg v-else-if="bloque.tipo === 'juego_culebrita'" :key="`c_${nivelActual}`" :preguntas="preguntasNivelActivo" />
      <JuegoTetrisSvg v-else-if="bloque.tipo === 'juego_tetris'" :key="`t_${nivelActual}`" :preguntas="preguntasNivelActivo" />
      <JuegoSopaLetras v-else-if="bloque.tipo === 'juego_sopa_letras'" :bloque="bloque" />
      <JuegoCrucigrama v-else-if="bloque.tipo === 'juego_crucigrama'" :bloque="bloque" />
      <JuegoAhorcado v-else-if="bloque.tipo === 'juego_ahorcado'" :bloque="bloque" />
    </div>
  </div>
</template>
