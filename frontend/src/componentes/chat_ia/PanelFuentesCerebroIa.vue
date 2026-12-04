<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/PanelFuentesCerebroIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel lateral izquierdo de "Chat con Simon" que muestra las fuentes reales
  (Texto, PDF, Imagen) que alimentan al Tutor IA en vivo, filtrables por Área
  Operativa y Día del Plan (1 al 12), con previsualización rápida por clic.

¿Con qué otros archivos se conecta?
  - Consumido por: `../ModuloChatTutorIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS DE PROPS Y EVENTOS]:
import type { AreaCapacitacion } from '../../tipos/modelos'

export interface MaterialFuenteChat {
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
}

defineProps<{
  areas: AreaCapacitacion[]
  areaFiltro: string
  diaFiltro: number
  materiales: MaterialFuenteChat[]
}>()

const emitir = defineEmits<{
  (evento: 'actualizarArea', area: string): void
  (evento: 'actualizarDia', dia: number): void
  (evento: 'recargar'): void
  (evento: 'previsualizar', doc: MaterialFuenteChat): void
}>()
</script>

<!-- [BLOQUE 2 - COLUMNA LATERAL DE FUENTES ACTIVAS]: -->
<template>
  <aside class="space-y-4 xl:col-span-4">
    <div class="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-7">
      <div class="flex items-center justify-between">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3.5 py-1 text-xs font-black text-[#26287A]">
          <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
          Cerebro IA en Vivo
        </span>
        <button
          type="button"
          @click="emitir('recargar')"
          class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <path d="M21 2v6h-6" />
            <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
          </svg>
          <span>Actualizar</span>
        </button>
      </div>

      <div class="mt-4 flex items-center gap-3.5">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-base font-black text-white shadow-md ring-4 ring-indigo-100">
          {{ materiales.length }}
        </div>
        <h3 class="text-base font-black text-slate-900">Fuentes que Alimentan a la IA</h3>
      </div>

      <div class="mt-5 space-y-3">
        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Filtrar por Área Operativa
          </label>
          <select
            :value="areaFiltro"
            @change="emitir('actualizarArea', ($event.target as HTMLSelectElement).value)"
            class="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800"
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
            :value="diaFiltro"
            @change="emitir('actualizarDia', Number(($event.target as HTMLSelectElement).value))"
            class="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800"
          >
            <option :value="0">Todos los días (Día 1 al 12)</option>
            <option v-for="d in 12" :key="d" :value="d">Solo Día {{ d }}</option>
          </select>
        </div>
      </div>

      <div class="mt-5 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
        <div
          v-if="materiales.length === 0"
          class="rounded-[1.75rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500"
        >
          No hay documentos cargados en este filtro. Cuando el Formador suba textos, PDFs o imágenes, aparecerán aquí automáticamente.
        </div>

        <article
          v-for="doc in materiales"
          :key="doc.id"
          @dblclick="emitir('previsualizar', doc)"
          class="rounded-[1.75rem] border border-slate-200/90 bg-slate-50/80 p-3.5 text-xs transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
        >
          <div class="flex items-center justify-between gap-1.5">
            <span class="rounded-full bg-[#26287A] px-3 py-0.5 text-[10px] font-extrabold text-white">
              {{ doc.nombre_area }} · {{ doc.dia_organigrama > 0 ? `Día ${doc.dia_organigrama}` : 'General' }}
            </span>
            <span
              class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase"
              :class="doc.tipo_recurso === 'pdf' ? 'bg-rose-100 text-rose-800' : doc.tipo_recurso === 'imagen' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'"
            >
              {{ doc.tipo_recurso === 'pdf' ? 'PDF' : doc.tipo_recurso === 'imagen' ? 'IMAGEN' : 'TEXTO' }}
            </span>
          </div>
          <p class="mt-2 font-black text-slate-900">{{ doc.titulo_documento }}</p>
          <p class="text-[11px] font-semibold text-slate-600">Tema: {{ doc.tema_especifico }}</p>
          <div class="mt-2.5 flex items-center justify-between gap-2">
            <p class="truncate text-[10px] text-slate-400">{{ doc.nombre_archivo || 'Texto transcrito' }}</p>
            <button
              type="button"
              @click="emitir('previsualizar', doc)"
              class="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[10.5px] font-black text-[#26287A] transition hover:bg-[#26287A] hover:text-white"
            >
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>Previsualizar</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  </aside>
</template>
