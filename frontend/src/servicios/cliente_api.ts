// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/cliente_api.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza todas las llamadas HTTP (`fetch`) desde el Frontend Vue 3 hacia
//   el Backend en Node.js + Express (`http://localhost:8000`) para los 4 roles.
//
// ¿Con qué otros archivos se conecta?
//   - Importa los contratos TypeScript desde: `frontend/src/tipos/modelos.ts`.
//   - Es consumido por todas las vistas y componentes interactivos.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import type { ... }`) importa los tipos de datos.
import type {
  AlertaColectivaFormador,
  AnaliticaSeniorCompleta,
  AreaCapacitacion,
  DatosCrearArea,
  DatosCrearUsuario,
  DiagnosticoCompletoSistema,
  InformeCierreEspana,
  MaterialEstudio,
  ObservacionDiariaFormador,
  PreguntaQuiz,
  ReporteMetricasAprendiz,
  RespuestaChatIa,
  RespuestaInicioSesion,
  ResumenGlobalSupervisor,
  RolUsuario,
  SolicitudPersonalArea,
  TipoRecursoEstudio,
  UsuarioAutenticado,
} from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos la dirección base del servidor backend en Node.js (puerto 8000).
const URL_BASE_API: string =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_URL_API ||
  'http://localhost:8000'

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CLIENTE HTTP FETCH)]:
// Aquí encapsulamos las peticiones JSON con manejo de errores centralizado.
async function peticionHttp<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const respuesta = await fetch(`${URL_BASE_API}${ruta}`, {
    ...opciones,
    headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
  })
  if (!respuesta.ok) {
    const err = await respuesta.json().catch(() => ({}))
    throw new Error(err.detail || `Error HTTP ${respuesta.status}`)
  }
  return (await respuesta.json()) as T
}

