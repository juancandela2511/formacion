// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/modelos.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define todas las interfaces de TypeScript en español que usa el Frontend en
//   Vue 3 para comunicarse sin errores con el Backend en Node.js.
//
// ¿Con qué otros archivos se conecta?
//   - Es importado por `cliente_api.ts`, `sesion_usuario.ts`, vistas y componentes.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES / TIPOS BASE DE ROLES]:
// Aquí declaramos el tipo unión que representa los 4 roles empresariales.
// La primera línea ejecutiva (`export type RolUsuario = ...`) restringe los roles.
export type RolUsuario = 'supervisor' | 'coordinador' | 'formador' | 'aprendiz'

// [BLOQUE 2 - VARIABLES Y ESTADOS DE AUTENTICACIÓN Y USUARIOS]:
// Aquí estructuramos cómo luce un usuario autenticado y las peticiones de alta.
export interface UsuarioAutenticado {
  id: number
  identificador_acceso: string
  nombre_completo: string
  rol: RolUsuario
  activo: boolean
  permisos?: string[]
  areas_asignadas?: string[]
  area_sugerida_formador?: string
  fecha_registro: string
}

export interface RespuestaInicioSesion {
  mensaje: string
  token_simulado: string
  usuario: UsuarioAutenticado
}

export interface DatosCrearUsuario {
  identificador_acceso: string
  nombre_completo: string
  clave_acceso: string
  rol: RolUsuario
  rol_creador: RolUsuario
  permisos?: string[]
  areas_asignadas?: string[]
}

// [BLOQUE 3 - LÓGICA Y ESTRUCTURAS DE ÁREAS, SOLICITUDES, MATERIALES Y QUIZ]:
// Aquí definimos los contratos para áreas, pedidos de personal y preguntas IA.
export interface SolicitudPersonalArea {
  id: number
  area_id: number
  nombre_area: string
  coordinador_correo: string
  coordinador_nombre: string
  cantidad_personal: number
  caracteristicas_personal: string
  fecha_solicitud: string
}

export type TipoRecursoEstudio = 'texto' | 'pdf' | 'imagen'

export interface MaterialEstudio {
  id: number
  area_id: number
  dia_organigrama: number
  titulo_documento: string
  tema_especifico: string
  contenido_texto: string
  tipo_recurso?: TipoRecursoEstudio
  nombre_archivo?: string
  archivo_base64?: string
  fecha_carga?: string
}

export interface FuenteChatIa {
  id: number
  nombre_area: string
  dia_organigrama: number
  titulo_documento: string
  tema_especifico: string
  tipo_recurso: TipoRecursoEstudio
}

export interface RespuestaChatIa {
  respuesta: string
  motor_ia: string
  total_documentos_consultados: number
  fuentes: FuenteChatIa[]
}

export interface AreaCapacitacion {
  id: number
  nombre_area: string
  perfil_especifico?: string
  descripcion: string
  habilidades_clave: string
  caracteristicas_principales?: string
  cupos_requeridos: number
  alta_demanda_operativa: boolean
  prioridad_refuerzo: boolean
  nivel_importancia: number
  creado_por?: string
  solicitudes?: SolicitudPersonalArea[]
  materiales: MaterialEstudio[]
}

export interface DatosCrearArea {
  nombre_area: string
  perfil_especifico?: string
  descripcion?: string
  habilidades_clave?: string
  caracteristicas_principales?: string
  cupos_requeridos?: number
  alta_demanda_operativa?: boolean
  prioridad_refuerzo?: boolean
  nivel_importancia?: number
  creado_por?: string
  coordinador_correo?: string
}

export type TipoInteraccionQuiz = 'correo_corporativo' | 'arrastrar_soltar' | 'seleccion_multiple'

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
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ DE MÉTRICAS E INFORMES ESPAÑA]:
// Aquí exportamos las estructuras de reportes analíticos y cierre de ciclo España.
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

export interface AnaliticaSeniorCompleta {
  fecha_corte: string
  kpis_estadisticos: {
    total_aprendices: number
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
  distribucion_notas_grupo: Array<{
    rango: string
    color: string
    cantidad: number
    porcentaje_grupo: number
  }>
  curva_12_dias: Array<{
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
  }>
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
  falencias_sistemicas_formador: Array<{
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
  }>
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
  conclusiones_grupales: Array<{
    tipo: 'exito' | 'alerta' | 'critico' | 'info'
    titulo: string
    detalle: string
  }>
  conclusiones_individuales: Array<{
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
  }>
}

export interface DiagnosticoCompletoSistema {
  estado_general: string
  sistema_activo: boolean
  fecha_verificacion: string
  resumen_componentes: {
    backend: string
    frontend: string
    db: string
    ia: string
  }
  componentes: {
    backend: {
      activo: boolean
      estado: string
      motor: string
      url: string
      puerto: number
    }
    frontend: {
      activo: boolean
      estado: string
      motor: string
      url: string
      puerto: number
      detalle: string
    }
    db: {
      activo: boolean
      estado: string
      usando_postgres: boolean
      motor: string
      detalle: string
    }
    ia: {
      activo: boolean
      ollama_en_linea: boolean
      estado: string
      motor: string
      modelo_configurado: string
      detalle: string
    }
  }
}
