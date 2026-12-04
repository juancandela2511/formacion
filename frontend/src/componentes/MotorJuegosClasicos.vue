<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/MotorJuegosClasicos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Enrutador ligero que delega la ejecución en el navegador (SVG/HTML5 sin carga
  sobre el servidor) de las 7 plantillas clásicas de juegos educativos:
  Mario, Pac-Man, Culebrita, Tetris, Sopa de Letras, Crucigrama y Ahorcado.

¿Con qué otros archivos se conecta?
  - Submódulos en: `./juegos_clasicos/`.
  - Utilizado por: `creador_ia/` y `BibliotecaContenidoAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed } from 'vue'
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

// [BLOQUE 2 - NORMALIZACIÓN DE PREGUNTAS ARCADE]:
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
</script>

<!-- [BLOQUE 3 - DESPACHO POR TIPO DE JUEGO]: -->
<template>
  <JuegoMarioSvg v-if="bloque.tipo === 'juego_mario'" :preguntas="preguntasLista" />
  <JuegoPacmanSvg v-else-if="bloque.tipo === 'juego_pacman'" :preguntas="preguntasLista" />
  <JuegoCulebritaSvg v-else-if="bloque.tipo === 'juego_culebrita'" :preguntas="preguntasLista" />
  <JuegoTetrisSvg v-else-if="bloque.tipo === 'juego_tetris'" :preguntas="preguntasLista" />
  <JuegoSopaLetras v-else-if="bloque.tipo === 'juego_sopa_letras'" :bloque="bloque" />
  <JuegoCrucigrama v-else-if="bloque.tipo === 'juego_crucigrama'" :bloque="bloque" />
  <JuegoAhorcado v-else-if="bloque.tipo === 'juego_ahorcado'" :bloque="bloque" />
</template>
