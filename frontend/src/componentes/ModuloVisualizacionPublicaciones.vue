<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModuloVisualizacionPublicaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Nuevo apartado **"Visualización de Publicación"** para el Formador (y Supervisor):
  - Permite ver en tiempo real **quiénes ya vieron y confirmaron ("Confirmar Leído")**
    cada publicación, contenido actualizado o incidencia enviada a la App de PC o Web.
  - Muestra el desglose exacto por persona: quiénes ya confirmaron (con canal
    `App PC` o `Web`, rol y fecha/hora exacta) y quiénes siguen pendientes.
  - Incluye un emisor rápido de alertas a escritorio (`Publicación`,
    `Nuevo Contenido / Actualizado`, `Incidencia`) y enlace directo al instalador
    ultraligero `Contigo_Notificaciones_PC.cmd`.
  - Cero emojis: 100% iconos vectoriales SVG puros.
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
import SelectorDestinatariosNotificacion from './SelectorDestinatariosNotificacion.vue'

const props = defineProps<{
  areas?: AreaCapacitacion[]
}>()

const { usuarioActual } = usarSesionUsuario()
const { solicitarInstalacionAppPc } = usarInstaladorAppPc()

const cargando = ref(false)
const publicaciones = ref<ItemVisualizacionPublicacion[]>([])
const totalConfirmacionesGlobales = ref(0)
const filtroCategoria = ref<'todas' | CategoriaNotificacionPc>('todas')
const busquedaTexto = ref('')
const eliminandoClave = ref<string | null>(null)
const claveEstadisticaAbierta = ref<string | null>(null)

const itemEstadistica = computed<ItemVisualizacionPublicacion | null>(() => {
  if (!claveEstadisticaAbierta.value) return null
  return publicaciones.value.find((p) => p.clave === claveEstadisticaAbierta.value) || null
})

function abrirModalEstadistica(item: ItemVisualizacionPublicacion): void {
  claveEstadisticaAbierta.value = item.clave
}

function cerrarModalEstadistica(): void {
  claveEstadisticaAbierta.value = null
}

async function eliminarNotificacion(item: ItemVisualizacionPublicacion): Promise<void> {
  const confirmado = window.confirm(
    `¿Seguro que deseas eliminar la notificación "${item.titulo}"? También se borrará su historial de lectura.`,
  )
  if (!confirmado) return

  mensajeError.value = ''
  mensajeExito.value = ''
  eliminandoClave.value = item.clave
  try {
    await clienteApi.eliminarNotificacion(item.clave)
    if (claveEstadisticaAbierta.value === item.clave) {
      claveEstadisticaAbierta.value = null
    }
    publicaciones.value = publicaciones.value.filter((p) => p.clave !== item.clave)
    mensajeExito.value = `Notificación "${item.titulo}" eliminada correctamente.`
    await cargarVisualizaciones(true)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar la notificación.'
  } finally {
    eliminandoClave.value = null
  }
}

// Emisor rápido de alerta / publicación a la App de PC
const mostrarEmisorRapido = ref(false)
const alertaCategoria = ref<CategoriaNotificacionPc>('publicacion')
const alertaTitulo = ref('')
const alertaTexto = ref('')
const alertaAudiencia = ref<'todos' | 'area'>('todos')
const alertaArea = ref('')
const alertaRolesDestino = ref<string[]>(['aprendiz', 'colaborador', 'coordinador', 'supervisor'])
const enviandoAlerta = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

let intervaloRefresco: ReturnType<typeof setInterval> | null = null

async function cargarVisualizaciones(silencioso = false): Promise<void> {
  if (!silencioso) cargando.value = true
  try {
    const res = await clienteApi.obtenerVisualizacionPublicaciones()
    publicaciones.value = Array.isArray(res.publicaciones) ? res.publicaciones : []
    totalConfirmacionesGlobales.value = Number(res.total_confirmaciones_globales || 0)
  } catch (e) {
    if (!silencioso) {
      mensajeError.value =
        e instanceof Error ? e.message : 'No fue posible cargar las visualizaciones.'
    }
  } finally {
    if (!silencioso) cargando.value = false
  }
}

