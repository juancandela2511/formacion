<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/MuroPublicaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Componente heredado reemplazado por el panel de **Contenido Estructurado**
  en `BibliotecaContenidoAprendiz.vue` y el visor corporativo de confirmaciones
  en `ModuloVisualizacionPublicaciones.vue`. Se conserva reducido por
  retrocompatibilidad arquitectónica (< 60 líneas).
============================================================================= -->

<script setup lang="ts">
import type {
  AreaCapacitacion,
  ModuloContenidoBloques,
  PublicacionVideo,
} from '../tipos/modelos'

defineProps<{
  esEditor: boolean
  nombreUsuario: string
  rolUsuario: string
  areas?: AreaCapacitacion[]
  modulos?: ModuloContenidoBloques[]
  videos?: PublicacionVideo[]
}>()

defineEmits<{
  (evento: 'abrirMaterial', materialId: number): void
  (evento: 'abrirJuego', moduloId: number): void
  (evento: 'abrirVideo', videoId: number): void
}>()
</script>

<template>
  <section class="rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
    <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
      <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
        <path d="M12 2 2 7l10 5 10-5-10-5Z" />
        <path d="m2 17 10 5 10-5" />
        <path d="m2 12 10 5 10-5" />
      </svg>
    </div>
    <h3 class="mt-3 text-base font-black text-slate-900">Contenido Estructurado por Días</h3>
    <p class="mt-1 text-xs text-slate-500">
      Los materiales, cápsulas de video y juegos están organizados en la pestaña principal de Contenido Estructurado.
    </p>
  </section>
</template>
