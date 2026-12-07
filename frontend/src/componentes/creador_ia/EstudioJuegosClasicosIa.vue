<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/EstudioJuegosClasicosIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Gestiona la interfaz del generador de las 7 plantillas clásicas de juegos
  educativos con IA (`MotorJuegosClasicos`), supervisión interactiva y
  publicación con `SelectorDestinatariosNotificacion`.

¿Con qué otros archivos se conecta?
  - Usa la lógica del estudio desde: `./usar_estudio_juegos_clasicos_ia.ts`.
  - Importa `MotorJuegosClasicos`, `SelectorDestinatariosNotificacion` y
    `SelectorFuenteConocimientoIa`.
  - Es utilizado por `CreadorContenidoIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import type { AreaCapacitacion } from '../../tipos/modelos'
import MotorJuegosClasicos from '../MotorJuegosClasicos.vue'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'
import SelectorFuenteConocimientoIa from './SelectorFuenteConocimientoIa.vue'
import {
  PLANTILLAS_JUEGOS_CLASICOS,
  type TarjetaContenidoDisponible,
} from './tipos_y_fuentes_creador'
import { usarEstudioJuegosClasicosIa } from './usar_estudio_juegos_clasicos_ia'

const props = defineProps<{
  areas: AreaCapacitacion[]
  tarjetas: TarjetaContenidoDisponible[]
  cargandoTarjetas: boolean
}>()

const emit = defineEmits<{
  (e: 'recargarTarjetas'): void
  (e: 'juegoPublicado', mensaje: string): void
  (e: 'error', mensaje: string): void
}>()

const {
  plantillaElegida,
  modoFuenteJuego,
  tarjetaJuegoUid,
  nombreArchivoJuego,
  textoArchivoJuego,
  juegoAreaId,
  juegoDia,
  nivelesJuego,
  nivelPreviewActivo,
  promptJuego,
  generandoJuego,
  publicandoJuego,
  juegoValidadoPorFormador,
  rolesNotifJuego,
  borradorJuego,
  modosFuenteJuego,
  puedeGenerarJuego,
  seleccionarPlantilla,
  alSeleccionarTarjeta,
  generarVistaPreviaJuego,
  publicarJuegoParaAprendices,
} = usarEstudioJuegosClasicosIa(
  () => props.areas,
  () => props.tarjetas,
  {
    onPublicado: (msg) => emit('juegoPublicado', msg),
    onError: (msg) => emit('error', msg),
  },
)
</script>

<!-- [BLOQUE 2 - INTERFAZ DEL ESTUDIO DE JUEGOS CLÁSICOS IA]: -->
<template>
  <div class="space-y-6">
    <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
      <h4 class="text-sm font-black text-slate-900">Paso 1 · Elige una de las 7 plantillas clásicas</h4>
      <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <button
          v-for="pl in PLANTILLAS_JUEGOS_CLASICOS"
          :key="pl.id"
          type="button"
          @click="seleccionarPlantilla(pl.id)"
          class="rounded-2xl border-2 p-3 text-left transition"
          :class="plantillaElegida === pl.id ? 'border-[#26287A] bg-indigo-50 ring-2 ring-indigo-200 shadow-xs' : 'border-slate-200 bg-white hover:border-indigo-300'"
        >
          <span class="inline-block rounded-full border px-2 py-0.5 text-[10px] font-black" :class="pl.color">{{ pl.nombre }}</span>
          <p class="mt-2 text-[11px] font-semibold leading-snug text-slate-600">{{ pl.mecanica }}</p>
        </button>
      </div>

      <div class="mt-5">
        <SelectorFuenteConocimientoIa
          v-model:modo-fuente="modoFuenteJuego"
          v-model:texto-archivo-adjunto="textoArchivoJuego"
          :modos-disponibles="modosFuenteJuego"
          :tarjetas="tarjetas"
          :tarjeta-seleccionada-uid="tarjetaJuegoUid"
          :cargando-tarjetas="cargandoTarjetas"
          :dia-seleccionado="juegoDia"
          :nombre-archivo-adjunto="nombreArchivoJuego"
          @seleccionar-tarjeta="alSeleccionarTarjeta"
          @recargar-tarjetas="emit('recargarTarjetas')"
          @archivo-procesado="nombreArchivoJuego = $event.nombre; textoArchivoJuego = $event.texto"
          @error-archivo="emit('error', $event)"
        >
          <template #camposExtra>
            <p v-if="modoFuenteJuego === 'solo_prompt'" class="rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-indigo-950">
              Modo estricto: el juego evaluará únicamente el tema o enfoque que escribas abajo.
            </p>
          </template>
        </SelectorFuenteConocimientoIa>
      </div>

      <div class="mt-4 grid gap-3 md:grid-cols-12">
        <div class="md:col-span-3">
          <label class="mb-1 block text-xs font-bold text-slate-600">Área (opcional)</label>
          <select v-model.number="juegoAreaId" class="w-full rounded-full border border-slate-300 px-3.5 py-2.5 text-xs font-bold">
            <option :value="0">General (Sin área específica)</option>
            <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
          </select>
        </div>
        <div class="md:col-span-2">
          <label class="mb-1 block text-xs font-bold text-slate-600">Día</label>
          <select v-model.number="juegoDia" class="w-full rounded-full border border-slate-300 px-3.5 py-2.5 text-xs font-extrabold text-[#26287A]">
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
        </div>
        <div class="md:col-span-2">
          <label class="mb-1 block text-xs font-bold text-slate-600">Niveles</label>
          <select v-model.number="nivelesJuego" class="w-full rounded-full border border-slate-300 px-3 py-2.5 text-xs font-bold text-emerald-900">
            <option :value="0">Automático</option>
            <option :value="1">Nivel 1</option>
            <option :value="2">2 Niveles</option>
            <option :value="3">3 Niveles</option>
            <option :value="4">4 Niveles</option>
          </select>
        </div>
        <div class="md:col-span-3">
          <label class="mb-1 block text-xs font-bold text-slate-600">Enfoque específico (opcional)</label>
          <input v-model="promptJuego" type="text" placeholder="Ej: Solo protocolos críticos (vacío = todo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
        </div>
        <div class="flex items-end md:col-span-2">
          <button
            type="button"
            :disabled="!puedeGenerarJuego"
            @click="generarVistaPreviaJuego"
            class="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#26287A] py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
          >
            <span v-if="generandoJuego" class="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
            <span>{{ generandoJuego ? 'Generando...' : 'Generar Juego' }}</span>
          </button>
        </div>
      </div>
    </div>

    <div v-if="borradorJuego" class="space-y-5 rounded-[2rem] border-2 border-emerald-300 bg-white p-6 shadow-lg">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="rounded-full bg-amber-100 px-3 py-0.5 text-[10px] font-black uppercase text-amber-900">
            Paso 2 · Vista Previa y Supervisión Obligatoria
          </span>
          <h4 class="mt-1 text-base font-black text-slate-900">{{ borradorJuego.titulo }}</h4>
        </div>
        <div class="flex flex-wrap gap-2">
          <input v-model="borradorJuego.titulo" type="text" class="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-bold" />
          <input v-model="borradorJuego.tema" type="text" class="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold" />
        </div>
      </div>

      <div v-if="borradorJuego.bloques.length > 1" class="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
        <span class="text-[11px] font-black uppercase tracking-wider text-emerald-900">
          Juego dividido en {{ borradorJuego.bloques.length }} niveles:
        </span>
        <button
          v-for="(blq, idx) in borradorJuego.bloques"
          :key="blq.id"
          type="button"
          @click="nivelPreviewActivo = idx"
          class="rounded-full px-3.5 py-1 text-xs font-black transition"
          :class="nivelPreviewActivo === idx ? 'bg-emerald-600 text-white shadow-xs' : 'border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100'"
        >
          Nivel {{ idx + 1 }}
        </button>
      </div>

      <MotorJuegosClasicos
        :key="borradorJuego.bloques[nivelPreviewActivo]?.id || 'preview'"
        :bloque="borradorJuego.bloques[nivelPreviewActivo] || borradorJuego.bloque"
        :modo-vista-previa="true"
      />

      <SelectorDestinatariosNotificacion
        v-model="rolesNotifJuego"
        titulo="¿A quiénes les llega la notificación de este juego?"
        descripcion="Por defecto solo se notifica a Practicantes para no interrumpir a Colaboradores ya certificados."
      />

      <div class="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <label class="flex cursor-pointer items-center gap-2.5 text-xs font-extrabold text-slate-800">
          <input v-model="juegoValidadoPorFormador" type="checkbox" class="h-4 w-4 accent-emerald-600" />
          <span>He probado y supervisado el juego y confirmo que el contenido es correcto para los aprendices.</span>
        </label>
        <div class="flex items-center gap-2">
          <button type="button" @click="borradorJuego = null" class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">Descartar</button>
          <button
            type="button"
            :disabled="!juegoValidadoPorFormador || publicandoJuego"
            @click="publicarJuegoParaAprendices"
            class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-40"
          >
            {{ publicandoJuego ? 'Publicando...' : 'Paso 3 · Aprobar y Publicar Juego' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
