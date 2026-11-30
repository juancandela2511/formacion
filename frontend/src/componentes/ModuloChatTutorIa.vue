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
Aquí pintamos el apartado completo del Chat con la IA Retroalimentada y su panel de fuentes activas. -->
<template>
  <section class="space-y-5">
    <!-- Aviso de bloqueo si hubiese un quiz en curso -->
    <div
      v-if="quizEnCurso"
      class="rounded-2xl border-2 border-rose-500 bg-rose-50 p-8 text-center text-rose-950 shadow-sm"
    >
      <h3 class="text-lg font-extrabold">
        🔒 CHAT CON IA DESHABILITADO DURANTE EL CUESTIONARIO
      </h3>
      <p class="mt-2 text-xs text-rose-800">
        Mientras estás resolviendo un Quiz Diario o la Evaluación Final, el asistente de estudio permanece bloqueado. Finaliza tu evaluación para volver a usar el Tutor IA.
      </p>
    </div>

    <div v-else class="grid gap-6 lg:grid-cols-12">
      <!-- Columna Izquierda: Fuentes Activas de las que se alimenta la IA -->
      <aside class="space-y-4 lg:col-span-4">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-[#26287A]">
              Cerebro IA en Vivo
            </span>
            <button
              type="button"
              @click="cargarBaseConocimientoActiva"
              class="text-xs font-bold text-[#26287A] hover:underline"
            >
              ↻ Actualizar fuentes
            </button>
          </div>

          <h3 class="mt-2.5 text-base font-extrabold text-slate-900">
            Fuentes que Alimentan a la IA ({{ todosLosMaterialesActivos.length }})
          </h3>
          <p class="mt-1 text-xs text-slate-500">
            Filtra por área o día para enfocar tu sesión de estudio o retroalimentación:
          </p>

          <div class="mt-3 space-y-2.5">
            <div>
              <label class="mb-1 block text-[11px] font-bold text-slate-600">
                Filtrar por Área Operativa
              </label>
              <select
                v-model="areaFiltro"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="">Todas las áreas ({{ areas.length }})</option>
                <option v-for="a in areas" :key="a.id" :value="a.nombre_area">
                  {{ a.nombre_area }} ({{ a.materiales?.length || 0 }} docs)
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-bold text-slate-600">
                Filtrar por Día del Plan (12 Días)
              </label>
              <select
                v-model.number="diaFiltro"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option :value="0">Todos los días (Día 1 al 12)</option>
                <option v-for="d in 12" :key="d" :value="d">
                  Solo Día {{ d }}
                </option>
              </select>
            </div>
          </div>

          <!-- Lista de documentos, PDFs e imágenes activos -->
          <div class="mt-4 max-h-[380px] space-y-2 overflow-y-auto pr-1">
            <div
              v-if="todosLosMaterialesActivos.length === 0"
              class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500"
            >
              No hay documentos cargados en este filtro. Cuando el Formador suba textos, PDFs o imágenes, aparecerán aquí automáticamente.
            </div>

            <div
              v-for="doc in todosLosMaterialesActivos"
              :key="doc.id"
              class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs transition hover:border-indigo-300"
            >
              <div class="flex items-center justify-between gap-1.5">
                <span class="rounded-md bg-[#26287A] px-2 py-0.5 text-[10px] font-bold text-white">
                  {{ doc.nombre_area }} · Día {{ doc.dia_organigrama }}
                </span>
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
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
                      ? '📕 PDF'
                      : doc.tipo_recurso === 'imagen'
                        ? '🖼️ IMAGEN'
                        : '📄 TEXTO'
                  }}
                </span>
              </div>
              <p class="mt-1.5 font-bold text-slate-900">
                {{ doc.titulo_documento }}
              </p>
              <p class="text-[11px] text-slate-600">
                Tema: {{ doc.tema_especifico }}
              </p>
              <p v-if="doc.nombre_archivo" class="mt-0.5 truncate text-[10px] text-slate-400">
                Archivo: {{ doc.nombre_archivo }}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <!-- Columna Derecha: Ventana Principal de Conversación con la IA -->
      <div class="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
        <!-- Cabecera del Chat -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <div class="flex items-center gap-2">
              <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <h2 class="text-base font-extrabold text-slate-900">
                Chat con Tutor IA Retroalimentado
              </h2>
            </div>
            <p class="text-xs text-slate-500">
              {{
                rolActivo === 'formador'
                  ? 'Verifica qué ha aprendido la IA de tus textos, PDFs e imágenes o genera material de refuerzo.'
                  : 'Estudia, repasa protocolos de tu área y resuelve tus dudas antes de presentar un quiz.'
              }}
            </p>
          </div>

          <button
            type="button"
            @click="limpiarConversacion"
            class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            Limpiar chat
          </button>
        </div>

        <!-- Sugerencias rápidas clicables -->
        <div class="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
          <p class="mb-1.5 text-[11px] font-bold text-slate-500">
            Consultas rápidas sugeridas:
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(sug, i) in sugerenciasRapidas"
              :key="i"
              type="button"
              :disabled="enviando"
              @click="enviarMensajeAlTutor(sug)"
              class="rounded-full border border-indigo-200 bg-white px-3 py-1 text-left text-[11px] font-semibold text-[#26287A] transition hover:bg-indigo-50 disabled:opacity-50"
            >
              {{ sug }}
            </button>
          </div>
        </div>

        <!-- Historial de Mensajes -->
        <div class="max-h-[430px] min-h-[340px] flex-1 space-y-4 overflow-y-auto p-5">
          <div
            v-for="msg in mensajes"
            :key="msg.id"
            class="flex flex-col"
            :class="msg.emisor === 'usuario' ? 'items-end' : 'items-start'"
          >
            <div
              class="max-w-2xl rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm"
              :class="
                msg.emisor === 'usuario'
                  ? 'bg-[#26287A] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800'
              "
            >
              <div class="mb-1 flex items-center justify-between gap-4 text-[10px] opacity-75">
                <span class="font-bold">
                  {{
                    msg.emisor === 'usuario'
                      ? nombrePersonaLimpio
                      : 'Tutor IA'
                  }}
                </span>
                <span>{{ msg.hora }}</span>
              </div>

              <p class="whitespace-pre-line">{{ msg.texto }}</p>

              <!-- Fuentes consultadas en esta respuesta -->
              <div
                v-if="msg.fuentes && msg.fuentes.length > 0"
                class="mt-2.5 border-t border-slate-200/80 pt-2"
              >
                <p class="text-[10px] font-bold text-slate-500">
                  Fuentes utilizadas en esta respuesta ({{ msg.fuentes.length }}):
                </p>
                <div class="mt-1 flex flex-wrap gap-1">
                  <span
                    v-for="f in msg.fuentes.slice(0, 5)"
                    :key="f.id"
                    class="rounded-md bg-indigo-100/80 px-2 py-0.5 text-[10px] font-semibold text-[#26287A]"
                  >
                    {{ f.nombre_area }} (D{{ f.dia_organigrama }}): {{ f.titulo_documento }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="enviando"
            class="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600"
          >
            <span class="h-2 w-2 animate-ping rounded-full bg-[#26287A]"></span>
            <span>La IA está consultando el material retroalimentado...</span>
          </div>
        </div>

        <!-- Caja de entrada de texto -->
        <form
          @submit.prevent="enviarMensajeAlTutor()"
          class="flex items-center gap-2.5 border-t border-slate-200 p-4"
        >
          <input
            v-model="textoMensaje"
            type="text"
            :disabled="enviando"
            placeholder="Escribe tu duda, pide un resumen de un PDF/imagen o solicita practicar un tema..."
            class="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-xs focus:border-[#26287A] focus:outline-none"
          />
          <button
            type="submit"
            :disabled="enviando || !textoMensaje.trim()"
            class="rounded-xl bg-[#26287A] px-5 py-2.5 text-xs font-extrabold text-white shadow transition hover:bg-[#1e2270] disabled:opacity-50"
          >
            {{ enviando ? 'Enviando...' : 'Preguntar a la IA →' }}
          </button>
        </form>
      </div>
    </div>
  </section>
</template>
