<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquesta el panel integral del **Formador (`kmrodriguez@ontime.es`)** en Vue 3
  sincronizado con todas las secciones de `BarraNavegacion.vue`:
  - `visualizacion_publicaciones`: Seguimiento de lecturas en tiempo real.
  - `registrar_personal`: Alta y gestión de usuarios y permisos.
  - `contenido_ia`: Base de conocimiento interna para la IA (`GestorMaterialCerebroIa`).
  - `contenido_bloques`: Biblioteca de material, videos y juegos para practicantes.
  - `quices_evaluaciones`: Configuración y simulador de quices y examen final.
  - `chat_ia`: Tutor conversacional alimentado con documentos internos.
  - `panel_operativo`: Resumen táctico, alertas colectivas y seguimiento diario.
  - `metricas_general`: Analítica senior, observaciones e Informe Oficial España.

¿Con qué otros archivos se conecta?
  - Importa submódulos especializados desde `./formador/`.
  - Importa `usarSesionUsuario` desde `../estados/sesion_usuario` y `clienteApi`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Importamos Vue 3, componentes de dominio, submódulos del Formador y clienteApi.
import { onMounted, ref, watch } from 'vue'
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import GestorUsuariosPermisos from '../componentes/GestorUsuariosPermisos.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import ModuloQuicesFormador from '../componentes/ModuloQuicesFormador.vue'
import ModuloVisualizacionPublicaciones from '../componentes/ModuloVisualizacionPublicaciones.vue'
import PanelAnaliticaSenior from '../componentes/PanelAnaliticaSenior.vue'
import SeccionInformeEspana from '../componentes/SeccionInformeEspana.vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AlertaColectivaFormador,
  AnaliticaSeniorCompleta,
  AreaCapacitacion,
  DatosCrearUsuario,
  InformeCierreEspana,
  ReporteMetricasAprendiz,
  UsuarioAutenticado,
} from '../tipos/modelos'
import GestorMaterialCerebroIa from './formador/GestorMaterialCerebroIa.vue'
import ModalDetalleMaterialIa from './formador/ModalDetalleMaterialIa.vue'
import PanelOperativoFormador from './formador/PanelOperativoFormador.vue'
import type { MaterialConArea } from './formador/utilidades_material_ia'

// [BLOQUE 2 - VARIABLES Y ESTADOS REACTIVOS]:
// Almacenamos áreas, reportes, analítica senior, usuarios y estado de notificaciones UI.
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

// [BLOQUE 3 - SINCRONIZACIÓN DE DATOS Y ACCIONES DEL FORMADOR]:
// Cargamos datos en paralelo con tolerancia a fallos parciales y gestionamos acciones globales.
function mostrarExito(msg: string): void {
  mensajeError.value = ''
  mensajeExito.value = msg
}

function mostrarError(msg: string): void {
  mensajeExito.value = ''
  mensajeError.value = msg
}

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

function cambiarModoDiariosDashboard(valor: boolean): void {
  incluirDiariosDashboard.value = valor
  cargarTodoFormador()
}

async function guardarPreguntasQuiz(n: number): Promise<void> {
  try {
    const res = await clienteApi.actualizarConfiguracionQuiz(n)
    preguntasPorQuizDiario.value = res.preguntas_por_quiz_diario
    mostrarExito(`Configuradas ${res.preguntas_por_quiz_diario} preguntas por cada quiz diario.`)
  } catch (e) {
    mostrarError(e instanceof Error ? e.message : 'Error al actualizar configuración de quiz.')
  }
}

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

async function crearUsuario(datos: DatosCrearUsuario): Promise<void> {
  try {
    const u = await clienteApi.crearUsuario(datos)
    mostrarExito(`Personal registrado: ${u.nombre_completo} (${u.rol}).`)
    await cargarTodoFormador()
  } catch (e) {
    mostrarError(e instanceof Error ? e.message : 'Error al registrar personal.')
  }
}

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
</script>

<!-- [BLOQUE 4 - INTERFAZ POR SECCIÓN ACTIVA DEL FORMADOR]:
Renderiza el módulo seleccionado en el menú superior y el modal de detalle de material IA. -->
<template>
  <main v-if="seccionFormadorActiva !== 'home'" class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <div v-if="mensajeExito" class="flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">
      <svg class="h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
      <span>{{ mensajeExito }}</span>
    </div>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ mensajeError }}</p>

    <ModuloVisualizacionPublicaciones v-if="seccionFormadorActiva === 'visualizacion_publicaciones'" :areas="areasDemanda" />

    <GestorUsuariosPermisos
      v-else-if="seccionFormadorActiva === 'registrar_personal'"
      :usuarios="listaUsuarios"
      rol-creador="formador"
      @crear-usuario="crearUsuario"
      @alternar-estado="alternarEstadoUsuario"
    />

    <GestorMaterialCerebroIa
      v-else-if="seccionFormadorActiva === 'contenido_ia'"
      :areas="areasDemanda"
      :nombre-formador="usuarioActual?.nombre_completo || 'Formador'"
      @actualizado="cargarTodoFormador"
      @abrir-detalle="materialDetalleAbierto = $event"
      @notificar-exito="mostrarExito"
      @notificar-error="mostrarError"
    />

    <BibliotecaContenidoAprendiz
      v-else-if="seccionFormadorActiva === 'contenido_bloques'"
      :areas-precargadas="areasDemanda"
      @actualizado="cargarTodoFormador"
    />

    <ModuloQuicesFormador
      v-else-if="seccionFormadorActiva === 'quices_evaluaciones'"
      :preguntas-por-quiz-diario="preguntasPorQuizDiario"
      @actualizar-cantidad="guardarPreguntasQuiz"
    />

    <ModuloChatTutorIa v-else-if="seccionFormadorActiva === 'chat_ia'" />

    <PanelOperativoFormador
      v-else-if="seccionFormadorActiva === 'panel_operativo'"
      :areas="areasDemanda"
      :reportes="reportesAprendices"
      :alertas="alertasColectivas"
      :nombre-formador="usuarioActual?.nombre_completo || 'Formador'"
      :mostrar-resumen-cabecera="true"
      @ir-seccion="cambiarSeccionFormador"
      @actualizado="cargarTodoFormador"
      @notificar-exito="mostrarExito"
      @notificar-error="mostrarError"
    />

    <div v-else-if="seccionFormadorActiva === 'metricas_general'" class="space-y-7">
      <PanelAnaliticaSenior
        :analitica="analiticaSenior"
        :incluir-diarios="incluirDiariosDashboard"
        :cargando="cargandoMetricas"
        @cambiar-modo-diarios="cambiarModoDiariosDashboard"
        @actualizar="cargarTodoFormador"
      />

      <PanelOperativoFormador
        :areas="areasDemanda"
        :reportes="reportesAprendices"
        :alertas="alertasColectivas"
        :nombre-formador="usuarioActual?.nombre_completo || 'Formador'"
        :mostrar-resumen-cabecera="false"
        @ir-seccion="cambiarSeccionFormador"
        @actualizado="cargarTodoFormador"
        @notificar-exito="mostrarExito"
        @notificar-error="mostrarError"
      />

      <SeccionInformeEspana
        :informes="informesEspana"
        :permitir-cerrar="true"
        :cerrando="cerrandoCiclo"
        @cerrar-ciclo="ejecutarCierre"
      />
    </div>

    <ModalDetalleMaterialIa
      :material="materialDetalleAbierto"
      @cerrar="materialDetalleAbierto = null"
    />
  </main>
</template>
