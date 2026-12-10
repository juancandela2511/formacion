// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_evaluaciones_metricas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona los endpoints HTTP de configuración de quices diarios y finales,
//   generación y calificación de evaluaciones adaptativas, alertas de cámara
//   proctoring, observaciones cualitativas, cierre de ciclo España, analítica
//   senior y diagnóstico de salud de infraestructura.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `peticionHttp` desde: `./http_base.ts`.
//   - Importa los contratos desde: `../../tipos/modelos.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import type {
  AlertaColectivaFormador,
  AnaliticaSeniorCompleta,
  ConfiguracionEvaluaciones,
  ConfiguracionMotorIa,
  DatosActualizarConfiguracionIa,
  DiagnosticoCompletoSistema,
  InformeCierreEspana,
  ItemPlanAccionFormacion,
  ObservacionDiariaFormador,
  PlanAccionFormacion,
  PreguntaQuiz,
  QuizDisponibleAprendiz,
  QuizPublicado,
  ReporteMetricasAprendiz,
  ReporteResultadosQuizPublicado,
  ResultadoPruebaConexionIa,
  ResumenGlobalSupervisor,
} from '../../tipos/modelos'
import { peticionHttp } from './http_base'

// [BLOQUE 1 - QUICES ADAPTATIVOS, PROCTORING, ANALÍTICA Y CIERRE ESPAÑA]:
export const apiEvaluacionesMetricas = {
  obtenerConfiguracionQuiz() {
    return peticionHttp<{ preguntas_por_quiz_diario: number }>(
      '/api/coordinador/configuracion-quiz',
    )
  },

  actualizarConfiguracionQuiz(preguntas_por_quiz_diario: number) {
    return peticionHttp<{ preguntas_por_quiz_diario: number }>(
      '/api/coordinador/configuracion-quiz',
      {
        method: 'PUT',
        body: JSON.stringify({ preguntas_por_quiz_diario }),
      },
    )
  },

  obtenerConfiguracionEvaluaciones() {
    return peticionHttp<ConfiguracionEvaluaciones>(
      '/api/coordinador/configuracion-evaluaciones',
    )
  },

  actualizarConfiguracionEvaluaciones(datos: Partial<ConfiguracionEvaluaciones>) {
    return peticionHttp<ConfiguracionEvaluaciones>(
      '/api/coordinador/configuracion-evaluaciones',
      {
        method: 'PUT',
        body: JSON.stringify(datos),
      },
    )
  },

  obtenerConfiguracionIa() {
    return peticionHttp<ConfiguracionMotorIa>('/api/coordinador/configuracion-ia')
  },

  actualizarConfiguracionIa(datos: DatosActualizarConfiguracionIa) {
    return peticionHttp<ConfiguracionMotorIa>('/api/coordinador/configuracion-ia', {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },

  probarConexionIa(datos?: DatosActualizarConfiguracionIa) {
    return peticionHttp<ResultadoPruebaConexionIa>(
      '/api/coordinador/configuracion-ia/probar',
      {
        method: 'POST',
        body: JSON.stringify(datos || {}),
      },
      30000,
    )
  },

  listarTemasIa() {
    return peticionHttp<Array<{ id: number; nombre: string; descripcion: string }>>(
      '/api/coordinador/temas',
    )
  },

  crearTemaIa(nombre: string, descripcion = '') {
    return peticionHttp<{ id: number; nombre: string; descripcion: string }>(
      '/api/coordinador/temas',
      {
        method: 'POST',
        body: JSON.stringify({ nombre, descripcion }),
      },
    )
  },

  eliminarTemaIa(id: number) {
    return peticionHttp<{ eliminada: boolean; id: number }>(
      `/api/coordinador/temas/${id}`,
      { method: 'DELETE' },
    )
  },

  obtenerPlanAccionFormacion() {
    return peticionHttp<PlanAccionFormacion>('/api/coordinador/plan-accion')
  },

  guardarPlanAccionFormacion(datos: {
    horas_por_dia: number
    items: ItemPlanAccionFormacion[]
  }) {
    return peticionHttp<PlanAccionFormacion>('/api/coordinador/plan-accion', {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },

  restaurarPlanAccionFormacion() {
    return peticionHttp<PlanAccionFormacion>('/api/coordinador/plan-accion/restaurar', {
      method: 'POST',
    })
  },

  listarQuicesPublicados() {
    return peticionHttp<QuizPublicado[]>('/api/coordinador/quices-publicados')
  },

  crearQuizPublicado(datos: {
    titulo: string
    tema?: string
    material_id?: number | null
    cantidad_preguntas: number
    min_aciertos_intento_1: number
    min_aciertos_intento_2: number
    min_aciertos_intento_3: number
    es_evaluacion_final?: boolean
    creado_por?: string
  }) {
    return peticionHttp<QuizPublicado>('/api/coordinador/quices-publicados', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarQuizPublicado(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/quices-publicados/${id}`,
      { method: 'DELETE' },
    )
  },

  obtenerResultadosQuizPublicado(quizId: number) {
    return peticionHttp<ReporteResultadosQuizPublicado>(
      `/api/coordinador/quices-publicados/${quizId}/resultados`,
    )
  },

  habilitarOportunidadQuiz(quizId: number, aprendiz_id: number) {
    return peticionHttp<{
      quiz_publicado_id: number
      aprendiz_id: number
      intentos_autorizados: number
      minimo_requerido: number
    }>(`/api/coordinador/quices-publicados/${quizId}/habilitar-oportunidad`, {
      method: 'POST',
      body: JSON.stringify({ aprendiz_id }),
    })
  },

  listarQuicesDisponiblesAprendiz(aprendizId: number) {
    return peticionHttp<QuizDisponibleAprendiz[]>(
      `/api/aprendiz/quices-disponibles/${aprendizId}`,
    )
  },

  registrarObservacionDiaria(datos: {
    aprendiz_id: number
    formador_nombre?: string
    dia_organigrama: number
    fortalezas_detectadas: string
    habilidades_a_reforzar: string
    area_sugerida: string
    observacion_detallada: string
  }) {
    return peticionHttp<ObservacionDiariaFormador>(
      '/api/coordinador/observaciones',
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    )
  },

  listarObservaciones(aprendizId?: number) {
    return peticionHttp<ObservacionDiariaFormador[]>(
      `/api/coordinador/observaciones${aprendizId ? `?aprendiz_id=${aprendizId}` : ''}`,
    )
  },

  cerrarCicloFormacionEspana(datos: {
    nombre_grupo: string
    formador_responsable: string
    observacion_calidad_espana: string
  }) {
    return peticionHttp<InformeCierreEspana>('/api/coordinador/cerrar-ciclo', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  listarInformesEspana() {
    return peticionHttp<InformeCierreEspana[]>('/api/coordinador/informes-espana')
  },

  eliminarInformeEspana(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/informes-espana/${id}`,
      { method: 'DELETE' },
    )
  },

  generarQuizAdaptativo(
    aprendiz_id: number,
    cantidad_preguntas: number,
    opciones?: {
      dia_organigrama?: number
      es_evaluacion_final?: boolean
      material_id?: number | null
      quiz_publicado_id?: number | null
    },
  ) {
    return peticionHttp<PreguntaQuiz[]>(
      '/api/aprendiz/generar-quiz',
      {
        method: 'POST',
        body: JSON.stringify({
          aprendiz_id,
          cantidad_preguntas,
          dia_organigrama: opciones?.dia_organigrama,
          es_evaluacion_final: Boolean(opciones?.es_evaluacion_final),
          material_id: opciones?.material_id || null,
          quiz_publicado_id: opciones?.quiz_publicado_id || null,
        }),
      },
      120000,
    )
  },

  responderPregunta(datos: {
    pregunta_id: number
    aprendiz_id: number
    indice_elegido: number
    tiempo_segundos: number
  }) {
    return peticionHttp<PreguntaQuiz>('/api/aprendiz/responder', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  reportarAlertaCamara(sesion_id: number) {
    return peticionHttp<{
      registrado: boolean
      alertas_acumuladas: number
      mensaje: string
    }>('/api/aprendiz/alerta-camara', {
      method: 'POST',
      body: JSON.stringify({ sesion_id }),
    })
  },

  obtenerMetricasAprendiz(aprendizId: number) {
    return peticionHttp<ReporteMetricasAprendiz>(
      `/api/metricas/aprendiz/${aprendizId}`,
    )
  },

  listarMetricasTodosLosAprendices(incluirDiarios = true) {
    return peticionHttp<ReporteMetricasAprendiz[]>(
      `/api/metricas/aprendices?incluir_diarios=${incluirDiarios}`,
    )
  },

  listarAlertasColectivasFormador(incluirDiarios = true) {
    return peticionHttp<AlertaColectivaFormador[]>(
      `/api/metricas/alertas-formador?incluir_diarios=${incluirDiarios}`,
    )
  },

  obtenerResumenSupervisor(incluirDiarios = true) {
    return peticionHttp<ResumenGlobalSupervisor>(
      `/api/metricas/resumen-supervisor?incluir_diarios=${incluirDiarios}`,
    )
  },

  obtenerAnaliticaSenior(incluirDiarios = true) {
    return peticionHttp<AnaliticaSeniorCompleta>(
      `/api/metricas/analitica-senior?incluir_diarios=${incluirDiarios}`,
    )
  },

  obtenerEstadoSistema() {
    return peticionHttp<DiagnosticoCompletoSistema>('/api/salud')
  },
}
