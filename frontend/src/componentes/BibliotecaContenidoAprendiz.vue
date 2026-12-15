<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/BibliotecaContenidoAprendiz.vue
---------------------------------------------------------------------------------
Módulo de Contenido (Links en Tarjetas) y Evaluaciones para el Formador.
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import type { AreaCapacitacion } from '../tipos/modelos'
import SeccionEnlacesContenido from './biblioteca/SeccionEnlacesContenido.vue'
import { useDatosBiblioteca } from './biblioteca/useDatosBiblioteca'
import GestorQuicesPublicadosFormador from './quices/GestorQuicesPublicadosFormador.vue'
import SimuladorQuicesEvaluaciones from './quices/SimuladorQuicesEvaluaciones.vue'

const propiedades = defineProps<{
  areasPrecargadas?: AreaCapacitacion[]
}>()

const { usuarioActual } = usarSesionUsuario()
const nombreCreador = computed(
  () => usuarioActual.value?.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Formador',
)

const pestana = ref<'contenido' | 'evaluaciones'>('contenido')
const datos = useDatosBiblioteca(() => propiedades.areasPrecargadas)

onMounted(() => {
  datos.cargarDatosEvaluaciones()
})
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-center gap-2 rounded-[2rem] border border-slate-200/90 bg-white px-5 py-3.5 shadow-sm">
      <button
        type="button"
        @click="pestana = 'contenido'"
        class="rounded-full px-5 py-2 text-xs font-black transition"
        :class="
          pestana === 'contenido'
            ? 'bg-[#26287A] text-white shadow-sm'
            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
        "
      >
        Contenido (Links)
      </button>
      <button
        type="button"
        @click="pestana = 'evaluaciones'"
        class="rounded-full px-5 py-2 text-xs font-black transition"
        :class="
          pestana === 'evaluaciones'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
        "
      >
        Evaluaciones y Quices
      </button>
    </div>

    <SeccionEnlacesContenido
      v-if="pestana === 'contenido'"
      :es-formador="true"
      :nombre-creador="nombreCreador"
    />

    <div v-else class="space-y-6">
      <GestorQuicesPublicadosFormador
        :todos-materiales-tarjetas="datos.todosMaterialesTarjetas.value"
        :nombre-creador="nombreCreador"
      />
      <SimuladorQuicesEvaluaciones
        :preguntas-por-quiz-diario="datos.configEvaluaciones.value.preguntas_por_quiz_diario"
      />
    </div>
  </section>
</template>