async function dispararAlertaEscritorio(): Promise<void> {
  mensajeError.value = ''
  mensajeExito.value = ''
  if (alertaTitulo.value.trim().length < 3) {
    mensajeError.value = 'Escribe un título claro de al menos 3 caracteres.'
    return
  }
  enviandoAlerta.value = true
  try {
    await clienteApi.enviarNotificacionAlertaPc({
      titulo: alertaTitulo.value.trim(),
      texto: alertaTexto.value.trim(),
      categoria_notificacion: alertaCategoria.value,
      audiencia_tipo: alertaAudiencia.value,
      audiencia_area: alertaAudiencia.value === 'area' ? alertaArea.value : '',
      audiencia_roles: [...alertaRolesDestino.value],
      creado_por: usuarioActual.value?.nombre_completo || 'Formador',
    })
    alertaTitulo.value = ''
    alertaTexto.value = ''
    alertaRolesDestino.value = ['aprendiz', 'colaborador', 'coordinador', 'supervisor']
    mostrarEmisorRapido.value = false
    mensajeExito.value =
      'Notificación enviada. Aparecerá en la esquina superior derecha de los PCs conectados hasta que confirmen leído.'
    await cargarVisualizaciones(true)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo enviar la notificación.'
  } finally {
    enviandoAlerta.value = false
  }
}

const publicacionesFiltradas = computed<ItemVisualizacionPublicacion[]>(() => {
  const q = busquedaTexto.value.trim().toLowerCase()
  return publicaciones.value.filter((item) => {
    if (filtroCategoria.value !== 'todas' && item.categoria_notificacion !== filtroCategoria.value) {
      return false
    }
    if (!q) return true
    const enTexto =
      item.titulo.toLowerCase().includes(q) ||
      item.texto.toLowerCase().includes(q) ||
      item.creado_por.toLowerCase().includes(q)
    const enPersonas =
      item.confirmados.some((c) => c.nombre_completo.toLowerCase().includes(q)) ||
      item.pendientes.some((p) => p.nombre_completo.toLowerCase().includes(q))
    return enTexto || enPersonas
  })
})

const promedioLecturaGlobal = computed<number>(() => {
  if (publicaciones.value.length === 0) return 0
  const suma = publicaciones.value.reduce((acc, p) => acc + Number(p.porcentaje_lectura || 0), 0)
  return Math.round(suma / publicaciones.value.length)
})

const totalConfirmacionesAppPc = computed<number>(() =>
  publicaciones.value.reduce(
    (acc, p) => acc + p.confirmados.filter((c) => c.origen_confirmacion === 'app_pc').length,
    0,
  ),
)

const totalPendientesGlobales = computed<number>(() =>
  publicaciones.value.reduce((acc, p) => acc + (p.pendientes?.length || 0), 0),
)

function obtenerMetaCategoria(cat: CategoriaNotificacionPc): {
  etiqueta: string
  claseBadge: string
  claseBarra: string
} {
  if (cat === 'incidencia') {
    return {
      etiqueta: 'Incidencia',
      claseBadge: 'border-rose-200 bg-rose-100 text-rose-800',
      claseBarra: 'bg-rose-500',
    }
  }
  if (cat === 'contenido_actualizado') {
    return {
      etiqueta: 'Nuevo Contenido / Actualizado',
      claseBadge: 'border-emerald-200 bg-emerald-100 text-emerald-800',
      claseBarra: 'bg-emerald-500',
    }
  }
  return {
    etiqueta: 'Publicación',
    claseBadge: 'border-indigo-200 bg-indigo-100 text-[#26287A]',
    claseBarra: 'bg-[#26287A]',
  }
}

