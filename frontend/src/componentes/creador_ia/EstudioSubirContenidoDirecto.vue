<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/EstudioSubirContenidoDirecto.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Estudio de subida directa con vista previa en vivo y Analizador Pedagógico IA
  en 1 clic (resumen ejecutivo, reglas clave, niveles y juego práctico listo).

¿Con qué otros archivos se conecta?
  - Usa composable: `./usar_subir_contenido.ts`.
  - Montado por: `../CreadorContenidoIa.vue`.
============================================================================= -->

<script setup lang="ts">
import type { AreaCapacitacion } from '../../tipos/modelos'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'
import { usarSubirContenido } from './usar_subir_contenido'

const props = defineProps<{ areas: AreaCapacitacion[] }>()
const emit = defineEmits<{
  (e: 'contenidoPublicado', mensaje: string): void
  (e: 'error', mensaje: string): void
}>()

const {
  titulo, tema, areaId, dia, modoEntrada, archivoActual, tipoDetectado, urlPrevia,
  textoManual, publicando, analizandoIa, analisisIa, audienciaTipo, audienciaArea,
  audienciaPersonas, audienciaRoles, nivelesTextoPreview, alSeleccionarArchivo,
  analizarConIa, publicarAnalisisIa, publicarContenidoDirecto,
} = usarSubirContenido(
  () => props.areas,
  (m) => emit('contenidoPublicado', m),
  (e) => emit('error', e),
)
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
      <div class="flex items-center justify-between gap-2">
        <h4 class="text-base font-black text-slate-900">Subir contenido ya hecho</h4>
        <div class="flex rounded-full bg-slate-100 p-1 text-xs font-bold">
          <button type="button" @click="modoEntrada = 'archivo'" class="rounded-full px-3 py-1 transition" :class="modoEntrada === 'archivo' ? 'bg-[#26287A] text-white' : 'text-slate-600'">Archivo</button>
          <button type="button" @click="modoEntrada = 'texto'" class="rounded-full px-3 py-1 transition" :class="modoEntrada === 'texto' ? 'bg-[#26287A] text-white' : 'text-slate-600'">Texto / Niveles</button>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="text-[11px] font-bold text-slate-600">Área destino</label>
          <select v-model.number="areaId" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold">
            <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre }}</option>
          </select>
        </div>
        <div>
          <label class="text-[11px] font-bold text-slate-600">Día del plan (1–12)</label>
          <input v-model.number="dia" type="number" min="1" max="12" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold" />
        </div>
      </div>

      <input v-model="titulo" type="text" placeholder="Título del contenido" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold" />
      <input v-model="tema" type="text" placeholder="Tema o descripción corta (opcional)" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs" />

      <div v-if="modoEntrada === 'archivo'" class="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-5 text-center">
        <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.mp4,.webm,.doc,.docx,.txt,.md" @change="alSeleccionarArchivo" class="mx-auto block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-2 file:text-xs file:font-bold file:text-white" />
        <p class="mt-2 text-[11px] text-slate-500">Soporta PDF, imágenes, videos MP4/WebM, Word y texto.</p>
      </div>

      <div v-else>
        <textarea v-model="textoManual" rows="6" placeholder="Pega aquí tu contenido. Si supera 800 caracteres se dividirá automáticamente en niveles..." class="w-full rounded-2xl border border-slate-300 p-3 text-xs leading-relaxed"></textarea>
        <p class="mt-1 text-[11px] font-bold text-indigo-700">
          {{ nivelesTextoPreview.length > 1 ? `Se dividirá automáticamente en ${nivelesTextoPreview.length} niveles.` : 'Contenido listo en 1 nivel.' }}
        </p>
      </div>

      <SelectorDestinatariosNotificacion v-model:tipo="audienciaTipo" v-model:area="audienciaArea" v-model:personas="audienciaPersonas" v-model:roles="audienciaRoles" />

      <div class="grid gap-2 sm:grid-cols-2">
        <button type="button" :disabled="analizandoIa" @click="analizarConIa" class="rounded-full border border-indigo-300 bg-indigo-50 py-2.5 text-xs font-black text-[#26287A] transition hover:bg-indigo-100 disabled:opacity-50">
          {{ analizandoIa ? 'Analizando con IA...' : '✨ Analizar con IA' }}
        </button>
        <button type="button" :disabled="publicando" @click="publicarContenidoDirecto" class="rounded-full bg-emerald-600 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50">
          {{ publicando ? 'Publicando...' : '✓ Publicar original' }}
        </button>
      </div>
    </div>

    <!-- Columna derecha: Previsualización y resultado de análisis IA -->
    <div class="flex flex-col space-y-4 rounded-[2rem] border border-slate-200 bg-slate-50 p-6 shadow-sm">
      <div class="flex items-center justify-between">
        <span class="rounded-full bg-indigo-100 px-3 py-1 text-[10px] font-black uppercase text-[#26287A]">Vista previa en vivo</span>
        <span v-if="archivoActual" class="text-[11px] font-bold text-slate-500">{{ archivoActual.name }}</span>
      </div>

      <div v-if="analisisIa" class="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 text-xs shadow-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-800">IA: {{ analisisIa.motor }}</span>
          <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-900">Dificultad: {{ analisisIa.dificultad }}</span>
        </div>
        <p class="font-semibold text-slate-800">{{ analisisIa.resumen_ejecutivo }}</p>
        <ul class="list-disc space-y-1 pl-4 text-[11px] text-slate-600">
          <li v-for="(r, i) in analisisIa.reglas_clave" :key="i">{{ r }}</li>
        </ul>
        <button type="button" :disabled="publicando" @click="publicarAnalisisIa" class="w-full rounded-full bg-[#26287A] py-2 text-xs font-black text-white hover:bg-[#1d2068]">
          Publicar {{ analisisIa.niveles_sugeridos.length }} Niveles + Juego Práctico IA
        </button>
      </div>

      <div class="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4">
        <template v-if="modoEntrada === 'archivo' && urlPrevia">
          <iframe v-if="tipoDetectado === 'pdf'" :src="urlPrevia" class="h-[380px] w-full rounded-xl border-0" />
          <img v-else-if="tipoDetectado === 'imagen'" :src="urlPrevia" class="mx-auto max-h-[380px] rounded-xl object-contain" />
          <video v-else-if="tipoDetectado === 'video'" :src="urlPrevia" controls class="max-h-[380px] w-full rounded-xl bg-black" />
          <p v-else class="p-4 text-xs font-bold text-slate-700">Documento listo: {{ archivoActual?.name }}</p>
        </template>
        <template v-else-if="modoEntrada === 'texto' && nivelesTextoPreview.length > 0">
          <div class="max-h-[380px] space-y-3 overflow-y-auto pr-1">
            <div v-for="(frag, idx) in nivelesTextoPreview" :key="idx" class="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5">
              <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black text-white">Nivel {{ idx + 1 }} de {{ nivelesTextoPreview.length }}</span>
              <p class="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{{ frag }}</p>
            </div>
          </div>
        </template>
        <div v-else class="flex h-[280px] flex-col items-center justify-center text-center text-xs text-slate-400">
          <p class="font-bold text-slate-500">Aquí verás la previsualización exacta antes de publicar</p>
        </div>
      </div>
    </div>
  </div>
</template>
