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
} = usarSesionUsuario()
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
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  establecerQuizEnCurso(false)
})

async function cargarMisMetricas(): Promise<void> {
  if (!usuarioActual.value) return
  try {
    const [rep, cfg] = await Promise.all([
      clienteApi.obtenerMetricasAprendiz(usuarioActual.value.id),
      clienteApi.obtenerConfiguracionQuiz(),
    ])
    reporteMiAvance.value = rep
    cantidadElegida.value = cfg.preguntas_por_quiz_diario
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar métricas.'
  }
}

async function iniciarQuiz(esFinal: boolean): Promise<void> {
  if (!usuarioActual.value) return
  mensajeError.value = ''
  modoEvaluacionFinal.value = esFinal
  generandoQuiz.value = true
  try {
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
    await cargarMisMetricas()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar respuesta.'
  } finally {
    enviandoRespuesta.value = false
  }
}

onMounted(() => cargarMisMetricas())
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el apartado de Chat con el Tutor IA (cuando se selecciona en el menú y NO hay un quiz en curso) o el panel de Evaluaciones con cámara anti-fraude. -->
<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <!-- APARTADO COMPLETO DE CHAT CON IA RETROALIMENTADA (Deshabilitado si resuelve un quiz) -->
    <ModuloChatTutorIa v-if="seccionFormadorActiva === 'chat_ia' && !tieneQuizActivoSinTerminar" />

    <!-- APARTADO DE EVALUACIONES Y MÉTRICAS DEL PRACTICANTE -->
    <template v-else>
      <TarjetaAfinidad v-if="reporteMiAvance" :reporte="reporteMiAvance" :mostrar-profundizar-inicial="false" />

      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 class="text-base font-bold text-slate-900">Evaluación Diaria y Evaluación Final</h2>
            <p class="mt-1 text-xs text-slate-500">
              Selecciona el día correspondiente o presenta la Evaluación Final. (El Chat con IA se deshabilita automáticamente mientras resuelves un quiz).
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="!tieneQuizActivoSinTerminar"
              type="button"
              @click="cambiarSeccionFormador('chat_ia')"
              class="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-extrabold text-[#26287A] hover:bg-indigo-100"
            >
              💬 Ir al Chat con Tutor IA (Estudiar)
            </button>
            <button type="button" :disabled="generandoQuiz" @click="iniciarQuiz(false)" class="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {{ generandoQuiz && !modoEvaluacionFinal ? 'Generando Quiz...' : `🚀 Iniciar Quiz Diario (Día ${diaOrganigramaElegido})` }}
            </button>
            <button type="button" :disabled="generandoQuiz" @click="iniciarQuiz(true)" class="rounded-xl bg-[#26287A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e2270] disabled:opacity-50">
              {{ generandoQuiz && modoEvaluacionFinal ? 'Preparando...' : '🎓 Presentar Evaluación Final' }}
            </button>
          </div>
        </div>

      <div class="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-xs font-bold text-slate-700">
            Selecciona el Día del Plan de Formación (12 Días):
          </label>
          <div class="grid grid-cols-6 gap-1.5">
            <button v-for="dia in 12" :key="dia" type="button" @click="diaOrganigramaElegido = dia" class="rounded-lg border py-1.5 text-xs font-extrabold transition" :class="diaOrganigramaElegido === dia ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'">D{{ dia }}</button>
          </div>
          <!-- Resumen del módulo del día elegido -->
          <div class="mt-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 text-xs">
            <p class="font-extrabold text-[#26287A]">
              Día {{ diaSeleccionadoInfo.dia }}: {{ diaSeleccionadoInfo.modulo }}
            </p>
            <p class="mt-0.5 text-slate-700">
              <strong>Contenidos:</strong> {{ diaSeleccionadoInfo.contenidos }}
            </p>
            <p class="mt-0.5 text-slate-600">
              <strong>Evidencia exigida:</strong> {{ diaSeleccionadoInfo.evidencia }}
            </p>
          </div>
        </div>
        <div class="space-y-2.5">
          <div>
            <label class="mb-1.5 block text-xs font-bold text-slate-700">Preguntas configuradas por el Formador:</label>
            <div class="inline-flex items-center rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-[#26287A]">
              {{ cantidadElegida }} preguntas por quiz diario
            </div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div class="flex items-center justify-between">
              <span class="font-extrabold text-slate-800">Criterio Eliminatorio de Certificación:</span>
              <button type="button" @click="verTablaPlan12Dias = !verTablaPlan12Dias" class="font-bold text-[#26287A] underline">
                {{ verTablaPlan12Dias ? 'Ocultar plan' : 'Ver Plan 12 Días' }}
              </button>
            </div>
            <p class="mt-1 text-slate-600">
              Teoría aplicada (20% · mín. 85%) · Práctica aplicativo (30% · mín. 90%) · Simulación integral (35% · mín. 85%) · Comunicación cliente (15% · mín. 80%) · <strong>Global: 85/100</strong>.
            </p>
          </div>
        </div>
      </div>

      <!-- Tabla desplegable de los 12 días para el practicante -->
      <div v-if="verTablaPlan12Dias" class="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#26287A] text-white">
            <tr>
              <th class="px-3 py-2 font-extrabold">Día</th>
              <th class="px-3 py-2 font-extrabold">Módulo de formación</th>
              <th class="px-3 py-2 font-extrabold">Contenidos principales</th>
              <th class="px-3 py-2 font-extrabold">Evidencia práctica</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            <tr v-for="p in planOficial12Dias" :key="p.dia" :class="p.dia === diaOrganigramaElegido ? 'bg-emerald-50/70' : ''">
              <td class="px-3 py-2 font-extrabold text-[#26287A]">Día {{ p.dia }}</td>
              <td class="px-3 py-2 font-bold text-slate-900">{{ p.modulo }}</td>
              <td class="px-3 py-2 text-slate-700">{{ p.contenidos }}</td>
              <td class="px-3 py-2 text-slate-600">{{ p.evidencia }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="mensajeError" class="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">{{ mensajeError }}</p>
    </section>

    <SupervisorCamaraProctoring v-if="preguntasQuiz.length > 0" :activo="preguntasQuiz.length > 0" @cambio-bloqueo="manejarCambioBloqueoCamara" />

    <section v-if="preguntaActiva" class="relative space-y-4">
      <!-- Cortina de bloqueo si la cámara detecta 2 personas viendo la pantalla -->
      <div v-if="cuestionarioBloqueadoPorCamara" class="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-rose-600 bg-slate-950/90 p-6 text-center text-white backdrop-blur-md">
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-2xl">🚨</div>
        <h3 class="mt-3 text-lg font-extrabold">CUESTIONARIO BLOQUEADO POR CÁMARA DE SEGURIDAD</h3>
        <p class="mt-1.5 max-w-md text-xs text-rose-200">
          {{ motivoBloqueoCamara || `Se identificaron ${personasFrenteAPantalla} personas viendo la pantalla. Solo puede haber 1 persona frente a la cámara.` }}
        </p>
      </div>

      <TarjetaPregunta :pregunta="preguntaActiva" :numero-actual="indicePreguntaActual + 1" :total-preguntas="preguntasQuiz.length" :enviando-respuesta="enviandoRespuesta" :bloqueado-por-camara="cuestionarioBloqueadoPorCamara" @responder="registrarRespuestaAprendiz" />

      <div class="flex items-center justify-between">
        <button type="button" :disabled="indicePreguntaActual === 0 || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual--" class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40">← Anterior</button>
        <button v-if="indicePreguntaActual < preguntasQuiz.length - 1" type="button" :disabled="!preguntaActiva.respondida || cuestionarioBloqueadoPorCamara" @click="indicePreguntaActual++" class="rounded-xl bg-[#26287A] px-5 py-2 text-xs font-bold text-white disabled:opacity-40">Siguiente →</button>
      </div>
    </section>

    <section v-if="quizFinalizado" class="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-base font-extrabold text-indigo-950">🎉 ¡Evaluación Completada!</h3>
        <div class="flex gap-2 text-xs font-extrabold">
          <span class="rounded-full bg-emerald-200 px-3 py-1 text-emerald-950">✓ {{ aciertosDeLaSesion.length }} Bien</span>
          <span class="rounded-full bg-rose-200 px-3 py-1 text-rose-950">✕ {{ fallosDeLaSesion.length }} Mal</span>
        </div>
      </div>
      <div v-if="fallosDeLaSesion.length" class="mt-3 space-y-2">
        <div v-for="fallo in fallosDeLaSesion" :key="fallo.id" class="rounded-xl border border-rose-200 bg-white p-3.5 text-xs">
          <p class="font-bold text-rose-800">❌ [{{ fallo.nombre_area }} · {{ fallo.habilidad_evaluada }}] {{ fallo.enunciado_pregunta }}</p>
          <p class="mt-1 text-slate-700"><strong>Diagnóstico para reforzar:</strong> {{ fallo.explicacion_refuerzo }}</p>
        </div>
      </div>
    </section>
    </template>
  </main>
</template>
