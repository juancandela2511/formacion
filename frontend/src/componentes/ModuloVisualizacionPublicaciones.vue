<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloVisualizacionPublicaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel "Visualización de Publicación" para el Formador y Supervisor:
  - Trazabilidad en tiempo real de quiénes confirmaron lectura vs pendientes.
  - Emisor directo de avisos/incidencias con segmentación por rol.
  - Botones claramente etiquetados (`Enviar Aviso a PCs`, `Instalar App PC`).

¿Con qué otros archivos se conecta?
  - Subcomponentes en: `./notificaciones/`.
  - Estado y API: `../estados/sesion_usuario.ts`, `../estados/instalador_app_pc.ts`,
    `../servicios/cliente_api.ts`.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AreaCapacitacion,
  CategoriaNotificacionPc,
  ItemVisualizacionPublicacion,
} from '../tipos/modelos'
import FormularioEmisorAvisoPc from './notificaciones/FormularioEmisorAvisoPc.vue'
import ModalEstadisticaNotificacion from './notificaciones/ModalEstadisticaNotificacion.vue'
import {
  formatearFechaNotificacion,
  obtenerEstilosCategoriaNotificacion,
} from './notificaciones/utilidades_notificaciones'

defineProps<{ areas?: AreaCapacitacion[] }>()

const { usuarioActual } = usarSesionUsuario()
const { solicitarInstalacionAppPc } = usarInstaladorAppPc()

const cargando = ref(false)
const publicaciones = ref<ItemVisualizacionPublicacion[]>([])
const totalConfirmacionesGlobales = ref(0)
const filtroCategoria = ref<'todas' | CategoriaNotificacionPc>('todas')
const busquedaTexto = ref('')
const eliminandoClave = ref<string | null>(null)
const claveEstadisticaAbierta = ref<string | null>(null)
const mostrarEmisorRapido = ref(false)
const enviandoAlerta = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')
let intervaloRefresco: ReturnType<typeof setInterval> | null = null

const itemEstadistica = computed<ItemVisualizacionPublicacion | null>(() =>
  claveEstadisticaAbierta.value
    ? publicaciones.value.find((p) => p.clave === claveEstadisticaAbierta.value) || null
    : null,
)

async function cargarVisualizaciones(silencioso = false): Promise<void> {
  if (!silencioso) cargando.value = true
  try {
    const res = await clienteApi.obtenerVisualizacionPublicaciones()
    publicaciones.value = Array.isArray(res.publicaciones) ? res.publicaciones : []
    totalConfirmacionesGlobales.value = Number(res.total_confirmaciones_globales || 0)
  } catch (e) {
    if (!silencioso) mensajeError.value = e instanceof Error ? e.message : 'No fue posible cargar las visualizaciones.'
  } finally {
    if (!silencioso) cargando.value = false
  }
}

async function dispararAlertaEscritorio(datos: {
  titulo: string
  texto: string
  categoria: CategoriaNotificacionPc
  audienciaTipo: 'todos' | 'area'
  audienciaArea: string
  audienciaRoles: string[]
}): Promise<void> {
  mensajeError.value = ''
  mensajeExito.value = ''
  enviandoAlerta.value = true
  try {
    await clienteApi.enviarNotificacionAlertaPc({
      titulo: datos.titulo,
      texto: datos.texto,
      categoria_notificacion: datos.categoria,
      audiencia_tipo: datos.audienciaTipo,
      audiencia_area: datos.audienciaArea,
      audiencia_roles: datos.audienciaRoles,
      creado_por: usuarioActual.value?.nombre_completo || 'Formador',
    })
    mostrarEmisorRapido.value = false
    mensajeExito.value = 'Notificación enviada a las cuentas y equipos seleccionados.'
    await cargarVisualizaciones(true)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo enviar la notificación.'
  } finally {
    enviandoAlerta.value = false
  }
}

