<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaAprendiz.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el panel del **Practicante (`practicante` / clave `123`)** en Vue 3:
  1. Permite seleccionar el día y presentar el quiz unitario diario (con la
     cantidad de preguntas configurada por el Formador) o la Evaluación Final.
  2. Activa la cámara anti-fraude (`SupervisorCamaraProctoring.vue`); si detecta
     2 personas viendo la pantalla, bloquea inmediatamente el cuestionario.
  3. Muestra qué áreas y operaciones específicas debe reforzar (`TarjetaAfinidad.vue`).

¿Con qué otros archivos se conecta?
  - Importa `SupervisorCamaraProctoring`, `TarjetaAfinidad` y `TarjetaPregunta`.
  - Importa `clienteApi` y `usarSesionUsuario`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import SupervisorCamaraProctoring from '../componentes/SupervisorCamaraProctoring.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import TarjetaPregunta from '../componentes/TarjetaPregunta.vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { PreguntaQuiz, ReporteMetricasAprendiz } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí guardamos el día elegido, las preguntas del quiz, el bloqueo por cámara y el reporte.
const {
  usuarioActual,
  seccionFormadorActiva,
  cambiarSeccionFormador,
  establecerQuizEnCurso,
  actualizarRolUsuarioActual,
} = usarSesionUsuario()
const mensajeAscensoColaborador = ref<string>('')
const diaOrganigramaElegido = ref<number>(1)
const cantidadElegida = ref<number>(5)
const modoEvaluacionFinal = ref<boolean>(false)

const preguntasQuiz = ref<PreguntaQuiz[]>([])
const indicePreguntaActual = ref<number>(0)
const generandoQuiz = ref<boolean>(false)
const enviandoRespuesta = ref<boolean>(false)
const reporteMiAvance = ref<ReporteMetricasAprendiz | null>(null)
const mensajeError = ref<string>('')

const cuestionarioBloqueadoPorCamara = ref<boolean>(false)
const personasFrenteAPantalla = ref<number>(1)
const motivoBloqueoCamara = ref<string>('')
const verTablaPlan12Dias = ref<boolean>(false)
const mensajeReinicioPorFoco = ref<string>('')
const proteccionFocoActiva = ref<boolean>(false)
let timerActivarProteccionFoco: ReturnType<typeof setTimeout> | null = null

type PestanaAprendiz =
  | 'publicaciones'
  | 'contenido'
  | 'videos'
  | 'juegos'
  | 'quices_diarios'
  | 'evaluacion_final'
  | 'mi_progreso'
const pestanaAprendiz = ref<PestanaAprendiz>('publicaciones')

const evaluacionesDiariasActivas = ref<boolean>(true)
const diasHabilitadosFormador = ref<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])

watch(
  seccionFormadorActiva,
  (sec) => {
    if (tieneQuizActivoSinTerminar.value) return
    if (sec === 'contenido_bloques' || sec === 'contenido_ia') {
      pestanaAprendiz.value = 'contenido'
    } else if (sec === 'dashboard') {
      if (pestanaAprendiz.value === 'contenido' || pestanaAprendiz.value === 'juegos') {
        pestanaAprendiz.value = 'quices_diarios'
      }
    }
  },
)

function cambiarPestanaAprendiz(nueva: PestanaAprendiz): void {
  if (tieneQuizActivoSinTerminar.value) return
  if (seccionFormadorActiva.value === 'chat_ia') {
    cambiarSeccionFormador('dashboard')
  }
  pestanaAprendiz.value = nueva
}

