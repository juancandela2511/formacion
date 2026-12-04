<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/SelectorFuenteConocimientoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Selector reutilizable de fuente de conocimiento para el Estudio Creativo IA:
  permite alternar entre texto libre, tarjetas subidas en la base de conocimiento
  de Ollama / Contenido por Bloques, carga local de PDF/TXT con PDF.js, todos los
  temas del día o enlace externo.

¿Con qué otros archivos se conecta?
  - Importa tipos y `extraerTextoArchivoLocal` desde `./tipos_y_fuentes_creador`.
  - Importa `usarSesionUsuario` desde `../../estados/sesion_usuario`.
  - Es utilizado por los estudios de `creador_ia/`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import {
  extraerTextoArchivoLocal,
  filtrarTarjetasContenido,
  type ModoFuenteContenido,
  type TarjetaContenidoDisponible,
} from './tipos_y_fuentes_creador'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
const props = defineProps<{
  modoFuente: ModoFuenteContenido
  modosDisponibles: Array<{ id: ModoFuenteContenido; etiqueta: string }>
  tarjetas: TarjetaContenidoDisponible[]
  tarjetaSeleccionadaUid: string
  cargandoTarjetas?: boolean
  diaSeleccionado?: number
  nombreArchivoAdjunto?: string
  textoArchivoAdjunto?: string
}>()

const emit = defineEmits<{
  (e: 'update:modoFuente', modo: ModoFuenteContenido): void
  (e: 'seleccionarTarjeta', tarjeta: TarjetaContenidoDisponible): void
  (e: 'recargarTarjetas'): void
  (e: 'archivoProcesado', datos: { nombre: string; texto: string }): void
  (e: 'update:textoArchivoAdjunto', valor: string): void
  (e: 'errorArchivo', mensaje: string): void
}>()

const { cambiarSeccionFormador } = usarSesionUsuario()

// [BLOQUE 3 - ESTADO LOCAL Y EXTRACCIÓN DE ARCHIVOS]:
const consultaBusqueda = ref('')
const arrastrandoArchivo = ref(false)
const extrayendoPdf = ref(false)

const tarjetasFiltradas = computed(() =>
  filtrarTarjetasContenido(props.tarjetas, consultaBusqueda.value),
)

const documentosDelDiaCount = computed(() => {
  const dia = Number(props.diaSeleccionado || 0)
  return props.tarjetas.filter((t) => t.dia_organigrama === dia).length
})

async function procesarArchivo(archivo: File): Promise<void> {
  extrayendoPdf.value = true
  emit('errorArchivo', '')
  try {
    const { texto, advertencia } = await extraerTextoArchivoLocal(archivo)
    if (advertencia) emit('errorArchivo', advertencia)
    emit('archivoProcesado', { nombre: archivo.name, texto })
  } finally {
    extrayendoPdf.value = false
  }
}

function alSoltarArchivo(ev: DragEvent): void {
  arrastrandoArchivo.value = false
  const archivo = ev.dataTransfer?.files?.[0]
  if (archivo) procesarArchivo(archivo)
}

function alSeleccionarInputArchivo(ev: Event): void {
  const input = ev.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (archivo) procesarArchivo(archivo)
  input.value = ''
}
</script>

