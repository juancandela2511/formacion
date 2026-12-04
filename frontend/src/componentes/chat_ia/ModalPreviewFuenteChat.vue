<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/ModalPreviewFuenteChat.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Modal de previsualización completa de documentos (PDF mediante Blob URL,
  imágenes y texto transcrito para la IA) desde la barra de fuentes del Chat IA.

¿Con qué otros archivos se conecta?
  - Usa `MaterialFuenteChat` desde: `./PanelFuentesCerebroIa.vue`.
  - Consumido por: `../ModuloChatTutorIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { MaterialFuenteChat } from './PanelFuentesCerebroIa.vue'

defineProps<{
  documento: MaterialFuenteChat | null
  blobUrlPdf: string
}>()

const emitir = defineEmits<{
  (evento: 'cerrar'): void
}>()
</script>

<!-- [BLOQUE 2 - MODAL VISUALIZADOR]: -->
<template>
  <div
    v-if="documento"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    @click.self="emitir('cerrar')"
  >
    <div class="w-full max-w-3xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-start justify-between gap-3 bg-[#26287A] px-6 py-4 text-white">
        <div class="min-w-0">
          <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase text-sky-200">
            {{ documento.nombre_area }} · {{ documento.dia_organigrama > 0 ? `Día ${documento.dia_organigrama}` : 'General' }}
          </span>
          <h3 class="mt-1.5 text-base font-black leading-snug">{{ documento.titulo_documento }}</h3>
          <p class="text-xs text-indigo-100">Tema: {{ documento.tema_especifico }}</p>
        </div>
        <button
          type="button"
          @click="emitir('cerrar')"
          aria-label="Cerrar vista previa"
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div class="max-h-[76vh] space-y-4 overflow-y-auto p-6 text-xs">
        <div v-if="documento.tipo_recurso === 'pdf' && documento.archivo_base64" class="space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Vista previa del PDF</p>
            <a
              :href="documento.archivo_base64"
              :download="documento.nombre_archivo || `${documento.titulo_documento}.pdf`"
              class="rounded-full bg-[#26287A] px-3.5 py-1 text-[11px] font-black text-white"
            >
              Descargar PDF
            </a>
          </div>
          <iframe
            :src="blobUrlPdf || documento.archivo_base64"
            class="h-[480px] w-full rounded-2xl border border-slate-200 bg-slate-100"
            title="Vista previa PDF"
          ></iframe>
        </div>

        <div v-else-if="documento.tipo_recurso === 'imagen' && documento.archivo_base64" class="space-y-2">
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Vista previa de la imagen</p>
          <img
            :src="documento.archivo_base64"
            :alt="documento.titulo_documento"
            class="max-h-96 w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain p-2"
          />
        </div>

        <div v-if="documento.contenido_texto" class="space-y-1.5">
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
            Contenido textual transcrito para la IA
          </p>
          <div class="max-h-64 overflow-y-auto whitespace-pre-line rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
            {{ documento.contenido_texto }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
