// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/usar_chat_tutor_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable principal del Tutor IA ("Chat con Simon"): gestiona la carga de
//   fuentes activas, filtros de área/día, previsualización de PDFs, envío de
//   mensajes al backend y coordinación con el Modo Voz Live.
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarVozLiveChat` y `motor_voz_chat.ts`.
//   - Consume `clienteApi` y `usarSesionUsuario`.
//   - Consumido por: `../ModuloChatTutorIa.vue`.
// ==============================================================================

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, FuenteChatIa } from '../../tipos/modelos'
import {
  crearBlobUrlPdfDesdeBase64,
  detenerLocucionNavegador,
  reproducirRespuestaPorVoz,
} from './motor_voz_chat'
import type { MaterialFuenteChat } from './PanelFuentesCerebroIa.vue'
import { usarVozLiveChat } from './usar_voz_live_chat'

export interface MensajeConversacion {
  id: number
  emisor: 'usuario' | 'ia'
  texto: string
  hora: string
  motor?: string
  fuentes?: FuenteChatIa[]
}

// Orquesta el estado de conversación, fuentes documentales y voz en vivo del Tutor IA.
export function usarChatTutorIa() {
  const { usuarioActual, rolActivo, quizEnCurso } = usarSesionUsuario()
  const nombrePersonaLimpio = computed(() =>
    (usuarioActual.value?.nombre_completo || 'compañero')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )

  const areas = ref<AreaCapacitacion[]>([])
  const areaFiltro = ref('')
  const diaFiltro = ref(0)
  const textoMensaje = ref('')
  const enviando = ref(false)
  const errorCargaFuentes = ref('')
  const mensajes = ref<MensajeConversacion[]>([])
  const contenedorMensajesRef = ref<HTMLElement | null>(null)
  const documentoPrevisualizado = ref<MaterialFuenteChat | null>(null)
  const blobUrlPdfChat = ref('')

  const voz = usarVozLiveChat({
    quizEnCurso,
    enviando,
    onTextoReconocido: (texto) => enviarMensajeAlTutor(texto, true),
  })

  const todosLosMaterialesActivos = computed<MaterialFuenteChat[]>(() => {
    const lista: MaterialFuenteChat[] = []
    for (const area of areas.value) {
      if (areaFiltro.value && area.nombre_area !== areaFiltro.value) continue
      for (const mat of area.materiales || []) {
        if (diaFiltro.value > 0 && Number(mat.dia_organigrama || 0) !== diaFiltro.value) continue
        lista.push({
          id: mat.id,
          nombre_area: mat.es_transversal ? 'General' : area.nombre_area,
          dia_organigrama: Number(mat.dia_organigrama || 0),
          titulo_documento: mat.titulo_documento,
          tema_especifico: mat.tema_especifico,
          tipo_recurso: mat.tipo_recurso || 'texto',
          nombre_archivo: mat.nombre_archivo,
          archivo_base64: mat.archivo_base64,
          contenido_texto: mat.contenido_texto,
          es_transversal: Boolean(mat.es_transversal),
        })
      }
    }
    return lista
  })

  const sugerenciasRapidas = computed(() =>
    rolActivo.value === 'formador'
      ? [
          '¿De qué documentos, PDFs e imágenes te estás retroalimentando actualmente?',
          'Resúmeme los puntos clave que evaluarán los quices con el material subido',
          '¿Qué temas del organigrama necesitan más material o ejemplos?',
        ]
      : [
          'Explícame paso a paso los protocolos que debo estudiar hoy',
          'Hazme una simulación de caso práctico para repasar antes del quiz',
          'Resúmeme los documentos, PDFs e imágenes cargados por el Formador',
        ],
  )

  // Libera el Blob URL temporal creado para previsualizar un PDF.
  function limpiarBlobUrlPdfChat(): void {
    if (blobUrlPdfChat.value) {
      URL.revokeObjectURL(blobUrlPdfChat.value)
      blobUrlPdfChat.value = ''
    }
  }

  // Abre el modal de vista previa de una fuente documental del cerebro IA.
  function abrirPrevisualizacionFuente(doc: MaterialFuenteChat): void {
    limpiarBlobUrlPdfChat()
    documentoPrevisualizado.value = doc
    if (doc.tipo_recurso === 'pdf' && doc.archivo_base64) {
      blobUrlPdfChat.value = crearBlobUrlPdfDesdeBase64(doc.archivo_base64)
    }
  }

  // Cierra el modal de vista previa y libera recursos de memoria.
  function cerrarPrevisualizacionFuente(): void {
    limpiarBlobUrlPdfChat()
    documentoPrevisualizado.value = null
  }

  // Formatea la hora actual en formato corto local para las burbujas del chat.
  function horaActual(): string {
    return new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  }

  // Desplaza el contenedor del chat hasta el último mensaje visible.
  function desplazarAlFinal(): void {
    nextTick(() => {
      if (contenedorMensajesRef.value) {
        contenedorMensajesRef.value.scrollTop = contenedorMensajesRef.value.scrollHeight
      }
    })
  }

  // Carga los documentos indexados y muestra el saludo inicial si la conversación está vacía.
  async function cargarBaseConocimientoActiva(): Promise<void> {
    errorCargaFuentes.value = ''
    try {
      areas.value = await clienteApi.listarAreas()
      if (mensajes.value.length === 0) {
        mensajes.value.push({
          id: Date.now(),
          emisor: 'ia',
          hora: horaActual(),
          motor: 'Tutor IA Contigo',
          texto:
            rolActivo.value === 'formador'
              ? `¡Hola ${nombrePersonaLimpio.value}! Ya tengo indexados todos los documentos cargados para el plan de 12 días. ¿Qué tema revisamos?`
              : `¡Hola ${nombrePersonaLimpio.value}! Pregúntame cualquier duda directa del material oficial cargado para tu formación.`,
        })
      }
    } catch (e) {
      errorCargaFuentes.value = e instanceof Error ? e.message : 'No fue posible cargar fuentes IA.'
    }
  }

  // Envía una consulta al backend del Tutor IA y gestiona respuesta escrita o hablada.
  async function enviarMensajeAlTutor(preguntaPersonalizada?: string, desdeVoz = false): Promise<void> {
    if (quizEnCurso.value || enviando.value) return
    const texto = (preguntaPersonalizada ?? textoMensaje.value).trim()
    if (!texto) return
    if (!preguntaPersonalizada) textoMensaje.value = ''

    mensajes.value.push({ id: Date.now(), emisor: 'usuario', texto, hora: horaActual() })
    desplazarAlFinal()

    enviando.value = true
    if (voz.modoVozActivo.value) voz.estadoVoz.value = 'pensando'
    try {
      const resp = await clienteApi.conversarConTutorIa({
        mensaje: texto,
        rol_usuario: rolActivo.value || 'aprendiz',
        nombre_usuario: nombrePersonaLimpio.value,
        area_filtro: areaFiltro.value,
        dia_filtro: diaFiltro.value,
        historial: mensajes.value.slice(-6).map((m) => ({ emisor: m.emisor, texto: m.texto })),
      })
      mensajes.value.push({
        id: Date.now() + 1,
        emisor: 'ia',
        texto: resp.respuesta,
        hora: horaActual(),
        motor: resp.motor_ia,
        fuentes: resp.fuentes,
      })
      if (voz.modoVozActivo.value || desdeVoz) voz.hablarRespuestaIa(resp.respuesta, true)
    } catch (e) {
      const errTxt =
        e instanceof Error ? `No pude responder: ${e.message}` : 'Error al consultar al Tutor IA.'
      mensajes.value.push({ id: Date.now() + 1, emisor: 'ia', texto: errTxt, hora: horaActual() })
      if (voz.modoVozActivo.value) voz.hablarRespuestaIa(errTxt, true)
    } finally {
      enviando.value = false
      desplazarAlFinal()
    }
  }

  // Reinicia el historial del chat y detiene cualquier locución en curso.
  function reiniciarConversacion(): void {
    detenerLocucionNavegador()
    mensajes.value = []
    cargarBaseConocimientoActiva()
  }

  // Reproduce un mensaje puntual de la IA mediante síntesis de voz.
  function leerMensajeIndividual(texto: string): void {
    reproducirRespuestaPorVoz(texto, { onAlIniciar: () => {}, onAlTerminar: () => {} })
  }

  watch(quizEnCurso, (enCurso) => {
    if (enCurso && voz.modoVozActivo.value) voz.desactivarModoVoz()
  })
  onMounted(() => cargarBaseConocimientoActiva())
  onBeforeUnmount(() => {
    voz.desactivarModoVoz()
    limpiarBlobUrlPdfChat()
  })

  return {
    quizEnCurso,
    nombrePersonaLimpio,
    areas,
    areaFiltro,
    diaFiltro,
    textoMensaje,
    enviando,
    errorCargaFuentes,
    mensajes,
    contenedorMensajesRef,
    documentoPrevisualizado,
    blobUrlPdfChat,
    todosLosMaterialesActivos,
    sugerenciasRapidas,
    ...voz,
    abrirPrevisualizacionFuente,
    cerrarPrevisualizacionFuente,
    cargarBaseConocimientoActiva,
    enviarMensajeAlTutor,
    reiniciarConversacion,
    leerMensajeIndividual,
  }
}
