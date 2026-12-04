<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/supervisor/PanelDemandasSupervisor.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la grilla dual superior de supervisión ejecutiva para el Velador:
  1. Dominio colectivo por área operativa (tasa de aciertos/fallos).
  2. Demanda de cupos solicitada por los Coordinadores Ontime.

¿Con qué otros archivos se conecta?
  - Importa tipos desde: `../../tipos/modelos.ts`.
  - Consumido por: `../VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
import type { AlertaColectivaFormador, AreaCapacitacion } from '../../tipos/modelos'

defineProps<{
  alertasFormador: AlertaColectivaFormador[]
  demandasConCupos: AreaCapacitacion[]
}>()
</script>

<template>
  <div
    v-if="alertasFormador.some((a) => a.total_respuestas_grupo > 0) || demandasConCupos.length"
    class="grid gap-6 xl:grid-cols-12"
  >
    <section
      v-if="alertasFormador.some((a) => a.total_respuestas_grupo > 0)"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-6"
    >
      <div class="flex items-center gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100/70">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        </div>
        <h3 class="text-sm font-black text-slate-900">Dominio por Área</h3>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div
          v-for="al in alertasFormador.filter((x) => x.total_respuestas_grupo > 0)"
          :key="al.area_id"
          class="rounded-[1.5rem] border p-3.5 text-xs"
          :class="al.requiere_refuerzo_formador ? 'border-rose-300 bg-rose-50/70 text-rose-950' : 'border-slate-200 bg-slate-50/80 text-slate-700'"
        >
          <div class="flex items-center justify-between gap-2 font-extrabold">
            <span>{{ al.nombre_area }}</span>
            <span
              class="rounded-full px-2.5 py-0.5 text-[10px]"
              :class="al.requiere_refuerzo_formador ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-900'"
            >
              {{ al.aciertos_grupo }} Bien / {{ al.fallos_grupo }} Mal
            </span>
          </div>
        </div>
      </div>
    </section>

    <section
      v-if="demandasConCupos.length"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md"
      :class="alertasFormador.some((a) => a.total_respuestas_grupo > 0) ? 'xl:col-span-6' : 'xl:col-span-12'"
    >
      <div class="flex items-center gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-4 ring-amber-100/80">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <h3 class="text-sm font-black text-slate-900">Demanda Coordinadores ({{ demandasConCupos.length }})</h3>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div
          v-for="area in demandasConCupos"
          :key="area.id"
          class="rounded-[1.5rem] border border-amber-200/70 bg-amber-50/30 p-3.5 text-xs"
        >
          <div class="flex items-center justify-between gap-2 font-extrabold text-slate-900">
            <span>{{ area.nombre_area }}</span>
            <span class="rounded-full bg-amber-500 px-3 py-0.5 text-[11px] font-black text-white">
              {{ area.cupos_requeridos }}
            </span>
          </div>
          <p class="mt-1.5 line-clamp-2 text-slate-600">{{ area.caracteristicas_principales }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
