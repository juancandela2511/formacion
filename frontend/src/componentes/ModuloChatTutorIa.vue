<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloChatTutorIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquesta el módulo "Chat con Simon" (Tutor IA Retroalimentado para Formador y
  Practicante), conectado en tiempo real a los documentos activos de las 12
  jornadas, con Modo Voz Live continuo, sugerencias rápidas y bloqueo estricto
  durante evaluaciones activas.

¿Con qué otros archivos se conecta?
  - Usa lógica de chat y voz desde: `./chat_ia/usar_chat_tutor_ia.ts`.
  - Renderiza `PanelFuentesCerebroIa.vue`, `PanelVozLiveChat.vue` y
    `ModalPreviewFuenteChat.vue`.
  - Usado por: `../vistas/VistaFormador.vue` y `../vistas/VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y COMPOSABLE DEL TUTOR IA]:
import ModalPreviewFuenteChat from './chat_ia/ModalPreviewFuenteChat.vue'
import PanelFuentesCerebroIa from './chat_ia/PanelFuentesCerebroIa.vue'
import PanelVozLiveChat from './chat_ia/PanelVozLiveChat.vue'
import { usarChatTutorIa } from './chat_ia/usar_chat_tutor_ia'

const {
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
  modoVozActivo,
  estadoVoz,
  microfonoPausado,
  transcripcionParcial,
  errorVoz,
  activarModoVoz,
  desactivarModoVoz,
  interrumpirVoz,
  alternarPausaMicrofono,
  abrirPrevisualizacionFuente,
  cerrarPrevisualizacionFuente,
  cargarBaseConocimientoActiva,
  enviarMensajeAlTutor,
  reiniciarConversacion,
  leerMensajeIndividual,
} = usarChatTutorIa()
</script>

<!-- [BLOQUE 2 - INTERFAZ DEL CHAT CON SIMON]: -->
<template>
  <section class="space-y-6">
    <div v-if="quizEnCurso" class="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-rose-500 bg-rose-50 p-10 text-center text-rose-950 shadow-md">
      <div class="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 text-white shadow">
        <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h3 class="mt-4 text-lg font-black">CHAT CON IA DESHABILITADO DURANTE EL CUESTIONARIO</h3>
      <p class="mt-2 max-w-lg text-xs text-rose-800">Finaliza tu evaluación para volver a consultar al Tutor IA.</p>
    </div>

    <div v-else class="grid gap-7 xl:grid-cols-12">
      <PanelFuentesCerebroIa
        :areas="areas"
        :area-filtro="areaFiltro"
        :dia-filtro="diaFiltro"
        :materiales="todosLosMaterialesActivos"
        @actualizar-area="areaFiltro = $event"
        @actualizar-dia="diaFiltro = $event"
        @recargar="cargarBaseConocimientoActiva"
        @previsualizar="abrirPrevisualizacionFuente"
      />

      <div class="flex flex-col overflow-hidden rounded-[2.5rem] border border-slate-200/90 bg-white shadow-lg xl:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50/60 via-white to-sky-50/60 px-6 py-5">
          <div class="flex items-center gap-3.5">
            <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-md ring-4 ring-indigo-100">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </div>
            <div class="flex items-center gap-2">
              <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              <h2 class="text-lg font-black text-slate-900">Chat con Simon</h2>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="modoVozActivo ? desactivarModoVoz() : activarModoVoz()"
              class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black shadow-sm transition-all"
              :class="modoVozActivo ? 'bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500 text-white ring-4 ring-sky-200' : 'border border-indigo-200 bg-white text-[#26287A] hover:bg-indigo-50'"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
              <span>{{ modoVozActivo ? 'Voz Live Activa' : 'Modo Voz Live' }}</span>
            </button>
            <button
              type="button"
              @click="reiniciarConversacion"
              title="Reiniciar conversación"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            </button>
          </div>
        </div>

        <PanelVozLiveChat
          v-if="modoVozActivo"
          :estado-voz="estadoVoz"
          :microfono-pausado="microfonoPausado"
          :transcripcion-parcial="transcripcionParcial"
          :error-voz="errorVoz"
          @salir="desactivarModoVoz"
          @interrumpir="interrumpirVoz"
          @alternar-pausa="alternarPausaMicrofono"
        />

        <div ref="contenedorMensajesRef" class="max-h-[460px] min-h-[380px] flex-1 space-y-4 overflow-y-auto p-6">
          <p v-if="errorCargaFuentes" class="rounded-2xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800">{{ errorCargaFuentes }}</p>

          <div v-for="msg in mensajes" :key="msg.id" class="flex flex-col" :class="msg.emisor === 'usuario' ? 'items-end' : 'items-start'">
            <div class="max-w-2xl rounded-[1.85rem] px-5 py-4 text-xs leading-relaxed shadow-sm" :class="msg.emisor === 'usuario' ? 'bg-gradient-to-r from-[#26287A] to-indigo-700 text-white' : 'border border-slate-200/90 bg-slate-50/90 text-slate-800'">
              <div class="mb-1.5 flex items-center justify-between gap-4 text-[10px] opacity-80">
                <span class="font-extrabold">{{ msg.emisor === 'usuario' ? nombrePersonaLimpio : 'Tutor IA Contigo' }}</span>
                <div class="flex items-center gap-2">
                  <button v-if="msg.emisor === 'ia'" type="button" @click="leerMensajeIndividual(msg.texto)" title="Escuchar respuesta" class="rounded-full p-1 hover:bg-indigo-100">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                  </button>
                  <span>{{ msg.hora }}</span>
                </div>
              </div>
              <p class="whitespace-pre-line">{{ msg.texto }}</p>
              <div v-if="msg.fuentes && msg.fuentes.length > 0" class="mt-3 border-t border-slate-200/80 pt-2.5">
                <p class="text-[10px] font-extrabold text-slate-500">Fuentes utilizadas ({{ msg.fuentes.length }}):</p>
                <div class="mt-1.5 flex flex-wrap gap-1.5">
                  <span v-for="f in msg.fuentes.slice(0, 5)" :key="f.id" class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-bold text-[#26287A]">
                    {{ f.nombre_area }} (D{{ f.dia_organigrama }}): {{ f.titulo_documento }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="enviando" class="inline-flex items-center gap-2.5 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2.5 text-xs font-bold text-[#26287A]">
            <span class="h-2.5 w-2.5 animate-ping rounded-full bg-[#26287A]"></span>
            <span>Simon está consultando tus documentos...</span>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5 border-t border-slate-100 bg-slate-50/40 px-5 pt-3">
          <button
            v-for="sug in sugerenciasRapidas"
            :key="sug"
            type="button"
            :disabled="enviando"
            @click="enviarMensajeAlTutor(sug)"
            class="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-[#26287A] hover:bg-indigo-50 disabled:opacity-50"
          >
            {{ sug }}
          </button>
        </div>

        <form @submit.prevent="enviarMensajeAlTutor()" class="flex items-center gap-3 bg-slate-50/60 p-5">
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

    <ModalPreviewFuenteChat :documento="documentoPrevisualizado" :blob-url-pdf="blobUrlPdfChat" @cerrar="cerrarPrevisualizacionFuente" />
  </section>
</template>
