// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/usar_vista_aprendiz.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que encapsula la navegación por pestañas del Practicante /
//   Colaborador y el flujo de Quices Diarios / Evaluación Final contra el backend.
//
// ¿Con qué otros archivos se conecta?
//   - Delega la vigilancia antifraude de foco a: `./usar_proteccion_foco_quiz.ts`.
//   - Usa `usarSesionUsuario` y `clienteApi`.
//   - Consumido por: `../VistaAprendiz.vue`.
// ==============================================================================

import { computed, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  PreguntaQuiz,
  QuizDisponibleAprendiz,
  ReporteMetricasAprendiz,
} from '../../tipos/modelos'
import { usarProteccionFocoQuiz } from './usar_proteccion_foco_quiz'

export type PestanaAprendiz =
  | 'publicaciones'
  | 'contenido'
  | 'videos'
  | 'juegos'
  | 'quices_diarios'
  | 'evaluacion_final'
  | 'mi_progreso'

const TABS_NAVEGACION: Array<{ id: PestanaAprendiz; etiqueta: string }> = [
  { id: 'publicaciones', etiqueta: 'Contenido Estructurado' },
  { id: 'contenido', etiqueta: '1. Material y Enlaces' },
  { id: 'videos', etiqueta: '2. Videos y Publicaciones' },
  { id: 'juegos', etiqueta: '3. Juegos Interactivos' },
  { id: 'quices_diarios', etiqueta: '4. Evaluaciones Diarias' },
  { id: 'evaluacion_final', etiqueta: 'Evaluación Final' },
  { id: 'mi_progreso', etiqueta: 'Mi Progreso y Afinidad' },
]

// Administra estado, pestañas y llamadas API del panel de Practicantes/Colaboradores.
export function usarVistaAprendiz() {
  const {
    usuarioActual,
    seccionFormadorActiva,
    cambiarSeccionFormador,
    establecerQuizEnCurso,
    actualizarRolUsuarioActual,
  } = usarSesionUsuario()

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
  const quicesDisponibles = ref<QuizDisponibleAprendiz[]>([])
  const mensajeError = ref('')
  const mensajeAscensoColaborador = ref('')
  const mensajeReinicioPorFoco = ref('')

  const cuestionarioBloqueadoPorCamara = ref(false)
  const personasFrenteAPantalla = ref(0)
  const motivoBloqueoCamara = ref('')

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

  // Reinicia el cuestionario activo cuando ocurre una infracción de foco o pantalla completa.
  function reiniciarEvaluacionPorFoco(motivo: string): void {
    if (!tieneQuizActivoSinTerminar.value) return
    preguntasQuiz.value = []
    indicePreguntaActual.value = 0
    cuestionarioBloqueadoPorCamara.value = false
    establecerQuizEnCurso(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    mensajeReinicioPorFoco.value = motivo
  }

  usarProteccionFocoQuiz({
    tieneQuizActivo: tieneQuizActivoSinTerminar,
    establecerQuizEnCurso,
    onReiniciarPorInfraccion: reiniciarEvaluacionPorFoco,
  })

  // Cambia la pestaña activa del aprendiz si no existe una evaluación en curso.
  function cambiarPestanaAprendiz(nueva: PestanaAprendiz): void {
    if (tieneQuizActivoSinTerminar.value) return
    if (seccionFormadorActiva.value === 'chat_ia') {
      cambiarSeccionFormador('panel_operativo')
    }
    pestanaAprendiz.value = nueva
  }

  // Carga las métricas de avance del aprendiz y la configuración de evaluaciones vigente.
  async function cargarMisMetricas(): Promise<void> {
    if (!usuarioActual.value) return
    try {
      const [rep, cfgEval, listaQuices] = await Promise.all([
        clienteApi.obtenerMetricasAprendiz(usuarioActual.value.id),
        clienteApi.obtenerConfiguracionEvaluaciones(),
        clienteApi.listarQuicesDisponiblesAprendiz(usuarioActual.value.id).catch(() => []),
      ])
      reporteMiAvance.value = rep
      quicesDisponibles.value = Array.isArray(listaQuices) ? listaQuices : []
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

  // Solicita pantalla completa y genera un Quiz Publicado o la Evaluación Final.
  async function iniciarQuiz(
    esFinal: boolean,
    quizPublicado?: QuizDisponibleAprendiz,
  ): Promise<void> {
    if (!usuarioActual.value) return
    mensajeError.value = ''
    mensajeReinicioPorFoco.value = ''
    modoEvaluacionFinal.value = esFinal
    generandoQuiz.value = true
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen().catch(() => {})
      }
      const cantidad = quizPublicado
        ? quizPublicado.cantidad_preguntas
        : esFinal
          ? Math.max(6, cantidadElegida.value)
          : cantidadElegida.value
      preguntasQuiz.value = await clienteApi.generarQuizAdaptativo(
        usuarioActual.value.id,
        cantidad,
        {
          dia_organigrama: esFinal ? undefined : diaOrganigramaElegido.value,
          es_evaluacion_final: esFinal,
          material_id: quizPublicado?.material_id ?? null,
          quiz_publicado_id: quizPublicado?.id ?? null,
        },
      )
      indicePreguntaActual.value = 0
      await cargarMisMetricas()
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'Error al generar el cuestionario.'
    } finally {
      generandoQuiz.value = false
    }
  }

  // Actualiza el estado de bloqueo biométrico y reporta incidentes al backend si corresponde.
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

  // Envía una respuesta del aprendiz, verifica ascenso a Colaborador y refresca métricas.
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

  onMounted(() => cargarMisMetricas())

  return {
    seccionFormadorActiva, pestanaAprendiz, diaOrganigramaElegido, cantidadElegida,
    modoEvaluacionFinal, evaluacionesDiariasActivas, diasHabilitadosFormador,
    preguntasQuiz, indicePreguntaActual, generandoQuiz, enviandoRespuesta,
    reporteMiAvance, quicesDisponibles, mensajeError, mensajeAscensoColaborador, mensajeReinicioPorFoco,
    cuestionarioBloqueadoPorCamara, personasFrenteAPantalla, motivoBloqueoCamara,
    tieneQuizActivoSinTerminar, precisionGlobalPorcentaje, seccionBibliotecaActiva,
    tabsNavegacion: TABS_NAVEGACION, cambiarPestanaAprendiz, iniciarQuiz,
    manejarCambioBloqueoCamara, registrarRespuestaAprendiz,
  }
}
