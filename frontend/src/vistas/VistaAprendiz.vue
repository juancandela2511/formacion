<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaAprendiz.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel principal para **Practicantes (`aprendiz`)** y **Colaboradores (`colaborador`)**:
  - Biblioteca estructurada por días (`D1..D12`), material, videos y juegos.
  - Quices Diarios (con cámara proctoring y pantalla completa).
  - Evaluación Final Oficial (aprobando >= 85% asciende automáticamente a Colaborador).
  - Mi Progreso y Afinidad + Chat IA con Simon.

¿Con qué otros archivos se conecta?
  - Usa submódulos en: `./aprendiz/` (`SeccionQuizDiario.vue`, `SeccionEvaluacionFinal.vue`).
  - Usa `BibliotecaContenidoAprendiz`, `TarjetaAfinidad` y `ModuloChatTutorIa`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y ESTADO GLOBAL]:
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { PreguntaQuiz, ReporteMetricasAprendiz } from '../tipos/modelos'
import SeccionEvaluacionFinal from './aprendiz/SeccionEvaluacionFinal.vue'
import SeccionQuizDiario from './aprendiz/SeccionQuizDiario.vue'

type PestanaAprendiz =
  | 'publicaciones'
  | 'contenido'
  | 'videos'
  | 'juegos'
  | 'quices_diarios'
  | 'evaluacion_final'
  | 'mi_progreso'

const {
  usuarioActual,
  seccionFormadorActiva,
  cambiarSeccionFormador,
  establecerQuizEnCurso,
  actualizarRolUsuarioActual,
} = usarSesionUsuario()

// [BLOQUE 2 - ESTADO DE EVALUACIONES Y PROCTORING]:
const pestanaAprendiz = ref<PestanaAprendiz>('publicaciones')
const diaOrganigramaElegido = ref(1)
const cantidadElegida = ref(5)
const modoEvaluacionFinal = ref(false)
const evaluacionesDiariasActivas = ref(true)
const diasHabilitadosFormador = ref<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])

const preguntasQuiz = ref<PreguntaQuiz[]>([])
const indicePreguntaActual = ref(0)
const generandoQuiz = ref(false)
const enviandoRespuesta = ref(false)
const reporteMiAvance = ref<ReporteMetricasAprendiz | null>(null)
const mensajeError = ref('')
const mensajeAscensoColaborador = ref('')
const mensajeReinicioPorFoco = ref('')

const cuestionarioBloqueadoPorCamara = ref(false)
const personasFrenteAPantalla = ref(0)
const motivoBloqueoCamara = ref('')
const proteccionVisibilidadActiva = ref(false)
const proteccionBlurActiva = ref(false)
let timerVisibilidad: ReturnType<typeof setTimeout> | null = null
let timerBlur: ReturnType<typeof setTimeout> | null = null

const quizFinalizado = computed(
  () => preguntasQuiz.value.length > 0 && preguntasQuiz.value.every((p) => p.respondida),
)
const tieneQuizActivoSinTerminar = computed(
  () => preguntasQuiz.value.length > 0 && !quizFinalizado.value,
)

const precisionGlobalPorcentaje = computed(() => {
  const rep = reporteMiAvance.value
  if (!rep || !rep.total_preguntas_respondidas) return null
  if (typeof rep.total_aciertos === 'number') {
    return Math.round((rep.total_aciertos / rep.total_preguntas_respondidas) * 100)
  }
  return Math.round(rep.puntaje_actual || 0)
})

const seccionBibliotecaActiva = computed(() => {
  if (pestanaAprendiz.value === 'publicaciones') return 'muro_publicaciones' as const
  if (pestanaAprendiz.value === 'contenido') return 'documentos_estudio' as const
  if (pestanaAprendiz.value === 'videos') return 'publicaciones_video' as const
  return 'juegos_interactivos' as const
})

