<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/GestorUsuariosPermisos.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquestador reutilizable para que el Formador y el Supervisor creen cuentas,
  asignen permisos granulares, administren áreas de Coordinadores, filtren el
  directorio por rol o búsqueda, activen/suspendan cuentas y editen perfiles.

¿Con qué otros archivos se conecta?
  - Orquesta subcomponentes en: `./usuarios/` (`FormularioCrearUsuario.vue`,
    `TarjetaUsuarioDirectorio.vue`, `ModalEditarUsuario.vue`).
  - Se comunica con el backend mediante: `../servicios/cliente_api.ts`.
  - Consumido por: `../vistas/VistaFormador.vue` y `../vistas/VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AreaCapacitacion,
  DatosCrearUsuario,
  RolUsuario,
  UsuarioAutenticado,
} from '../tipos/modelos'
import FormularioCrearUsuario from './usuarios/FormularioCrearUsuario.vue'
import ModalEditarUsuario from './usuarios/ModalEditarUsuario.vue'
import TarjetaUsuarioDirectorio from './usuarios/TarjetaUsuarioDirectorio.vue'
import { limpiarNombreUsuario } from './usuarios/catalogo_permisos'

const propiedades = defineProps<{
  usuarios: UsuarioAutenticado[]
  rolCreador: 'supervisor' | 'formador'
}>()

const emitir = defineEmits<{
  (evento: 'crearUsuario', datos: DatosCrearUsuario): void
  (evento: 'alternarEstado', usuario: UsuarioAutenticado): void
  (evento: 'usuarioEliminado', usuarioId: number): void
}>()

// [BLOQUE 2 - ESTADO GLOBAL DEL DIRECTORIO Y ÁREAS]:
const listaAreasDisponibles = ref<AreaCapacitacion[]>([])
const guardandoArea = ref(false)
const coordinadorEditandoAreas = ref<UsuarioAutenticado | null>(null)
const filtroRolUsuario = ref<'todos' | RolUsuario>('todos')
const busquedaUsuario = ref('')

const usuarioEditando = ref<UsuarioAutenticado | null>(null)
const guardandoEdicion = ref(false)
const eliminandoUsuarioId = ref<number | null>(null)
const idsEliminados = ref<number[]>([])
const mensajeExito = ref('')
const mensajeError = ref('')

const filtrosRol: Array<{ id: 'todos' | RolUsuario; etiqueta: string }> = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'aprendiz', etiqueta: 'Practicantes' },
  { id: 'colaborador', etiqueta: 'Colaboradores' },
  { id: 'coordinador', etiqueta: 'Coordinadores' },
  { id: 'formador', etiqueta: 'Formadores' },
  { id: 'supervisor', etiqueta: 'Supervisores' },
]

// [BLOQUE 3 - FILTROS COMPUTADOS]:
const usuariosVisibles = computed(() =>
  propiedades.usuarios.filter((u) => !idsEliminados.value.includes(u.id)),
)

const usuariosFiltrados = computed(() => {
  const q = busquedaUsuario.value.trim().toLowerCase()
  return usuariosVisibles.value.filter((u) => {
    if (filtroRolUsuario.value !== 'todos' && u.rol !== filtroRolUsuario.value) return false
    if (!q) return true
    return (
      u.nombre_completo.toLowerCase().includes(q) ||
      u.identificador_acceso.toLowerCase().includes(q) ||
      (u.areas_asignadas || []).some((a) => a.toLowerCase().includes(q))
    )
  })
})

function contarPorRol(rol: 'todos' | RolUsuario): number {
  if (rol === 'todos') return usuariosVisibles.value.length
  return usuariosVisibles.value.filter((u) => u.rol === rol).length
}

// [BLOQUE 4 - ACCIONES CONTRA EL BACKEND]:
async function cargarAreasDisponibles(): Promise<void> {
  try {
    listaAreasDisponibles.value = await clienteApi.listarAreas()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No fue posible cargar áreas.'
  }
}

async function crearAreaRapida(nombreArea: string): Promise<void> {
  guardandoArea.value = true
  mensajeError.value = ''
  try {
    await clienteApi.crearAreaCapacitacion({
      nombre_area: nombreArea,
      creado_por: propiedades.rolCreador,
    })
    await cargarAreasDisponibles()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al crear área.'
  } finally {
    guardandoArea.value = false
  }
}

async function alternarAreaUsuario({
  usuario,
  nombreArea,
}: {
  usuario: UsuarioAutenticado
  nombreArea: string
}): Promise<void> {
  const actuales = Array.isArray(usuario.areas_asignadas) ? [...usuario.areas_asignadas] : []
  const idx = actuales.findIndex((a) => a.toLowerCase() === nombreArea.toLowerCase())
  if (idx >= 0) actuales.splice(idx, 1)
  else actuales.push(nombreArea)
  try {
    await clienteApi.actualizarPermisosUsuario(usuario.id, { areas_asignadas: actuales })
    usuario.areas_asignadas = actuales
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo actualizar el área.'
  }
}

async function crearAreaYAsignar({
  usuario,
  nombreArea,
}: {
  usuario: UsuarioAutenticado
  nombreArea: string
}): Promise<void> {
  guardandoArea.value = true
  try {
    const creada = await clienteApi.crearAreaCapacitacion({
      nombre_area: nombreArea,
      creado_por: propiedades.rolCreador,
    })
    await cargarAreasDisponibles()
    await alternarAreaUsuario({ usuario, nombreArea: creada.nombre_area })
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo crear ni asignar el área.'
  } finally {
    guardandoArea.value = false
  }
}

async function renombrarArea({
  area,
  nuevoNombre,
}: {
  area: AreaCapacitacion
  nuevoNombre: string
}): Promise<void> {
  const anterior = area.nombre_area
  guardandoArea.value = true
  try {
    const actualizada = await clienteApi.editarAreaCapacitacion(area.id, nuevoNombre)
    for (const u of propiedades.usuarios) {
      if (Array.isArray(u.areas_asignadas)) {
        u.areas_asignadas = u.areas_asignadas.map((a) =>
          a.toLowerCase() === anterior.toLowerCase() ? actualizada.nombre_area : a,
        )
      }
    }
    await cargarAreasDisponibles()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al renombrar el área.'
  } finally {
    guardandoArea.value = false
  }
}

async function alternarQuizDiarioUsuario(u: UsuarioAutenticado): Promise<void> {
  const nuevoValor = !Boolean(u.tomar_en_cuenta_quiz_diario)
  try {
    await clienteApi.actualizarPermisosUsuario(u.id, { tomar_en_cuenta_quiz_diario: nuevoValor })
    u.tomar_en_cuenta_quiz_diario = nuevoValor
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo cambiar modo de quiz.'
  }
}

async function guardarEdicionUsuario(datos: {
  id: number
  nombre_completo: string
  identificador_acceso: string
  clave_acceso?: string
  rol: RolUsuario
  activo: boolean
  permisos: string[]
}): Promise<void> {
  guardandoEdicion.value = true
  mensajeError.value = ''
  mensajeExito.value = ''
  try {
    const actualizado = await clienteApi.editarUsuarioCompleto(datos.id, {
      nombre_completo: datos.nombre_completo,
      identificador_acceso: datos.identificador_acceso,
      clave_acceso: datos.clave_acceso,
      rol: datos.rol,
      activo: datos.activo,
      permisos: datos.permisos,
    })
    if (usuarioEditando.value) Object.assign(usuarioEditando.value, actualizado)
    mensajeExito.value = `Usuario "${actualizado.nombre_completo}" actualizado correctamente.`
    usuarioEditando.value = null
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No fue posible guardar cambios.'
  } finally {
    guardandoEdicion.value = false
  }
}

async function eliminarUsuario(u: UsuarioAutenticado): Promise<void> {
  eliminandoUsuarioId.value = u.id
  mensajeError.value = ''
  mensajeExito.value = ''
  try {
    await clienteApi.eliminarUsuario(u.id)
    if (!idsEliminados.value.includes(u.id)) idsEliminados.value.push(u.id)
    if (usuarioEditando.value?.id === u.id) usuarioEditando.value = null
    emitir('usuarioEliminado', u.id)
    mensajeExito.value = `Usuario "${limpiarNombreUsuario(u.nombre_completo)}" eliminado.`
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No fue posible eliminar el usuario.'
  } finally {
    eliminandoUsuarioId.value = null
  }
}

onMounted(() => cargarAreasDisponibles())
</script>

<!-- [BLOQUE 5 - INTERFAZ PRINCIPAL]: -->
<template>
  <div class="grid gap-7 xl:grid-cols-12">
    <FormularioCrearUsuario
      :rol-creador="rolCreador"
      :areas-disponibles="listaAreasDisponibles"
      :guardando-area="guardandoArea"
      @crear-usuario="emitir('crearUsuario', $event)"
      @crear-area-rapida="crearAreaRapida"
    />

    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-8">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <h3 class="text-base font-black text-slate-900">Directorio del Personal ({{ usuariosVisibles.length }})</h3>
            <p class="text-[11px] font-semibold text-slate-500">Gestiona accesos, claves, áreas y estado en tiempo real</p>
          </div>
        </div>
        <input
          v-model="busquedaUsuario"
          type="search"
          placeholder="Buscar por nombre, correo o área..."
          class="w-full rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold sm:w-64"
        />
      </div>

      <div class="mt-4 flex flex-wrap gap-2">
        <button
          v-for="f in filtrosRol"
          :key="f.id"
          type="button"
          @click="filtroRolUsuario = f.id"
          class="rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === f.id
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          {{ f.etiqueta }} ({{ contarPorRol(f.id) }})
        </button>
      </div>

      <p v-if="mensajeExito" class="mt-3 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-900">
        {{ mensajeExito }}
      </p>
      <p v-if="mensajeError && !usuarioEditando" class="mt-3 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-900">
        {{ mensajeError }}
      </p>

      <div
        v-if="!usuariosFiltrados.length"
        class="mt-6 rounded-[1.75rem] border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center"
      >
        <p class="text-sm font-black text-slate-700">Sin usuarios en este filtro</p>
        <p class="mt-1 text-xs font-medium text-slate-500">Prueba cambiando el rol seleccionado o limpiando el buscador.</p>
      </div>

      <div v-else class="mt-5 grid max-h-[580px] gap-4 overflow-y-auto pr-1 sm:grid-cols-2 2xl:grid-cols-3">
        <TarjetaUsuarioDirectorio
          v-for="u in usuariosFiltrados"
          :key="u.id"
          :usuario="u"
          :areas-disponibles="listaAreasDisponibles"
          :editando-areas-abierto="coordinadorEditandoAreas?.id === u.id"
          :eliminando="eliminandoUsuarioId === u.id"
          :guardando-area="guardandoArea"
          @editar="mensajeError = ''; usuarioEditando = $event"
          @alternar-estado="emitir('alternarEstado', $event)"
          @alternar-quiz-diario="alternarQuizDiarioUsuario"
          @alternar-panel-areas="coordinadorEditandoAreas = coordinadorEditandoAreas?.id === $event.id ? null : $event"
          @alternar-area-usuario="alternarAreaUsuario"
          @crear-area-y-asignar="crearAreaYAsignar"
          @renombrar-area="renombrarArea"
          @eliminar="eliminarUsuario"
        />
      </div>
    </section>

    <ModalEditarUsuario
      :usuario="usuarioEditando"
      :guardando="guardandoEdicion"
      :error-mensaje="mensajeError"
      @cerrar="usuarioEditando = null; mensajeError = ''"
      @guardar="guardarEdicionUsuario"
    />
  </div>
</template>
