<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/usuarios/FormularioCrearUsuario.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Formulario lateral para registrar nuevos usuarios (Aprendices, Colaboradores,
  Formadores, Coordinadores o Supervisores) con autocompletado de permisos por
  rol, activación de quiz diario e ingreso/creación rápida de áreas operativas.

¿Con qué otros archivos se conecta?
  - Importa catálogo y permisos desde: `./catalogo_permisos.ts`.
  - Consumido por: `../GestorUsuariosPermisos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { ref } from 'vue'
import type { AreaCapacitacion, DatosCrearUsuario, RolUsuario } from '../../tipos/modelos'
import { CATALOGO_PERMISOS, permisosPorDefectoSegunRol } from './catalogo_permisos'

const propiedades = defineProps<{
  rolCreador: 'supervisor' | 'formador'
  areasDisponibles: AreaCapacitacion[]
  guardandoArea: boolean
}>()

const emitir = defineEmits<{
  (evento: 'crearUsuario', datos: DatosCrearUsuario): void
  (evento: 'crearAreaRapida', nombreArea: string): void
}>()

// [BLOQUE 2 - ESTADO REACTIVO DEL FORMULARIO]:
const nuevoIdentificador = ref('')
const nuevoNombre = ref('')
const nuevaClave = ref('123')
const nuevoRol = ref<RolUsuario>('aprendiz')
const nuevoTomarQuizDiario = ref(true)
const areasSeleccionadas = ref<string[]>([])
const nombreNuevaArea = ref('')
const permisosSeleccionados = ref<string[]>(permisosPorDefectoSegunRol('aprendiz'))

// [BLOQUE 3 - MANEJADORES]:
function actualizarRol(rol: RolUsuario): void {
  permisosSeleccionados.value = permisosPorDefectoSegunRol(rol)
}

function alternarArea(nombreArea: string): void {
  const idx = areasSeleccionadas.value.indexOf(nombreArea)
  if (idx >= 0) areasSeleccionadas.value.splice(idx, 1)
  else areasSeleccionadas.value.push(nombreArea)
}

function solicitarNuevaArea(): void {
  const limpio = nombreNuevaArea.value.trim()
  if (limpio.length < 2 || propiedades.guardandoArea) return
  emitir('crearAreaRapida', limpio)
  if (!areasSeleccionadas.value.includes(limpio)) {
    areasSeleccionadas.value.push(limpio)
  }
  nombreNuevaArea.value = ''
}

function enviar(): void {
  if (nuevoIdentificador.value.trim().length < 2 || nuevoNombre.value.trim().length < 2) return
  emitir('crearUsuario', {
    identificador_acceso: nuevoIdentificador.value.trim(),
    nombre_completo: nuevoNombre.value.trim(),
    clave_acceso: nuevaClave.value.trim() || '123',
    rol: nuevoRol.value,
    rol_creador: propiedades.rolCreador,
    permisos: [...permisosSeleccionados.value],
    areas_asignadas: nuevoRol.value === 'coordinador' ? [...areasSeleccionadas.value] : [],
    tomar_en_cuenta_quiz_diario: nuevoRol.value === 'aprendiz' ? nuevoTomarQuizDiario.value : false,
  })
  nuevoIdentificador.value = ''
  nuevoNombre.value = ''
  nuevaClave.value = '123'
  nuevoTomarQuizDiario.value = true
  areasSeleccionadas.value = []
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL FORMULARIO DE ALTA]: -->
<template>
  <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
    <div class="flex items-center gap-3 border-b border-slate-100 pb-4">
      <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <line x1="19" y1="8" x2="19" y2="14" />
          <line x1="22" y1="11" x2="16" y2="11" />
        </svg>
      </div>
      <div>
        <h3 class="text-base font-black text-slate-900">Registrar Personal</h3>
        <p class="text-[11px] font-semibold text-slate-500">Alta segura con permisos por rol</p>
      </div>
    </div>

    <form @submit.prevent="enviar" class="mt-5 space-y-3.5">
      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Rol corporativo</label>
        <select
          v-model="nuevoRol"
          @change="actualizarRol(nuevoRol)"
          class="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-900"
        >
          <option value="aprendiz">Practicante / Aprendiz</option>
          <option value="colaborador">Colaborador (Capacitado)</option>
          <option value="formador">Formador</option>
          <option value="coordinador">Coordinador</option>
          <option value="supervisor">Supervisor</option>
        </select>
      </div>

      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Correo o Usuario</label>
        <input
          v-model="nuevoIdentificador"
          type="text"
          required
          minlength="2"
          placeholder="correo@ontime.es o usuario..."
          class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm"
        />
      </div>

      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Nombre completo</label>
        <input
          v-model="nuevoNombre"
          type="text"
          required
          minlength="2"
          placeholder="Ej. María Gómez"
          class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm"
        />
      </div>

      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Contraseña inicial</label>
        <input
          v-model="nuevaClave"
          type="text"
          required
          class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-mono"
        />
      </div>

      <!-- Opción exclusiva de Quiz Diario para Practicantes -->
      <div v-if="nuevoRol === 'aprendiz'" class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5">
        <label class="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span class="block text-xs font-black text-[#26287A]">Tomar en cuenta Quiz Diario</span>
            <span class="text-[11px] font-medium text-slate-600">
              Si se desactiva, solo contará la Evaluación Final.
            </span>
          </div>
          <input
            v-model="nuevoTomarQuizDiario"
            type="checkbox"
            class="h-4 w-4 shrink-0 rounded accent-[#26287A]"
          />
        </label>
      </div>

      <!-- Áreas asignables para Coordinadores -->
      <div v-if="nuevoRol === 'coordinador'" class="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
        <span class="block text-xs font-black text-amber-900">Áreas que dirige el Coordinador</span>
        <div class="flex items-center gap-1.5">
          <input
            v-model="nombreNuevaArea"
            type="text"
            placeholder="Crear área rápida..."
            @keydown.enter.prevent="solicitarNuevaArea"
            class="flex-1 rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold"
          />
          <button
            type="button"
            :disabled="guardandoArea || nombreNuevaArea.trim().length < 2"
            @click="solicitarNuevaArea"
            class="rounded-full bg-amber-600 px-3 py-1.5 text-xs font-black text-white hover:bg-amber-700 disabled:opacity-50"
          >
            + Área
          </button>
        </div>
        <div class="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pt-1">
          <button
            v-for="area in areasDisponibles"
            :key="area.id"
            type="button"
            @click="alternarArea(area.nombre_area)"
            class="rounded-full border px-2.5 py-1 text-[11px] font-bold transition"
            :class="
              areasSeleccionadas.includes(area.nombre_area)
                ? 'border-[#26287A] bg-[#26287A] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            "
          >
            {{ area.nombre_area }}
          </button>
        </div>
      </div>

      <!-- Selector granular de permisos -->
      <details class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
        <summary class="cursor-pointer font-black text-slate-700">
          Permisos activos ({{ permisosSeleccionados.length }})
        </summary>
        <div class="mt-2.5 grid gap-1.5 sm:grid-cols-2">
          <label
            v-for="perm in CATALOGO_PERMISOS"
            :key="perm.codigo"
            class="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 font-semibold text-slate-700"
          >
            <input
              v-model="permisosSeleccionados"
              :value="perm.codigo"
              type="checkbox"
              class="h-3.5 w-3.5 accent-[#26287A]"
            />
            <span class="truncate text-[11px]">{{ perm.etiqueta }}</span>
          </label>
        </div>
      </details>

      <button
        type="submit"
        class="w-full rounded-full bg-[#26287A] px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-[#1E2060]"
      >
        Crear Cuenta de Acceso
      </button>
    </form>
  </section>
</template>
