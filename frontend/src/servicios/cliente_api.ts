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
  BloqueContenidoInteractivo,
  CategoriaNotificacionPc,
  ConfiguracionEvaluaciones,
  ConfirmacionLecturaUsuario,
  DatosCrearArea,
  DatosCrearUsuario,
  DiagnosticoCompletoSistema,
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  InformeCierreEspana,
  ItemVisualizacionPublicacion,
  MaterialEstudio,
  MayorConsultaIa,
  ModuloContenidoBloques,
  ObservacionDiariaFormador,
  PlantillaJuegoClasico,
  PreguntaJuegoClasico,
  PreguntaQuiz,
  PublicacionMuro,
  PublicacionVideo,
  ReporteMetricasAprendiz,
  RespuestaChatIa,
  RespuestaInicioSesion,
  RespuestaVisualizacionPublicaciones,
  ResumenGlobalSupervisor,
  RolUsuario,
  SolicitudPersonalArea,
  TipoRecursoEstudio,
  UsuarioAutenticado,
} from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos la dirección base del servidor backend en Node.js (puerto 8000 o dominio/IP en red/internet).
const ENV_URL_API = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_URL_API
function resolverUrlBaseApi(): string {
  const hostNavegador =
    typeof window !== 'undefined' && window.location.hostname ? window.location.hostname : 'localhost'
  const protocoloNavegador =
    typeof window !== 'undefined' && window.location.protocol ? window.location.protocol : 'http:'
  const esHostRemoto = hostNavegador !== 'localhost' && hostNavegador !== '127.0.0.1'

  if (ENV_URL_API === 'MISMO_ORIGEN') return ''
  if (ENV_URL_API) {
    // Si Docker inyectó http://localhost:PUERTO pero abrimos desde otra IP (ej: 192.168.220.77), adaptar el hostname automáticamente
    if (esHostRemoto && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(ENV_URL_API)) {
      return ENV_URL_API.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)/i, `$1${hostNavegador}`)
    }
    return ENV_URL_API
  }
  return esHostRemoto ? `${protocoloNavegador}//${hostNavegador}:8000` : 'http://localhost:8000'
}
const URL_BASE_API: string = resolverUrlBaseApi()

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
    datos: {
      rol?: RolUsuario
      activo?: boolean
      permisos?: string[]
      areas_asignadas?: string[]
      area_sugerida_formador?: string
      tomar_en_cuenta_quiz_diario?: boolean
    },
  ) {
    return peticionHttp<UsuarioAutenticado>(`/api/autenticacion/usuarios/${usuarioId}/permisos`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },
  editarUsuarioCompleto(
    usuarioId: number,
    datos: {
      identificador_acceso?: string
      nombre_completo?: string
      clave_acceso?: string
      rol?: RolUsuario
      activo?: boolean
      permisos?: string[]
      areas_asignadas?: string[]
      area_sugerida_formador?: string
      tomar_en_cuenta_quiz_diario?: boolean
    },
  ) {
    return peticionHttp<UsuarioAutenticado>(`/api/autenticacion/usuarios/${usuarioId}`, {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },
  eliminarUsuario(usuarioId: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/autenticacion/usuarios/${usuarioId}`,
      {
        method: 'DELETE',
      },
    )
  },
  listarUsuarios(incluirClaves = false) {
    return peticionHttp<UsuarioAutenticado[]>(
      `/api/autenticacion/usuarios${incluirClaves ? '?incluir_claves=true' : ''}`,
    )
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
  editarAreaCapacitacion(areaId: number, nombre_area: string) {
    return peticionHttp<AreaCapacitacion>(`/api/coordinador/areas/${areaId}`, {
      method: 'PUT',
      body: JSON.stringify({ nombre_area }),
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
    es_transversal?: boolean
    areas_aplicacion?: string[]
    subtema?: string
    palabras_clave?: string
    tipo_documento_objetivo?: string
    audiencia_roles?: string[]
    creado_por?: string
  }) {
    return peticionHttp<MaterialEstudio>('/api/coordinador/materiales', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  extraerTextoPdf(archivo_base64: string) {
    return peticionHttp<{ texto: string; longitud: number }>('/api/coordinador/extraer-texto-pdf', {
      method: 'POST',
      body: JSON.stringify({ archivo_base64 }),
    })
  },
  extraerTextoArchivo(datos: {
    archivo_base64: string
    nombre_archivo: string
    tipo_mime?: string
  }) {
    return peticionHttp<{
      texto: string
      longitud: number
      tipo_detectado: string
      aviso?: string
      modelo_vision?: string
    }>('/api/coordinador/extraer-texto-archivo', {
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
  listarMayoresConsultasIa() {
    return peticionHttp<MayorConsultaIa[]>('/api/coordinador/mayores-consultas-ia')
  },
  obtenerConfiguracionEvaluaciones() {
    return peticionHttp<ConfiguracionEvaluaciones>('/api/coordinador/configuracion-evaluaciones')
  },
  actualizarConfiguracionEvaluaciones(datos: Partial<ConfiguracionEvaluaciones>) {
    return peticionHttp<ConfiguracionEvaluaciones>('/api/coordinador/configuracion-evaluaciones', {
      method: 'PUT',
      body: JSON.stringify(datos),
    })
  },
  generarVideoIa(datos: {
    prompt_usuario: string
    titulo_personalizado?: string
    que_hacer_con_info?: string
    formato_salida?: FormatoSalidaContenido
    area_id?: number
    nombre_area?: string
    dia_organigrama?: number
    modo_fuente?: 'solo_prompt' | 'material_especifico' | 'todos_temas_dia' | 'arrastrar_archivo' | 'link_web'
    material_id?: number | null
    texto_adjunto_directo?: string
    nombre_archivo_adjunto?: string
    url_fuente?: string
  }) {
    return peticionHttp<{
      titulo: string
      descripcion: string
      origen_video: 'capsula_ia' | 'api_externa' | 'url_formador'
      formato_salida?: FormatoSalidaContenido
      url_video: string
      escenas_video: EscenaVideoCapsula[]
      pregunta_pausa_mitad?: PreguntaJuegoClasico | null
      duracion_estimada_segundos: number
      motor_generacion: string
      fuente_aplicada?: string
    }>('/api/coordinador/generar-video-ia', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  listarPublicacionesMuro() {
    return peticionHttp<PublicacionMuro[]>('/api/coordinador/publicaciones-muro')
  },
  crearPublicacionMuro(datos: Omit<PublicacionMuro, 'id' | 'fecha_publicacion'>) {
    return peticionHttp<PublicacionMuro>('/api/coordinador/publicaciones-muro', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarPublicacionMuro(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/publicaciones-muro/${id}`,
      { method: 'DELETE' },
    )
  },
  listarPublicacionesVideo() {
    return peticionHttp<PublicacionVideo[]>('/api/coordinador/publicaciones-video')
  },
  crearPublicacionVideo(datos: {
    area_id: number
    nombre_area: string
    dia_organigrama: number
    titulo: string
    descripcion: string
    prompt_origen?: string
    url_video?: string
    origen_video?: 'capsula_ia' | 'api_externa' | 'url_formador'
    formato_salida?: FormatoSalidaContenido
    escenas_video?: EscenaVideoCapsula[]
    pregunta_pausa_mitad?: PreguntaJuegoClasico | null
    duracion_estimada_segundos?: number
    creado_por?: string
    audiencia_roles?: string[]
  }) {
    return peticionHttp<PublicacionVideo>('/api/coordinador/publicaciones-video', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarPublicacionVideo(id: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/publicaciones-video/${id}`,
      { method: 'DELETE' },
    )
  },
  generarJuegoClasicoIa(datos: {
    tipo_juego: PlantillaJuegoClasico
    prompt_usuario: string
    area_id?: number
    nombre_area?: string
    dia_organigrama?: number
    modo_fuente?: 'solo_prompt' | 'material_especifico' | 'todos_temas_dia' | 'arrastrar_archivo'
    material_id?: number | null
    texto_adjunto_directo?: string
    nombre_archivo_adjunto?: string
    cantidad_niveles?: number
  }) {
    return peticionHttp<{
      tema_sugerido: string
      titulo_sugerido: string
      bloque: BloqueContenidoInteractivo
      bloques?: BloqueContenidoInteractivo[]
      total_niveles?: number
    }>('/api/coordinador/generar-juego-clasico-ia', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  generarJuegoIa(datos: { instruccion: string; nombre_area?: string; dia_organigrama?: number }) {
    return peticionHttp<{
      tema_sugerido: string
      titulo_sugerido: string
      bloques: BloqueContenidoInteractivo[]
    }>('/api/coordinador/generar-juego-ia', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  listarContenidoBloques() {
    return peticionHttp<ModuloContenidoBloques[]>('/api/coordinador/contenido-bloques')
  },
  crearContenidoBloques(datos: {
    area_id: number
    nombre_area: string
    dia_organigrama: number
    tema: string
    titulo: string
    creado_por?: string
    retroalimentar_ia?: boolean
    bloques: BloqueContenidoInteractivo[]
    audiencia_roles?: string[]
  }) {
    return peticionHttp<ModuloContenidoBloques>('/api/coordinador/contenido-bloques', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarContenidoBloques(moduloId: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/coordinador/contenido-bloques/${moduloId}`,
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
  generarQuizAdaptativo(
    aprendiz_id: number,
    cantidad_preguntas: number,
    opciones?: {
      dia_organigrama?: number
      es_evaluacion_final?: boolean
      material_id?: number | null
    },
  ) {
    return peticionHttp<PreguntaQuiz[]>('/api/aprendiz/generar-quiz', {
      method: 'POST',
      body: JSON.stringify({
        aprendiz_id,
        cantidad_preguntas,
        dia_organigrama: opciones?.dia_organigrama,
        es_evaluacion_final: Boolean(opciones?.es_evaluacion_final),
        material_id: opciones?.material_id || null,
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
  obtenerUrlDescargaAppPc(): string {
    return `${URL_BASE_API}/api/coordinador/descargar-app-pc`
  },
  obtenerVisualizacionPublicaciones() {
    return peticionHttp<RespuestaVisualizacionPublicaciones>(
      '/api/coordinador/visualizacion-publicaciones',
    )
  },
  listarNotificacionesPendientesUsuario(usuarioId: number, identificador = '') {
    const q = new URLSearchParams({
      usuario_id: String(usuarioId),
      identificador,
    }).toString()
    return peticionHttp<{
      usuario_id: number
      nombre_completo: string
      notificaciones: ItemVisualizacionPublicacion[]
    }>(`/api/coordinador/notificaciones-pendientes?${q}`)
  },
  listarMisNotificaciones(usuarioId: number, identificador = '') {
    const q = new URLSearchParams({
      usuario_id: String(usuarioId),
      identificador,
    }).toString()
    return peticionHttp<{
      usuario_id: number
      nombre_completo: string
      total_pendientes: number
      total_confirmadas: number
      notificaciones: ItemVisualizacionPublicacion[]
    }>(`/api/coordinador/mis-notificaciones?${q}`)
  },
  confirmarLecturaNotificacion(
    clave: string,
    datos: {
      usuario_id: number
      identificador_acceso: string
      nombre_completo: string
      rol: string
      origen_confirmacion?: 'app_pc' | 'web'
    },
  ) {
    return peticionHttp<{ confirmado: boolean; confirmacion: ConfirmacionLecturaUsuario }>(
      `/api/coordinador/notificaciones/${encodeURIComponent(clave)}/confirmar-lectura`,
      {
        method: 'POST',
        body: JSON.stringify(datos),
      },
    )
  },
  enviarNotificacionAlertaPc(datos: {
    titulo: string
    texto: string
    categoria_notificacion: CategoriaNotificacionPc
    audiencia_tipo?: string
    audiencia_area?: string
    audiencia_dia?: number | null
    audiencia_personas?: string[]
    audiencia_roles?: string[]
    creado_por?: string
  }) {
    return peticionHttp<PublicacionMuro>('/api/coordinador/notificaciones-alerta', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },
  eliminarNotificacion(clave: string) {
    return peticionHttp<{ eliminado: boolean; clave: string }>(
      `/api/coordinador/notificaciones/${encodeURIComponent(clave)}`,
      {
        method: 'DELETE',
      },
    )
  },
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos `clienteApi` por defecto.
export default clienteApi