async function eliminarNotificacion(item: ItemVisualizacionPublicacion): Promise<void> {
  if (!window.confirm(`¿Eliminar la notificación "${item.titulo}" y su historial de lectura?`)) return
  mensajeError.value = ''
  mensajeExito.value = ''
  eliminandoClave.value = item.clave
  try {
    await clienteApi.eliminarNotificacion(item.clave)
    if (claveEstadisticaAbierta.value === item.clave) claveEstadisticaAbierta.value = null
    publicaciones.value = publicaciones.value.filter((p) => p.clave !== item.clave)
    mensajeExito.value = `Notificación "${item.titulo}" eliminada correctamente.`
    await cargarVisualizaciones(true)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar la notificación.'
  } finally {
    eliminandoClave.value = null
  }
}

const publicacionesFiltradas = computed(() => {
  const q = busquedaTexto.value.trim().toLowerCase()
  return publicaciones.value.filter((item) => {
    if (filtroCategoria.value !== 'todas' && item.categoria_notificacion !== filtroCategoria.value) return false
    if (!q) return true
    return (
      item.titulo.toLowerCase().includes(q) ||
      item.texto.toLowerCase().includes(q) ||
      item.creado_por.toLowerCase().includes(q) ||
      item.confirmados.some((c) => c.nombre_completo.toLowerCase().includes(q)) ||
      item.pendientes.some((p) => p.nombre_completo.toLowerCase().includes(q))
    )
  })
})

const promedioLecturaGlobal = computed(() =>
  publicaciones.value.length
    ? Math.round(publicaciones.value.reduce((acc, p) => acc + Number(p.porcentaje_lectura || 0), 0) / publicaciones.value.length)
    : 0,
)
const totalConfirmacionesAppPc = computed(() =>
  publicaciones.value.reduce((acc, p) => acc + p.confirmados.filter((c) => c.origen_confirmacion === 'app_pc').length, 0),
)
const totalPendientesGlobales = computed(() =>
  publicaciones.value.reduce((acc, p) => acc + (p.pendientes?.length || 0), 0),
)

onMounted(() => {
  cargarVisualizaciones()
  intervaloRefresco = setInterval(() => cargarVisualizaciones(true), 8000)
})
onBeforeUnmount(() => {
  if (intervaloRefresco) clearInterval(intervaloRefresco)
})
</script>

