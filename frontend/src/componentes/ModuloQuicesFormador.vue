<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloQuicesFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña dedicada exclusivamente al **Plan de Formación y Acción** editable
  (segmentado por días + etapa Después). Los quices interactivos viven en la
  sección de Crear Contenido / Evaluaciones (`BibliotecaContenidoAprendiz.vue`).
============================================================================= -->

<script setup lang="ts">
import SelectorMatrizEvaluaciones from './quices/SelectorMatrizEvaluaciones.vue'

defineProps<{ preguntasPorQuizDiario?: number }>()
defineEmits<{ (evento: 'actualizarCantidad', cantidad: number): void }>()
</script>

<template>
  <div class="space-y-6">
    <SelectorMatrizEvaluaciones />
  </div>
</template>
