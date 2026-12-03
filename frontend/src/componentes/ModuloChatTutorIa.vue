<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloChatTutorIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el apartado completo de **Chat con la IA Retroalimentada (Tutor IA
  de Contigo Call Center & Ontime)** tanto para el **Formador** como para el
  **Practicante (Aprendiz)**:
  1. Se alimenta en tiempo real de todos los documentos de texto, archivos PDF
     e imágenes que el Formador tiene activos en el sistema (si se elimina un
     documento, desaparece de inmediato de las fuentes de la IA).
  2. Permite filtrar la conversación por **Área Operativa** y por **Día (1 al 14)**
     o consultar sobre toda la operación.
  3. Ofrece botones rápidos de estudio ("Explícame los protocolos del día",
     "Hazme una pregunta de práctica", "Resúmeme qué debo reforzar",
     "Ver de qué documentos te estás alimentando").
  4. Muestra en una barra lateral todos los recursos activos (Texto, PDF, Imagen)
     que están alimentando a la IA en ese momento.
  5. **Bloqueo automático en examen**: Si `quizEnCurso` está activo, este
     apartado queda bloqueado para evitar consultas durante una evaluación.

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde: `frontend/src/servicios/cliente_api.ts`.
  - Importa `usarSesionUsuario` desde: `frontend/src/estados/sesion_usuario.ts`.
  - Es utilizado por: `VistaFormador.vue` y `VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onMounted, ref } from 'vue'`)
// importa el sistema reactivo de Vue 3.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, FuenteChatIa } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos el historial de mensajes del chat, filtros de área/día y fuentes activas.
interface MensajeConversacion {
  id: number
  emisor: 'usuario' | 'ia'
  texto: string
  hora: string
  motor?: string
  fuentes?: FuenteChatIa[]
}

const { usuarioActual, rolActivo, quizEnCurso } = usarSesionUsuario()

const nombrePersonaLimpio = computed(() => {
  const crudo = usuarioActual.value?.nombre_completo || 'compañero'
  return crudo.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
})

const areas = ref<AreaCapacitacion[]>([])
const areaFiltro = ref<string>('')
const diaFiltro = ref<number>(0)
const textoMensaje = ref<string>('')
const enviando = ref<boolean>(false)
const mensajes = ref<MensajeConversacion[]>([])
const contenedorMensajesRef = ref<HTMLElement | null>(null)

// ============================================================================
// MODO CONVERSACIÓN FLUIDA POR VOZ (ESTILO GEMINI LIVE)
// ============================================================================
type EstadoVozLive = 'inactivo' | 'escuchando' | 'pensando' | 'hablando'