const planOficial12Dias = [
  { dia: 1, modulo: 'Inducción y contexto logístico', contenidos: 'Ontime, funciones del gestor, geografía de España, provincias, códigos postales y horarios.', evidencia: 'Identifica correctamente los actores, las zonas y los conceptos básicos del servicio.' },
  { dia: 2, modulo: 'Fundamentos logísticos y líneas de servicio', contenidos: 'Logística integral, recogidas, entregas, tránsito, expediciones y diferencias entre XS, XP y XL.', evidencia: 'Resuelve casos y selecciona correctamente el servicio aplicable.' },
  { dia: 3, modulo: 'Sistema Alina — XS', contenidos: 'Navegación, búsqueda de envíos, estados, seguimiento, histórico y trazabilidad.', evidencia: 'Localiza un envío, interpreta su estado y explica el siguiente paso.' },
  { dia: 4, modulo: 'Gestión de incidencias XS', contenidos: 'Tipos de incidencias, actuaciones, devoluciones, pendientes de llegada y comentarios de delegaciones.', evidencia: 'Diagnostica incidencias y determina la actuación correcta según el procedimiento.' },
  { dia: 5, modulo: 'Recogidas, creación y filtros XS', contenidos: 'Creación de envíos y recogidas, horarios, recogidas fijas, filtros e informes operativos.', evidencia: 'Ejecuta una gestión simulada y selecciona los filtros adecuados sin errores críticos.' },
  { dia: 6, modulo: 'Sistema Padua — recogidas XP/XL', contenidos: 'Navegación, gestión de recogidas, recogidas manuales, servicios directos y horarios.', evidencia: 'Gestiona solicitudes y valida los datos necesarios antes de ejecutar.' },
  { dia: 7, modulo: 'Expediciones XP/XL', contenidos: 'Histórico, bultos, tracking, eventos, POD, incidencias, viajes y devoluciones.', evidencia: 'Consulta expediciones, interpreta eventos y documenta la actuación correspondiente.' },
  { dia: 8, modulo: 'Atención al cliente y aplicativos', contenidos: 'Genesys, correo, documentación de consulta, comunicación y registro de gestiones.', evidencia: 'Resuelve simulaciones de llamadas y redacta correos claros y completos.' },
  { dia: 9, modulo: 'Operativas específicas de clientes', contenidos: 'Clientes Top y otros segmentos, delegaciones, gestores, KAM, intranet y procedimientos particulares.', evidencia: 'Encuentra y aplica la normativa específica correcta.' },
  { dia: 10, modulo: 'Simulación integral de operación', contenidos: 'Combinación de incidencias, recogidas, expediciones, correos, llamadas y prioridades.', evidencia: 'Gestiona individualmente una cola de casos con precisión y trazabilidad.' },
  { dia: 11, modulo: 'Evaluación diagnóstica y refuerzo', contenidos: 'Identificación de brechas individuales y refuerzo dirigido por competencia.', evidencia: 'Supera nuevamente las pruebas de las habilidades que no había demostrado.' },
  { dia: 12, modulo: 'Certificación final', contenidos: 'Examen teórico, ejercicios en aplicativos, casos integrados y comunicación con clientes.', evidencia: 'Obtiene la nota mínima (85/100 global) y supera todos los criterios eliminatorios.' },
]

const diaSeleccionadoInfo = computed(
  () => planOficial12Dias.find((p) => p.dia === diaOrganigramaElegido.value) || planOficial12Dias[0],
)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí generamos quices con la IA, controlamos el bloqueo por cámara y el bloqueo del Chat IA durante un quiz.
const preguntaActiva = computed<PreguntaQuiz | null>(() => preguntasQuiz.value[indicePreguntaActual.value] || null)
const quizFinalizado = computed<boolean>(() => preguntasQuiz.value.length > 0 && preguntasQuiz.value.every((p) => p.respondida))
const tieneQuizActivoSinTerminar = computed<boolean>(() => preguntasQuiz.value.length > 0 && !quizFinalizado.value)
const fallosDeLaSesion = computed<PreguntaQuiz[]>(() => preguntasQuiz.value.filter((p) => p.respondida && p.es_correcta === false))
const aciertosDeLaSesion = computed<PreguntaQuiz[]>(() => preguntasQuiz.value.filter((p) => p.respondida && p.es_correcta === true))

watch(
  tieneQuizActivoSinTerminar,
  (activo) => {
    establecerQuizEnCurso(activo)
    if (timerActivarProteccionFoco) {
      clearTimeout(timerActivarProteccionFoco)
      timerActivarProteccionFoco = null
    }
    if (activo) {
      // Pequeño margen inicial para que el permiso de cámara o transición a pantalla completa no dispare falso positivo
      timerActivarProteccionFoco = setTimeout(() => {
        if (tieneQuizActivoSinTerminar.value) {
          proteccionFocoActiva.value = true
        }
      }, 1500)
    } else {
      proteccionFocoActiva.value = false
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
    }
  },
  { immediate: true },
)

function reiniciarEvaluacionPorCambioPestana(motivo: string): void {
  if (!tieneQuizActivoSinTerminar.value || !proteccionFocoActiva.value) return
  proteccionFocoActiva.value = false
  preguntasQuiz.value = []
  indicePreguntaActual.value = 0
  cuestionarioBloqueadoPorCamara.value = false
  establecerQuizEnCurso(false)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
  mensajeReinicioPorFoco.value = motivo
}

