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
import { computed, onMounted, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, FuenteChatIa, MayorConsultaIa } from '../tipos/modelos'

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
const mayoresConsultas = ref<MayorConsultaIa[]>([
  {
    pregunta: '¿Cuáles son los protocolos clave de validación y trazabilidad en Alina XS?',
    total_consultas: 14,
  },
  {
    pregunta: '¿Cómo gestionar una incidencia de entrega demorada y escalamiento con SLA?',
    total_consultas: 11,
  },
  {
    pregunta: '¿Qué diferencias operativas existen entre los servicios XS, XP y XL en Padua?',
    total_consultas: 9,
  },
  {
    pregunta: '¿Cuál es la estructura obligatoria para responder un correo corporativo a cliente?',
    total_consultas: 7,
  },
])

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
  }> = []

  for (const area of areas.value) {
    if (areaFiltro.value && area.nombre_area !== areaFiltro.value) continue
    for (const mat of area.materiales || []) {
      if (diaFiltro.value > 0 && Number(mat.dia_organigrama || 1) !== diaFiltro.value) {
        continue
      }
      lista.push({
        id: mat.id,
        nombre_area: area.nombre_area,
        dia_organigrama: Number(mat.dia_organigrama || 1),
        titulo_documento: mat.titulo_documento,
        tema_especifico: mat.tema_especifico,
        tipo_recurso: mat.tipo_recurso || 'texto',
        nombre_archivo: mat.nombre_archivo,
      })
    }
  }
  return lista
})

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
    const [listaAreas, topConsultas] = await Promise.all([
      clienteApi.listarAreas(),
      clienteApi.listarMayoresConsultasIa().catch(() => []),
    ])
    areas.value = listaAreas
    if (Array.isArray(topConsultas) && topConsultas.length > 0) {
      mayoresConsultas.value = topConsultas
    }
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

async function enviarMensajeAlTutor(preguntaPersonalizada?: string): Promise<void> {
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

  enviando.value = true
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

    if (Array.isArray(respuesta.mayores_consultas) && respuesta.mayores_consultas.length > 0) {
      mayoresConsultas.value = respuesta.mayores_consultas
    }

    mensajes.value.push({
      id: Date.now() + 1,
      emisor: 'ia',
      texto: respuesta.respuesta,
      hora: obtenerHoraActual(),
      motor: respuesta.motor_ia,
      fuentes: respuesta.fuentes,
    })
  } catch (e) {
    mensajes.value.push({
      id: Date.now() + 1,
      emisor: 'ia',
      texto:
        e instanceof Error
          ? `No pude procesar la consulta: ${e.message}`
          : 'Ocurrió un error al consultar al Tutor IA.',
      hora: obtenerHoraActual(),
    })
  } finally {
    enviando.value = false
  }
}

function limpiarConversacion(): void {
  mensajes.value = []
  cargarBaseConocimientoActiva()
}

onMounted(() => cargarBaseConocimientoActiva())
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
              class="rounded-[1.75rem] border border-slate-200/90 bg-slate-50/80 p-3.5 text-xs transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
            >
              <div class="flex items-center justify-between gap-1.5">
                <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-extrabold text-white">
                  {{ doc.nombre_area }} · Día {{ doc.dia_organigrama }}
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
              <p v-if="doc.nombre_archivo" class="mt-1 truncate text-[10px] text-slate-400">
                {{ doc.nombre_archivo }}
              </p>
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
                  Chat con Tutor IA
                </h2>
              </div>
            </div>
          </div>

          <button
            type="button"
            @click="limpiarConversacion"
            title="Reiniciar conversación"
            class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
        </div>

        <!-- Las Mayores Consultas realizadas por los usuarios (Ranking en Vivo con Iconos SVG) -->
        <div class="border-b border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <div class="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#26287A]">
            <svg class="h-3.5 w-3.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
            <span>Las Mayores Consultas:</span>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="(item, i) in mayoresConsultas"
              :key="i"
              type="button"
              :disabled="enviando"
              @click="enviarMensajeAlTutor(item.pregunta)"
              :title="`Consultada ${item.total_consultas} veces — Haz clic para consultar`"
              class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white py-1.5 pl-3.5 pr-2 text-left text-xs font-bold text-[#26287A] shadow-sm transition hover:border-[#26287A] hover:bg-indigo-50 disabled:opacity-50"
            >
              <svg class="h-3.5 w-3.5 shrink-0 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>{{ item.pregunta }}</span>
              <span class="flex h-5 min-w-[22px] items-center justify-center rounded-full bg-indigo-100 px-1.5 text-[10px] font-black text-[#26287A]">
                {{ item.total_consultas }}
              </span>
            </button>
          </div>
        </div>

        <!-- Historial de Mensajes -->
        <div class="max-h-[460px] min-h-[380px] flex-1 space-y-4 overflow-y-auto p-6">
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
                <span>{{ msg.hora }}</span>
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
            type="submit"
            :disabled="enviando || !textoMensaje.trim()"
            class="rounded-full bg-[#26287A] px-7 py-3 text-xs font-black text-white shadow-lg transition hover:bg-[#1e2270] disabled:opacity-50"
          >
            {{ enviando ? 'Enviando...' : 'Preguntar a la IA →' }}
          </button>
        </form>
      </div>
    </div>
  </section>
</template>