<template>
  <section class="space-y-6">
    <div class="rounded-[2.25rem] bg-gradient-to-r from-[#26287A] via-[#1d2c7a] to-[#0f766e] p-6 text-white shadow-lg sm:p-8">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1.5">
          <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-sky-200">
            Control de Confirmación en Tiempo Real · App PC &amp; Web
          </span>
          <h2 class="text-2xl font-black tracking-tight sm:text-3xl">Visualización de Publicaciones</h2>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button type="button" @click="mostrarEmisorRapido = !mostrarEmisorRapido" class="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-md transition hover:bg-emerald-300">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
            <span>{{ mostrarEmisorRapido ? 'Cerrar emisor' : 'Enviar Aviso a PCs' }}</span>
          </button>
          <button type="button" @click="solicitarInstalacionAppPc" class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white hover:text-[#26287A]">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
            <span>Instalar App PC</span>
          </button>
        </div>
      </div>
    </div>

    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-xs">{{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-xs">{{ mensajeError }}</p>

    <FormularioEmisorAvisoPc v-if="mostrarEmisorRapido" :areas="areas" :enviando="enviandoAlerta" @enviar="dispararAlertaEscritorio" />

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-[1.85rem] border border-slate-200 bg-white p-5 shadow-xs"><p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Publicaciones / Avisos</p><p class="mt-1.5 text-3xl font-black text-slate-900">{{ publicaciones.length }}</p></div>
      <div class="rounded-[1.85rem] border border-emerald-200 bg-white p-5 shadow-xs"><p class="text-[11px] font-black uppercase tracking-wider text-emerald-700">Lecturas Confirmadas</p><p class="mt-1.5 text-3xl font-black text-emerald-700">{{ totalConfirmacionesGlobales }}</p></div>
      <div class="rounded-[1.85rem] border border-indigo-200 bg-white p-5 shadow-xs"><p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">Confirmadas desde App PC</p><p class="mt-1.5 text-3xl font-black text-[#26287A]">{{ totalConfirmacionesAppPc }}</p></div>
      <div class="rounded-[1.85rem] border border-amber-200 bg-white p-5 shadow-xs"><p class="text-[11px] font-black uppercase tracking-wider text-amber-700">Faltan por Confirmar</p><p class="mt-1.5 text-3xl font-black text-amber-700">{{ totalPendientesGlobales }}</p><p class="mt-1 text-xs font-semibold text-slate-500">Tasa media: {{ promedioLecturaGlobal }}%</p></div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 rounded-full border border-slate-200 bg-white px-5 py-3 shadow-xs">
      <div class="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
        <button type="button" @click="filtroCategoria = 'todas'" class="rounded-full px-3.5 py-1.5" :class="filtroCategoria === 'todas' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'">Todas ({{ publicaciones.length }})</button>
        <button type="button" @click="filtroCategoria = 'publicacion'" class="rounded-full px-3.5 py-1.5" :class="filtroCategoria === 'publicacion' ? 'bg-[#26287A] text-white' : 'bg-slate-100 text-slate-600'">Publicaciones</button>
        <button type="button" @click="filtroCategoria = 'contenido_actualizado'" class="rounded-full px-3.5 py-1.5" :class="filtroCategoria === 'contenido_actualizado' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'">Nuevo Contenido</button>
        <button type="button" @click="filtroCategoria = 'incidencia'" class="rounded-full px-3.5 py-1.5" :class="filtroCategoria === 'incidencia' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'">Incidencias</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <input v-model="busquedaTexto" type="search" placeholder="Buscar publicación o persona..." class="w-56 rounded-full border border-slate-300 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-800" />
        <button type="button" @click="cargarVisualizaciones(false)" class="rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200">{{ cargando ? 'Actualizando...' : 'Actualizar' }}</button>
      </div>
    </div>

    <div v-if="publicacionesFiltradas.length === 0" class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs font-semibold text-slate-500">
      Aún no hay publicaciones o avisos registrados para este filtro. Usa «Enviar Aviso a PCs» para crear uno.
    </div>

    <div v-else class="space-y-4">
      <article v-for="item in publicacionesFiltradas" :key="item.clave" @dblclick="claveEstadisticaAbierta = item.clave" title="Doble clic para ver estadística" class="cursor-pointer rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full border px-3 py-0.5 text-[10px] font-black uppercase" :class="obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).badge">{{ obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).etiqueta }}</span>
              <span class="text-[11px] font-bold text-slate-500">Por {{ item.creado_por }} · {{ formatearFechaNotificacion(item.fecha) }}</span>
              <span v-if="item.audiencia_area" class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-700">Área: {{ item.audiencia_area }}</span>
            </div>
            <h3 class="text-base font-black text-slate-900">{{ item.titulo }}</h3>
            <p v-if="item.texto" class="line-clamp-2 text-xs leading-relaxed text-slate-600">{{ item.texto }}</p>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-2">
            <div class="flex flex-wrap items-center justify-end gap-2">
              <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">{{ item.total_confirmados }} vieron ({{ item.porcentaje_lectura }}%)</span>
              <span class="rounded-full px-3 py-1 text-xs font-black" :class="item.pendientes.length > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'">{{ item.pendientes.length > 0 ? `Faltan ${item.pendientes.length}` : 'Todos confirmaron' }}</span>
              <button type="button" @click.stop="claveEstadisticaAbierta = item.clave" class="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50">Estadística</button>
              <button type="button" :disabled="eliminandoClave === item.clave" @click.stop="eliminarNotificacion(item)" class="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-700 hover:bg-rose-600 hover:text-white disabled:opacity-50">{{ eliminandoClave === item.clave ? 'Borrando...' : 'Eliminar' }}</button>
            </div>
            <div class="h-2 w-48 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full transition-all duration-300" :class="obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).barra" :style="{ width: `${item.porcentaje_lectura}%` }"></div>
            </div>
          </div>
        </div>
      </article>
    </div>

    <ModalEstadisticaNotificacion :item="itemEstadistica" :eliminando-clave="eliminandoClave" @cerrar="claveEstadisticaAbierta = null" @eliminar="eliminarNotificacion" />
  </section>
</template>
