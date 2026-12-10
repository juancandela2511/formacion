// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/evaluaciones_metricas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define los contratos TypeScript de quices adaptativos, proctoring, matriz
//   eliminatoria, métricas individuales de practicantes/colaboradores, alertas
//   colectivas, resumen del Velador (Supervisor) e informes de cierre España.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `RolUsuario` desde: `frontend/src/tipos/usuarios_areas.ts`.
//   - Re-exportado por: `frontend/src/tipos/modelos.ts`.
// ==============================================================================

import type { RolUsuario } from './usuarios_areas'

// [BLOQUE 1 - CONFIGURACIÓN Y PREGUNTAS DE EVALUACIÓN ADAPTATIVA]:
// Modalidades interactivas de pregunta y respuesta de evaluación con ascenso.
export interface ConfiguracionEvaluaciones {
  preguntas_por_quiz_diario: number
  evaluaciones_diarias_activas: boolean
  dias_habilitados: number[]
  evaluacion_final_disponible: boolean
  modo_quiz_diario?: 'todos_temas_dia' | 'tema_especifico'
  material_diario_id?: number | null
  firma_formador_base64?: string
  nombre_formador_firma?: string
  puntaje_minimo_aprobacion_final?: number
}

export type ModoMotorIa =
  | 'solo_ollama'
  | 'hibrido_ollama_respaldo'
  | 'externa_prioritaria'

export type ProveedorIaExterno = 'gemini' | 'openai_compatible'

export interface ConfiguracionMotorIa {
  modo_ia: ModoMotorIa
  url_ollama: string
  modelo_ollama: string
  umbral_caracteres_ollama: number
  proveedor_externo: ProveedorIaExterno
  url_ia_externa: string
  modelo_ia_externa: string
  tiene_api_key_externa: boolean
  api_key_enmascarada: string
}

export interface DatosActualizarConfiguracionIa {
  modo_ia?: ModoMotorIa
  url_ollama?: string
  modelo_ollama?: string
  umbral_caracteres_ollama?: number
  proveedor_externo?: ProveedorIaExterno
  url_ia_externa?: string
  modelo_ia_externa?: string
  api_key_externa?: string
  limpiar_api_key?: boolean
}

export interface ResultadoPruebaConexionIa {
  ollama: { activo: boolean; ms: number; mensaje: string }
  externa: { configurada: boolean; activo: boolean; ms: number; mensaje: string }
}

export type ProcesoPlanAccion = 'Antes' | 'Durante' | 'Después'

export interface ItemPlanAccionFormacion {
  id: string
  proceso: ProcesoPlanAccion
  categoria: string
  tema_curso: string
  subtemas: string
  duracion_valor: number
  duracion_unidad: 'horas' | 'dias'
  es_evaluacion: boolean
  tema_ia_vinculado: string
  material_pendiente: string
}

export interface PlanAccionFormacion {
  horas_por_dia: number
  total_horas_entrenamiento: number
  total_dias_entrenamiento: number
  total_dias_seguimiento: number
  items: ItemPlanAccionFormacion[]
}

export interface QuizPublicado {
  id: number
  titulo: string
  tema: string
  material_id: number | null
  cantidad_preguntas: number
  min_aciertos_intento_1: number
  min_aciertos_intento_2: number
  min_aciertos_intento_3: number
  es_evaluacion_final?: boolean
  activo: boolean
  creado_por: string
  fecha_creacion: string
}

export interface QuizDisponibleAprendiz extends QuizPublicado {
  intentos_realizados: number
  intentos_autorizados: number
  aprobado: boolean
  bloqueado: boolean
  puede_presentar: boolean
  numero_proximo_intento: number | null
  minimo_proximo_intento: number
  ultimo_aciertos: number | null
  ultimo_total: number | null
  minimo_ultimo_intento: number
  puede_habilitar_oportunidad: boolean
  siguiente_oportunidad_habilitable: number | null
}

export interface ResultadoAprendizQuiz {
  aprendiz_id: number
  nombre_completo: string
  identificador_acceso: string
  intentos_realizados: number
  intentos_autorizados: number
  aprobado: boolean
  bloqueado: boolean
  ultimo_aciertos: number | null
  ultimo_total: number | null
  minimo_ultimo_intento: number
  puede_habilitar_oportunidad: boolean
  siguiente_oportunidad_habilitable: number | null
  historial_intentos: Array<{
    numero_intento: number
    aciertos: number
    total: number
    minimo: number
    aprobado: boolean
    fecha: string
  }>
}

export interface ReporteResultadosQuizPublicado {
  quiz: QuizPublicado
  total_presentaron: number
  total_aprobados: number
  resultados: ResultadoAprendizQuiz[]
}

export type TipoInteraccionQuiz =
  | 'correo_corporativo'
  | 'arrastrar_soltar'
  | 'seleccion_multiple'

export interface ContextoInteractivoQuiz {
  remitente_correo?: string
  destinatario_correo?: string
  asunto_correo?: string
  cuerpo_correo?: string
  firma_sugerida?: string
  instruccion_arrastre?: string
  zona_destino_titulo?: string
  pista_operativa?: string
  escenario_operativo?: string
  indicador_critico?: string
}

