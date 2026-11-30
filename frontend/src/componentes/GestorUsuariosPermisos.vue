<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/GestorUsuariosPermisos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Componente reutilizable en Vue 3 para que tanto el **Formador**
  (`kmrodriguez@ontime.es`) como el **Supervisor** (`jcandela@ontime.es`) puedan
  crear usuarios de cualquier rol, asignarles permisos granulares y activar o
  suspender cuentas existentes.

¿Con qué otros archivos se conecta?
  - Importa tipos desde: `frontend/src/tipos/modelos.ts`.
  - Es utilizado por: `VistaFormador.vue` y `VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ref } from 'vue'`) importa la reactividad de Vue 3.
import { ref } from 'vue'
import type { RolUsuario, UsuarioAutenticado } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí declaramos las propiedades del listado de usuarios y el formulario de alta.
const propiedades = defineProps<{
  usuarios: UsuarioAutenticado[]
  rolCreador: 'supervisor' | 'formador'
}>()

const emitir = defineEmits<{
  (
    evento: 'crearUsuario',
    datos: {
      identificador_acceso: string
      nombre_completo: string
      clave_acceso: string
      rol: RolUsuario
      rol_creador: RolUsuario
      permisos: string[]
    },
  ): void
  (evento: 'alternarEstado', usuario: UsuarioAutenticado): void
}>()

const nuevoIdentificador = ref('')
const nuevoNombre = ref('')
const nuevaClave = ref('123')
const nuevoRol = ref<RolUsuario>('aprendiz')
const permisosSeleccionados = ref<string[]>([
  'realizar_quices_diarios',
  'ver_areas_reforzar',
  'realizar_evaluacion_final',
  'proctoring_camara_obligatorio',
])

const catalogoPermisos = [
  { codigo: 'realizar_quices_diarios', etiqueta: 'Realizar quices diarios' },
  { codigo: 'realizar_evaluacion_final', etiqueta: 'Realizar evaluación final' },
  { codigo: 'proctoring_camara_obligatorio', etiqueta: 'Verificación de cámara (1 persona)' },
  { codigo: 'ver_areas_reforzar', etiqueta: 'Ver áreas a reforzar' },
  { codigo: 'gestionar_plan_formacion', etiqueta: 'Gestionar contenido e IA' },
  { codigo: 'registrar_observaciones_diarias', etiqueta: 'Observaciones y sugerir área' },
  { codigo: 'cerrar_ciclo_informe_espana', etiqueta: 'Cerrar ciclo e Informe España' },
  { codigo: 'crear_demanda_personal', etiqueta: 'Solicitar demanda de personal' },
  { codigo: 'ver_metricas_globales', etiqueta: 'Ver métricas y profundizar' },
  { codigo: 'crear_usuarios_todos', etiqueta: 'Crear usuarios' },
  { codigo: 'asignar_permisos', etiqueta: 'Asignar permisos' },
]

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí preseleccionamos permisos por rol y emitimos la creación al padre.
function ajustarPermisosPorRol(rol: RolUsuario): void {
  if (rol === 'aprendiz') {
    permisosSeleccionados.value = ['realizar_quices_diarios', 'ver_areas_reforzar', 'realizar_evaluacion_final', 'proctoring_camara_obligatorio']
  } else if (rol === 'formador') {
    permisosSeleccionados.value = ['gestionar_plan_formacion', 'registrar_observaciones_diarias', 'cerrar_ciclo_informe_espana', 'crear_usuarios_todos', 'asignar_permisos']
  } else if (rol === 'coordinador') {
    permisosSeleccionados.value = ['crear_demanda_personal']
  } else {
    permisosSeleccionados.value = ['ver_metricas_globales', 'crear_usuarios_todos', 'asignar_permisos']
  }
}

function enviarFormulario(): void {
  emitir('crearUsuario', {
    identificador_acceso: nuevoIdentificador.value.trim(),
    nombre_completo: nuevoNombre.value.trim(),
    clave_acceso: nuevaClave.value,
    rol: nuevoRol.value,
    rol_creador: propiedades.rolCreador,
    permisos: permisosSeleccionados.value,
  })
  nuevoIdentificador.value = ''
  nuevoNombre.value = ''
  nuevaClave.value = '123'
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el creador de cuentas con permisos y el directorio de usuarios. -->
<template>
  <div class="grid gap-6 lg:grid-cols-3">
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 class="text-base font-bold text-slate-900">Crear Usuario y Asignar Permisos</h3>
      <form @submit.prevent="enviarFormulario" class="mt-3 space-y-3">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Rol</label>
          <select v-model="nuevoRol" @change="ajustarPermisosPorRol(nuevoRol)" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="aprendiz">Practicante / Aprendiz</option>
            <option value="formador">Formador</option>
            <option value="coordinador">Coordinador</option>
            <option value="supervisor">Supervisor / Velador</option>
          </select>
        </div>
        <input v-model="nuevoIdentificador" type="text" required placeholder="Correo o usuario/cédula" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input v-model="nuevoNombre" type="text" required placeholder="Nombre Completo" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input v-model="nuevaClave" type="text" required placeholder="Contraseña Inicial" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />

        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p class="mb-1.5 text-xs font-bold text-slate-700">Permisos:</p>
          <div class="max-h-40 space-y-1 overflow-y-auto text-xs">
            <label v-for="p in catalogoPermisos" :key="p.codigo" class="flex items-center gap-2 text-slate-700">
              <input v-model="permisosSeleccionados" type="checkbox" :value="p.codigo" class="rounded text-[#26287A]" />
              <span>{{ p.etiqueta }}</span>
            </label>
          </div>
        </div>

        <button type="submit" class="w-full rounded-xl bg-[#26287A] py-2.5 text-xs font-bold text-white hover:bg-[#1e2270]">
          + Crear Usuario y Guardar Permisos
        </button>
      </form>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
      <h3 class="text-base font-bold text-slate-900">Directorio de Usuarios ({{ usuarios.length }})</h3>
      <div class="mt-3 grid max-h-[420px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
        <div v-for="u in usuarios" :key="u.id" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="font-bold text-slate-900">{{ u.nombre_completo }}</p>
              <p class="text-[11px] text-slate-500">
                <strong>{{ u.identificador_acceso }}</strong> · <span class="uppercase font-bold text-[#26287A]">{{ u.rol }}</span>
              </p>
            </div>
            <button
              type="button"
              @click="emitir('alternarEstado', u)"
              class="rounded-lg border px-2 py-0.5 text-[10px] font-bold"
              :class="u.activo ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-rose-300 bg-rose-50 text-rose-800'"
            >
              {{ u.activo ? 'Activo' : 'Suspendido' }}
            </button>
          </div>
          <p v-if="u.areas_asignadas?.length" class="mt-1 font-semibold text-amber-800">
            Áreas: {{ u.areas_asignadas.join(', ') }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