<!-- [BLOQUE 4 - INTERFAZ VISUAL DE SELECCIÓN DE FUENTE]: -->
<template>
  <div class="space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <label class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
        Fuente de Conocimiento para la IA
      </label>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="m in modosDisponibles"
          :key="m.id"
          type="button"
          @click="emit('update:modoFuente', m.id)"
          class="rounded-full px-3 py-1 text-[11px] font-black transition"
          :class="
            modoFuente === m.id
              ? 'bg-[#26287A] text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50'
          "
        >
          {{ m.etiqueta }}
        </button>
      </div>
    </div>

    <!-- Modo: Selección de Tarjeta de la Base de Conocimiento IA -->
    <div v-if="modoFuente === 'material_especifico'" class="space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[11px] font-bold text-slate-700">
          Selecciona una tarjeta subida ({{ tarjetas.length }} disponible(s))
        </span>
        <button
          type="button"
          @click="emit('recargarTarjetas')"
          class="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#26287A] hover:bg-indigo-50"
        >
          <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          <span>{{ cargandoTarjetas ? 'Actualizando...' : 'Actualizar' }}</span>
        </button>
      </div>

      <div class="space-y-2 rounded-2xl border border-indigo-200/80 bg-white p-3 shadow-inner">
        <input
          v-if="tarjetas.length > 0"
          v-model="consultaBusqueda"
          type="search"
          placeholder="Buscar por título, tema, área o día..."
          class="w-full rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-[11px] font-semibold"
        />

        <div v-if="tarjetasFiltradas.length > 0" class="max-h-56 space-y-2 overflow-y-auto pr-1">
          <div
            v-for="t in tarjetasFiltradas"
            :key="t.uid"
            role="button"
            tabindex="0"
            @click="emit('seleccionarTarjeta', t)"
            @keydown.enter.prevent="emit('seleccionarTarjeta', t)"
            class="cursor-pointer rounded-2xl border-2 p-2.5 text-left transition"
            :class="
              tarjetaSeleccionadaUid === t.uid
                ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-200 shadow-xs'
                : 'border-slate-200/90 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30'
            "
          >
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex flex-wrap items-center gap-1">
                <span
                  class="rounded-full px-2 py-0.5 text-[9px] font-black uppercase"
                  :class="
                    t.tipo_recurso === 'pdf'
                      ? 'bg-rose-100 text-rose-800'
                      : t.tipo_recurso === 'imagen'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                  "
                >
                  {{ t.tipo_recurso }}
                </span>
                <span class="rounded-full bg-[#26287A] px-2 py-0.5 text-[9px] font-extrabold text-white">
                  {{ t.nombre_area }} · D{{ t.dia_organigrama }}
                </span>
                <span class="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-bold text-[#26287A]">
                  {{ t.origen_etiqueta }}
                </span>
              </div>
              <span
                v-if="tarjetaSeleccionadaUid === t.uid"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-black text-white"
              >
                <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Activa</span>
              </span>
            </div>
            <p class="mt-1 text-xs font-black text-slate-900">{{ t.titulo_documento }}</p>
            <p class="text-[11px] font-semibold text-[#26287A]">Tema: {{ t.tema_especifico }}</p>
            <p class="mt-0.5 line-clamp-2 text-[10px] text-slate-600">{{ t.contenido_texto }}</p>
          </div>
        </div>

        <div v-else class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-600">
          <p class="font-bold text-slate-800">
            {{ tarjetas.length === 0 ? 'Aún no hay tarjetas de contenido subidas.' : 'Ninguna tarjeta coincide con tu búsqueda.' }}
          </p>
          <button
            v-if="tarjetas.length === 0"
            type="button"
            @click="cambiarSeccionFormador('contenido_ia')"
            class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#26287A] px-4 py-1.5 text-[11px] font-black text-white hover:bg-[#1d2068]"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Ir a Subir Contenido IA Ollama</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Modo: Subir / Arrastrar archivo PDF o TXT local con motor PDF.js -->
    <div
      v-else-if="modoFuente === 'arrastrar_archivo'"
      @dragover.prevent="arrastrandoArchivo = true"
      @dragleave.prevent="arrastrandoArchivo = false"
      @drop.prevent="alSoltarArchivo"
      class="space-y-2 rounded-2xl border-2 border-dashed p-3.5 text-center transition"
      :class="arrastrandoArchivo ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'"
    >
      <div class="flex flex-wrap items-center justify-center gap-2 text-xs">
        <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#26287A] px-3.5 py-1.5 text-[11px] font-black text-white hover:bg-[#1c1f63]">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          <span>{{ extrayendoPdf ? 'Extrayendo con PDF.js...' : 'Seleccionar PDF o TXT' }}</span>
          <input type="file" accept=".pdf,.txt,.md,.csv" class="hidden" @change="alSeleccionarInputArchivo" />
        </label>
        <span class="text-[11px] font-semibold text-slate-500">
          {{ nombreArchivoAdjunto || 'o arrastra y suelta el documento aquí' }}
        </span>
      </div>
      <textarea
        :value="textoArchivoAdjunto"
        @input="emit('update:textoArchivoAdjunto', ($event.target as HTMLTextAreaElement).value)"
        rows="3"
        placeholder="Texto extraído con PDF.js o pegado directamente..."
        class="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left text-xs"
      ></textarea>
    </div>

    <!-- Modo: Todos los temas del día -->
    <p v-else-if="modoFuente === 'todos_temas_dia'" class="rounded-xl bg-white/90 px-3 py-2 text-xs font-semibold text-teal-900">
      Se integrarán todos los documentos cargados del Día {{ diaSeleccionado || 1 }} ({{ documentosDelDiaCount }} documento(s) disponibles).
    </p>

    <slot name="camposExtra"></slot>
  </div>
</template>