const tabsNavegacion: Array<{ id: PestanaAprendiz; etiqueta: string }> = [
  { id: 'publicaciones', etiqueta: 'Contenido Estructurado' },
  { id: 'contenido', etiqueta: '1. Material y Enlaces' },
  { id: 'videos', etiqueta: '2. Videos y Publicaciones' },
  { id: 'juegos', etiqueta: '3. Juegos Interactivos' },
  { id: 'quices_diarios', etiqueta: '4. Evaluaciones Diarias' },
  { id: 'evaluacion_final', etiqueta: 'Evaluación Final' },
  { id: 'mi_progreso', etiqueta: 'Mi Progreso y Afinidad' },
]

// [BLOQUE 3 - SINCRONIZACIÓN DE MENÚ SUPERIOR Y CONTROL ANTI-FRAUDE DE FOCO]:
watch(seccionFormadorActiva, (sec) => {
  if (tieneQuizActivoSinTerminar.value) return
  if (sec === 'contenido_bloques' || sec === 'contenido_ia') {
    pestanaAprendiz.value = 'contenido'
  } else if (sec === 'panel_operativo') {
    if (pestanaAprendiz.value === 'contenido' || pestanaAprendiz.value === 'juegos') {
      pestanaAprendiz.value = 'quices_diarios'
    }
  }
})

watch(
  tieneQuizActivoSinTerminar,
  (activo) => {
    establecerQuizEnCurso(activo)
    if (timerVisibilidad) clearTimeout(timerVisibilidad)
    if (timerBlur) clearTimeout(timerBlur)
    if (activo) {
      timerVisibilidad = setTimeout(() => {
        if (tieneQuizActivoSinTerminar.value) proteccionVisibilidadActiva.value = true
      }, 1500)
      timerBlur = setTimeout(() => {
        if (tieneQuizActivoSinTerminar.value) proteccionBlurActiva.value = true
      }, 4000)
    } else {
      proteccionVisibilidadActiva.value = false
      proteccionBlurActiva.value = false
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  },
  { immediate: true },
)

function cambiarPestanaAprendiz(nueva: PestanaAprendiz): void {
  if (tieneQuizActivoSinTerminar.value) return
  if (seccionFormadorActiva.value === 'chat_ia') {
    cambiarSeccionFormador('panel_operativo')
  }
  pestanaAprendiz.value = nueva
}

function reiniciarEvaluacionPorFoco(motivo: string): void {
  if (!tieneQuizActivoSinTerminar.value) return
  proteccionVisibilidadActiva.value = false
  proteccionBlurActiva.value = false
  preguntasQuiz.value = []
  indicePreguntaActual.value = 0
  cuestionarioBloqueadoPorCamara.value = false
  establecerQuizEnCurso(false)
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  mensajeReinicioPorFoco.value = motivo
}

function alCambiarVisibilidad(): void {
  if (document.hidden && proteccionVisibilidadActiva.value) {
    reiniciarEvaluacionPorFoco('Evaluación reiniciada: cambiaste de pestaña o minimizaste el navegador.')
  }
}

function alPerderFocoVentana(): void {
  if (proteccionBlurActiva.value) {
    reiniciarEvaluacionPorFoco('Evaluación reiniciada: saliste de la ventana del examen hacia otra aplicación.')
  }
}

function alSalirPantallaCompleta(): void {
  if (!document.fullscreenElement && proteccionVisibilidadActiva.value) {
    reiniciarEvaluacionPorFoco('Evaluación reiniciada: saliste del modo pantalla completa durante la prueba.')
  }
}

// [BLOQUE 4 - PETICIONES AL BACKEND]:
async function cargarMisMetricas(): Promise<void> {
  if (!usuarioActual.value) return
  try {
    const [rep, cfgEval] = await Promise.all([
      clienteApi.obtenerMetricasAprendiz(usuarioActual.value.id),
      clienteApi.obtenerConfiguracionEvaluaciones(),
    ])
    reporteMiAvance.value = rep
    cantidadElegida.value = cfgEval.preguntas_por_quiz_diario
    evaluacionesDiariasActivas.value = cfgEval.evaluaciones_diarias_activas
    diasHabilitadosFormador.value =
      Array.isArray(cfgEval.dias_habilitados) && cfgEval.dias_habilitados.length > 0
        ? cfgEval.dias_habilitados
        : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar métricas.'
  }
}

async function iniciarQuiz(esFinal: boolean): Promise<void> {
  if (!usuarioActual.value) return
  mensajeError.value = ''
  mensajeReinicioPorFoco.value = ''
  modoEvaluacionFinal.value = esFinal
  generandoQuiz.value = true
  try {
    if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {})
    }
    const cantidad = esFinal ? Math.max(6, cantidadElegida.value) : cantidadElegida.value
    preguntasQuiz.value = await clienteApi.generarQuizAdaptativo(usuarioActual.value.id, cantidad, {
      dia_organigrama: esFinal ? undefined : diaOrganigramaElegido.value,
      es_evaluacion_final: esFinal,
    })
    indicePreguntaActual.value = 0
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al generar el cuestionario.'
  } finally {
    generandoQuiz.value = false
  }
}

