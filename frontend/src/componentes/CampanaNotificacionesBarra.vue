<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/CampanaNotificacionesBarra.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Ícono de campana en la barra superior (entre tipo de rol y nombre de usuario)
  para todos los roles excepto `formador`, con contador de pendientes y ventana
  flotante de lectura/confirmación en un clic.

¿Con qué otros archivos se conecta?
  - Importa utilidades desde: `./notificaciones/utilidades_notificaciones.ts`.
  - Importa `clienteApi` y `usarSesionUsuario`.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { ItemVisualizacionPublicacion } from '../tipos/modelos'
import {
  formatearFechaNotificacion,
  obtenerEstilosCategoriaNotificacion,
} from './notificaciones/utilidades_notificaciones'

const { usuarioActual, estaAutenticado, rolActivo } = usarSesionUsuario()
const ventanaAbierta = ref(false)
const cargando = ref(false)
const confirmandoClave = ref<string | null>(null)
const errorMensaje = ref('')
const filtroEstado = ref<'todas' | 'pendientes' | 'confirmadas'>('todas')
const notificaciones = ref<ItemVisualizacionPublicacion[]>([])
const contenedorRef = ref<HTMLElement | null>(null)
let timerPolling: ReturnType<typeof setInterval> | null = null

const mostrarCampana = computed(() => estaAutenticado.value && Boolean(rolActivo.value) && rolActivo.value !== 'formador')
const totalPendientes = computed(() => notificaciones.value.filter((n) => !n.confirmada).length)
const totalConfirmadas = computed(() => notificaciones.value.filter((n) => Boolean(n.confirmada)).length)
const notificacionesFiltradas = computed(() => {
  if (filtroEstado.value === 'pendientes') return notificaciones.value.filter((n) => !n.confirmada)
  if (filtroEstado.value === 'confirmadas') return notificaciones.value.filter((n) => Boolean(n.confirmada))
  return notificaciones.value
})

async function cargarNotificaciones(silencioso = false): Promise<void> {
  if (!mostrarCampana.value || !usuarioActual.value) { notificaciones.value = []; return }
  if (!silencioso) cargando.value = true
  try {
    const res = await clienteApi.listarMisNotificaciones(usuarioActual.value.id, usuarioActual.value.identificador_acceso)
    notificaciones.value = Array.isArray(res.notificaciones) ? res.notificaciones : []
    errorMensaje.value = ''
  } catch {
    if (!silencioso) errorMensaje.value = 'No se pudieron actualizar las notificaciones.'
  } finally {
    if (!silencioso) cargando.value = false
  }
}

async function confirmarNotificacion(item: ItemVisualizacionPublicacion): Promise<void> {
  if (!usuarioActual.value || confirmandoClave.value) return
  confirmandoClave.value = item.clave
  errorMensaje.value = ''
  try {
    await clienteApi.confirmarLecturaNotificacion(item.clave, {
      usuario_id: usuarioActual.value.id,
      identificador_acceso: usuarioActual.value.identificador_acceso,
      nombre_completo: usuarioActual.value.nombre_completo,
      rol: usuarioActual.value.rol,
      origen_confirmacion: 'web',
    })
    notificaciones.value = notificaciones.value.map((n) =>
      n.clave === item.clave ? { ...n, confirmada: true, fecha_confirmacion: new Date().toISOString() } : n,
    )
  } catch (e) {
    errorMensaje.value = e instanceof Error ? e.message : 'No se pudo confirmar la lectura.'
  } finally {
    confirmandoClave.value = null
  }
}

function alternarVentana(): void {
  ventanaAbierta.value = !ventanaAbierta.value
  if (ventanaAbierta.value) cargarNotificaciones(false)
}
function alHacerClicFuera(ev: MouseEvent): void {
  if (ventanaAbierta.value && contenedorRef.value && ev.target && !contenedorRef.value.contains(ev.target as Node)) {
    ventanaAbierta.value = false
  }
}
function alPresionarTecla(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && ventanaAbierta.value) ventanaAbierta.value = false
}

watch([estaAutenticado, rolActivo], () => {
  ventanaAbierta.value = false
  if (timerPolling) clearInterval(timerPolling)
  if (mostrarCampana.value) {
    cargarNotificaciones(true)
    timerPolling = setInterval(() => cargarNotificaciones(true), 8000)
  } else {
    notificaciones.value = []
  }
}, { immediate: true })

