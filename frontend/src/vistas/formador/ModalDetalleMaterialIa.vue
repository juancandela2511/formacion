<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/formador/ModalDetalleMaterialIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Muestra el modal emergente al hacer doble clic sobre una tarjeta de la Base
  Activa IA del Formador: presenta el análisis extraído por la IA (palabras
  indexadas, conceptos clave y puntos principales), la vista previa del PDF
  convertido a Blob URL (revocándolo al cerrar o desmontar) o imagen adjunta,
  y el texto completo almacenado.

¿Con qué otros archivos se conecta?
  - Importa utilidades desde `./utilidades_material_ia`.
  - Es utilizado por `frontend/src/vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Importamos reactividad de Vue 3 y utilidades de análisis y Blob PDF.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  analizarMaterialParaIa,
  crearBlobUrlDesdeBase64Pdf,
  type MaterialConArea,
} from './utilidades_material_ia'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
// Recibimos el material abierto y emitimos el evento de cierre limpio.
const props = defineProps<{
  material: MaterialConArea | null
}>()

const emitir = defineEmits<{
  (e: 'cerrar'): void
}>()

const blobUrlPdfActivo = ref('')
const esBlobRevocable = ref(false)

// [BLOQUE 3 - GESTIÓN DE MEMORIA BLOB URL Y ANÁLISIS IA]:
// Generamos el Blob URL al abrir un PDF y liberamos memoria al cambiar o desmontar.
function limpiarBlobUrlPdf(): void {
  if (blobUrlPdfActivo.value && esBlobRevocable.value) {
    URL.revokeObjectURL(blobUrlPdfActivo.value)
  }
  blobUrlPdfActivo.value = ''
  esBlobRevocable.value = false
}

watch(
  () => props.material,
  (nuevo) => {
    limpiarBlobUrlPdf()
    if (nuevo && nuevo.tipo_recurso === 'pdf' && nuevo.archivo_base64) {
      const creado = crearBlobUrlDesdeBase64Pdf(nuevo.archivo_base64)
      blobUrlPdfActivo.value = creado.url
      esBlobRevocable.value = creado.esBlob
    }
  },
  { immediate: true },
)

function cerrarModal(): void {
  limpiarBlobUrlPdf()
  emitir('cerrar')
}

onBeforeUnmount(() => {
  limpiarBlobUrlPdf()
})

const analisisIa = computed(() => analizarMaterialParaIa(props.material))
</script>

<!-- [BLOQUE 4 - PLANTILLA DEL MODAL DE ANÁLISIS Y PREVISUALIZACIÓN]:
Renderiza cabecera corporativa, resumen analítico IA, visor PDF/imagen y texto íntegro. -->
<template>
  <div
    v-if="material && analisisIa"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
    @click.self="cerrarModal"
  >
    <div class="w-full max-w-3xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-start justify-between gap-3 bg-[#26287A] px-6 py-5 text-white">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
              Base de Conocimiento IA · Chat &amp; Creador de Juegos
            </span>
            <span class="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-100">
              {{ material.es_transversal ? 'General' : (material.nombre_area || 'General') }}
              · {{ Number(material.dia_organigrama || 0) > 0 ? `Día ${material.dia_organigrama}` : 'Sin día' }}
            </span>
          </div>
          <h3 class="mt-2 text-lg font-black leading-snug">{{ material.titulo_documento }}</h3>
          <p class="mt-0.5 text-xs text-indigo-100">
            Tema: {{ material.tema_especifico }}
            <template v-if="material.subtema"> · Subtema: {{ material.subtema }}</template>
          </p>
        </div>

        <button
          type="button"
          @click="cerrarModal"
          title="Cerrar"
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div class="max-h-[75vh] space-y-5 overflow-y-auto p-6 text-xs">
        <div class="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-[11px] font-black uppercase tracking-wider text-emerald-900">
              Análisis que la IA extrajo de este contenido
            </p>
            <span class="rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-black text-white">
              {{ analisisIa.palabras }} palabras indexadas
            </span>
          </div>

          <div v-if="analisisIa.clavesDetectadas.length > 0">
            <p class="mb-1.5 text-[11px] font-bold text-emerald-950">Conceptos y palabras clave detectadas:</p>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="clave in analisisIa.clavesDetectadas"
                :key="clave"
                class="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800"
              >
                #{{ clave }}
              </span>
            </div>
          </div>

          <div v-if="analisisIa.puntosClave.length > 0">
            <p class="mb-1.5 text-[11px] font-bold text-emerald-950">Puntos principales que usará la IA (Chat y Juegos):</p>
            <ul class="space-y-1.5 text-[11.5px] text-slate-700">
              <li
                v-for="(punto, idx) in analisisIa.puntosClave"
                :key="idx"
                class="flex items-start gap-2 rounded-xl border border-emerald-100 bg-white/90 px-3 py-2"
              >
                <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
                  {{ idx + 1 }}
                </span>
                <span>{{ punto }}</span>
              </li>
            </ul>
          </div>
        </div>

        <div v-if="material.tipo_recurso === 'imagen' && material.archivo_base64" class="space-y-2">
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Imagen adjunta</p>
          <img
            :src="material.archivo_base64"
            :alt="material.titulo_documento"
            class="max-h-72 w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain p-2"
          />
        </div>

        <div v-else-if="material.tipo_recurso === 'pdf' && material.archivo_base64" class="space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Documento PDF adjunto</p>
            <a
              :href="material.archivo_base64"
              :download="material.nombre_archivo || `${material.titulo_documento}.pdf`"
              class="rounded-full bg-[#26287A] px-3.5 py-1 text-[11px] font-black text-white hover:bg-[#1d2063]"
            >
              Descargar PDF
            </a>
          </div>
          <iframe
            :src="blobUrlPdfActivo || material.archivo_base64"
            class="h-[480px] w-full rounded-2xl border border-slate-200 bg-slate-100"
            title="Vista previa PDF"
          ></iframe>
        </div>

        <div class="space-y-1.5">
          <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
            Contenido completo almacenado para la IA
          </p>
          <div class="max-h-60 overflow-y-auto whitespace-pre-line rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
            {{ material.contenido_texto }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
