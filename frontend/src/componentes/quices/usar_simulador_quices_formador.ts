// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/quices/usar_simulador_quices_formador.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que centraliza el estado y las llamadas API del simulador de
//   Quices Diarios y Evaluación Final dentro del panel del Formador.
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarSesionUsuario` desde: `../../estados/sesion_usuario.ts`.
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Consumido por: `../ModuloQuicesFormador.vue`.
// ==============================================================================

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, PreguntaQuiz } from '../../tipos/modelos'

// Encapsula la carga de temas, generación de quices IA y registro de respuestas de prueba.
export function usarSimuladorQuicesFormador(obtenerPreguntasPorQuizDiario: () => number) {
  const { usuarioActual, establecerQuizEnCurso } = usarSesionUsuario()
  const diaSimulacion = ref(1)
  const modoAlcanceQuizDiario = ref<'todos_temas_dia' | 'tema_especifico'>('todos_temas_dia')
  const materialEspecificoQuizId = ref<number | null>(null)
  const areasConMateriales = ref<AreaCapacitacion[]>([])
  const esFinalSimulacion = ref(false)
  const generando = ref(false)
  const enviando = ref(false)
  const preguntasGeneradas = ref<PreguntaQuiz[]>([])
  const indiceActual = ref(0)
  const errorQuiz = ref('')

  // Aplana y ordena las tarjetas de material subidas para el selector de tema específico.
  const tarjetasTemasSubidos = computed(() => {
    const lista: Array<{
      id: number
      dia_organigrama: number
      nombre_area: string
      tema_especifico: string
      titulo_documento: string
    }> = []
    for (const a of areasConMateriales.value) {
      for (const m of a.materiales || []) {
        lista.push({
          id: m.id,
          dia_organigrama: Number(m.dia_organigrama || 1),
          nombre_area: a.nombre_area,
          tema_especifico: m.tema_especifico,
          titulo_documento: m.titulo_documento,
        })
      }
    }
    return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.id - a.id)
  })

  const preguntaActiva = computed(() => preguntasGeneradas.value[indiceActual.value] || null)
  const simulacionEnCurso = computed(
    () => preguntasGeneradas.value.length > 0 && !preguntasGeneradas.value.every((p) => p.respondida),
  )

  watch(simulacionEnCurso, (activo) => establecerQuizEnCurso(activo), { immediate: true })
  onBeforeUnmount(() => establecerQuizEnCurso(false))

  onMounted(async () => {
    try {
      areasConMateriales.value = await clienteApi.listarAreas()
    } catch (e) {
      errorQuiz.value = e instanceof Error ? e.message : 'No fue posible cargar temas disponibles.'
    }
  })

  // Solicita al backend un quiz diario o evaluación final de prueba para el formador.
  async function lanzarQuizDesdeFormador(modoFinal: boolean): Promise<void> {
    if (!usuarioActual.value || generando.value) return
    errorQuiz.value = ''
    esFinalSimulacion.value = modoFinal
    generando.value = true
    try {
      const cantidadBase = obtenerPreguntasPorQuizDiario()
      const cantidad = modoFinal ? Math.max(6, cantidadBase) : cantidadBase
      preguntasGeneradas.value = await clienteApi.generarQuizAdaptativo(
        usuarioActual.value.id,
        cantidad,
        {
          dia_organigrama: modoFinal ? undefined : diaSimulacion.value,
          es_evaluacion_final: modoFinal,
          material_id:
            !modoFinal && modoAlcanceQuizDiario.value === 'tema_especifico'
              ? materialEspecificoQuizId.value
              : null,
        },
      )
      indiceActual.value = 0
    } catch (e) {
      errorQuiz.value =
        e instanceof Error
          ? e.message
          : 'Asegúrate de haber subido contenido en "Cerebro IA" antes de generar el quiz.'
    } finally {
      generando.value = false
    }
  }

  // Envía la respuesta seleccionada por el formador en el simulador y actualiza la tarjeta activa.
  async function responderEnSimulador(datos: {
    preguntaId: number
    indiceElegido: number
    tiempoSegundos: number
  }): Promise<void> {
    if (!usuarioActual.value) return
    enviando.value = true
    errorQuiz.value = ''
    try {
      const actualizada = await clienteApi.responderPregunta({
        pregunta_id: datos.preguntaId,
        aprendiz_id: usuarioActual.value.id,
        indice_elegido: datos.indiceElegido,
        tiempo_segundos: datos.tiempoSegundos,
      })
      preguntasGeneradas.value[indiceActual.value] = actualizada
    } catch (e) {
      errorQuiz.value = e instanceof Error ? e.message : 'Error registrando respuesta de prueba.'
    } finally {
      enviando.value = false
    }
  }

  return {
    diaSimulacion,
    modoAlcanceQuizDiario,
    materialEspecificoQuizId,
    esFinalSimulacion,
    generando,
    enviando,
    preguntasGeneradas,
    indiceActual,
    errorQuiz,
    tarjetasTemasSubidos,
    preguntaActiva,
    lanzarQuizDesdeFormador,
    responderEnSimulador,
  }
}
