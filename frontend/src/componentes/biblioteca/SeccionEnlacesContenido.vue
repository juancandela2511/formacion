<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionEnlacesContenido.vue
---------------------------------------------------------------------------------
Tarjetas simples de Contenido con Links:
  - El Formador puede publicar tarjetas con Título, Descripción, Título del botón y Link.
  - Formadores y Aprendices ven las tarjetas y abren cada enlace mediante su botón.
============================================================================= -->

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { EnlaceContenido } from '../../tipos/modelos'

const props = withDefaults(
  defineProps<{
    esFormador?: boolean
    nombreCreador?: string
  }>(),
  { esFormador: false, nombreCreador: 'Formador' },
)

const enlaces = ref<EnlaceContenido[]>([])
const cargando = ref(false)
const guardando = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

const form = reactive({
  titulo: '',
  descripcion: '',
  texto_boton: '',
  url_destino: '',
})

async function cargarEnlaces(): Promise<void> {
  cargando.value = true
  try {
    enlaces.value = await clienteApi.listarEnlacesContenido()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudieron cargar los enlaces.'
  } finally {
    cargando.value = false
  }
}

async function publicarEnlace(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  guardando.value = true
  try {
    const creado = await clienteApi.crearEnlaceContenido({
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim(),
      texto_boton: form.texto_boton.trim(),
      url_destino: form.url_destino.trim(),
      creado_por: props.nombreCreador,
    })
    enlaces.value.unshift(creado)
    form.titulo = ''
    form.descripcion = ''
    form.texto_boton = ''
    form.url_destino = ''
    mensajeExito.value = 'Tarjeta de enlace publicada correctamente.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo publicar el enlace.'
  } finally {
    guardando.value = false
  }
}

async function eliminarEnlace(id: number): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  try {
    await clienteApi.eliminarEnlaceContenido(id)
    enlaces.value = enlaces.value.filter((item) => item.id !== id)
    mensajeExito.value = 'Tarjeta eliminada.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar la tarjeta.'
  }
}

onMounted(cargarEnlaces)
</script>

<template>
  <div class="space-y-6">
    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-xs font-extrabold text-emerald-900">
      {{ mensajeExito }}
    </p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-900">
      {{ mensajeError }}
    </p>

    <!-- FORMULARIO SIMPLE PARA FORMADOR -->
    <form
      v-if="esFormador"
      @submit.prevent="publicarEnlace"
      class="space-y-4 rounded-[2rem] border border-slate-200/90 bg-white p-6 shadow-sm"
    >
      <div>
        <h3 class="text-base font-black text-slate-900">Subir Link como Tarjeta</h3>
        <p class="text-xs font-medium text-slate-500">
          Crea una tarjeta con título, descripción y un botón directo al enlace.
        </p>
      </div>

      <div class="grid gap-3 md:grid-cols-2">
        <input
          v-model="form.titulo"
          type="text"
          required
          placeholder="Título de la tarjeta (ej. Guía de Bienvenida)"
          class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-900"
        />
        <input
          v-model="form.texto_boton"
          type="text"
          required
          placeholder="Título del botón (ej. Abrir Guía)"
          class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-900"
        />
      </div>

      <input
        v-model="form.url_destino"
        type="url"
        required
        placeholder="Link destino (https://...)"
        class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-900"
      />

      <textarea
        v-model="form.descripcion"
        rows="2"
        placeholder="Descripción breve de la tarjeta..."
        class="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-xs text-slate-800"
      ></textarea>

      <button
        type="submit"
        :disabled="guardando"
        class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270] disabled:opacity-50"
      >
        {{ guardando ? 'Publicando...' : '+ Publicar Tarjeta' }}
      </button>
    </form>

    <!-- LISTADO DE TARJETAS PUBLICADAS -->
    <div v-if="cargando" class="rounded-[2rem] border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
      Cargando enlaces...
    </div>

    <div
      v-else-if="enlaces.length === 0"
      class="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500"
    >
      Aún no hay tarjetas de contenido publicadas.
    </div>

    <div v-else class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="item in enlaces"
        :key="item.id"
        class="flex flex-col justify-between gap-4 rounded-[2rem] border border-slate-200/90 bg-white p-6 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
      >
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <h4 class="text-base font-black text-slate-900">{{ item.titulo }}</h4>
            <button
              v-if="esFormador"
              type="button"
              title="Eliminar tarjeta"
              @click="eliminarEnlace(item.id)"
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-xs font-black text-rose-700 hover:bg-rose-100"
            >
              ×
            </button>
          </div>
          <p v-if="item.descripcion" class="text-xs leading-relaxed text-slate-600">
            {{ item.descripcion }}
          </p>
        </div>

        <a
          :href="item.url_destino"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270]"
        >
          <span>{{ item.texto_boton }}</span>
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </a>
      </article>
    </div>
  </div>
</template>