interface SpeechRecognitionAlternativa {
  transcript: string
}
interface SpeechRecognitionResultado {
  isFinal: boolean
  0: SpeechRecognitionAlternativa
}
interface SpeechRecognitionEvento {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultado>
}
interface SpeechRecognitionInstancia {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((ev: SpeechRecognitionEvento) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

const modoVozActivo = ref<boolean>(false)
const estadoVoz = ref<EstadoVozLive>('inactivo')
const microfonoPausado = ref<boolean>(false)
const transcripcionParcial = ref<string>('')
const errorVoz = ref<string>('')
const soportaVoz = computed<boolean>(() => {
  if (typeof window === 'undefined') return false
  const win = window as unknown as Record<string, unknown>
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
})

let reconocimientoVoz: SpeechRecognitionInstancia | null = null
let timerReinicioEscucha: ReturnType<typeof setTimeout> | null = null

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos todos los documentos activos que alimentan a la IA y enviamos consultas.
const todosLosMaterialesActivos = computed(() => {
  const lista: Array<{
    id: number
    nombre_area: string
    dia_organigrama: number
    titulo_documento: string
    tema_especifico: string
    tipo_recurso: string
    nombre_archivo?: string
    archivo_base64?: string
    contenido_texto?: string
    es_transversal?: boolean
  }> = []

  for (const area of areas.value) {
    if (areaFiltro.value && area.nombre_area !== areaFiltro.value) continue
    for (const mat of area.materiales || []) {
      if (diaFiltro.value > 0 && Number(mat.dia_organigrama || 0) !== diaFiltro.value) {
        continue
      }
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

const documentoPrevisualizado = ref<(typeof todosLosMaterialesActivos.value)[number] | null>(null)
const blobUrlPdfChat = ref<string>('')

function limpiarBlobUrlPdfChat(): void {
  if (blobUrlPdfChat.value) {
    URL.revokeObjectURL(blobUrlPdfChat.value)
    blobUrlPdfChat.value = ''
  }
}

function crearBlobUrlPdfChat(dataUrl: string): string {
  try {
    const soloBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
    const binario = atob(soloBase64)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i)
    }
    return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  } catch {
    return dataUrl
  }
}

function abrirPrevisualizacionFuente(doc: (typeof todosLosMaterialesActivos.value)[number]): void {
  limpiarBlobUrlPdfChat()
  documentoPrevisualizado.value = doc
  if (doc.tipo_recurso === 'pdf' && doc.archivo_base64) {
    blobUrlPdfChat.value = crearBlobUrlPdfChat(doc.archivo_base64)
  }
}

function cerrarPrevisualizacionFuente(): void {
  limpiarBlobUrlPdfChat()
  documentoPrevisualizado.value = null
}

const sugerenciasRapidas = computed(() => {
  if (rolActivo.value === 'formador') {
    return [
      '¿De qué documentos, PDFs e imágenes te estás retroalimentando actualmente?',
      'Resúmeme los puntos clave que evaluarán los quices con el material subido',
      '¿Qué temas del organigrama necesitan más material o ejemplos?',
      'Dame un ejemplo de pregunta práctica basada en la información subida',
    ]
  }
  return [
    'Explícame paso a paso los protocolos que debo estudiar hoy',
    'Hazme una simulación de caso práctico para repasar antes del quiz',
    '¿Cuáles son las reglas clave para responder correos corporativos con SLA?',
    'Resúmeme los documentos, PDFs e imágenes cargados por el Formador',
  ]
})

function obtenerHoraActual(): string {
  return new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function cargarBaseConocimientoActiva(): Promise<void> {
  try {
    areas.value = await clienteApi.listarAreas()
    if (mensajes.value.length === 0) {
      mensajes.value.push({
        id: Date.now(),
        emisor: 'ia',
        hora: obtenerHoraActual(),
        motor: 'Tutor IA Contigo',
        texto:
          rolActivo.value === 'formador'
            ? `¡Hola ${nombrePersonaLimpio.value}! Ya leí toda la información, PDFs e imágenes que tienes cargados en el plan de 12 días. ¿Qué tema quieres que revisemos o pongamos a prueba hoy?`
            : `¡Hola ${nombrePersonaLimpio.value}! Estoy aquí para ayudarte a estudiar el plan de 12 días y resolver cualquier duda que tengas antes de tu evaluación. ¿Qué día o tema quieres que repasemos juntos?`,
      })
    }
  } catch {
    // Manejo silencioso inicial
  }
}

function desplazarAlFinal(): void {
  nextTick(() => {
    if (contenedorMensajesRef.value) {
      contenedorMensajesRef.value.scrollTop = contenedorMensajesRef.value.scrollHeight
    }
  })
}

function limpiarTextoParaVoz(texto: string): string {
  return String(texto || '')
    .replace(/[•▪◦●*#`_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function detenerLocucion(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

function detenerReconocimiento(): void {
  if (timerReinicioEscucha) {
    clearTimeout(timerReinicioEscucha)
    timerReinicioEscucha = null
  }
  if (reconocimientoVoz) {
    try {
      reconocimientoVoz.onend = null
      reconocimientoVoz.onresult = null
      reconocimientoVoz.onerror = null
      reconocimientoVoz.abort()
    } catch {
      // Silencioso
    }
    reconocimientoVoz = null
  }
}

function iniciarEscuchaVoz(): void {
  if (!modoVozActivo.value || microfonoPausado.value || quizEnCurso.value) return
  if (estadoVoz.value === 'pensando' || estadoVoz.value === 'hablando') return

  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstancia
    webkitSpeechRecognition?: new () => SpeechRecognitionInstancia
  }
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition
  if (!Ctor) {
    errorVoz.value = 'Tu navegador no soporta reconocimiento de voz. Usa Chrome o Edge.'
    modoVozActivo.value = false
    estadoVoz.value = 'inactivo'
    return
  }

  detenerReconocimiento()
  errorVoz.value = ''
  transcripcionParcial.value = ''

  const rec = new Ctor()
  rec.lang = 'es-CO'
  rec.continuous = false
  rec.interimResults = true
  reconocimientoVoz = rec
  estadoVoz.value = 'escuchando'

  rec.onresult = (ev: SpeechRecognitionEvento) => {
    let textoFinal = ''
    let textoInterino = ''
    for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
      const res = ev.results[i]
      const frase = res[0]?.transcript || ''
      if (res.isFinal) textoFinal += `${frase} `
      else textoInterino += `${frase} `
    }

    transcripcionParcial.value = (textoFinal || textoInterino).trim()

    if (textoFinal.trim().length >= 2) {
      const preguntaHablada = textoFinal.trim()
      detenerReconocimiento()
      transcripcionParcial.value = ''
      enviarMensajeAlTutor(preguntaHablada, true)
    }
  }

  rec.onerror = (ev) => {
    if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
      errorVoz.value = 'Permite el acceso al micrófono en tu navegador para hablar con Simon.'
      desactivarModoVoz()
      return
    }
    if (ev?.error === 'no-speech' && modoVozActivo.value && !microfonoPausado.value) {
      // Reintentar escucha silenciosamente si no detectó voz
      timerReinicioEscucha = setTimeout(() => iniciarEscuchaVoz(), 250)
    }
  }

  rec.onend = () => {
    if (
      modoVozActivo.value &&
      !microfonoPausado.value &&
      estadoVoz.value === 'escuchando' &&
      !enviando.value
    ) {
      timerReinicioEscucha = setTimeout(() => iniciarEscuchaVoz(), 250)
    }
  }

  try {
    rec.start()
  } catch {
    timerReinicioEscucha = setTimeout(() => iniciarEscuchaVoz(), 400)
  }
}

function hablarRespuestaIa(textoCrudo: string, reanudarAlTerminar = true): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (reanudarAlTerminar && modoVozActivo.value) iniciarEscuchaVoz()
    return
  }

  detenerLocucion()
  const textoLimpio = limpiarTextoParaVoz(textoCrudo)
  if (!textoLimpio) {
    if (reanudarAlTerminar && modoVozActivo.value) iniciarEscuchaVoz()
    return
  }

  const utter = new SpeechSynthesisUtterance(textoLimpio)
  utter.lang = 'es-CO'
  utter.rate = 1.04
  utter.pitch = 1.0

  const voces = window.speechSynthesis.getVoices()
  const vozEs =
    voces.find((v) => /es[-_](CO|MX|ES|US|419)/i.test(v.lang) && /natural|google|neural|helena|sabina|raul/i.test(v.name)) ||
    voces.find((v) => v.lang.toLowerCase().startsWith('es'))
  if (vozEs) utter.voice = vozEs

  estadoVoz.value = 'hablando'
  utter.onend = () => {
    if (modoVozActivo.value) {
      estadoVoz.value = microfonoPausado.value ? 'inactivo' : 'escuchando'
      if (reanudarAlTerminar && !microfonoPausado.value) {
        iniciarEscuchaVoz()
      }
    } else {
      estadoVoz.value = 'inactivo'
    }
  }
  utter.onerror = () => {
    if (modoVozActivo.value && reanudarAlTerminar && !microfonoPausado.value) {
      iniciarEscuchaVoz()
    } else {
      estadoVoz.value = 'inactivo'
    }
  }

  window.speechSynthesis.speak(utter)
}

function interrumpirYHablar(): void {
  detenerLocucion()
  microfonoPausado.value = false
  estadoVoz.value = 'escuchando'
  iniciarEscuchaVoz()
}

function alternarPausaMicrofono(): void {
  microfonoPausado.value = !microfonoPausado.value
  if (microfonoPausado.value) {
    detenerReconocimiento()
    if (estadoVoz.value === 'escuchando') estadoVoz.value = 'inactivo'
  } else {
    iniciarEscuchaVoz()
  }
}

function activarModoVoz(): void {
  if (!soportaVoz.value) {
    errorVoz.value = 'Tu navegador no soporta conversación por voz. Prueba con Google Chrome o Microsoft Edge.'
    return
  }
  errorVoz.value = ''
  modoVozActivo.value = true
  microfonoPausado.value = false
  detenerLocucion()
  iniciarEscuchaVoz()
}

function desactivarModoVoz(): void {
  modoVozActivo.value = false
  microfonoPausado.value = false
  estadoVoz.value = 'inactivo'
  transcripcionParcial.value = ''
  detenerReconocimiento()
  detenerLocucion()
}

async function enviarMensajeAlTutor(preguntaPersonalizada?: string, desdeVoz = false): Promise<void> {
  if (quizEnCurso.value || enviando.value) return
  const texto = (preguntaPersonalizada ?? textoMensaje.value).trim()
  if (!texto) return

  if (!preguntaPersonalizada) {
    textoMensaje.value = ''
  }

  mensajes.value.push({
    id: Date.now(),
    emisor: 'usuario',
    texto,
    hora: obtenerHoraActual(),
  })
  desplazarAlFinal()

  enviando.value = true
  if (modoVozActivo.value) {
    estadoVoz.value = 'pensando'
  }
  try {
    const historialSimple = mensajes.value.slice(-6).map((m) => ({
      emisor: m.emisor,
      texto: m.texto,
    }))

    const respuesta = await clienteApi.conversarConTutorIa({
      mensaje: texto,
      rol_usuario: rolActivo.value || 'aprendiz',
      nombre_usuario: nombrePersonaLimpio.value,
      area_filtro: areaFiltro.value,
      dia_filtro: diaFiltro.value,
      historial: historialSimple,
    })

    mensajes.value.push({
      id: Date.now() + 1,
      emisor: 'ia',
      texto: respuesta.respuesta,
      hora: obtenerHoraActual(),
      motor: respuesta.motor_ia,
      fuentes: respuesta.fuentes,
    })
    desplazarAlFinal()

    if (modoVozActivo.value || desdeVoz) {
      hablarRespuestaIa(respuesta.respuesta, true)
    }
  } catch (e) {
    const msgErr =
      e instanceof Error
        ? `No pude procesar la consulta: ${e.message}`
        : 'Ocurrió un error al consultar al Tutor IA.'
    mensajes.value.push({
      id: Date.now() + 1,
      emisor: 'ia',
      texto: msgErr,
      hora: obtenerHoraActual(),
    })
    desplazarAlFinal()
    if (modoVozActivo.value) {
      hablarRespuestaIa(msgErr, true)
    }
  } finally {
    enviando.value = false
  }
}

function limpiarConversacion(): void {
  detenerLocucion()
  mensajes.value = []
  cargarBaseConocimientoActiva()
}

watch(quizEnCurso, (enCurso) => {
  if (enCurso && modoVozActivo.value) {
    desactivarModoVoz()
  }
})

onMounted(() => cargarBaseConocimientoActiva())

onBeforeUnmount(() => {
  desactivarModoVoz()
  limpiarBlobUrlPdfChat()
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el apartado completo del Chat con la IA Retroalimentada y su panel de fuentes activas con diseño circular. -->
<template>
  <section class="space-y-6">
    <!-- Aviso de bloqueo si hubiese un quiz en curso -->
    <div
      v-if="quizEnCurso"
      class="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-rose-500 bg-rose-50 p-10 text-center text-rose-950 shadow-md"
    >
      <div class="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow">
        <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h3 class="mt-4 text-lg font-black">
        CHAT CON IA DESHABILITADO DURANTE EL CUESTIONARIO
      </h3>
      <p class="mt-2 max-w-lg text-xs text-rose-800">
        Mientras estás resolviendo un Quiz Diario o la Evaluación Final, el asistente de estudio permanece bloqueado. Finaliza tu evaluación para volver a usar el Tutor IA.
      </p>
    </div>

    <div v-else class="grid gap-7 xl:grid-cols-12">
      <!-- Columna Izquierda: Fuentes Activas de las que se alimenta la IA -->
      <aside class="space-y-4 xl:col-span-4">
        <div class="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-7">
          <div class="flex items-center justify-between">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-black text-[#26287A]">
              <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
              Cerebro IA en Vivo
            </span>
            <button
              type="button"
              @click="cargarBaseConocimientoActiva"
              class="rounded-full bg-slate-100 px-3.5 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50"
            >
              ↻ Actualizar
            </button>
          </div>

          <div class="mt-4 flex items-center gap-3.5">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-base font-black text-white shadow-md ring-4 ring-indigo-100">
              {{ todosLosMaterialesActivos.length }}
            </div>
            <div>
              <h3 class="text-base font-black text-slate-900">
                Fuentes que Alimentan a la IA
              </h3>
             
            </div>
          </div>

          <div class="mt-5 space-y-3">
            <div>
              <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Filtrar por Área Operativa
              </label>
              <select
                v-model="areaFiltro"
                class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800"
              >
                <option value="">Todas las áreas ({{ areas.length }})</option>
                <option v-for="a in areas" :key="a.id" :value="a.nombre_area">
                  {{ a.nombre_area }} ({{ a.materiales?.length || 0 }} docs)
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Filtrar por Día del Plan (12 Días)
              </label>
              <select
                v-model.number="diaFiltro"
                class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800"
              >
                <option :value="0">Todos los días (Día 1 al 12)</option>
                <option v-for="d in 12" :key="d" :value="d">
                  Solo Día {{ d }}
                </option>
              </select>
            </div>
          </div>

          <!-- Lista de documentos, PDFs e imágenes activos -->
          <div class="mt-5 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            <div
              v-if="todosLosMaterialesActivos.length === 0"
              class="rounded-[1.75rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500"
            >
              No hay documentos cargados en este filtro. Cuando el Formador suba textos, PDFs o imágenes, aparecerán aquí automáticamente.
            </div>

            <div
              v-for="doc in todosLosMaterialesActivos"
              :key="doc.id"
              @dblclick="abrirPrevisualizacionFuente(doc)"
              class="rounded-[1.75rem] border border-slate-200/90 bg-slate-50/80 p-3.5 text-xs transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
            >
              <div class="flex items-center justify-between gap-1.5">
                <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-extrabold text-white">
                  {{ doc.nombre_area }} · {{ doc.dia_organigrama > 0 ? `Día ${doc.dia_organigrama}` : 'General' }}
                </span>
                <span
                  class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase"
                  :class="
                    doc.tipo_recurso === 'pdf'
                      ? 'bg-rose-100 text-rose-800'
                      : doc.tipo_recurso === 'imagen'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                  "
                >
                  {{
                    doc.tipo_recurso === 'pdf'
                      ? 'PDF'
                      : doc.tipo_recurso === 'imagen'
                        ? 'IMAGEN'
                        : 'TEXTO'
                  }}
                </span>
              </div>
              <p class="mt-2 font-black text-slate-900">
                {{ doc.titulo_documento }}
              </p>
              <p class="text-[11px] font-semibold text-slate-600">
                Tema: {{ doc.tema_especifico }}
              </p>
              <div class="mt-2.5 flex items-center justify-between gap-2">
                <p v-if="doc.nombre_archivo" class="truncate text-[10px] text-slate-400">
                  {{ doc.nombre_archivo }}
                </p>
                <span v-else class="text-[10px] text-slate-400">Texto transcrito</span>
                <button
                  type="button"
                  @click="abrirPrevisualizacionFuente(doc)"
                  class="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[10.5px] font-black text-[#26287A] transition hover:bg-[#26287A] hover:text-white"
                >
                  <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  <span>Previsualizar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <!-- Columna Derecha: Ventana Principal de Conversación con la IA -->
      <div class="flex flex-col overflow-hidden rounded-[2.5rem] border border-slate-200/90 bg-white shadow-lg xl:col-span-8">
        <!-- Cabecera del Chat -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50/60 via-white to-sky-50/60 px-6 py-5">
          <div class="flex items-center gap-3.5">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-md ring-4 ring-indigo-100">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                <h2 class="text-lg font-black text-slate-900">
                  Chat con Simon 
                </h2>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="modoVozActivo ? desactivarModoVoz() : activarModoVoz()"
              class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black shadow-sm transition-all"
              :class="
                modoVozActivo
                  ? 'bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500 text-white ring-4 ring-sky-200'
                  : 'border border-indigo-200 bg-white text-[#26287A] hover:bg-indigo-50'
              "
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
              <span>{{ modoVozActivo ? 'Voz Live Activa' : 'Modo Voz Live' }}</span>
            </button>

            <button
              type="button"
              @click="limpiarConversacion"
              title="Reiniciar conversación"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            </button>
          </div>
        </div>

        <!-- PANEL INTERACTIVO DE CONVERSACIÓN FLUIDA POR VOZ (ESTILO GEMINI LIVE) -->
        <div
          v-if="modoVozActivo"
          class="flex flex-col items-center justify-between gap-4 border-b border-indigo-100 bg-gradient-to-br from-[#16184e] via-[#26287A] to-sky-900 px-6 py-6 text-white"
        >
          <div class="flex w-full items-center justify-between text-[11px] font-bold text-indigo-200">
            <span class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
              <span
                class="h-2 w-2 rounded-full"
                :class="
                  estadoVoz === 'escuchando'
                    ? 'animate-ping bg-emerald-400'
                    : estadoVoz === 'hablando'
                      ? 'animate-pulse bg-sky-300'
                      : estadoVoz === 'pensando'
                        ? 'animate-pulse bg-amber-300'
                        : 'bg-slate-400'
                "
              ></span>
              <span>
                {{
                  estadoVoz === 'escuchando'
                    ? 'Escuchando tu voz... habla natural'
                    : estadoVoz === 'pensando'
                      ? 'Consultando tus documentos...'
                      : estadoVoz === 'hablando'
                        ? 'Simon está hablando (puedes interrumpir)'
                        : 'Micrófono en pausa'
                }}
              </span>
            </span>

            <button
              type="button"
              @click="desactivarModoVoz"
              class="rounded-full bg-white/15 px-3 py-1 text-[11px] font-black text-white hover:bg-white/25"
            >
              Salir de Voz
            </button>
          </div>

          <!-- Orbe animado estilo Gemini Live -->
          <div class="relative flex flex-col items-center py-2">
            <div
              class="flex h-24 w-24 items-center justify-center rounded-full shadow-2xl transition-all duration-300"
              :class="
                estadoVoz === 'escuchando'
                  ? 'scale-105 bg-gradient-to-tr from-emerald-400 via-sky-400 to-indigo-500 ring-8 ring-emerald-400/25'
                  : estadoVoz === 'hablando'
                    ? 'scale-110 animate-pulse bg-gradient-to-tr from-sky-400 via-indigo-400 to-purple-500 ring-8 ring-sky-300/30'
                    : estadoVoz === 'pensando'
                      ? 'bg-gradient-to-tr from-amber-400 to-indigo-500 ring-8 ring-amber-300/25'
                      : 'bg-slate-600/80 ring-4 ring-white/10'
              "
            >
              <svg class="h-10 w-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="22" />
              </svg>
            </div>

            <p
              v-if="transcripcionParcial"
              class="mt-3 max-w-md rounded-2xl bg-white/15 px-4 py-2 text-center text-xs font-semibold text-white backdrop-blur"
            >
              «{{ transcripcionParcial }}»
            </p>
            <p v-else-if="errorVoz" class="mt-3 text-center text-xs font-bold text-rose-200">
              {{ errorVoz }}
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-2.5">
            <button
              v-if="estadoVoz === 'hablando'"
              type="button"
              @click="interrumpirYHablar"
              class="rounded-full bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow hover:bg-amber-300"
            >
              Interrumpir y hablar
            </button>
            <button
              type="button"
              @click="alternarPausaMicrofono"
              class="rounded-full border border-white/25 bg-white/10 px-5 py-2 text-xs font-extrabold text-white hover:bg-white/20"
            >
              {{ microfonoPausado ? 'Reanudar micrófono' : 'Silenciar micrófono' }}
            </button>
          </div>
        </div>

        <!-- Historial de Mensajes -->
        <div ref="contenedorMensajesRef" class="max-h-[460px] min-h-[380px] flex-1 space-y-4 overflow-y-auto p-6">
          <div
            v-for="msg in mensajes"
            :key="msg.id"
            class="flex flex-col"
            :class="msg.emisor === 'usuario' ? 'items-end' : 'items-start'"
          >
            <div
              class="max-w-2xl rounded-[1.85rem] px-5 py-4 text-xs leading-relaxed shadow-sm"
              :class="
                msg.emisor === 'usuario'
                  ? 'bg-gradient-to-r from-[#26287A] to-indigo-700 text-white'
                  : 'border border-slate-200/90 bg-slate-50/90 text-slate-800'
              "
            >
              <div class="mb-1.5 flex items-center justify-between gap-4 text-[10px] opacity-80">
                <span class="font-extrabold">
                  {{
                    msg.emisor === 'usuario'
                      ? nombrePersonaLimpio
                      : 'Tutor IA Contigo'
                  }}
                </span>
                <div class="flex items-center gap-2">
                  <button
                    v-if="msg.emisor === 'ia'"
                    type="button"
                    @click="hablarRespuestaIa(msg.texto, modoVozActivo)"
                    title="Escuchar respuesta en voz"
                    class="rounded-full p-1 text-slate-500 transition hover:bg-indigo-100 hover:text-[#26287A]"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                  </button>
                  <span>{{ msg.hora }}</span>
                </div>
              </div>

              <p class="whitespace-pre-line">{{ msg.texto }}</p>

              <!-- Fuentes consultadas en esta respuesta -->
              <div
                v-if="msg.fuentes && msg.fuentes.length > 0"
                class="mt-3 border-t border-slate-200/80 pt-2.5"
              >
                <p class="text-[10px] font-extrabold text-slate-500">
                  Fuentes utilizadas en esta respuesta ({{ msg.fuentes.length }}):
                </p>
                <div class="mt-1.5 flex flex-wrap gap-1.5">
                  <span
                    v-for="f in msg.fuentes.slice(0, 5)"
                    :key="f.id"
                    class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-bold text-[#26287A]"
                  >
                    {{ f.nombre_area }} (D{{ f.dia_organigrama }}): {{ f.titulo_documento }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="enviando"
            class="inline-flex items-center gap-2.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2.5 text-xs font-bold text-[#26287A]"
          >
            <span class="h-2.5 w-2.5 animate-ping rounded-full bg-[#26287A]"></span>
            <span>La IA está consultando el material retroalimentado...</span>
          </div>
        </div>

        <!-- Caja de entrada de texto en Cápsula Circular -->
        <form
          @submit.prevent="enviarMensajeAlTutor()"
          class="flex items-center gap-3 border-t border-slate-100 bg-slate-50/60 p-5"
        >
          <input
            v-model="textoMensaje"
            type="text"
            :disabled="enviando"
            placeholder="Escribe tu duda, pide un resumen de un PDF/imagen o solicita practicar un tema..."
            class="flex-1 rounded-full border border-slate-300 bg-white px-5 py-3 text-xs font-semibold focus:border-[#26287A] focus:outline-none"
          />
          <button
            type="button"
            @click="modoVozActivo ? desactivarModoVoz() : activarModoVoz()"
            :title="modoVozActivo ? 'Desactivar Modo Voz Live' : 'Activar conversación fluida por voz'"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition"
            :class="
              modoVozActivo
                ? 'border-emerald-500 bg-emerald-500 text-white shadow-md'
                : 'border-slate-300 bg-white text-[#26287A] hover:bg-indigo-50'
            "
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
            </svg>
          </button>
          <button
            type="submit"
            :disabled="enviando || !textoMensaje.trim()"
            class="rounded-full bg-[#26287A] px-7 py-3 text-xs font-black text-white shadow-lg transition hover:bg-[#1e2270] disabled:opacity-50"
          >
            {{ enviando ? 'Enviando...' : 'Preguntar a la IA →' }}
          </button>
        </form>
      </div>
    </div>

    <!-- MODAL DE PREVISUALIZACIÓN DE ARCHIVO / CONTENIDO TRANSCRITO -->
    <div
      v-if="documentoPrevisualizado"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="cerrarPrevisualizacionFuente"
    >
      <div class="w-full max-w-3xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-start justify-between gap-3 bg-[#26287A] px-6 py-4 text-white">
          <div class="min-w-0">
            <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase text-sky-200">
              {{ documentoPrevisualizado.nombre_area }} · {{ documentoPrevisualizado.dia_organigrama > 0 ? `Día ${documentoPrevisualizado.dia_organigrama}` : 'General' }}
            </span>
            <h3 class="mt-1.5 text-base font-black leading-snug">
              {{ documentoPrevisualizado.titulo_documento }}
            </h3>
            <p class="text-xs text-indigo-100">
              Tema: {{ documentoPrevisualizado.tema_especifico }}
            </p>
          </div>
          <button
            type="button"
            @click="cerrarPrevisualizacionFuente"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="max-h-[76vh] space-y-4 overflow-y-auto p-6 text-xs">
          <div v-if="documentoPrevisualizado.tipo_recurso === 'pdf' && documentoPrevisualizado.archivo_base64" class="space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Vista previa del PDF</p>
              <a
                :href="documentoPrevisualizado.archivo_base64"
                :download="documentoPrevisualizado.nombre_archivo || `${documentoPrevisualizado.titulo_documento}.pdf`"
                class="rounded-full bg-[#26287A] px-3.5 py-1 text-[11px] font-black text-white"
              >
                Descargar PDF
              </a>
            </div>
            <iframe
              :src="blobUrlPdfChat || documentoPrevisualizado.archivo_base64"
              class="h-[480px] w-full rounded-2xl border border-slate-200 bg-slate-100"
              title="Vista previa PDF"
            ></iframe>
          </div>

          <div v-else-if="documentoPrevisualizado.tipo_recurso === 'imagen' && documentoPrevisualizado.archivo_base64" class="space-y-2">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Vista previa de la imagen</p>
            <img
              :src="documentoPrevisualizado.archivo_base64"
              :alt="documentoPrevisualizado.titulo_documento"
              class="max-h-96 w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain p-2"
            />
          </div>

          <div v-if="documentoPrevisualizado.contenido_texto" class="space-y-1.5">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Contenido textual transcrito para la IA
            </p>
            <div class="max-h-64 overflow-y-auto whitespace-pre-line rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
              {{ documentoPrevisualizado.contenido_texto }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
