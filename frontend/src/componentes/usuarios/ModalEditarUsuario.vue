<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/usuarios/ModalEditarUsuario.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Modal accesible para editar de manera completa una cuenta de usuario existente
  (nombre, correo/cédula, contraseña opcional conservando hashes scrypt, rol,
  estado activo/inactivo y permisos granulares).

¿Con qué otros archivos se conecta?
  - Importa `CATALOGO_PERMISOS` y `MASCARA_CLAVE_SEGURA` desde: `./catalogo_permisos.ts`.
  - Consumido por: `../GestorUsuariosPermisos.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { ref, watch } from 'vue'
import type { RolUsuario, UsuarioAutenticado } from '../../tipos/modelos'
import { CATALOGO_PERMISOS, MASCARA_CLAVE_SEGURA } from './catalogo_permisos'

const propiedades = defineProps<{
  usuario: UsuarioAutenticado | null
  guardando: boolean
  errorMensaje: string
}>()

const emitir = defineEmits<{
  (evento: 'cerrar'): void
  (
    evento: 'guardar',
    datos: {
      id: number
      nombre_completo: string
      identificador_acceso: string
      clave_acceso?: string
      rol: RolUsuario
      activo: boolean
      permisos: string[]
    },
  ): void
}>()

// [BLOQUE 2 - CAMPOS EDITABLES SINCRONIZADOS]:
const nombre = ref('')
const identificador = ref('')
const clave = ref('')
const rol = ref<RolUsuario>('aprendiz')
const activo = ref(true)
const permisos = ref<string[]>([])

watch(
  () => propiedades.usuario,
  (u) => {
    if (!u) return
    nombre.value = u.nombre_completo || ''
    identificador.value = u.identificador_acceso || ''
    clave.value = u.clave_acceso === MASCARA_CLAVE_SEGURA ? '' : u.clave_acceso || ''
    rol.value = u.rol
    activo.value = Boolean(u.activo)
    permisos.value = Array.isArray(u.permisos) ? [...u.permisos] : []
  },
  { immediate: true },
)

function guardar(): void {
  if (!propiedades.usuario || propiedades.guardando) return
  const claveLimpia = clave.value.trim()
  emitir('guardar', {
    id: propiedades.usuario.id,
    nombre_completo: nombre.value.trim(),
    identificador_acceso: identificador.value.trim(),
    clave_acceso:
      claveLimpia && claveLimpia !== MASCARA_CLAVE_SEGURA ? claveLimpia : undefined,
    rol: rol.value,
    activo: activo.value,
    permisos: [...permisos.value],
  })
}
</script>

<!-- [BLOQUE 3 - INTERFAZ DEL MODAL]: -->
<template>
  <div
    v-if="usuario"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
    @click.self="emitir('cerrar')"
  >
    <div class="w-full max-w-lg overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-center justify-between bg-[#26287A] px-6 py-4 text-white">
        <div>
          <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase text-sky-200">
            Edición Completa de Cuenta
          </span>
          <h3 class="mt-1 text-base font-black">Editar Usuario</h3>
        </div>
        <button
          type="button"
          @click="emitir('cerrar')"
          aria-label="Cerrar modal de edición"
          class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white hover:bg-white/25"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <form @submit.prevent="guardar" class="max-h-[75vh] space-y-3.5 overflow-y-auto p-6 text-xs">
        <p
          v-if="errorMensaje"
          class="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 font-bold text-rose-800"
        >
          {{ errorMensaje }}
        </p>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block font-bold text-slate-600">Nombre completo</label>
            <input v-model="nombre" type="text" required minlength="2" class="w-full rounded-full border border-slate-300 px-3.5 py-2 font-semibold" />
          </div>
          <div>
            <label class="mb-1 block font-bold text-slate-600">Correo o Usuario</label>
            <input v-model="identificador" type="text" required minlength="2" class="w-full rounded-full border border-slate-300 px-3.5 py-2 font-semibold" />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block font-bold text-slate-600">Nueva contraseña (opcional)</label>
            <input
              v-model="clave"
              type="text"
              placeholder="Dejar vacío para conservar actual"
              class="w-full rounded-full border border-slate-300 px-3.5 py-2 font-mono font-semibold"
            />
          </div>
          <div>
            <label class="mb-1 block font-bold text-slate-600">Rol asignado</label>
            <select v-model="rol" class="w-full rounded-full border border-slate-300 bg-white px-3.5 py-2 font-bold">
              <option value="aprendiz">Aprendiz</option>
              <option value="colaborador">Colaborador</option>
              <option value="formador">Formador</option>
              <option value="coordinador">Coordinador</option>
              <option value="supervisor">Supervisor</option>
            </select>
          </div>
        </div>

        <label class="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5">
          <span class="font-black text-slate-700">Cuenta activa (puede iniciar sesión)</span>
          <input v-model="activo" type="checkbox" class="h-4 w-4 accent-[#26287A]" />
        </label>

        <div>
          <p class="mb-2 font-black text-slate-700">Permisos del usuario</p>
          <div class="grid gap-1.5 sm:grid-cols-2">
            <label
              v-for="perm in CATALOGO_PERMISOS"
              :key="perm.codigo"
              class="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700"
            >
              <input v-model="permisos" :value="perm.codigo" type="checkbox" class="h-3.5 w-3.5 accent-[#26287A]" />
              <span class="truncate">{{ perm.etiqueta }}</span>
            </label>
          </div>
        </div>

        <div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            @click="emitir('cerrar')"
            class="rounded-full border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            :disabled="guardando"
            class="rounded-full bg-[#26287A] px-5 py-2 font-black text-white shadow-sm hover:bg-[#1E2060] disabled:opacity-50"
          >
            {{ guardando ? 'Guardando...' : 'Guardar Cambios' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