onMounted(() => {
  document.addEventListener('mousedown', alHacerClicFuera)
  document.addEventListener('keydown', alPresionarTecla)
})
onBeforeUnmount(() => {
  if (timerPolling) clearInterval(timerPolling)
  document.removeEventListener('mousedown', alHacerClicFuera)
  document.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div v-if="mostrarCampana" ref="contenedorRef" class="relative flex items-center">
    <button
      type="button"
      @click="alternarVentana"
      :title="totalPendientes > 0 ? `Tienes ${totalPendientes} notificación(es) pendiente(s)` : 'Ver notificaciones'"
      class="relative flex h-9 w-9 items-center justify-center rounded-full border transition-all shadow-sm"
      :class="ventanaAbierta ? 'border-[#26287A] bg-[#26287A] text-white ring-2 ring-[#26287A]/25' : totalPendientes > 0 ? 'border-indigo-300 bg-indigo-50 text-[#26287A] hover:bg-indigo-100' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#26287A]'"
    >
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
      <span v-if="totalPendientes > 0" class="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white shadow ring-2 ring-white">
        {{ totalPendientes > 99 ? '99+' : totalPendientes }}
      </span>
    </button>

    <div v-if="ventanaAbierta" class="fixed right-4 top-20 z-[100] w-[calc(100vw-2rem)] max-w-[430px] overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-2xl sm:absolute sm:right-0 sm:top-12">
      <div class="flex items-center justify-between gap-2 bg-[#26287A] px-5 py-4 text-white">
        <div>
          <h3 class="text-sm font-black tracking-tight">Centro de Notificaciones</h3>
          <p class="text-[11px] text-indigo-100">{{ totalPendientes > 0 ? `${totalPendientes} pendiente(s) · ${notificaciones.length} en total` : 'Estás al día con tus notificaciones' }}</p>
        </div>
        <button type="button" @click="ventanaAbierta = false" title="Cerrar" class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      <div class="flex items-center justify-between gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-extrabold">
        <div class="flex items-center gap-1.5">
          <button type="button" @click="filtroEstado = 'todas'" class="rounded-full px-3 py-1" :class="filtroEstado === 'todas' ? 'bg-[#26287A] text-white' : 'border border-slate-200 bg-white text-slate-600'">Todas ({{ notificaciones.length }})</button>
          <button type="button" @click="filtroEstado = 'pendientes'" class="rounded-full px-3 py-1" :class="filtroEstado === 'pendientes' ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-white text-slate-600'">Pendientes ({{ totalPendientes }})</button>
          <button type="button" @click="filtroEstado = 'confirmadas'" class="rounded-full px-3 py-1" :class="filtroEstado === 'confirmadas' ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-white text-slate-600'">Leídas ({{ totalConfirmadas }})</button>
        </div>
        <button type="button" @click="cargarNotificaciones(false)" title="Actualizar" class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#26287A]">
          <svg class="h-3.5 w-3.5" :class="cargando ? 'animate-spin' : ''" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21 3 21 9 15 9" /></svg>
        </button>
      </div>

      <p v-if="errorMensaje" class="bg-rose-50 px-4 py-2 text-[11px] font-bold text-rose-700">{{ errorMensaje }}</p>

      <div class="max-h-[420px] space-y-2.5 overflow-y-auto p-4">
        <div v-if="cargando && notificaciones.length === 0" class="py-8 text-center text-xs font-semibold text-slate-400">Cargando notificaciones...</div>
        <div v-else-if="notificacionesFiltradas.length === 0" class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center text-xs font-bold text-slate-500">
          No hay notificaciones en esta vista.
        </div>
        <article v-for="item in notificacionesFiltradas" :key="item.clave" class="rounded-2xl border p-3.5 transition" :class="item.confirmada ? 'border-slate-200 bg-slate-50/60' : `${obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).borde} bg-white shadow-xs`">
          <div class="flex items-center justify-between gap-1.5">
            <span class="rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase" :class="obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).badge">{{ obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).etiqueta }}</span>
            <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black" :class="item.confirmada ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'">{{ item.confirmada ? 'Confirmada' : 'Pendiente' }}</span>
          </div>
          <h4 class="mt-2 text-xs font-black text-slate-900">{{ item.titulo }}</h4>
          <p v-if="item.texto" class="mt-1 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-600">{{ item.texto }}</p>
          <div class="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <span class="text-[10.5px] font-semibold text-slate-400">{{ item.creado_por || 'Formador' }} · {{ formatearFechaNotificacion(item.fecha) }}</span>
            <button v-if="!item.confirmada" type="button" :disabled="confirmandoClave === item.clave" @click="confirmarNotificacion(item)" class="rounded-full px-3.5 py-1.5 text-[11px] font-black text-white transition disabled:opacity-50" :class="obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).boton">
              {{ confirmandoClave === item.clave ? 'Confirmando...' : 'Confirmar Leído' }}
            </button>
            <span v-else-if="item.fecha_confirmacion" class="text-[10px] font-bold text-emerald-700">Leída {{ formatearFechaNotificacion(item.fecha_confirmacion) }}</span>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
