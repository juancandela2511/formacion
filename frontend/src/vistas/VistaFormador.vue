<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquesta el panel integral del **Formador (`kmrodriguez@ontime.es`)** en Vue 3
  sincronizado con todas las secciones de `BarraNavegacion.vue`.

¿Con qué otros archivos se conecta?
  - Usa la lógica de estado y acciones desde: `./formador/usar_panel_formador.ts`.
  - Importa submódulos especializados desde `./formador/` y `../componentes/`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import ConfiguracionMotorIa from '../componentes/ConfiguracionMotorIa.vue'
import GestorUsuariosPermisos from '../componentes/GestorUsuariosPermisos.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import ModuloQuicesFormador from '../componentes/ModuloQuicesFormador.vue'
import ModuloVisualizacionPublicaciones from '../componentes/ModuloVisualizacionPublicaciones.vue'
import PanelAnaliticaSenior from '../componentes/PanelAnaliticaSenior.vue'
import SeccionInformeEspana from '../componentes/SeccionInformeEspana.vue'
import GestorMaterialCerebroIa from './formador/GestorMaterialCerebroIa.vue'
import ModalDetalleMaterialIa from './formador/ModalDetalleMaterialIa.vue'
import PanelOperativoFormador from './formador/PanelOperativoFormador.vue'
import { usarPanelFormador } from './formador/usar_panel_formador'

// [BLOQUE 2 - COMPOSABLE DEL PANEL DEL FORMADOR]:
const {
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
} = usarPanelFormador()
</script>

<!-- [BLOQUE 3 - INTERFAZ POR SECCIÓN ACTIVA DEL FORMADOR]: -->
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

    <ConfiguracionMotorIa
      v-else-if="seccionFormadorActiva === 'configuracion_ia'"
      @notificar-exito="mostrarExito"
      @notificar-error="mostrarError"
    />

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
        @informe-eliminado="cargarTodoFormador"
      />
    </div>

    <ModalDetalleMaterialIa
      :material="materialDetalleAbierto"
      @cerrar="materialDetalleAbierto = null"
    />
  </main>
</template>
