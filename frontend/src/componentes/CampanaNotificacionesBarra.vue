<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/CampanaNotificacionesBarra.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el ícono de notificaciones en la barra superior (entre el tipo de
  usuario y el nombre del usuario) para todos los roles EXCEPTO Formadores.
  Al hacer clic abre una ventana flotante que muestra todas las notificaciones
  disponibles (pendientes por confirmar y ya confirmadas), permitiendo confirmar
  lectura en un clic sin bloquear la pantalla.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { CategoriaNotificacionPc, ItemVisualizacionPublicacion } from '../tipos/modelos'

const { usuarioActual, estaAutenticado, rolActivo } = usarSesionUsuario()

const ventanaAbierta = ref(false)
const cargando = ref(false)
const confirmandoClave = ref<string | null>(null)
const errorMensaje = ref('')
const filtroEstado = ref<'todas' | 'pendientes' | 'confirmadas'>('todas')
const notificaciones = ref<ItemVisualizacionPublicacion[]>([])
const contenedorRef = ref<HTMLElement | null>(null)

let timerPolling: ReturnType<typeof setInterval> | null = null

const mostrarCampana = computed(
  () => estaAutenticado.value && Boolean(rolActivo.value) && rolActivo.value !== 'formador',
)

const totalPendientes = computed(
  () => notificaciones.value.filter((n) => !n.confirmada).length,
)

const totalConfirmadas = computed(
  () => notificaciones.value.filter((n) => Boolean(n.confirmada)).length,
)

const notificacionesFiltradas = computed<ItemVisualizacionPublicacion[]>(() => {
  if (filtroEstado.value === 'pendientes') {
    return notificaciones.value.filter((n) => !n.confirmada)
  }
  if (filtroEstado.value === 'confirmadas') {
    return notificaciones.value.filter((n) => Boolean(n.confirmada))
  }
  return notificaciones.value
})

function estilosCategoria(cat?: CategoriaNotificacionPc): {
  etiqueta: string
  badge: string
  borde: string
  boton: string
} {
  if (cat === 'incidencia') {
    return {
      etiqueta: 'Incidencia',
      badge: 'bg-rose-100 text-rose-800 border-rose-200',
      borde: 'border-rose-200',
      boton: 'bg-rose-600 hover:bg-rose-700',
    }
  }
  if (cat === 'contenido_actualizado') {
    return {
      etiqueta: 'Nuevo Contenido',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      borde: 'border-emerald-200',
      boton: 'bg-emerald-600 hover:bg-emerald-700',
    }
  }
  return {
    etiqueta: 'Publicación',
    badge: 'bg-indigo-100 text-[#26287A] border-indigo-200',
    borde: 'border-indigo-200',
    boton: 'bg-[#26287A] hover:bg-[#1d2063]',
  }
}

function formatearFecha(iso?: string | null): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

async function cargarNotificaciones(silencioso = false): Promise<void> {
  if (!mostrarCampana.value || !usuarioActual.value) {
    notificaciones.value = []
    return
  }
  if (!silencioso) cargando.value = true
  try {
    const res = await clienteApi.listarMisNotificaciones(
      usuarioActual.value.id,
      usuarioActual.value.identificador_acceso,
    )
    notificaciones.value = Array.isArray(res.notificaciones) ? res.notificaciones : []
    errorMensaje.value = ''
  } catch {
    // Silencioso en polling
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
      n.clave === item.clave
        ? { ...n, confirmada: true, fecha_confirmacion: new Date().toISOString() }
        : n,
    )
  } catch (e) {
    errorMensaje.value =
      e instanceof Error ? e.message : 'No se pudo confirmar la lectura. Intenta de nuevo.'
  } finally {
    confirmandoClave.value = null
  }
}

function alternarVentana(): void {
  ventanaAbierta.value = !ventanaAbierta.value
  if (ventanaAbierta.value) {
    cargarNotificaciones(false)
  }
}

function alHacerClicFuera(ev: MouseEvent): void {
  if (!ventanaAbierta.value) return
  const target = ev.target as Node | null
  if (contenedorRef.value && target && !contenedorRef.value.contains(target)) {
    ventanaAbierta.value = false
  }
}

function alPresionarTecla(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && ventanaAbierta.value) {
    ventanaAbierta.value = false
  }
}

function iniciarPolling(): void {
  if (timerPolling) clearInterval(timerPolling)
  if (!mostrarCampana.value) return
  cargarNotificaciones(true)
  timerPolling = setInterval(() => cargarNotificaciones(true), 8000)
}

