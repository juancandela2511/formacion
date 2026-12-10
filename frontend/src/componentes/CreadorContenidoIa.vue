<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/CreadorContenidoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquesta el Estudio Creativo con IA exclusivo para el Formador:
  1. Cápsulas de Video, Diapositivas e Infografías (`EstudioCapsulasVideoIa`).
  2. Juegos Educativos Clásicos en 7 plantillas multinivel (`EstudioJuegosClasicosIa`).
  3. Módulos de Bloques Interactivos (`EstudioBloquesInteractivosIa`).
  Sincroniza en vivo las tarjetas de conocimiento subidas en Ollama y Bloques,
  muestra indicadores claros de flujo en 3 pasos y preserva intactos los
  contratos de props (`areas`) y eventos (`videoPublicado`, `juegoPublicado`).

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde `../servicios/cliente_api`.
  - Importa tipos desde `../tipos/modelos`.
  - Monta los subcomponentes modulares de `./creador_ia/`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, ModuloContenidoBloques } from '../tipos/modelos'
import EstudioBloquesInteractivosIa from './creador_ia/EstudioBloquesInteractivosIa.vue'
import EstudioCapsulasVideoIa from './creador_ia/EstudioCapsulasVideoIa.vue'
import EstudioJuegosClasicosIa from './creador_ia/EstudioJuegosClasicosIa.vue'
import EstudioSubirContenidoDirecto from './creador_ia/EstudioSubirContenidoDirecto.vue'
import {
  construirTarjetasDisponibles,
  type HerramientaCreadorIa,
  type TarjetaContenidoDisponible,
} from './creador_ia/tipos_y_fuentes_creador'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
const props = defineProps<{
  areas: AreaCapacitacion[]
}>()

const emit = defineEmits<{
  (e: 'videoPublicado'): void
  (e: 'juegoPublicado'): void
}>()

// [BLOQUE 3 - ESTADO REACTIVO Y CARGA DE BASE DE CONOCIMIENTO]:
const modoPrincipal = ref<'crear' | 'subir'>('crear')
const herramientaActiva = ref<HerramientaCreadorIa>('video_ia')
const mensajeExito = ref('')
const mensajeError = ref('')
const areasFrescas = ref<AreaCapacitacion[]>([])
const modulosBloquesSubidos = ref<ModuloContenidoBloques[]>([])
const cargandoTarjetas = ref(false)

async function recargarTarjetasSubidas(): Promise<void> {
  cargandoTarjetas.value = true
  try {
    const [resAreas, resModulos] = await Promise.all([
      clienteApi.listarAreas().catch(() => []),
      clienteApi.listarContenidoBloques().catch(() => []),
    ])
    if (resAreas.length > 0) areasFrescas.value = resAreas
    modulosBloquesSubidos.value = resModulos
  } finally {
    cargandoTarjetas.value = false
  }
}

const todosMaterialesSubidos = computed<TarjetaContenidoDisponible[]>(() => {
  const fuenteAreas = areasFrescas.value.length > 0 ? areasFrescas.value : props.areas || []
  return construirTarjetasDisponibles(fuenteAreas, modulosBloquesSubidos.value)
})

function seleccionarHerramienta(nueva: HerramientaCreadorIa): void {
  herramientaActiva.value = nueva
  mensajeError.value = ''
  mensajeExito.value = ''
}

function notificarVideoPublicado(mensaje: string): void {
  mensajeError.value = ''
  mensajeExito.value = mensaje
  recargarTarjetasSubidas()
  emit('videoPublicado')
}

function notificarJuegoOBloquePublicado(mensaje: string): void {
  mensajeError.value = ''
  mensajeExito.value = mensaje
  recargarTarjetasSubidas()
  emit('juegoPublicado')
}

