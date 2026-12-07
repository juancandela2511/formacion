<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaAprendiz.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel principal para **Practicantes (`aprendiz`)** y **Colaboradores (`colaborador`)**:
  - Biblioteca estructurada por días (`D1..D12`), material, videos y juegos.
  - Quices Diarios y Evaluación Final Oficial con proctoring y control de foco.
  - Mi Progreso y Afinidad + Chat IA con Simon.

¿Con qué otros archivos se conecta?
  - Usa la lógica de navegación y evaluaciones desde: `./aprendiz/usar_vista_aprendiz.ts`.
  - Renderiza `SeccionQuizDiario.vue`, `SeccionEvaluacionFinal.vue`,
    `BibliotecaContenidoAprendiz.vue`, `TarjetaAfinidad.vue` y `ModuloChatTutorIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y COMPOSABLE]:
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import SeccionEvaluacionFinal from './aprendiz/SeccionEvaluacionFinal.vue'
import SeccionQuizDiario from './aprendiz/SeccionQuizDiario.vue'
import { usarVistaAprendiz } from './aprendiz/usar_vista_aprendiz'

const {
  seccionFormadorActiva,
  pestanaAprendiz,
  diaOrganigramaElegido,
  cantidadElegida,
  modoEvaluacionFinal,
  evaluacionesDiariasActivas,
  diasHabilitadosFormador,
  preguntasQuiz,
  indicePreguntaActual,
  generandoQuiz,
  enviandoRespuesta,
  reporteMiAvance,
  mensajeError,
  mensajeAscensoColaborador,
  mensajeReinicioPorFoco,
  cuestionarioBloqueadoPorCamara,
  personasFrenteAPantalla,
  motivoBloqueoCamara,
  tieneQuizActivoSinTerminar,
  precisionGlobalPorcentaje,
  seccionBibliotecaActiva,
  tabsNavegacion,
  cambiarPestanaAprendiz,
  iniciarQuiz,
  manejarCambioBloqueoCamara,
  registrarRespuestaAprendiz,
} = usarVistaAprendiz()
</script>

<!-- [BLOQUE 2 - INTERFAZ DEL PRACTICANTE]: -->
<template>
  <main class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <div
      v-if="mensajeReinicioPorFoco"
      class="flex flex-wrap items-center justify-between gap-3 rounded-[1.75rem] border-2 border-rose-400 bg-rose-50 px-5 py-3.5 text-xs font-extrabold text-rose-900 shadow-sm"
    >
      <span>{{ mensajeReinicioPorFoco }}</span>
      <button type="button" @click="mensajeReinicioPorFoco = ''" class="rounded-full bg-rose-200 px-3 py-1 text-[11px] font-black text-rose-950">
        Entendido
      </button>
    </div>

    <ModuloChatTutorIa v-if="seccionFormadorActiva === 'chat_ia' && !tieneQuizActivoSinTerminar" />

    <template v-else>
      <nav v-if="!tieneQuizActivoSinTerminar" class="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] border border-slate-200/90 bg-white p-3 shadow-sm">
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="tab in tabsNavegacion"
            :key="tab.id"
            type="button"
            @click="cambiarPestanaAprendiz(tab.id)"
            class="rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="pestanaAprendiz === tab.id ? 'bg-[#26287A] text-white shadow-md ring-2 ring-indigo-200' : 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'"
          >
            {{ tab.etiqueta }}
          </button>
        </div>

        <span v-if="precisionGlobalPorcentaje !== null" class="rounded-full bg-indigo-50 px-4 py-1.5 text-xs font-black text-[#26287A]">
          Precisión actual: {{ precisionGlobalPorcentaje }}%
        </span>
      </nav>

      <BibliotecaContenidoAprendiz
        v-if="(pestanaAprendiz === 'publicaciones' || pestanaAprendiz === 'contenido' || pestanaAprendiz === 'videos' || pestanaAprendiz === 'juegos') && !tieneQuizActivoSinTerminar"
        :seccion-inicial="seccionBibliotecaActiva"
        :ocultar-pestanas-internas="true"
        @ir-a-quices-diarios="cambiarPestanaAprendiz('quices_diarios')"
        @ir-a-evaluacion-final="cambiarPestanaAprendiz('evaluacion_final')"
      />

      <SeccionQuizDiario
        v-else-if="(pestanaAprendiz === 'quices_diarios' && !tieneQuizActivoSinTerminar) || (tieneQuizActivoSinTerminar && !modoEvaluacionFinal)"
        :dia-elegido="diaOrganigramaElegido"
        :cantidad-preguntas="cantidadElegida"
        :evaluaciones-diarias-activas="evaluacionesDiariasActivas"
        :dias-habilitados="diasHabilitadosFormador"
        :generando-quiz="generandoQuiz"
        :tiene-quiz-activo="tieneQuizActivoSinTerminar"
        :reporte-avance="reporteMiAvance"
        :mensaje-error="mensajeError"
        :preguntas-quiz="preguntasQuiz"
        :indice-actual="indicePreguntaActual"
        :enviando-respuesta="enviandoRespuesta"
        :bloqueado-por-camara="cuestionarioBloqueadoPorCamara"
        :personas-detectadas="personasFrenteAPantalla"
        :motivo-bloqueo-camara="motivoBloqueoCamara"
        :modo-evaluacion-final="modoEvaluacionFinal"
        @cambiar-dia="diaOrganigramaElegido = $event"
        @iniciar-quiz="iniciarQuiz(false)"
        @cambio-bloqueo="manejarCambioBloqueoCamara"
        @responder="registrarRespuestaAprendiz"
        @ir-indice="indicePreguntaActual = $event"
      />

      <SeccionEvaluacionFinal
        v-else-if="(pestanaAprendiz === 'evaluacion_final' && !tieneQuizActivoSinTerminar) || (tieneQuizActivoSinTerminar && modoEvaluacionFinal)"
        :generando-quiz="generandoQuiz"
        :tiene-quiz-activo="tieneQuizActivoSinTerminar"
        :modo-evaluacion-final="modoEvaluacionFinal"
        :mensaje-error="mensajeError"
        :preguntas-quiz="preguntasQuiz"
        :indice-actual="indicePreguntaActual"
        :enviando-respuesta="enviandoRespuesta"
        :bloqueado-por-camara="cuestionarioBloqueadoPorCamara"
        :personas-detectadas="personasFrenteAPantalla"
        :motivo-bloqueo-camara="motivoBloqueoCamara"
        :mensaje-ascenso="mensajeAscensoColaborador"
        @iniciar-final="iniciarQuiz(true)"
        @cambio-bloqueo="manejarCambioBloqueoCamara"
        @responder="registrarRespuestaAprendiz"
        @ir-indice="indicePreguntaActual = $event"
      />

      <div v-else-if="pestanaAprendiz === 'mi_progreso' && !tieneQuizActivoSinTerminar" class="space-y-6">
        <TarjetaAfinidad v-if="reporteMiAvance" :reporte="reporteMiAvance" :mostrar-profundizar-inicial="true" />
        <div v-else class="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
          Aún no tienes evaluaciones registradas. Presenta tu primer Quiz Diario o la Evaluación Final para ver tus métricas reales.
        </div>
      </div>
    </template>
  </main>
</template>