watch(
  [estaAutenticado, rolActivo],
  () => {
    ventanaAbierta.value = false
    if (mostrarCampana.value) {
      iniciarPolling()
    } else {
      notificaciones.value = []
      if (timerPolling) clearInterval(timerPolling)
    }
  },
  { immediate: true },
)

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
    <!-- Ícono de Notificaciones en la mitad entre el Tipo de Usuario y el Nombre -->
    <button
      type="button"
      @click="alternarVentana"
      :title="
        totalPendientes > 0
          ? `Tienes ${totalPendientes} notificación(es) pendiente(s)`
          : 'Ver notificaciones disponibles'
      "
      class="relative flex h-9 w-9 items-center justify-center rounded-full border transition-all shadow-sm"
      :class="
        ventanaAbierta
          ? 'border-[#26287A] bg-[#26287A] text-white ring-2 ring-[#26287A]/25'
          : totalPendientes > 0
            ? 'border-indigo-300 bg-indigo-50 text-[#26287A] hover:bg-indigo-100'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#26287A]'
      "
    >
      <svg
        class="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>

      <span
        v-if="totalPendientes > 0"
        class="absolute -top-1 -right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white shadow ring-2 ring-white"
      >
        {{ totalPendientes > 99 ? '99+' : totalPendientes }}
      </span>
    </button>

    <!-- Ventana Flotante de Notificaciones -->
    <div
      v-if="ventanaAbierta"
      class="fixed right-4 top-20 z-[100] w-[calc(100vw-2rem)] max-w-[430px] overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-2xl sm:absolute sm:right-0 sm:top-12"
    >
      <!-- Cabecera -->
      <div class="flex items-center justify-between gap-2 bg-[#26287A] px-5 py-4 text-white">
        <div>
          <h3 class="text-sm font-black tracking-tight">Centro de Notificaciones</h3>
          <p class="text-[11px] text-indigo-100">
            {{
              totalPendientes > 0
                ? `${totalPendientes} pendiente(s) por confirmar · ${notificaciones.length} en total`
                : 'Estás al día con tus notificaciones disponibles'
            }}
          </p>
        </div>
        <button
          type="button"
          @click="ventanaAbierta = false"
          title="Cerrar ventana"
          class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Filtros Rápidos -->
      <div class="flex items-center justify-between gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-extrabold">
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            @click="filtroEstado = 'todas'"
            class="rounded-full px-3 py-1 transition"
            :class="filtroEstado === 'todas' ? 'bg-[#26287A] text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'"
          >
            Todas ({{ notificaciones.length }})
          </button>
          <button
            type="button"
            @click="filtroEstado = 'pendientes'"
            class="rounded-full px-3 py-1 transition"
            :class="filtroEstado === 'pendientes' ? 'bg-rose-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-rose-50'"
          >
            Pendientes ({{ totalPendientes }})
          </button>
          <button
            type="button"
            @click="filtroEstado = 'confirmadas'"
            class="rounded-full px-3 py-1 transition"
            :class="filtroEstado === 'confirmadas' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-emerald-50'"
          >
            Leídas ({{ totalConfirmadas }})
          </button>
        </div>

        <button
          type="button"
          @click="cargarNotificaciones(false)"
          title="Actualizar notificaciones"
          class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:text-[#26287A]"
        >
          <svg
            class="h-3.5 w-3.5"
            :class="cargando ? 'animate-spin' : ''"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.3"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
        </button>
      </div>

      <!-- Error -->
      <p v-if="errorMensaje" class="bg-rose-50 px-4 py-2 text-[11px] font-bold text-rose-700">
        {{ errorMensaje }}
      </p>

      <!-- Lista de Notificaciones -->
      <div class="max-h-[420px] space-y-2.5 overflow-y-auto p-4">
        <div
          v-if="cargando && notificaciones.length === 0"
          class="py-8 text-center text-xs font-semibold text-slate-400"
        >
          Cargando notificaciones...
        </div>

        <div
          v-else-if="notificacionesFiltradas.length === 0"
          class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center"
        >
          <p class="text-xs font-bold text-slate-500">
            {{
              filtroEstado === 'pendientes'
                ? 'No tienes notificaciones pendientes por confirmar.'
                : filtroEstado === 'confirmadas'
                  ? 'Aún no has confirmado notificaciones.'
                  : 'No hay notificaciones disponibles para tu rol en este momento.'
            }}
          </p>
        </div>

        <article
          v-for="item in notificacionesFiltradas"
          :key="item.clave"
          class="rounded-2xl border p-3.5 transition"
          :class="
            item.confirmada
              ? 'border-slate-200 bg-slate-50/60'
              : `${estilosCategoria(item.categoria_notificacion).borde} bg-white shadow-xs`
          "
        >
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <span
              class="rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide"
              :class="estilosCategoria(item.categoria_notificacion).badge"
            >
              {{ estilosCategoria(item.categoria_notificacion).etiqueta }}
            </span>

            <span
              v-if="item.confirmada"
              class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
            >
              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
              <span>Confirmada</span>
            </span>
            <span
              v-else
              class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900"
            >
              Pendiente
            </span>
          </div>

          <h4 class="mt-2 text-xs font-black text-slate-900">
            {{ item.titulo }}
          </h4>

          <p
            v-if="item.texto"
            class="mt-1 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-600"
          >
            {{ item.texto }}
          </p>

          <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <span class="text-[10.5px] font-semibold text-slate-400">
              {{ item.creado_por || 'Formador' }}
              <template v-if="item.fecha"> · {{ formatearFecha(item.fecha) }}</template>
            </span>

            <button
              v-if="!item.confirmada"
              type="button"
              :disabled="confirmandoClave === item.clave"
              @click="confirmarNotificacion(item)"
              class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-black text-white shadow-xs transition disabled:opacity-50"
              :class="estilosCategoria(item.categoria_notificacion).boton"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
              <span>{{ confirmandoClave === item.clave ? 'Confirmando...' : 'Confirmar Leído' }}</span>
            </button>

            <span v-else-if="item.fecha_confirmacion" class="text-[10px] font-bold text-emerald-700">
              Leída {{ formatearFecha(item.fecha_confirmacion) }}
            </span>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
