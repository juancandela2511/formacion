// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/formador/usar_panel_formador.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que centraliza la carga de datos y acciones administrativas del
//   panel del Formador (áreas, métricas, alertas, usuarios, quices e informes).
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarSesionUsuario` desde: `../../estados/sesion_usuario.ts`.
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Consumido por: `../VistaFormador.vue`.
// ==============================================================================

import { onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AlertaColectivaFormador,
  AnaliticaSeniorCompleta,
  AreaCapacitacion,
  DatosCrearUsuario,
  InformeCierreEspana,
  ReporteMetricasAprendiz,
  UsuarioAutenticado,
} from '../../tipos/modelos'
import type { MaterialConArea } from './utilidades_material_ia'

// Gestiona el estado global y las acciones API del panel principal del Formador.
export function usarPanelFormador() {
  const { usuarioActual, seccionFormadorActiva, cambiarSeccionFormador } = usarSesionUsuario()

  const areasDemanda = ref<AreaCapacitacion[]>([])
  const reportesAprendices = ref<ReporteMetricasAprendiz[]>([])
  const alertasColectivas = ref<AlertaColectivaFormador[]>([])
  const analiticaSenior = ref<AnaliticaSeniorCompleta | null>(null)
  const informesEspana = ref<InformeCierreEspana[]>([])
  const listaUsuarios = ref<UsuarioAutenticado[]>([])
  const incluirDiariosDashboard = ref(true)
  const cargandoMetricas = ref(false)
  const cerrandoCiclo = ref(false)
  const preguntasPorQuizDiario = ref(5)
  const materialDetalleAbierto = ref<MaterialConArea | null>(null)
  const mensajeExito = ref('')
  const mensajeError = ref('')

  // Muestra un aviso de confirmación limpiando cualquier error previo.
  function mostrarExito(msg: string): void {
    mensajeError.value = ''
    mensajeExito.value = msg
  }

  // Muestra un mensaje de error limpiando cualquier confirmación previa.
  function mostrarError(msg: string): void {
    mensajeExito.value = ''
    mensajeError.value = msg
  }

  // Carga en paralelo los catálogos, métricas, alertas, usuarios e informes del panel.
  async function cargarTodoFormador(): Promise<void> {
    cargandoMetricas.value = true
    try {
      const incluir = incluirDiariosDashboard.value
      const resultados = await Promise.allSettled([
        clienteApi.listarAreas(),
        clienteApi.listarMetricasTodosLosAprendices(incluir),
        clienteApi.listarAlertasColectivasFormador(incluir),
        clienteApi.listarUsuarios(true),
        clienteApi.obtenerConfiguracionQuiz(),
        clienteApi.listarInformesEspana(),
        clienteApi.obtenerAnaliticaSenior(incluir),
      ])

      const [resAreas, resReportes, resAlertas, resUsuarios, resCfg, resInformes, resAnalitica] = resultados
      if (resAreas.status === 'fulfilled') areasDemanda.value = resAreas.value
      if (resReportes.status === 'fulfilled') reportesAprendices.value = resReportes.value
      if (resAlertas.status === 'fulfilled') alertasColectivas.value = resAlertas.value
      if (resUsuarios.status === 'fulfilled') listaUsuarios.value = resUsuarios.value
      if (resCfg.status === 'fulfilled') preguntasPorQuizDiario.value = resCfg.value.preguntas_por_quiz_diario
      if (resInformes.status === 'fulfilled') informesEspana.value = resInformes.value
      if (resAnalitica.status === 'fulfilled') analiticaSenior.value = resAnalitica.value

      const primerFallo = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
      if (primerFallo) {
        mensajeError.value =
          primerFallo.reason instanceof Error ? primerFallo.reason.message : 'Error parcial al cargar métricas.'
      }
    } finally {
      cargandoMetricas.value = false
    }
  }

  // Alterna la inclusión de quices diarios en la analítica y recarga las métricas.
  function cambiarModoDiariosDashboard(valor: boolean): void {
    incluirDiariosDashboard.value = valor
    cargarTodoFormador()
  }

  // Persiste la cantidad de preguntas configurada para cada quiz diario.
  async function guardarPreguntasQuiz(n: number): Promise<void> {
    try {
      const res = await clienteApi.actualizarConfiguracionQuiz(n)
      preguntasPorQuizDiario.value = res.preguntas_por_quiz_diario
      mostrarExito(`Configuradas ${res.preguntas_por_quiz_diario} preguntas por cada quiz diario.`)
    } catch (e) {
      mostrarError(e instanceof Error ? e.message : 'Error al actualizar configuración de quiz.')
    }
  }

  // Ejecuta el cierre oficial del ciclo de formación y emite el Informe España.
  async function ejecutarCierre(datos: { nombreGrupo: string; observacionCalidad: string }): Promise<void> {
    cerrandoCiclo.value = true
    try {
      const inf = await clienteApi.cerrarCicloFormacionEspana({
        nombre_grupo: datos.nombreGrupo,
        formador_responsable: usuarioActual.value?.nombre_completo || 'Formador',
        observacion_calidad_espana: datos.observacionCalidad,
      })
      mostrarExito(`Ciclo «${inf.nombre_grupo}» cerrado. Memoria liberada e Informe España emitido.`)
      await cargarTodoFormador()
    } catch (e) {
      mostrarError(e instanceof Error ? e.message : 'Error al cerrar ciclo.')
    } finally {
      cerrandoCiclo.value = false
    }
  }

  // Registra un nuevo miembro de personal y refresca el directorio.
  async function crearUsuario(datos: DatosCrearUsuario): Promise<void> {
    try {
      const u = await clienteApi.crearUsuario(datos)
      mostrarExito(`Personal registrado: ${u.nombre_completo} (${u.rol}).`)
      await cargarTodoFormador()
    } catch (e) {
      mostrarError(e instanceof Error ? e.message : 'Error al registrar personal.')
    }
  }

  // Habilita o deshabilita el acceso de un usuario existente.
  async function alternarEstadoUsuario(u: UsuarioAutenticado): Promise<void> {
    try {
      await clienteApi.actualizarPermisosUsuario(u.id, { activo: !u.activo })
      await cargarTodoFormador()
    } catch (e) {
      mostrarError(e instanceof Error ? e.message : 'Error al actualizar estado del usuario.')
    }
  }

  onMounted(() => cargarTodoFormador())
  watch(seccionFormadorActiva, (nuevaSeccion) => {
    if (
      nuevaSeccion === 'metricas_general' ||
      nuevaSeccion === 'contenido_ia' ||
      nuevaSeccion === 'panel_operativo'
    ) {
      cargarTodoFormador()
    }
  })

  return {
    usuarioActual,
    seccionFormadorActiva,
    cambiarSeccionFormador,
    areasDemanda,
    reportesAprendices,
    alertasColectivas,
    analiticaSenior,
    informesEspana,
    listaUsuarios,
    incluirDiariosDashboard,
    cargandoMetricas,
    cerrandoCiclo,
    preguntasPorQuizDiario,
    materialDetalleAbierto,
    mensajeExito,
    mensajeError,
    mostrarExito,
    mostrarError,
    cargarTodoFormador,
    cambiarModoDiariosDashboard,
    guardarPreguntasQuiz,
    ejecutarCierre,
    crearUsuario,
    alternarEstadoUsuario,
  }
}
