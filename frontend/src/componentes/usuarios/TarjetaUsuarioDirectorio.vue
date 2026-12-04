<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/usuarios/TarjetaUsuarioDirectorio.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la tarjeta individual de cada usuario dentro del directorio, con
  acciones rápidas (editar cuenta completa, asignar/renombrar áreas para
  coordinadores, alternar quiz diario para aprendices, activar/suspender y
  confirmación inline segura para eliminación permanente).

¿Con qué otros archivos se conecta?
  - Importa utilidades visuales desde: `./catalogo_permisos.ts`.
  - Consumido por: `../GestorUsuariosPermisos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { ref } from 'vue'
import type { AreaCapacitacion, UsuarioAutenticado } from '../../tipos/modelos'
import { limpiarNombreUsuario, obtenerInicialesUsuario } from './catalogo_permisos'

const propiedades = defineProps<{
  usuario: UsuarioAutenticado
  areasDisponibles: AreaCapacitacion[]
  editandoAreasAbierto: boolean
  eliminando: boolean
  guardandoArea: boolean
}>()

const emitir = defineEmits<{
  (evento: 'editar', usuario: UsuarioAutenticado): void
  (evento: 'alternarEstado', usuario: UsuarioAutenticado): void
  (evento: 'alternarQuizDiario', usuario: UsuarioAutenticado): void
  (evento: 'alternarPanelAreas', usuario: UsuarioAutenticado): void
  (evento: 'alternarAreaUsuario', payload: { usuario: UsuarioAutenticado; nombreArea: string }): void
  (evento: 'crearAreaYAsignar', payload: { usuario: UsuarioAutenticado; nombreArea: string }): void
  (evento: 'renombrarArea', payload: { area: AreaCapacitacion; nuevoNombre: string }): void
  (evento: 'eliminar', usuario: UsuarioAutenticado): void
}>()

// [BLOQUE 2 - ESTADO VISUAL LOCAL DE LA TARJETA]:
const claveVisible = ref(false)
const confirmandoEliminacion = ref(false)
const nombreNuevaArea = ref('')
const areaEditandoId = ref<number | null>(null)
const nombreAreaEditando = ref('')

// [BLOQUE 3 - MANEJADORES DE ÁREAS Y ACCIONES]:
function enviarNuevaArea(): void {
  const limpio = nombreNuevaArea.value.trim()
  if (limpio.length < 2 || propiedades.guardandoArea) return
  emitir('crearAreaYAsignar', { usuario: propiedades.usuario, nombreArea: limpio })
  nombreNuevaArea.value = ''
}

function iniciarRenombrado(area: AreaCapacitacion): void {
  areaEditandoId.value = area.id
  nombreAreaEditando.value = area.nombre_area
}

function guardarRenombrado(area: AreaCapacitacion): void {
  const nuevo = nombreAreaEditando.value.trim()
  if (nuevo.length >= 2 && nuevo !== area.nombre_area) {
    emitir('renombrarArea', { area, nuevoNombre: nuevo })
  }
  areaEditandoId.value = null
}

function tieneArea(nombreArea: string): boolean {
  return (propiedades.usuario.areas_asignadas || []).some(
    (a) => a.toLowerCase() === nombreArea.toLowerCase(),
  )
}
</script>

<!-- [BLOQUE 4 - TARJETA VISUAL DEL USUARIO]: -->
<template>
  <article
    class="flex flex-col justify-between rounded-[1.85rem] border p-4 text-xs shadow-sm transition hover:bg-white hover:shadow-md"
    :class="usuario.activo ? 'border-slate-200/90 bg-slate-50/60' : 'border-rose-200/80 bg-rose-50/30 opacity-80'"
  >
    <div class="flex items-center justify-between gap-2.5">
      <div class="flex min-w-0 items-center gap-3">
        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-black text-[#26287A]">
          {{ obtenerInicialesUsuario(usuario.nombre_completo) }}
        </div>
        <div class="min-w-0">
          <p class="truncate text-sm font-black text-slate-900">{{ limpiarNombreUsuario(usuario.nombre_completo) }}</p>
          <p class="truncate text-[11px] font-medium text-slate-500">{{ usuario.identificador_acceso }}</p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          @click="emitir('editar', usuario)"
          title="Editar nombre, usuario, contraseña, rol y permisos"
          class="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] transition hover:bg-[#26287A] hover:text-white"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        </button>

        <button
          v-if="usuario.rol === 'coordinador'"
          type="button"
          @click="emitir('alternarPanelAreas', usuario)"
          title="Asignar, crear o editar áreas de este Coordinador"
          class="flex h-8 w-8 items-center justify-center rounded-full border transition"
          :class="
            editandoAreasAbierto
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
              : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        </button>

        <button
          v-if="usuario.rol === 'aprendiz'"
          type="button"
          @click="emitir('alternarQuizDiario', usuario)"
          :title="usuario.tomar_en_cuenta_quiz_diario ? 'Quiz Diario tomado en cuenta' : 'Quiz Diario provisional'"
          class="flex h-8 items-center gap-1 rounded-full border px-2.5 text-[10px] font-black transition"
          :class="
            usuario.tomar_en_cuenta_quiz_diario
              ? 'border-emerald-400 bg-emerald-500 text-white shadow-sm'
              : 'border-slate-300 bg-white text-slate-600 hover:border-indigo-300 hover:text-[#26287A]'
          "
        >
          <span>{{ usuario.tomar_en_cuenta_quiz_diario ? 'Diario: Sí' : 'Diario: No' }}</span>
        </button>

        <button
          type="button"
          @click="emitir('alternarEstado', usuario)"
          :title="usuario.activo ? 'Desactivar cuenta' : 'Activar cuenta'"
          class="flex h-8 w-8 items-center justify-center rounded-full border transition"
          :class="usuario.activo ? 'border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200'"
        >
          <svg v-if="usuario.activo" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
          <svg v-else class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/></svg>
        </button>

        <button
          v-if="!confirmandoEliminacion"
          type="button"
          :disabled="eliminando"
          @click="confirmandoEliminacion = true"
          title="Eliminar usuario permanentemente"
          class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
        </button>
        <div v-else class="flex items-center gap-1">
          <button
            type="button"
            :disabled="eliminando"
            @click="confirmandoEliminacion = false; emitir('eliminar', usuario)"
            class="rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-black text-white hover:bg-rose-700"
          >
            Confirmar
          </button>
          <button
            type="button"
            @click="confirmandoEliminacion = false"
            class="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-700"
          >
            No
          </button>
        </div>
      </div>
    </div>

    <div class="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-[11px]">
      <div class="min-w-0 truncate">
        <span class="font-bold text-slate-400">Clave: </span>
        <span class="font-mono font-extrabold text-slate-800">{{ claveVisible ? (usuario.clave_acceso || '—') : '••••••' }}</span>
      </div>
      <button
        type="button"
        @click="claveVisible = !claveVisible"
        :title="claveVisible ? 'Ocultar contraseña' : 'Ver contraseña'"
        class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#26287A]"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
    </div>

    <div class="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5">
      <div class="flex items-center gap-1.5">
        <span class="rounded-full bg-[#26287A]/10 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#26287A]">{{ usuario.rol }}</span>
        <span v-if="!usuario.activo" class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black uppercase text-rose-700">Desactivado</span>
      </div>
      <span v-if="usuario.areas_asignadas?.length" class="truncate text-[11px] font-bold text-amber-800">{{ usuario.areas_asignadas.join(', ') }}</span>
      <span v-else-if="usuario.rol === 'coordinador'" class="text-[11px] font-semibold text-slate-400">Sin área asignada</span>
    </div>

    <div v-if="usuario.rol === 'coordinador' && editandoAreasAbierto" class="mt-3 space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
      <div class="flex items-center gap-1.5">
        <input
          v-model="nombreNuevaArea"
          type="text"
          placeholder="Nueva área para este coordinador..."
          @keydown.enter.prevent="enviarNuevaArea"
          class="flex-1 rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-800"
        />
        <button type="button" :disabled="guardandoArea" @click="enviarNuevaArea" class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 font-black text-white hover:bg-amber-600">+</button>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <div
          v-for="area in areasDisponibles"
          :key="area.id"
          class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
          :class="tieneArea(area.nombre_area) ? 'border-[#26287A] bg-[#26287A] text-white' : 'border-slate-200 bg-white text-slate-700'"
        >
          <template v-if="areaEditandoId === area.id">
            <input v-model="nombreAreaEditando" type="text" @keydown.enter.prevent="guardarRenombrado(area)" class="w-24 rounded-full border border-indigo-300 bg-white px-2 py-0.5 text-[10px] text-slate-900" />
            <button type="button" @click="guardarRenombrado(area)" class="rounded-full bg-emerald-500 px-1.5 text-[9px] text-white">OK</button>
          </template>
          <template v-else>
            <button type="button" @click="emitir('alternarAreaUsuario', { usuario, nombreArea: area.nombre_area })">{{ area.nombre_area }}</button>
            <button type="button" @click.stop="iniciarRenombrado(area)" title="Renombrar área" class="opacity-75 hover:opacity-100">
              <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
          </template>
        </div>
      </div>
    </div>
  </article>
</template>
