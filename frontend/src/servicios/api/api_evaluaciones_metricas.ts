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
  DiagnosticoCompletoSistema,
  InformeCierreEspana,
  ObservacionDiariaFormador,
  PreguntaQuiz,
  ReporteMetricasAprendiz,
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

  generarQuizAdaptativo(
    aprendiz_id: number,
    cantidad_preguntas: number,
    opciones?: {
      dia_organigrama?: number
      es_evaluacion_final?: boolean
      material_id?: number | null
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