onMounted(() => {
  recargarTarjetasSubidas()
})
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL ESTUDIO CREATIVO CON IA]: -->
<template>
  <section class="space-y-6">
    <!-- Cabecera ejecutiva con selector de herramientas y guía de pasos -->
    <div class="rounded-[2.25rem] border border-indigo-200 bg-gradient-to-r from-[#1a1d63] via-[#26287A] to-emerald-800 p-6 text-white shadow-lg sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-200">
            Estudio Creativo del Formador · Ejecución Ligera en Navegador
          </span>
          <h3 class="mt-2 text-xl font-black">Crear Contenido, Videos y Juegos con IA</h3>
          <p class="mt-1 max-w-2xl text-xs text-indigo-100/90">
            Genera cápsulas audiovisuales, juegos clásicos multinivel o bloques interactivos alimentados desde la base documental IA con supervisión obligatoria antes de publicar.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex rounded-full border border-white/25 bg-slate-950/40 p-1">
            <button
              type="button"
              @click="modoPrincipal = 'subir'"
              class="rounded-full px-4 py-1.5 text-xs font-black transition"
              :class="modoPrincipal === 'subir' ? 'bg-amber-300 text-slate-950 shadow' : 'text-white/85 hover:bg-white/10'"
            >
              Subir contenido
            </button>
            <button
              type="button"
              @click="modoPrincipal = 'crear'"
              class="rounded-full px-4 py-1.5 text-xs font-black transition"
              :class="modoPrincipal === 'crear' ? 'bg-white text-[#26287A] shadow' : 'text-white/85 hover:bg-white/10'"
            >
              Crear contenido (IA)
            </button>
          </div>

          <div v-if="modoPrincipal === 'crear'" class="flex flex-wrap gap-1.5 rounded-3xl border border-white/20 bg-slate-950/30 p-1.5">
          <button
            type="button"
            @click="seleccionarHerramienta('video_ia')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
            :class="herramientaActiva === 'video_ia' ? 'bg-white text-[#26287A] shadow' : 'text-white/85 hover:bg-white/10'"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            <span>1. Videos IA</span>
          </button>

          <button
            type="button"
            @click="seleccionarHerramienta('juego_ia')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
            :class="herramientaActiva === 'juego_ia' ? 'bg-emerald-400 text-slate-950 shadow' : 'text-white/85 hover:bg-white/10'"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1"/><circle cx="17.5" cy="13" r="1"/></svg>
            <span>2. Juegos IA (7)</span>
          </button>

          <button
            type="button"
            @click="seleccionarHerramienta('bloques_ia')"
            class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
            :class="herramientaActiva === 'bloques_ia' ? 'bg-sky-300 text-slate-950 shadow' : 'text-white/85 hover:bg-white/10'"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
            <span>3. Bloques IA</span>
          </button>
          </div>
        </div>
      </div>

      <!-- Indicador claro de flujo en 3 etapas -->
      <div class="mt-4 flex flex-wrap items-center gap-3 border-t border-white/15 pt-3.5 text-[11px] font-bold text-indigo-100">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
          <span class="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[10px] font-black text-slate-950">1</span>
          <span>Seleccionar fuente ({{ todosMaterialesSubidos.length }} tarjetas activas)</span>
        </span>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
          <span class="flex h-4 w-4 items-center justify-center rounded-full bg-sky-300 text-[10px] font-black text-slate-950">2</span>
          <span>Previsualizar y supervisar en vivo</span>
        </span>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
          <span class="flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-[10px] font-black text-slate-950">3</span>
          <span>Elegir destinatarios y publicar</span>
        </span>
      </div>
    </div>

    <!-- Alertas de validación y confirmación -->
    <div
      v-if="mensajeExito"
      class="flex items-center justify-between gap-3 rounded-full border border-emerald-300 bg-emerald-50 px-5 py-3 text-xs font-extrabold text-emerald-900"
    >
      <div class="flex items-center gap-2">
        <svg class="h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        <span>{{ mensajeExito }}</span>
      </div>
      <button type="button" @click="mensajeExito = ''" class="text-emerald-700 hover:text-emerald-950">Cerrar</button>
    </div>

    <div
      v-if="mensajeError"
      class="flex items-center justify-between gap-3 rounded-full border border-rose-300 bg-rose-50 px-5 py-3 text-xs font-extrabold text-rose-900"
    >
      <div class="flex items-center gap-2">
        <svg class="h-4 w-4 shrink-0 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span>{{ mensajeError }}</span>
      </div>
      <button type="button" @click="mensajeError = ''" class="text-rose-700 hover:text-rose-950">Cerrar</button>
    </div>

    <!-- Modo 1: Subir contenido ya hecho con previsualización -->
    <EstudioSubirContenidoDirecto
      v-if="modoPrincipal === 'subir'"
      :areas="areasFrescas.length > 0 ? areasFrescas : areas"
      @contenido-publicado="notificarJuegoOBloquePublicado"
      @error="mensajeError = $event"
    />

    <!-- Modo 2: Crear contenido con IA -->
    <EstudioCapsulasVideoIa
      v-else-if="herramientaActiva === 'video_ia'"
      :areas="areasFrescas.length > 0 ? areasFrescas : areas"
      :tarjetas="todosMaterialesSubidos"
      :cargando-tarjetas="cargandoTarjetas"
      @recargar-tarjetas="recargarTarjetasSubidas"
      @video-publicado="notificarVideoPublicado"
      @error="mensajeError = $event"
    />

    <EstudioJuegosClasicosIa
      v-else-if="herramientaActiva === 'juego_ia'"
      :areas="areasFrescas.length > 0 ? areasFrescas : areas"
      :tarjetas="todosMaterialesSubidos"
      :cargando-tarjetas="cargandoTarjetas"
      @recargar-tarjetas="recargarTarjetasSubidas"
      @juego-publicado="notificarJuegoOBloquePublicado"
      @error="mensajeError = $event"
    />

    <EstudioBloquesInteractivosIa
      v-else
      :areas="areasFrescas.length > 0 ? areasFrescas : areas"
      :tarjetas="todosMaterialesSubidos"
      :cargando-tarjetas="cargandoTarjetas"
      @recargar-tarjetas="recargarTarjetasSubidas"
      @bloques-publicados="notificarJuegoOBloquePublicado"
      @error="mensajeError = $event"
    />
  </section>
</template>
