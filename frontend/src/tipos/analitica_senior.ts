// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/analitica_senior.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define la estructura completa `AnaliticaSeniorCompleta` consumida por el
//   tablero ejecutivo de analítica avanzada (`PanelAnaliticaSenior.vue`), con
//   KPIs estadísticos (media, mediana, percentiles, desviación), curva de 12 días,
//   brecha oferta-demanda por área y conclusiones pedagógicas accionables.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `frontend/src/tipos/modelos.ts`.
//   - Consumido por: `cliente_api.ts` y `PanelAnaliticaSenior.vue`.
// ==============================================================================

// [BLOQUE 1 - SUB-CONTRATOS DE GRÁFICOS Y COHORTES]:
// Desgloses estadísticos modulares que conforman el reporte ejecutivo senior.
export interface KpisEstadisticosSenior {
  total_aprendices: number
  aprendices_evaluados?: number
  aprendices_sin_evaluar?: number
  total_respuestas_evaluadas: number
  total_aciertos: number
  total_fallos: number
  tasa_acierto_global: number
  media_nota_global: number
  mediana_nota_global: number
  p25_nota_global: number
  p75_nota_global: number
  desviacion_estandar_nota: number
  nota_minima_certificacion: number
  total_alertas_camara: number
}

export interface PuntoCurva12Dias {
  dia: number
  modulo: string
  contenidos_principales: string
  evidencia_practica: string
  componente_codigo: string
  materiales_cargados_ia: number
  total_respuestas: number
  aciertos: number
  fallos: number
  precision_porcentaje: number
  tasa_fallo_porcentaje: number
  tiempo_promedio_segundos: number
  personas_evaluadas: number
  personas_con_fallo: number
  porcentaje_personas_con_falencia: number
  es_punto_critico_formador: boolean
}

export interface FalenciaSistemicaFormador {
  nombre_area: string
  habilidad_evaluada: string
  dia_organigrama: number
  modulo_dia: string
  personas_afectadas: number
  personas_evaluadas_en_tema: number
  porcentaje_personas_afectadas: number
  porcentaje_sobre_grupo_total: number
  total_intentos: number
  total_fallos: number
  tasa_fallo_porcentaje: number
  severidad: string
  accion_pedagogica_formador: string
  evidencia_a_reforzar: string
}

export interface ConclusionIndividualSenior {
  aprendiz_id: number
  nombre_completo: string
  cedula: string
  total_respuestas: number
  aciertos: number
  fallos: number
  precision_porcentaje: number
  tiempo_promedio_segundos: number
  nota_global_eliminatoria: number
  certificado_aprobado: boolean
  dias_completados: number
  area_mayor_afinidad: string
  alertas_camara: number
  cuadrante_talento: string
  color_cuadrante: string
  componentes_pendientes: string[]
  conclusion_ejecutiva_individual: string
}

// [BLOQUE 2 - CONTRATO PRINCIPAL DE ANALÍTICA SENIOR COMPLETA]:
// Estructura raíz entregada por `GET /api/metricas/analitica-senior`.
export interface AnaliticaSeniorCompleta {
  fecha_corte: string
  kpis_estadisticos: KpisEstadisticosSenior
  distribucion_notas_grupo: Array<{
    rango: string
    color: string
    cantidad: number
    porcentaje_grupo: number
  }>
  curva_12_dias: PuntoCurva12Dias[]
  evaluacion_eliminatoria_grupal: Array<{
    codigo: string
    componente: string
    prueba_propuesta: string
    peso_porcentaje: number
    nota_minima_exigida: number
    criterio_aprobacion: string
    dias_asociados: number[]
    nota_promedio_grupo: number
    brecha_vs_minimo: number
    personas_evaluadas: number
    personas_aprobadas: number
    tasa_aprobacion_grupo: number
    cumple_estandar_grupal: boolean
  }>
  falencias_sistemicas_formador: FalenciaSistemicaFormador[]
  dias_sin_material_ia: Array<{
    dia: number
    modulo: string
    recomendacion: string
  }>
  rendimiento_por_modalidad: Array<{
    codigo: string
    titulo: string
    total_respuestas: number
    aciertos: number
    fallos: number
    precision_porcentaje: number
    tiempo_promedio_segundos: number
  }>
  brecha_oferta_demanda_areas: Array<{
    area_id: number
    nombre_area: string
    cupos_demandados_coordinador: number
    candidatos_afines: number
    candidatos_aprobados_listos: number
    deficit_cupos: number
    materiales_ia_subidos: number
  }>
  modo_incluir_diarios?: boolean
  total_respuestas_crudas?: number
  analisis_graficos?: {
    curva_12_dias?: {
      titulo: string
      resumen_ejecutivo: string
      dia_critico_nombre: string
      dia_destacado_nombre: string
      dias_criticos_count: number
      diagnostico_pedagogico: string
      accion_recomendada: string
    }
    componentes_eliminatorios?: {
      titulo: string
      resumen_ejecutivo: string
      componente_cuello_botella: string
      brecha_mas_critica: number
      diagnostico_cumplimiento: string
      accion_recomendada: string
    }
    dispersion_talento?: {
      titulo: string
      resumen_ejecutivo: string
      distribucion_cuadrantes: string
      diagnostico_talento: string
      accion_recomendada: string
    }
    distribucion_notas?: {
      titulo: string
      resumen_ejecutivo: string
      diagnostico_forma: string
    }
    modalidades_interactivas?: {
      titulo: string
      resumen_ejecutivo: string
      modalidad_mas_efectiva: string
      diagnostico_operativo: string
    }
  }
  analisis_detallado_por_area?: Array<{
    area_id: number
    nombre_area: string
    descripcion_operacion: string
    tiene_material_subido: boolean
    total_materiales: number
    dias_cubiertos: number[]
    temas_subidos: Array<{
      id: number
      dia_organigrama: number
      titulo_documento: string
      tema_especifico: string
      tipo_recurso: string
      resumen_contenido: string
    }>
    de_que_trata_area: string
    rendimiento_cohorte: {
      total_respuestas: number
      aciertos: number
      fallos: number
      precision_porcentaje: number
      tiempo_promedio_segundos: number
    }
    diagnostico_area: string
    materiales_ia_subidos: number
  }>
  conclusiones_grupales: Array<{
    tipo: 'exito' | 'alerta' | 'critico' | 'info'
    titulo: string
    detalle: string
  }>
  conclusiones_individuales: ConclusionIndividualSenior[]
  metricas_por_quiz?: Array<{
    clave: string
    titulo: string
    tema: string
    buenas: number
    malas: number
    total: number
    porcentaje: number
    nota_sobre_5: number
    calidad: string
  }>
  metricas_por_dia?: Array<{
    fecha: string
    buenas: number
    malas: number
    total: number
    porcentaje: number
    nota_sobre_5: number
    calidad: string
  }>
  comparativa_aprendices?: Array<{
    aprendiz_id: number
    nombre_completo: string
    identificador_acceso: string
    buenas: number
    malas: number
    total: number
    porcentaje: number
    nota_sobre_5: number
    calidad: string
  }>
  refuerzo_por_tema?: Array<{
    tema: string
    buenas: number
    malas: number
    total: number
    tasa_fallo: number
    porcentaje_acierto: number
    prioridad: 'Reforzar Urgente' | 'Reforzar' | 'Dominado'
  }>
}