async function manejarCambioBloqueoCamara(datos: {
  bloqueado: boolean
  personasDetectadas: number
  motivo: string
}): Promise<void> {
  const estabaDesbloqueado = !cuestionarioBloqueadoPorCamara.value
  cuestionarioBloqueadoPorCamara.value = datos.bloqueado
  personasFrenteAPantalla.value = datos.personasDetectadas
  motivoBloqueoCamara.value = datos.motivo
  const sesionId = preguntasQuiz.value[indicePreguntaActual.value]?.sesion_id
  if (datos.bloqueado && estabaDesbloqueado && sesionId) {
    await clienteApi.reportarAlertaCamara(sesionId).catch(() => {})
  }
}

async function registrarRespuestaAprendiz(datos: {
  preguntaId: number
  indiceElegido: number
  tiempoSegundos: number
}): Promise<void> {
  if (!usuarioActual.value || cuestionarioBloqueadoPorCamara.value) return
  enviandoRespuesta.value = true
  try {
    const actualizada = await clienteApi.responderPregunta({
      pregunta_id: datos.preguntaId,
      aprendiz_id: usuarioActual.value.id,
      indice_elegido: datos.indiceElegido,
      tiempo_segundos: datos.tiempoSegundos,
    })
    preguntasQuiz.value[indicePreguntaActual.value] = actualizada
    if (actualizada.ascendido_a_colaborador || actualizada.nuevo_rol === 'colaborador') {
      actualizarRolUsuarioActual('colaborador')
      const nota = actualizada.porcentaje_evaluacion_final_sesion
      mensajeAscensoColaborador.value = `¡Felicitaciones! Aprobaste la Evaluación Final${nota != null ? ` con ${nota}%` : ''} y tu rol ascendió automáticamente a Colaborador.`
    }
    await cargarMisMetricas()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar respuesta.'
  } finally {
    enviandoRespuesta.value = false
  }
}

onMounted(() => {
  cargarMisMetricas()
  document.addEventListener('visibilitychange', alCambiarVisibilidad)
  window.addEventListener('blur', alPerderFocoVentana)
  document.addEventListener('fullscreenchange', alSalirPantallaCompleta)
})

onBeforeUnmount(() => {
  establecerQuizEnCurso(false)
  if (timerVisibilidad) clearTimeout(timerVisibilidad)
  if (timerBlur) clearTimeout(timerBlur)
  document.removeEventListener('visibilitychange', alCambiarVisibilidad)
  window.removeEventListener('blur', alPerderFocoVentana)
  document.removeEventListener('fullscreenchange', alSalirPantallaCompleta)
})
</script>

<!-- [BLOQUE 5 - INTERFAZ DEL PRACTICANTE]: -->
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