function alCambiarVisibilidadPestana(): void {
  if (document.hidden && tieneQuizActivoSinTerminar.value && proteccionFocoActiva.value) {
    reiniciarEvaluacionPorCambioPestana(
      'Evaluación reiniciada: cambiaste de pestaña o minimizaste la ventana durante la prueba. Para presentar la evaluación debes permanecer en esta pantalla sin ventanas en segundo plano.',
    )
  }
}

function alPerderFocoVentana(): void {
  if (tieneQuizActivoSinTerminar.value && proteccionFocoActiva.value) {
    reiniciarEvaluacionPorCambioPestana(
      'Evaluación reiniciada: saliste de la ventana del examen o abriste otra aplicación en segundo plano. Mantén esta pantalla activa durante toda la prueba.',
    )
  }
}

function alSalirPantallaCompleta(): void {
  if (!document.fullscreenElement && tieneQuizActivoSinTerminar.value && proteccionFocoActiva.value) {
    reiniciarEvaluacionPorCambioPestana(
      'Evaluación reiniciada: saliste del modo pantalla completa durante la prueba.',
    )
  }
}

onBeforeUnmount(() => {
  establecerQuizEnCurso(false)
  if (timerActivarProteccionFoco) clearTimeout(timerActivarProteccionFoco)
  document.removeEventListener('visibilitychange', alCambiarVisibilidadPestana)
  window.removeEventListener('blur', alPerderFocoVentana)
  document.removeEventListener('fullscreenchange', alSalirPantallaCompleta)
})

async function cargarMisMetricas(): Promise<void> {
  if (!usuarioActual.value) return
  try {
    const [rep, cfgEval] = await Promise.all([
      clienteApi.obtenerMetricasAprendiz(usuarioActual.value.id),
      clienteApi.obtenerConfiguracionEvaluaciones(),
    ])
    reporteMiAvance.value = rep
    cantidadElegida.value = cfgEval.preguntas_por_quiz_diario
    evaluacionesDiariasActivas.value = cfgEval.evaluaciones_diarias_activas
    diasHabilitadosFormador.value =
      Array.isArray(cfgEval.dias_habilitados) && cfgEval.dias_habilitados.length > 0
        ? cfgEval.dias_habilitados
        : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar métricas.'
  }
}

async function iniciarQuiz(esFinal: boolean): Promise<void> {
  if (!usuarioActual.value) return
  mensajeError.value = ''
  mensajeReinicioPorFoco.value = ''
  modoEvaluacionFinal.value = esFinal
  generandoQuiz.value = true
  try {
    // Activar pantalla completa para evitar ventanas o pestañas en segundo plano
    if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {})
    }
    const cantidad = esFinal ? Math.max(6, cantidadElegida.value) : cantidadElegida.value
    preguntasQuiz.value = await clienteApi.generarQuizAdaptativo(usuarioActual.value.id, cantidad, {
      dia_organigrama: esFinal ? undefined : diaOrganigramaElegido.value,
      es_evaluacion_final: esFinal,
    })
    indicePreguntaActual.value = 0
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al generar el cuestionario.'
  } finally {
    generandoQuiz.value = false
  }
}

async function manejarCambioBloqueoCamara(datos: { bloqueado: boolean; personasDetectadas: number; motivo: string }): Promise<void> {
  const estabaDesbloqueado = !cuestionarioBloqueadoPorCamara.value
  cuestionarioBloqueadoPorCamara.value = datos.bloqueado
  personasFrenteAPantalla.value = datos.personasDetectadas
  motivoBloqueoCamara.value = datos.motivo
  if (datos.bloqueado && estabaDesbloqueado && preguntaActiva.value) {
    await clienteApi.reportarAlertaCamara(preguntaActiva.value.sesion_id).catch(() => {})
  }
}