export interface PreguntaQuiz {
  id: number
  sesion_id: number
  area_id: number
  nombre_area: string
  dia_organigrama?: number
  es_evaluacion_final?: boolean
  tipo_interaccion?: TipoInteraccionQuiz
  contexto_interactivo?: ContextoInteractivoQuiz
  habilidad_evaluada: string
  enunciado_pregunta: string
  opciones: string[]
  respondida: boolean
  indice_elegido: number | null
  es_correcta: boolean | null
  explicacion_refuerzo: string | null
  ascendido_a_colaborador?: boolean
  nuevo_rol?: RolUsuario | null
  porcentaje_evaluacion_final_sesion?: number | null
}

// [BLOQUE 2 - OBSERVACIONES, MATRIZ ELIMINATORIA Y REPORTE INDIVIDUAL]:
// Métricas por área, seguimiento cualitativo diario y criterios de aprobación.
export interface ObservacionDiariaFormador {
  id: number
  aprendiz_id: number
  formador_nombre: string
  dia_organigrama: number
  fortalezas_detectadas: string
  habilidades_a_reforzar: string
  area_sugerida: string
  observacion_detallada: string
  fecha_registro: string
}

export interface DesempenoPorArea {
  area_id: number
  nombre_area: string
  preguntas_respondidas: number
  aciertos: number
  fallos: number
  porcentaje_dominio: number
  alta_demanda_operativa: boolean
  diagnostico_especifico?: string
}

export interface AlertaColectivaFormador {
  area_id: number
  nombre_area: string
  total_respuestas_grupo: number
  aciertos_grupo: number
  fallos_grupo: number
  tasa_fallo_porcentaje: number
  requiere_refuerzo_formador: boolean
  mensaje_diagnostico_colectivo: string
}

export interface ComponenteEvaluacionEliminatoria {
  codigo: string
  componente: string
  prueba_propuesta: string
  peso_porcentaje: number
  nota_minima_exigida: number
  criterio_aprobacion: string
  dias_asociados: number[]
  preguntas_evaluadas: number
  aciertos: number
  nota_obtenida: number
  aprobado_componente: boolean
}

export interface ResumenEvaluacionEliminatoria {
  nota_global_ponderada: number
  nota_minima_global_exigida: number
  todos_superan_minimo_eliminatorio: boolean
  certificado_aprobado: boolean
  componentes: ComponenteEvaluacionEliminatoria[]
}

export interface ReporteMetricasAprendiz {
  aprendiz_id: number
  cedula: string
  nombre_completo: string
  tomar_en_cuenta_quiz_diario?: boolean
  quices_diarios_provisionales?: number
  aciertos_diarios_provisionales?: number
  fallos_diarios_provisionales?: number
  puntaje_actual: number
  puntaje_meta: number
  puntaje_faltante_para_aprobar: number
  aprobado_para_ingreso: boolean
  racha_aciertos_actual: number
  mejor_racha_aciertos: number
  promedio_tiempo_segundos: number
  total_preguntas_respondidas: number
  total_aciertos?: number
  total_fallos?: number
  dias_completados?: number[]
  total_dias_plan?: number
  evaluacion_final_presentada?: boolean
  porcentaje_evaluacion_final?: number
  evaluacion_eliminatoria?: ResumenEvaluacionEliminatoria
  area_mayor_afinidad: string
  area_sugerida_formador?: string
  habilidades_dominadas: string[]
  diagnosticos_refuerzo_especificos?: string[]
  observaciones_diarias?: ObservacionDiariaFormador[]
  recomendacion_candidato: string
  desglose_por_area: DesempenoPorArea[]
}

// [BLOQUE 3 - RESUMEN DEL VELADOR E INFORMES EJECUTIVOS DE CIERRE ESPAÑA]:
// Consolida entregas de personal aprobado por Coordinador y balance global.
export interface ResumenPersonaInformeEspana {
  aprendiz_id: number
  cedula: string
  nombre_completo: string
  porcentaje_aprobacion: number
  puntaje_final: number
  aprobado: boolean
  area_entrega: string
  entregado_a_coordinador: string
  caracteristicas_solicitadas: string
  cumple_calidad_exigida: string
}

export interface EntregaCoordinadorInformeEspana {
  area: string
  coordinador_destino: string
  caracteristicas_exigidas: string
  cantidad_entregada: number
  personal: string[]
}

export interface InformeCierreEspana {
  id: number
  nombre_grupo: string
  formador_responsable: string
  total_evaluados: number
  total_aprobados: number
  promedio_general_porcentaje: number
  resumen_personal: ResumenPersonaInformeEspana[]
  entregas_por_coordinador: EntregaCoordinadorInformeEspana[]
  observacion_calidad_espana: string
  fecha_cierre: string
}

export interface ResumenGlobalSupervisor {
  total_usuarios: number
  total_supervisores: number
  total_coordinadores: number
  total_formadores: number
  total_aprendices: number
  aprendices_aprobados: number
  porcentaje_avance_general: number
  promedio_tiempo_global_segundos: number
  areas_alta_demanda: string[]
  alertas_formador?: AlertaColectivaFormador[]
  ranking_aprendices: ReporteMetricasAprendiz[]
}
