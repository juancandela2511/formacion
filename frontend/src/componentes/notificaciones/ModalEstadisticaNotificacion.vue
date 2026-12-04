<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/notificaciones/ModalEstadisticaNotificacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Modal de trazabilidad detallada para una notificación: porcentaje de lectura,
  listado de quienes ya confirmaron (con hora exacta) y pendientes por leer.

¿Con qué otros archivos se conecta?
  - Importa utilidades desde: `./utilidades_notificaciones.ts`.
  - Consumido por: `../ModuloVisualizacionPublicaciones.vue`.
============================================================================= -->

<script setup lang="ts">
import type { ItemVisualizacionPublicacion } from '../../tipos/modelos'
import {
  formatearFechaNotificacion,
  obtenerEstilosCategoriaNotificacion,
} from './utilidades_notificaciones'

defineProps<{
  item: ItemVisualizacionPublicacion | null
  eliminandoClave: string | null
}>()

const emitir = defineEmits<{
  (evento: 'cerrar'): void
  (evento: 'eliminar', item: ItemVisualizacionPublicacion): void
}>()
</script>

<template>
  <div
    v-if="item"
    @click.self="emitir('cerrar')"
    class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
  >
    <div class="w-full max-w-2xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-start justify-between gap-4 bg-[#26287A] px-6 py-5 text-white">
        <div class="min-w-0 space-y-1">
          <span class="inline-block rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-sky-200">
            {{ obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).etiqueta }}
          </span>
          <h3 class="truncate text-lg font-black leading-snug">{{ item.titulo }}</h3>
          <p class="text-[11px] text-white/75">{{ formatearFechaNotificacion(item.fecha) }}</p>
        </div>
        <button type="button" @click="emitir('cerrar')" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white hover:bg-white/25">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <div class="space-y-5 p-6">
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Porcentaje de Visualización</p>
              <p class="mt-0.5 text-3xl font-black text-[#26287A]">{{ item.porcentaje_lectura }}%</p>
            </div>
            <div class="flex items-center gap-2 text-xs font-black">
              <span class="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">Vieron: {{ item.confirmados.length }}</span>
              <span class="rounded-full bg-amber-100 px-3 py-1 text-amber-900">Faltan: {{ item.pendientes.length }}</span>
            </div>
          </div>
          <div class="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div class="h-full rounded-full transition-all duration-300" :class="obtenerEstilosCategoriaNotificacion(item.categoria_notificacion).barra" :style="{ width: `${item.porcentaje_lectura}%` }"></div>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
            <p class="mb-3 flex items-center gap-1.5 text-xs font-black text-emerald-900">
              <svg class="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5" /></svg>
              Ya vieron ({{ item.confirmados.length }})
            </p>
            <p v-if="item.confirmados.length === 0" class="text-xs font-semibold text-slate-500">Nadie ha confirmado todavía.</p>
            <ul v-else class="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              <li v-for="conf in item.confirmados" :key="conf.id" class="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-white px-3 py-2 text-xs">
                <span class="truncate font-bold text-slate-900">{{ conf.nombre_completo }}</span>
                <span class="shrink-0 font-mono text-[11px] font-bold text-emerald-700">{{ formatearFechaNotificacion(conf.fecha_confirmacion) }}</span>
              </li>
            </ul>
          </div>

          <div class="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
            <p class="mb-3 flex items-center gap-1.5 text-xs font-black text-amber-900">
              <svg class="h-4 w-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              Faltan por ver ({{ item.pendientes.length }})
            </p>
            <p v-if="item.pendientes.length === 0" class="text-xs font-bold text-emerald-700">Todos ya vieron esta notificación.</p>
            <ul v-else class="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              <li v-for="pend in item.pendientes" :key="pend.usuario_id" class="rounded-xl border border-amber-200/70 bg-white px-3 py-2 text-xs font-bold text-slate-800">{{ pend.nombre_completo }}</li>
            </ul>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button type="button" :disabled="eliminandoClave === item.clave" @click="emitir('eliminar', item)" class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-black text-rose-700 hover:bg-rose-600 hover:text-white disabled:opacity-50">
            <span>{{ eliminandoClave === item.clave ? 'Eliminando...' : 'Eliminar notificación' }}</span>
          </button>
          <button type="button" @click="emitir('cerrar')" class="rounded-full bg-slate-900 px-5 py-2 text-xs font-black text-white hover:bg-slate-800">Cerrar</button>
        </div>
      </div>
    </div>
  </div>
</template>