async function registrarRespuestaAprendiz(datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): Promise<void> {
  if (!usuarioActual.value || cuestionarioBloqueadoPorCamara.value) return
  enviandoRespuesta.value = true
  try {
    const actualizada = await clienteApi.responderPregunta({
      pregunta_id: datos.preguntaId,
      aprendiz_id: usuarioActual.value.id,
      indice_elegido: datos.indiceElegido,
      tiempo_segundos: datos.tiempoSegundos,
    })
    preguntasQuiz.value[indicePreguntaActual.value] = actualizada
    if (actualizada.ascendido_a_colaborador || actualizada.nuevo_rol === 'colaborador') {
      actualizarRolUsuarioActual('colaborador')
      const nota = actualizada.porcentaje_evaluacion_final_sesion
      mensajeAscensoColaborador.value = `¡Felicitaciones! Aprobaste la Evaluación Final${nota !== null && nota !== undefined ? ` con ${nota}%` : ''} y tu rol cambió automáticamente de Practicante a Colaborador.`
    }
    await cargarMisMetricas()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar respuesta.'
  } finally {
    enviandoRespuesta.value = false
  }
}

onMounted(() => {
  cargarMisMetricas()
  document.addEventListener('visibilitychange', alCambiarVisibilidadPestana)
  window.addEventListener('blur', alPerderFocoVentana)
  document.addEventListener('fullscreenchange', alSalirPantallaCompleta)
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el apartado del Practicante organizado en 5 módulos separados:
  1. Contenido de Estudio (tarjetas con botón abajo)
  2. Juegos y Actividades Interactivas (las 3 actividades identificadas)
  3. Quices Diarios (D1 a D12)
  4. Evaluación Final Oficial (certificación aparte)
  5. Mi Progreso y Afinidad -->
<template>
  <main class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <!-- ALERTA DE REINICIO AUTOMÁTICO POR CAMBIO DE PESTAÑA / SEGUNDO PLANO -->
    <div
      v-if="mensajeReinicioPorFoco"
      class="flex flex-wrap items-center justify-between gap-3 rounded-[1.75rem] border-2 border-rose-400 bg-rose-50 px-5 py-3.5 text-xs font-extrabold text-rose-900 shadow-sm"
    >
      <div class="flex items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </span>
        <span>{{ mensajeReinicioPorFoco }}</span>
      </div>
      <button
        type="button"
        @click="mensajeReinicioPorFoco = ''"
        class="rounded-full bg-rose-200 px-3 py-1 text-[11px] font-black text-rose-950 hover:bg-rose-300"
      >
        Entendido
      </button>
    </div>

    <!-- APARTADO CHAT CON IA RETROALIMENTADA (Deshabilitado si resuelve un quiz) -->
    <ModuloChatTutorIa v-if="seccionFormadorActiva === 'chat_ia' && !tieneQuizActivoSinTerminar" />

    <!-- PANEL PRINCIPAL DEL APRENDIZ CON SUB-PESTAÑAS CLARAMENTE SEPARADAS -->
    <template v-else>
      <!-- Barra de Navegación Organizada del Aprendiz -->
      <nav
        v-if="!tieneQuizActivoSinTerminar"
        class="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] border border-slate-200/90 bg-white p-3 shadow-sm"
      >
        <div class="flex flex-wrap items-center gap-2">
          <!-- 0. Visualización del Contenido Estructurado -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('publicaciones')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'publicaciones'
                ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200'
                : 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-900'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            <span>Contenido Estructurado</span>
          </button>

          <!-- 1. Material de retroalimentación y enlaces -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('contenido')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'contenido'
                ? 'bg-[#26287A] text-white shadow-md ring-2 ring-indigo-200'
                : 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
            <span>1. Material y Enlaces</span>
          </button>

          <!-- 2. Publicaciones de Contenido (Videos / Multimedia) -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('videos')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'videos'
                ? 'bg-sky-600 text-white shadow-md ring-2 ring-sky-200'
                : 'bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-900'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            <span>2. Videos y Publicaciones</span>
          </button>

          <!-- 3. Juegos y Actividades Interactivas -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('juegos')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'juegos'
                ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200'
                : 'bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/></svg>
            <span>3. Juegos Interactivos</span>
          </button>

          <!-- 4A. Evaluaciones Diarias (Opcionales según avance) -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('quices_diarios')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'quices_diarios'
                ? 'bg-teal-600 text-white shadow-md ring-2 ring-teal-200'
                : 'bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-900'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span>4. Evaluaciones Diarias</span>
          </button>

          <!-- 4B. Evaluación Final Oficial (Siempre disponible) -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('evaluacion_final')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'evaluacion_final'
                ? 'bg-slate-900 text-white shadow-md ring-2 ring-slate-300'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
            <span>Evaluación Final</span>
          </button>

          <!-- 5. Mi Progreso y Afinidad -->
          <button
            type="button"
            @click="cambiarPestanaAprendiz('mi_progreso')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black transition-all"
            :class="
              pestanaAprendiz === 'mi_progreso'
                ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200'
                : 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>Mi Progreso y Afinidad</span>
          </button>
        </div>

        <span
          v-if="reporteMiAvance && reporteMiAvance.total_respuestas > 0"
          class="rounded-full bg-indigo-50 px-4 py-1.5 text-xs font-black text-[#26287A]"
        >
          Precisión actual: {{ reporteMiAvance.porcentaje_acierto_global }}%
        </span>
      </nav>

      <!-- =====================================================================
           PESTAÑA 0: MURO DE PUBLICACIONES (ESTILO FACEBOOK)
      ====================================================================== -->
      <BibliotecaContenidoAprendiz
        v-if="pestanaAprendiz === 'publicaciones' && !tieneQuizActivoSinTerminar"
        seccion-inicial="muro_publicaciones"
        :ocultar-pestanas-internas="true"
      />

      <!-- =====================================================================
           PESTAÑA 1: MATERIAL DE RETROALIMENTACIÓN Y ENLACES
      ====================================================================== -->
      <BibliotecaContenidoAprendiz
        v-else-if="pestanaAprendiz === 'contenido' && !tieneQuizActivoSinTerminar"
        seccion-inicial="documentos_estudio"
        :ocultar-pestanas-internas="true"
      />

      <!-- =====================================================================
           PESTAÑA 2: PUBLICACIONES DE CONTENIDO (VIDEOS / MULTIMEDIA)
      ====================================================================== -->
      <BibliotecaContenidoAprendiz
        v-else-if="pestanaAprendiz === 'videos' && !tieneQuizActivoSinTerminar"
        seccion-inicial="publicaciones_video"
        :ocultar-pestanas-internas="true"
      />

      <!-- =====================================================================
           PESTAÑA 3: ACTIVIDADES INTERACTIVAS Y JUEGOS
      ====================================================================== -->
      <BibliotecaContenidoAprendiz
        v-else-if="pestanaAprendiz === 'juegos' && !tieneQuizActivoSinTerminar"
        seccion-inicial="juegos_interactivos"
        :ocultar-pestanas-internas="true"
      />

      <!-- =====================================================================
           PESTAÑA 3: QUICES DIARIOS (D1 A D12 — APARTADO EXCLUSIVO)
      ====================================================================== -->
      <div
        v-else-if="(pestanaAprendiz === 'quices_diarios' && !tieneQuizActivoSinTerminar) || (tieneQuizActivoSinTerminar && !modoEvaluacionFinal)"
        class="space-y-6"
      >
        <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7">
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div class="flex items-center gap-3.5">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-600 text-base font-black text-white shadow-sm ring-4 ring-teal-100">
                D{{ diaOrganigramaElegido }}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-teal-100 px-3 py-0.5 text-[11px] font-black uppercase text-teal-900">
                    Quices Diarios de Práctica
                  </span>
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-extrabold"
                    :class="
                      reporteMiAvance?.tomar_en_cuenta_quiz_diario
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    "
                  >
                    {{
                      reporteMiAvance?.tomar_en_cuenta_quiz_diario
                        ? 'Suma como refuerzo en tu seguimiento'
                        : 'Modo práctica provisional'
                    }}
                  </span>
                </div>
                <h2 class="mt-1 text-base font-black text-slate-900">
                  Día {{ diaSeleccionadoInfo.dia }} — {{ diaSeleccionadoInfo.modulo }}
                </h2>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                @click="verTablaPlan12Dias = !verTablaPlan12Dias"
                class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-extrabold text-[#26287A] hover:bg-indigo-100"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <span>{{ verTablaPlan12Dias ? 'Ocultar Plan 12 Días' : 'Ver Plan 12 Días' }}</span>
              </button>

              <button
                type="button"
                :disabled="generandoQuiz || tieneQuizActivoSinTerminar || !evaluacionesDiariasActivas || !diasHabilitadosFormador.includes(diaOrganigramaElegido)"
                @click="iniciarQuiz(false)"
                class="inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-teal-700 disabled:opacity-50"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                <span>
                  {{
                    !evaluacionesDiariasActivas
                      ? 'Evaluaciones Diarias Pausadas por Formador'
                      : !diasHabilitadosFormador.includes(diaOrganigramaElegido)
                        ? `Día ${diaOrganigramaElegido} aún no habilitado`
                        : generandoQuiz && !modoEvaluacionFinal
                          ? 'Generando Quiz...'
                          : `Iniciar Quiz Diario D${diaOrganigramaElegido} (${cantidadElegida} preg.)`
                  }}
                </span>
              </button>
            </div>
          </div>

          <!-- Selector Circular de los 12 Días del Plan -->
          <div class="mt-5">
            <p class="mb-2 text-[11px] font-black uppercase tracking-wider text-slate-500">
              Selecciona el día del plan formativo (D1 a D12):
            </p>
            <div class="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
              <button
                v-for="dia in 12"
                :key="dia"
                type="button"
                :disabled="tieneQuizActivoSinTerminar"
                @click="diaOrganigramaElegido = dia"
                class="flex h-11 w-full items-center justify-center rounded-full border text-xs font-black transition-all disabled:opacity-50"
                :class="
                  diaOrganigramaElegido === dia
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm ring-4 ring-teal-100'
                    : (reporteMiAvance?.dias_completados || []).includes(dia)
                      ? 'border-indigo-300 bg-indigo-50 text-[#26287A]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                "
              >
                D{{ dia }}
              </button>
            </div>
          </div>

          <!-- Detalle del Día Elegido -->
          <div class="mt-4 rounded-[1.75rem] border border-teal-100 bg-teal-50/40 p-4 text-xs">
            <p class="font-black text-teal-950">
              Contenidos evaluados en Día {{ diaSeleccionadoInfo.dia }}:
            </p>
            <p class="mt-1 text-slate-700">{{ diaSeleccionadoInfo.contenidos }}</p>
            <p class="mt-1.5 font-semibold text-teal-800">
              Evidencia esperada: {{ diaSeleccionadoInfo.evidencia }}
            </p>
          </div>

          <!-- Tabla desplegable de los 12 días -->
          <div v-if="verTablaPlan12Dias" class="mt-4 overflow-x-auto rounded-[1.5rem] border border-slate-200">
            <table class="w-full text-left text-xs">
              <thead class="bg-[#26287A] text-white">
                <tr>
                  <th class="px-3.5 py-2.5 font-extrabold">Día</th>
                  <th class="px-3.5 py-2.5 font-extrabold">Módulo</th>
                  <th class="px-3.5 py-2.5 font-extrabold">Contenidos</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 bg-white">
                <tr v-for="p in planOficial12Dias" :key="p.dia" :class="p.dia === diaOrganigramaElegido ? 'bg-teal-50/70' : ''">
                  <td class="px-3.5 py-2 font-extrabold text-[#26287A]">D{{ p.dia }}</td>
                  <td class="px-3.5 py-2 font-bold text-slate-900">{{ p.modulo }}</td>
                  <td class="px-3.5 py-2 text-slate-700">{{ p.contenidos }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p v-if="mensajeError" class="mt-4 rounded-full bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-700">{{ mensajeError }}</p>
        </section>

        <!-- Zona de Ejecución del Quiz Diario -->
        <template v-if="!modoEvaluacionFinal && preguntasQuiz.length > 0">
          <SupervisorCamaraProctoring :activo="preguntasQuiz.length > 0" @cambio-bloqueo="manejarCambioBloqueoCamara" />

          <section v-if="preguntaActiva" class="relative space-y-4">
            <div v-if="cuestionarioBloqueadoPorCamara" class="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[2.25rem] border-2 border-rose-600 bg-slate-950/90 p-8 text-center text-white backdrop-blur-md">
              <div class="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg">
                <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <h3 class="mt-4 text-lg font-black">CUESTIONARIO BLOQUEADO POR CÁMARA</h3>
              <p class="mt-2 max-w-md text-xs text-rose-200">
                {{ motivoBloqueoCamara || `Se identificaron ${personasFrenteAPantalla} personas viendo la pantalla.` }}
              </p>
            </div>

            <TarjetaPregunta :pregunta="preguntaActiva" :numero-actual="indicePreguntaActual + 1" :total-preguntas="preguntasQuiz.length" :enviando-respuesta="enviandoRespuesta" :bloqueado-por-camara="cuestionarioBloqueadoPorCamara" @responder="registrarRespuestaAprendiz" />

            <div class="flex items-center justify-between">
              <button type="button" :disabled="indicePreguntaActual === 0 || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual--" class="rounded-full border border-slate-300 bg-white px-6 py-2 text-xs font-extrabold text-slate-700 disabled:opacity-40">← Anterior</button>
              <button v-if="indicePreguntaActual < preguntasQuiz.length - 1" type="button" :disabled="!preguntaActiva.respondida || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual++" class="rounded-full bg-[#26287A] px-7 py-2 text-xs font-extrabold text-white disabled:opacity-40">Siguiente →</button>
            </div>
          </section>

          <section v-if="quizFinalizado" class="rounded-[2.25rem] border border-indigo-200 bg-indigo-50/70 p-6 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <span class="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                </span>
                <h3 class="text-base font-black text-indigo-950">Quiz Diario Completado</h3>
              </div>
              <div class="flex gap-2 text-xs font-black">
                <span class="inline-flex items-center gap-1 rounded-full bg-emerald-200 px-3.5 py-1 text-emerald-950">{{ aciertosDeLaSesion.length }} Bien</span>
                <span class="inline-flex items-center gap-1 rounded-full bg-rose-200 px-3.5 py-1 text-rose-950">{{ fallosDeLaSesion.length }} Mal</span>
              </div>
            </div>
            <div v-if="fallosDeLaSesion.length" class="mt-3 space-y-2">
              <div v-for="fallo in fallosDeLaSesion" :key="fallo.id" class="rounded-2xl border border-rose-200 bg-white p-3.5 text-xs">
                <p class="font-extrabold text-rose-800">{{ fallo.enunciado_pregunta }}</p>
                <p class="mt-1 text-slate-700">{{ fallo.explicacion_refuerzo }}</p>
              </div>
            </div>
          </section>
        </template>
      </div>

      <!-- =====================================================================
           PESTAÑA 4: EVALUACIÓN FINAL OFICIAL (CERTIFICACIÓN TOTALMENTE APARTE)
      ====================================================================== -->
      <div
        v-else-if="(pestanaAprendiz === 'evaluacion_final' && !tieneQuizActivoSinTerminar) || (tieneQuizActivoSinTerminar && modoEvaluacionFinal)"
        class="space-y-6"
      >
        <section class="rounded-[2.25rem] border-2 border-[#26287A]/20 bg-gradient-to-br from-[#26287A] via-[#21256b] to-slate-900 p-7 text-white shadow-xl sm:p-8">
          <div class="flex flex-wrap items-start justify-between gap-6">
            <div class="max-w-2xl space-y-3">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-indigo-100">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                  Certificación Final Ontime
                </span>
                <span class="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-black text-emerald-200">
                  Nota mínima aprobatoria: 85%
                </span>
              </div>

              <h2 class="text-2xl font-black tracking-tight">
                Evaluación Final Oficial de Certificación
              </h2>
              <p class="text-xs leading-relaxed text-indigo-100/90">
                Esta evaluación oficial define tu calificación definitiva y tu afinidad operativa real en el Dashboard de Coordinación. Se genera exclusivamente con el material oficial subido por tu Formador y exige supervisión activa por cámara durante todo el examen.
              </p>

              <!-- 4 Criterios / Componentes de Certificación -->
              <div class="grid gap-2.5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3">
                  <p class="text-[10px] font-black uppercase text-emerald-300">Componente 1</p>
                  <p class="mt-0.5 text-xs font-extrabold">Dominio Teórico</p>
                </div>
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3">
                  <p class="text-[10px] font-black uppercase text-emerald-300">Componente 2</p>
                  <p class="mt-0.5 text-xs font-extrabold">Aplicativos Operativos</p>
                </div>
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3">
                  <p class="text-[10px] font-black uppercase text-emerald-300">Componente 3</p>
                  <p class="mt-0.5 text-xs font-extrabold">Casos Integrados</p>
                </div>
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3">
                  <p class="text-[10px] font-black uppercase text-emerald-300">Componente 4</p>
                  <p class="mt-0.5 text-xs font-extrabold">Atención y Protocolo</p>
                </div>
              </div>
            </div>

            <div class="flex flex-col items-stretch gap-3 sm:min-w-[240px]">
              <button
                type="button"
                :disabled="generandoQuiz || tieneQuizActivoSinTerminar"
                @click="iniciarQuiz(true)"
                class="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 py-3.5 text-xs font-black text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                <span>{{ generandoQuiz && modoEvaluacionFinal ? 'Preparando Examen...' : 'Iniciar Evaluación Final' }}</span>
              </button>
              <p class="text-center text-[11px] font-semibold text-indigo-200">
                Cámara anti-fraude activa · Chat IA bloqueado durante el examen
              </p>
            </div>
          </div>

          <p v-if="mensajeError" class="mt-4 rounded-full bg-rose-500/20 px-5 py-2.5 text-xs font-extrabold text-rose-100 border border-rose-400/40">
            {{ mensajeError }}
          </p>
        </section>

        <!-- Zona de Ejecución de la Evaluación Final -->
        <template v-if="modoEvaluacionFinal && preguntasQuiz.length > 0">
          <SupervisorCamaraProctoring :activo="preguntasQuiz.length > 0" @cambio-bloqueo="manejarCambioBloqueoCamara" />

          <section v-if="preguntaActiva" class="relative space-y-4">
            <div v-if="cuestionarioBloqueadoPorCamara" class="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[2.25rem] border-2 border-rose-600 bg-slate-950/90 p-8 text-center text-white backdrop-blur-md">
              <div class="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg">
                <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <h3 class="mt-4 text-lg font-black">EVALUACIÓN FINAL BLOQUEADA POR CÁMARA</h3>
              <p class="mt-2 max-w-md text-xs text-rose-200">
                {{ motivoBloqueoCamara || `Se identificaron ${personasFrenteAPantalla} personas viendo la pantalla.` }}
              </p>
            </div>

            <TarjetaPregunta :pregunta="preguntaActiva" :numero-actual="indicePreguntaActual + 1" :total-preguntas="preguntasQuiz.length" :enviando-respuesta="enviandoRespuesta" :bloqueado-por-camara="cuestionarioBloqueadoPorCamara" @responder="registrarRespuestaAprendiz" />

            <div class="flex items-center justify-between">
              <button type="button" :disabled="indicePreguntaActual === 0 || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual--" class="rounded-full border border-slate-300 bg-white px-6 py-2 text-xs font-extrabold text-slate-700 disabled:opacity-40">← Anterior</button>
              <button v-if="indicePreguntaActual < preguntasQuiz.length - 1" type="button" :disabled="!preguntaActiva.respondida || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual++" class="rounded-full bg-[#26287A] px-7 py-2 text-xs font-extrabold text-white disabled:opacity-40">Siguiente →</button>
            </div>
          </section>

          <section v-if="quizFinalizado" class="rounded-[2.25rem] border border-indigo-200 bg-indigo-50/70 p-6 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <span class="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                </span>
                <h3 class="text-base font-black text-indigo-950">Evaluación Final Oficial Completada</h3>
              </div>
              <div class="flex gap-2 text-xs font-black">
                <span class="inline-flex items-center gap-1 rounded-full bg-emerald-200 px-3.5 py-1 text-emerald-950">{{ aciertosDeLaSesion.length }} Bien</span>
                <span class="inline-flex items-center gap-1 rounded-full bg-rose-200 px-3.5 py-1 text-rose-950">{{ fallosDeLaSesion.length }} Mal</span>
              </div>
            </div>
            <div
              v-if="mensajeAscensoColaborador"
              class="mt-4 flex items-center gap-3 rounded-2xl border border-teal-300 bg-teal-50 p-4 text-xs font-extrabold text-teal-900 shadow-xs"
            >
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
              </span>
              <span>{{ mensajeAscensoColaborador }}</span>
            </div>
            <div v-if="fallosDeLaSesion.length" class="mt-3 space-y-2">
              <div v-for="fallo in fallosDeLaSesion" :key="fallo.id" class="rounded-2xl border border-rose-200 bg-white p-3.5 text-xs">
                <p class="font-extrabold text-rose-800">{{ fallo.enunciado_pregunta }}</p>
                <p class="mt-1 text-slate-700">{{ fallo.explicacion_refuerzo }}</p>
              </div>
            </div>
          </section>
        </template>
      </div>

      <!-- =====================================================================
           PESTAÑA 5: MI PROGRESO Y AFINIDAD REAL
      ====================================================================== -->
      <div v-else-if="pestanaAprendiz === 'mi_progreso' && !tieneQuizActivoSinTerminar" class="space-y-6">
        <TarjetaAfinidad v-if="reporteMiAvance" :reporte="reporteMiAvance" :mostrar-profundizar-inicial="true" />
        <div
          v-else
          class="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-500"
        >
          Aún no tienes evaluaciones registradas. Presenta tu primer Quiz Diario o la Evaluación Final para ver tus métricas reales.
        </div>
      </div>
    </template>
  </main>
</template>
