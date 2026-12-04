// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/usuarios_areas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define los contratos TypeScript de autenticación, roles corporativos,
//   usuarios, áreas operativas, solicitudes de personal, materiales de estudio,
//   respuestas del tutor IA ("Chat con Simon") y diagnóstico de salud del sistema.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por el barril central: `frontend/src/tipos/modelos.ts`.
//   - Consumido por `sesion_usuario.ts`, `cliente_api.ts`, vistas y componentes.
// ==============================================================================

// [BLOQUE 1 - ROLES Y AUTENTICACIÓN DE USUARIOS]:
// Restringe los 5 roles corporativos soportados por Contigo Call Center.
export type RolUsuario =
  | 'supervisor'
  | 'coordinador'
  | 'formador'
  | 'aprendiz'
  | 'colaborador'

export interface UsuarioAutenticado {
  id: number
  identificador_acceso: string
  nombre_completo: string
  clave_acceso?: string
  rol: RolUsuario
  activo: boolean
  permisos?: string[]
  areas_asignadas?: string[]
  area_sugerida_formador?: string
  tomar_en_cuenta_quiz_diario?: boolean
  fecha_registro: string
}

export interface RespuestaInicioSesion {
  mensaje: string
  token?: string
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
  tomar_en_cuenta_quiz_diario?: boolean
}

// [BLOQUE 2 - ÁREAS OPERATIVAS, DEMANDA DE PERSONAL Y MATERIALES IA]:
// Contratos de áreas, cupos solicitados por Coordinadores y base documental IA.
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
  es_transversal?: boolean
  areas_aplicacion?: string[]
  subtema?: string
  palabras_clave?: string
  tipo_documento_objetivo?: string
  fecha_carga?: string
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

// [BLOQUE 3 - TUTOR IA ("CHAT CON SIMON") Y DIAGNÓSTICO INTEGRAL]:
// Contratos de fuentes consultadas por la IA y monitoreo de infraestructura.
export interface FuenteChatIa {
  id: number
  nombre_area: string
  dia_organigrama: number
  titulo_documento: string
  tema_especifico: string
  tipo_recurso: TipoRecursoEstudio
}

export interface MayorConsultaIa {
  pregunta: string
  total_consultas: number
}

export interface RespuestaChatIa {
  respuesta: string
  motor_ia: string
  total_documentos_consultados: number
  fuentes: FuenteChatIa[]
  mayores_consultas?: MayorConsultaIa[]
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