export const clienteApi = {
  iniciarSesion(identificador_acceso: string, clave_acceso: string) {
    return peticionHttp<RespuestaInicioSesion>('/api/autenticacion/iniciar-sesion', {
      method: 'POST',
      body: JSON.stringify({ identificador_acceso, clave_acceso }),
    })
  },
  crearUsuario(datos: DatosCrearUsuario) {
    return peticionHttp<UsuarioAutenticado>('/api/autenticacion/usuarios', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  actualizarPermisosUsuario(
    usuarioId: number,
    datos: { rol?: RolUsuario; activo?: boolean; permisos?: string[]; areas_asignadas?: string[]; area_sugerida_formador?: string },
  ) {
    return peticionHttp<UsuarioAutenticado>(`/api/autenticacion/usuarios/${usuarioId}/permisos`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },
  listarUsuarios() {
    return peticionHttp<UsuarioAutenticado[]>('/api/autenticacion/usuarios')
  },
  listarAreas() {
    return peticionHttp<AreaCapacitacion[]>('/api/coordinador/areas')
  },
  crearAreaCapacitacion(datos: DatosCrearArea) {
    return peticionHttp<AreaCapacitacion>('/api/coordinador/areas', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  crearSolicitudPersonal(datos: { area_id: number; coordinador_correo: string; coordinador_nombre: string; cantidad_personal: number; caracteristicas_personal: string }) {
    return peticionHttp<SolicitudPersonalArea>('/api/coordinador/solicitudes', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarSolicitudPersonal(solicitudId: number) {
    return peticionHttp<{ eliminada: boolean; id: number }>(`/api/coordinador/solicitudes/${solicitudId}`, {
      method: 'DELETE',
    })
  },
  actualizarPrioridadArea(areaId: number, datos: Record<string, unknown>) {
    return peticionHttp<AreaCapacitacion>(`/api/coordinador/areas/${areaId}/prioridad`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },
  obtenerConfiguracionQuiz() {
    return peticionHttp<{ preguntas_por_quiz_diario: number }>('/api/coordinador/configuracion-quiz')
  },
  actualizarConfiguracionQuiz(preguntas_por_quiz_diario: number) {
    return peticionHttp<{ preguntas_por_quiz_diario: number }>('/api/coordinador/configuracion-quiz', {
      method: 'PUT',
      body: JSON.stringify({ preguntas_por_quiz_diario }),
    })
  },
  cargarMaterialEstudio(datos: {
    area_id: number
    dia_organigrama: number
    titulo_documento: string
    tema_especifico: string
    contenido_texto: string
    tipo_recurso?: TipoRecursoEstudio
    nombre_archivo?: string
    archivo_base64?: string
  }) {
    return peticionHttp<MaterialEstudio>('/api/coordinador/materiales', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarMaterialEstudio(materialId: number) {
    return peticionHttp<{ eliminado: boolean; id: number; mensaje: string }>(
      `/api/coordinador/materiales/${materialId}`,
      {
        method: 'DELETE',
      },
    )
  },
  conversarConTutorIa(datos: {
    mensaje: string
    rol_usuario: string
    nombre_usuario: string
    area_filtro?: string
    dia_filtro?: number
    historial?: Array<{ emisor: 'usuario' | 'ia'; texto: string }>
  }) {
    return peticionHttp<RespuestaChatIa>('/api/coordinador/chat-ia', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  registrarObservacionDiaria(datos: { aprendiz_id: number; formador_nombre?: string; dia_organigrama: number; fortalezas_detectadas: string; habilidades_a_reforzar: string; area_sugerida: string; observacion_detallada: string }) {
    return peticionHttp<ObservacionDiariaFormador>('/api/coordinador/observaciones', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  listarObservaciones(aprendizId?: number) {
    return peticionHttp<ObservacionDiariaFormador[]>(`/api/coordinador/observaciones${aprendizId ? `?aprendiz_id=${aprendizId}` : ''}`)
  },
  cerrarCicloFormacionEspana(datos: { nombre_grupo: string; formador_responsable: string; observacion_calidad_espana: string }) {
    return peticionHttp<InformeCierreEspana>('/api/coordinador/cerrar-ciclo', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  listarInformesEspana() {
    return peticionHttp<InformeCierreEspana[]>('/api/coordinador/informes-espana')
  },
  generarQuizAdaptativo(aprendiz_id: number, cantidad_preguntas: number, opciones?: { dia_organigrama?: number; es_evaluacion_final?: boolean }) {
    return peticionHttp<PreguntaQuiz[]>('/api/aprendiz/generar-quiz', {
      method: 'POST',
      body: JSON.stringify({
        aprendiz_id,
        cantidad_preguntas,
        dia_organigrama: opciones?.dia_organigrama,
        es_evaluacion_final: Boolean(opciones?.es_evaluacion_final),
      }),
    })
  },
  responderPregunta(datos: { pregunta_id: number; aprendiz_id: number; indice_elegido: number; tiempo_segundos: number }) {
    return peticionHttp<PreguntaQuiz>('/api/aprendiz/responder', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  reportarAlertaCamara(sesion_id: number) {
    return peticionHttp<{ registrado: boolean; alertas_acumuladas: number; mensaje: string }>('/api/aprendiz/alerta-camara', {
      method: 'POST',
      body: JSON.stringify({ sesion_id }),
    })
  },
  obtenerMetricasAprendiz(aprendizId: number) {
    return peticionHttp<ReporteMetricasAprendiz>(`/api/metricas/aprendiz/${aprendizId}`)
  },
  listarMetricasTodosLosAprendices() {
    return peticionHttp<ReporteMetricasAprendiz[]>('/api/metricas/aprendices')
  },
  listarAlertasColectivasFormador() {
    return peticionHttp<AlertaColectivaFormador[]>('/api/metricas/alertas-formador')
  },
  obtenerResumenSupervisor() {
    return peticionHttp<ResumenGlobalSupervisor>('/api/metricas/resumen-supervisor')
  },
  obtenerAnaliticaSenior() {
    return peticionHttp<AnaliticaSeniorCompleta>('/api/metricas/analitica-senior')
  },
  obtenerEstadoSistema() {
    return peticionHttp<DiagnosticoCompletoSistema>('/api/salud')
  },
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos `clienteApi` por defecto.
export default clienteApi