function formatearFechaHora(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

onMounted(() => {
  if (props.areas && props.areas.length > 0) {
    alertaArea.value = props.areas[0].nombre_area
  }
  cargarVisualizaciones()
  intervaloRefresco = setInterval(() => cargarVisualizaciones(true), 8000)
})

onBeforeUnmount(() => {
  if (intervaloRefresco) clearInterval(intervaloRefresco)
})
</script>

<template>
  <section class="space-y-6">
    <!-- Banner Superior -->
    <div class="rounded-[2.25rem] bg-gradient-to-r from-[#26287A] via-[#1d2c7a] to-[#0f766e] p-6 text-white shadow-lg sm:p-8">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1.5">
          <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-sky-200">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Control de Confirmación en Tiempo Real · App PC &amp; Web
          </span>
          <h2 class="text-2xl font-black tracking-tight sm:text-3xl">
            Visualización de Publicaciones
          </h2>
          
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            @click="mostrarEmisorRapido = !mostrarEmisorRapido"
            class="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-md transition hover:bg-emerald-300"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <span>{{ mostrarEmisorRapido ? 'Cerrar emisor' : '' }}</span>
          </button>

          <button
            type="button"
            @click="solicitarInstalacionAppPc"
            class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white backdrop-blur-xs transition hover:bg-white hover:text-[#26287A]"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            
          </button>
        </div>
      </div>
    </div>

    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-xs">
      {{ mensajeExito }}
    </p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-xs">
      {{ mensajeError }}
    </p>

    <!-- Panel Emisor Rápido de Alerta a PC -->
    <form
      v-if="mostrarEmisorRapido"
      @submit.prevent="dispararAlertaEscritorio"
      class="space-y-4 rounded-[2rem] border border-indigo-200 bg-white p-6 shadow-md"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 class="text-sm font-black text-slate-900">Enviar Notificación Directa a Escritorio (PC) y Muro</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Aparecerá fija en la esquina superior derecha de cada PC hasta que confirmen leído.
          </p>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <div class="space-y-2">
          <label class="block text-xs font-bold text-slate-700">Tipo de Notificación</label>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              @click="alertaCategoria = 'publicacion'"
              class="rounded-full px-4 py-1.5 text-xs font-black"
              :class="alertaCategoria === 'publicacion' ? 'bg-[#26287A] text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'"
            >
              Publicación
            </button>
            <button
              type="button"
              @click="alertaCategoria = 'contenido_actualizado'"
              class="rounded-full px-4 py-1.5 text-xs font-black"
              :class="alertaCategoria === 'contenido_actualizado' ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'"
            >
              Nuevo Contenido / Actualizado
            </button>
            <button
              type="button"
              @click="alertaCategoria = 'incidencia'"
              class="rounded-full px-4 py-1.5 text-xs font-black"
              :class="alertaCategoria === 'incidencia' ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'"
            >
              Incidencia
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <label class="block text-xs font-bold text-slate-700">Destinatarios</label>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="alertaAudiencia = 'todos'"
              class="rounded-full px-4 py-1.5 text-xs font-black"
              :class="alertaAudiencia === 'todos' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'"
            >
              Todos los usuarios
            </button>
            <button
              v-if="areas && areas.length > 0"
              type="button"
              @click="alertaAudiencia = 'area'"
              class="rounded-full px-4 py-1.5 text-xs font-black"
              :class="alertaAudiencia === 'area' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'"
            >
              Por Área
            </button>
            <select
              v-if="alertaAudiencia === 'area' && areas && areas.length > 0"
              v-model="alertaArea"
              class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800"
            >
              <option v-for="a in areas" :key="a.id" :value="a.nombre_area">{{ a.nombre_area }}</option>
            </select>
          </div>
        </div>
      </div>

      <input
        v-model="alertaTitulo"
        type="text"
        required
        placeholder="Título de la notificación (Ej: Cambio en protocolo de escalamiento SLA)..."
        class="w-full rounded-full border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900"
      />

      <textarea
        v-model="alertaTexto"
        rows="2"
        placeholder="Detalle breve que leerán en la ventana emergente de su computador..."
        class="w-full rounded-2xl border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-800"
      ></textarea>

      <SelectorDestinatariosNotificacion
        v-model="alertaRolesDestino"
        titulo="Roles que recibirán esta notificación"
        descripcion="Selecciona antes de enviar a qué roles les llegará el aviso (por ejemplo, solo Practicantes o incluir Colaboradores)."
      />

      <div class="flex justify-end">
        <button
          type="submit"
          :disabled="enviandoAlerta"
          class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1d2063] disabled:opacity-50"
        >
          {{ enviandoAlerta ? 'Enviando...' : 'Publicar y Notificar en PCs Ahora' }}
        </button>
      </div>
    </form>

    <!-- KPIs Resumen -->
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-[1.85rem] border border-slate-200 bg-white p-5 shadow-xs">
        <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Publicaciones / Avisos</p>
        <p class="mt-1.5 text-3xl font-black text-slate-900">{{ publicaciones.length }}</p>
        
      </div>

      <div class="rounded-[1.85rem] border border-emerald-200 bg-white p-5 shadow-xs">
        <p class="text-[11px] font-black uppercase tracking-wider text-emerald-700">Lecturas Confirmadas</p>
        <p class="mt-1.5 text-3xl font-black text-emerald-700">{{ totalConfirmacionesGlobales }}</p>
      
      </div>

      <div class="rounded-[1.85rem] border border-indigo-200 bg-white p-5 shadow-xs">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">Confirmadas desde App PC</p>
        <p class="mt-1.5 text-3xl font-black text-[#26287A]">{{ totalConfirmacionesAppPc }}</p>
        
      </div>

      <div class="rounded-[1.85rem] border border-amber-200 bg-white p-5 shadow-xs">
        <p class="text-[11px] font-black uppercase tracking-wider text-amber-700">Faltan por Confirmar</p>
        <p class="mt-1.5 text-3xl font-black text-amber-700">{{ totalPendientesGlobales }}</p>
        <p class="mt-1 text-xs font-semibold text-slate-500">Tasa media de lectura: {{ promedioLecturaGlobal }}%</p>
      </div>
    </div>

    <!-- Barra de Filtros y Búsqueda -->
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-full border border-slate-200 bg-white px-5 py-3 shadow-xs">
      <div class="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
        <button
          type="button"
          @click="filtroCategoria = 'todas'"
          class="rounded-full px-3.5 py-1.5"
          :class="filtroCategoria === 'todas' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'"
        >
          Todas ({{ publicaciones.length }})
        </button>
        <button
          type="button"
          @click="filtroCategoria = 'publicacion'"
          class="rounded-full px-3.5 py-1.5"
          :class="filtroCategoria === 'publicacion' ? 'bg-[#26287A] text-white' : 'bg-slate-100 text-slate-600'"
        >
          Publicaciones
        </button>
        <button
          type="button"
          @click="filtroCategoria = 'contenido_actualizado'"
          class="rounded-full px-3.5 py-1.5"
          :class="filtroCategoria === 'contenido_actualizado' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'"
        >
          Nuevo Contenido / Actualizado
        </button>
        <button
          type="button"
          @click="filtroCategoria = 'incidencia'"
          class="rounded-full px-3.5 py-1.5"
          :class="filtroCategoria === 'incidencia' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'"
        >
          Incidencias
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div class="relative min-w-[230px]">
          <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            v-model="busquedaTexto"
            type="search"
            placeholder="Buscar publicación o persona..."
            class="w-full rounded-full border border-slate-300 bg-slate-50 py-1.5 pr-4 pl-9 text-xs font-semibold text-slate-800"
          />
        </div>

        <button
          type="button"
          @click="cargarVisualizaciones(false)"
          class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
        >
          <svg class="h-3.5 w-3.5" :class="cargando ? 'animate-spin' : ''" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
          <span>Actualizar</span>
        </button>
      </div>
    </div>

    <!-- Listado de Publicaciones con Quiénes Ya Vieron y Pendientes -->
    <div
      v-if="publicacionesFiltradas.length === 0"
      class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs font-semibold text-slate-500"
    >
      Aún no hay publicaciones o avisos registrados para este filtro. Crea una publicación o usa «Enviar Aviso a PCs».
    </div>

    <div v-else class="space-y-4">
      <article
        v-for="item in publicacionesFiltradas"
        :key="item.clave"
        @dblclick="abrirModalEstadistica(item)"
        title="Doble clic para ver estadística de lectura"
        class="cursor-pointer rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full border px-3 py-0.5 text-[10px] font-black uppercase"
                :class="obtenerMetaCategoria(item.categoria_notificacion).claseBadge"
              >
                {{ obtenerMetaCategoria(item.categoria_notificacion).etiqueta }}
              </span>
              <span class="text-[11px] font-bold text-slate-500">
                Por {{ item.creado_por }} · {{ formatearFechaHora(item.fecha) }}
              </span>
              <span v-if="item.audiencia_area" class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-700">
                Área: {{ item.audiencia_area }}
              </span>
              <span class="text-[10px] font-semibold text-indigo-500">
                · Doble clic para ver estadística
              </span>
            </div>

            <h3 class="text-base font-black text-slate-900">{{ item.titulo }}</h3>
            <p v-if="item.texto" class="line-clamp-2 text-xs leading-relaxed text-slate-600">
              {{ item.texto }}
            </p>
          </div>

          <div class="flex shrink-0 flex-col items-end gap-2">
            <div class="flex flex-wrap items-center justify-end gap-2">
              <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                ✓ {{ item.total_confirmados }} vieron ({{ item.porcentaje_lectura }}%)
              </span>
              <span
                class="rounded-full px-3 py-1 text-xs font-black"
                :class="
                  item.pendientes.length > 0
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-emerald-100 text-emerald-900'
                "
              >
                {{ item.pendientes.length > 0 ? `Faltan ${item.pendientes.length}` : 'Todos confirmaron' }}
              </span>
              <button
                type="button"
                @click.stop="abrirModalEstadistica(item)"
                class="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-extrabold text-[#26287A] hover:bg-indigo-50"
              >
                Estadística
              </button>
              <button
                type="button"
                :disabled="eliminandoClave === item.clave"
                @click.stop="eliminarNotificacion(item)"
                title="Eliminar notificación"
                class="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                <span>{{ eliminandoClave === item.clave ? 'Borrando...' : 'Eliminar' }}</span>
              </button>
            </div>

            <div class="h-2 w-48 overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="obtenerMetaCategoria(item.categoria_notificacion).claseBarra"
                :style="{ width: `${item.porcentaje_lectura}%` }"
              ></div>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- Modal de Estadística al dar Doble Clic en una Notificación -->
    <div
      v-if="itemEstadistica"
      @click.self="cerrarModalEstadistica"
      class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
    >
      <div class="w-full max-w-2xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
        <!-- Cabecera -->
        <div class="flex items-start justify-between gap-4 bg-[#26287A] px-6 py-5 text-white">
          <div class="min-w-0 space-y-1">
            <span class="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-sky-200">
              {{ obtenerMetaCategoria(itemEstadistica.categoria_notificacion).etiqueta }}
            </span>
            <h3 class="truncate text-lg font-black leading-snug">
              {{ itemEstadistica.titulo }}
            </h3>
            <p class="text-[11px] text-white/75">
              {{ formatearFechaHora(itemEstadistica.fecha) }}
            </p>
          </div>
          <button
            type="button"
            @click="cerrarModalEstadistica"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white hover:bg-white/25"
          >
            ✕
          </button>
        </div>

        <div class="space-y-5 p-6">
          <!-- Resumen de Porcentaje -->
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div class="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Porcentaje de Visualización
                </p>
                <p class="mt-0.5 text-3xl font-black text-[#26287A]">
                  {{ itemEstadistica.porcentaje_lectura }}%
                </p>
              </div>
              <div class="flex items-center gap-2 text-xs font-black">
                <span class="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                  Vieron: {{ itemEstadistica.confirmados.length }}
                </span>
                <span class="rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                  Faltan: {{ itemEstadistica.pendientes.length }}
                </span>
              </div>
            </div>
            <div class="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                class="h-full rounded-full transition-all duration-300"
                :class="obtenerMetaCategoria(itemEstadistica.categoria_notificacion).claseBarra"
                :style="{ width: `${itemEstadistica.porcentaje_lectura}%` }"
              ></div>
            </div>
          </div>

          <!-- Dos columnas limpias: Ya vieron (nombre + hora) y Faltan (solo nombre) -->
          <div class="grid gap-4 sm:grid-cols-2">
            <!-- Ya vieron -->
            <div class="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <p class="mb-3 flex items-center gap-1.5 text-xs font-black text-emerald-900">
                <svg class="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Ya vieron ({{ itemEstadistica.confirmados.length }})
              </p>

              <p v-if="itemEstadistica.confirmados.length === 0" class="text-xs font-semibold text-slate-500">
                Nadie ha confirmado todavía.
              </p>

              <ul v-else class="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                <li
                  v-for="conf in itemEstadistica.confirmados"
                  :key="conf.id"
                  class="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-white px-3 py-2 text-xs"
                >
                  <span class="truncate font-bold text-slate-900">{{ conf.nombre_completo }}</span>
                  <span class="shrink-0 font-mono text-[11px] font-bold text-emerald-700">
                    {{ formatearFechaHora(conf.fecha_confirmacion) }}
                  </span>
                </li>
              </ul>
            </div>

            <!-- Faltan por ver -->
            <div class="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
              <p class="mb-3 flex items-center gap-1.5 text-xs font-black text-amber-900">
                <svg class="h-4 w-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                Faltan por ver ({{ itemEstadistica.pendientes.length }})
              </p>

              <p v-if="itemEstadistica.pendientes.length === 0" class="text-xs font-bold text-emerald-700">
                Todos ya vieron esta notificación.
              </p>

              <ul v-else class="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                <li
                  v-for="pend in itemEstadistica.pendientes"
                  :key="pend.usuario_id"
                  class="rounded-xl border border-amber-200/70 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {{ pend.nombre_completo }}
                </li>
              </ul>
            </div>
          </div>

          <!-- Pie del Modal -->
          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              :disabled="eliminandoClave === itemEstadistica.clave"
              @click="eliminarNotificacion(itemEstadistica)"
              class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-black text-rose-700 hover:bg-rose-600 hover:text-white disabled:opacity-50"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
              <span>{{ eliminandoClave === itemEstadistica.clave ? 'Eliminando...' : 'Eliminar notificación' }}</span>
            </button>

            <button
              type="button"
              @click="cerrarModalEstadistica"
              class="rounded-full bg-slate-900 px-5 py-2 text-xs font-black text-white hover:bg-slate-800"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
