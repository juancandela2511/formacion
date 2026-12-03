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
import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, RolUsuario, UsuarioAutenticado } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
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
      areas_asignadas?: string[]
      tomar_en_cuenta_quiz_diario?: boolean
    },
  ): void
  (evento: 'alternarEstado', usuario: UsuarioAutenticado): void
  (evento: 'usuarioEliminado', usuarioId: number): void
}>()

const nuevoIdentificador = ref('')
const nuevoNombre = ref('')
const nuevaClave = ref('123')
const nuevoRol = ref<RolUsuario>('aprendiz')
const nuevoTomarQuizDiario = ref<boolean>(true)
const areasSeleccionadasNuevoCoordinador = ref<string[]>([])
const listaAreasDisponibles = ref<AreaCapacitacion[]>([])
const nombreNuevaArea = ref('')
const areaEditandoId = ref<number | null>(null)
const nombreAreaEditando = ref('')
const coordinadorEditandoAreas = ref<UsuarioAutenticado | null>(null)
const guardandoArea = ref(false)
const filtroRolUsuario = ref<'todos' | RolUsuario>('todos')
const busquedaUsuario = ref('')

// Ver contraseñas y editar cualquier usuario completo (Formador / Supervisor)
const clavesVisibles = ref<Record<number, boolean>>({})
const usuarioEditando = ref<UsuarioAutenticado | null>(null)
const editNombre = ref('')
const editIdentificador = ref('')
const editClave = ref('')
const editRol = ref<RolUsuario>('aprendiz')
const editActivo = ref(true)
const editPermisos = ref<string[]>([])
const guardandoEdicion = ref(false)
const eliminandoUsuarioId = ref<number | null>(null)
const idsEliminados = ref<number[]>([])
const mensajeEdicionExito = ref('')
const mensajeEdicionError = ref('')

async function eliminarUsuario(u: UsuarioAutenticado): Promise<void> {
  const confirmado = window.confirm(
    `¿Seguro que deseas eliminar permanentemente al usuario "${limpiarNombre(u.nombre_completo)}" (${u.identificador_acceso})?\n\nSi solo quieres impedirle entrar sin borrar su historial, usa el botón de Desactivar.`,
  )
  if (!confirmado) return

  mensajeEdicionError.value = ''
  mensajeEdicionExito.value = ''
  eliminandoUsuarioId.value = u.id
  try {
    await clienteApi.eliminarUsuario(u.id)
    if (!idsEliminados.value.includes(u.id)) {
      idsEliminados.value.push(u.id)
    }
    if (usuarioEditando.value?.id === u.id) {
      usuarioEditando.value = null
    }
    emitir('usuarioEliminado', u.id)
    mensajeEdicionExito.value = `Usuario "${limpiarNombre(u.nombre_completo)}" eliminado correctamente.`
  } catch (e) {
    mensajeEdicionError.value =
      e instanceof Error ? e.message : 'No fue posible eliminar el usuario.'
  } finally {
    eliminandoUsuarioId.value = null
  }
}

function alternarVerClave(usuarioId: number): void {
  clavesVisibles.value[usuarioId] = !clavesVisibles.value[usuarioId]
}

function abrirEditorUsuario(u: UsuarioAutenticado): void {
  usuarioEditando.value = u
  editNombre.value = u.nombre_completo || ''
  editIdentificador.value = u.identificador_acceso || ''
  editClave.value = u.clave_acceso || ''
  editRol.value = u.rol
  editActivo.value = Boolean(u.activo)
  editPermisos.value = Array.isArray(u.permisos) ? [...u.permisos] : []
  mensajeEdicionError.value = ''
}

function cerrarEditorUsuario(): void {
  usuarioEditando.value = null
  mensajeEdicionError.value = ''
}

function alternarPermisoEdicion(codigo: string): void {
  const idx = editPermisos.value.indexOf(codigo)
  if (idx >= 0) editPermisos.value.splice(idx, 1)
  else editPermisos.value.push(codigo)
}

async function guardarEdicionUsuario(): Promise<void> {
  if (!usuarioEditando.value || guardandoEdicion.value) return
  mensajeEdicionError.value = ''
  mensajeEdicionExito.value = ''

  if (editNombre.value.trim().length < 2 || editIdentificador.value.trim().length < 2) {
    mensajeEdicionError.value = 'Nombre y usuario/cédula deben tener al menos 2 caracteres.'
    return
  }

  guardandoEdicion.value = true
  try {
    const actualizado = await clienteApi.editarUsuarioCompleto(usuarioEditando.value.id, {
      nombre_completo: editNombre.value.trim(),
      identificador_acceso: editIdentificador.value.trim(),
      clave_acceso: editClave.value.trim() || undefined,
      rol: editRol.value,
      activo: editActivo.value,
      permisos: [...editPermisos.value],
    })
    // Actualizar en vivo el objeto de la lista
    Object.assign(usuarioEditando.value, actualizado)
    mensajeEdicionExito.value = `Usuario "${actualizado.nombre_completo}" actualizado correctamente.`
    usuarioEditando.value = null
  } catch (e) {
    mensajeEdicionError.value =
      e instanceof Error ? e.message : 'No fue posible guardar los cambios del usuario.'
  } finally {
    guardandoEdicion.value = false
  }
}

const usuariosVisibles = computed(() =>
  propiedades.usuarios.filter((u) => !idsEliminados.value.includes(u.id)),
)

const usuariosFiltrados = computed(() => {
  const q = busquedaUsuario.value.trim().toLowerCase()
  return usuariosVisibles.value.filter((u) => {
    if (filtroRolUsuario.value !== 'todos' && u.rol !== filtroRolUsuario.value) {
      return false
    }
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
async function cargarAreasDisponibles(): Promise<void> {
  try {
    listaAreasDisponibles.value = await clienteApi.listarAreas()
  } catch {
    // Manejo silencioso
  }
}

function ajustarPermisosPorRol(rol: RolUsuario): void {
  if (rol === 'aprendiz') {
    permisosSeleccionados.value = ['realizar_quices_diarios', 'ver_areas_reforzar', 'realizar_evaluacion_final', 'proctoring_camara_obligatorio']
  } else if (rol === 'colaborador') {
    permisosSeleccionados.value = ['capacitacion_aprobada', 'realizar_quices_diarios', 'ver_areas_reforzar', 'realizar_evaluacion_final']
  } else if (rol === 'formador') {
    permisosSeleccionados.value = ['gestionar_plan_formacion', 'registrar_observaciones_diarias', 'cerrar_ciclo_informe_espana', 'crear_usuarios_todos', 'asignar_permisos']
  } else if (rol === 'coordinador') {
    permisosSeleccionados.value = ['crear_demanda_personal']
  } else {
    permisosSeleccionados.value = ['ver_metricas_globales', 'crear_usuarios_todos', 'asignar_permisos']
  }
}

function alternarAreaNuevoCoordinador(nombreArea: string): void {
  const idx = areasSeleccionadasNuevoCoordinador.value.indexOf(nombreArea)
  if (idx >= 0) {
    areasSeleccionadasNuevoCoordinador.value.splice(idx, 1)
  } else {
    areasSeleccionadasNuevoCoordinador.value.push(nombreArea)
  }
}

async function crearAreaDesdeGestor(asignarACoordinadorExistente?: UsuarioAutenticado | null): Promise<void> {
  const limpio = nombreNuevaArea.value.trim()
  if (limpio.length < 2 || guardandoArea.value) return
  guardandoArea.value = true
  try {
    const creada = await clienteApi.crearAreaCapacitacion({
      nombre_area: limpio,
      creado_por: propiedades.rolCreador,
    })
    await cargarAreasDisponibles()
    nombreNuevaArea.value = ''

    if (asignarACoordinadorExistente) {
      await alternarAreaCoordinadorExistente(asignarACoordinadorExistente, creada.nombre_area)
    } else if (!areasSeleccionadasNuevoCoordinador.value.includes(creada.nombre_area)) {
      areasSeleccionadasNuevoCoordinador.value.push(creada.nombre_area)
    }
  } finally {
    guardandoArea.value = false
  }
}

function iniciarEdicionArea(area: AreaCapacitacion): void {
  areaEditandoId.value = area.id
  nombreAreaEditando.value = area.nombre_area
}

async function guardarEdicionArea(area: AreaCapacitacion): Promise<void> {
  const nuevo = nombreAreaEditando.value.trim()
  if (!nuevo || nuevo.length < 2 || guardandoArea.value) {
    areaEditandoId.value = null
    return
  }
  const anterior = area.nombre_area
  guardandoArea.value = true
  try {
    const actualizada = await clienteApi.editarAreaCapacitacion(area.id, nuevo)
    // Actualizamos referencias locales en formulario y tarjetas de usuarios
    areasSeleccionadasNuevoCoordinador.value = areasSeleccionadasNuevoCoordinador.value.map((a) =>
      a.toLowerCase() === anterior.toLowerCase() ? actualizada.nombre_area : a,
    )
    for (const u of propiedades.usuarios) {
      if (Array.isArray(u.areas_asignadas)) {
        u.areas_asignadas = u.areas_asignadas.map((a) =>
          a.toLowerCase() === anterior.toLowerCase() ? actualizada.nombre_area : a,
        )
      }
    }
    await cargarAreasDisponibles()
  } finally {
    areaEditandoId.value = null
    guardandoArea.value = false
  }
}

async function alternarAreaCoordinadorExistente(u: UsuarioAutenticado, nombreArea: string): Promise<void> {
  const actuales = Array.isArray(u.areas_asignadas) ? [...u.areas_asignadas] : []
  const idx = actuales.findIndex((a) => a.toLowerCase() === nombreArea.toLowerCase())
  if (idx >= 0) {
    actuales.splice(idx, 1)
  } else {
    actuales.push(nombreArea)
  }
  await clienteApi.actualizarPermisosUsuario(u.id, {
    areas_asignadas: actuales,
  })
  u.areas_asignadas = actuales
}

function limpiarNombre(nombre: string): string {
  return (nombre || '').replace(/\s*\([^)]*\)\s*$/, '').trim()
}

function obtenerIniciales(nombre: string): string {
  const limpio = limpiarNombre(nombre)
  const palabras = limpio.split(/\s+/).filter((p) => /[a-zA-ZÁÉÍÓÚáéíóúÑñ]/.test(p))
  if (palabras.length >= 2) {
    const l1 = palabras[0].replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '')[0] || ''
    const l2 = palabras[1].replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '')[0] || ''
    return (l1 + l2).toUpperCase()
  }
  return limpio.replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '').slice(0, 2).toUpperCase() || 'US'
}

async function alternarQuizDiarioUsuario(u: UsuarioAutenticado): Promise<void> {
  const nuevoValor = !Boolean(u.tomar_en_cuenta_quiz_diario)
  await clienteApi.actualizarPermisosUsuario(u.id, {
    tomar_en_cuenta_quiz_diario: nuevoValor,
  })
  u.tomar_en_cuenta_quiz_diario = nuevoValor
}

function enviarFormulario(): void {
  emitir('crearUsuario', {
    identificador_acceso: nuevoIdentificador.value.trim(),
    nombre_completo: nuevoNombre.value.trim(),
    clave_acceso: nuevaClave.value,
    rol: nuevoRol.value,
    rol_creador: propiedades.rolCreador,
    permisos: permisosSeleccionados.value,
    areas_asignadas: nuevoRol.value === 'coordinador' ? areasSeleccionadasNuevoCoordinador.value : [],
    tomar_en_cuenta_quiz_diario: nuevoRol.value === 'aprendiz' ? nuevoTomarQuizDiario.value : false,
  })
  nuevoIdentificador.value = ''
  nuevoNombre.value = ''
  nuevaClave.value = '123'
  nuevoTomarQuizDiario.value = true
  areasSeleccionadasNuevoCoordinador.value = []
}

onMounted(() => cargarAreasDisponibles())
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el creador de cuentas con permisos y el directorio de usuarios con diseño circular limpio y sin textos repetidos. -->
<template>
  <div class="grid gap-7 xl:grid-cols-12">
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
      <div class="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-lg font-black text-white shadow-sm ring-4 ring-indigo-100">
          +
        </div>
        <h3 class="text-base font-black text-slate-900">Registrar Personal</h3>
      </div>

      <form @submit.prevent="enviarFormulario" class="mt-5 space-y-3.5">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Rol</label>
          <select v-model="nuevoRol" @change="ajustarPermisosPorRol(nuevoRol)" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900">
            <option value="aprendiz">Practicante / Aprendiz</option>
            <option value="colaborador">Colaborador (Capacitado)</option>
            <option value="formador">Formador</option>
            <option value="coordinador">Coordinador</option>
            <option value="supervisor">Supervisor</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Correo o Usuario</label>
          <input v-model="nuevoIdentificador" type="text" required placeholder="Usuario o correo..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Nombre</label>
          <input v-model="nuevoNombre" type="text" required placeholder="Nombre completo..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Contraseña</label>
          <input v-model="nuevaClave" type="text" required placeholder="Contraseña..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />
        </div>

        <!-- Opción para Coordinadores (Exclusivo Formador y Supervisor): Asignar, Crear o Editar Áreas -->
        <div v-if="nuevoRol === 'coordinador'" class="space-y-3 rounded-[1.75rem] border border-amber-200 bg-amber-50/50 p-4 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-black text-amber-950">Áreas del Coordinador ({{ areasSeleccionadasNuevoCoordinador.length }})</span>
          </div>

          <!-- Crear nueva área al instante -->
          <div class="flex items-center gap-2">
            <input
              v-model="nombreNuevaArea"
              type="text"
              placeholder="Crear nueva área..."
              @keydown.enter.prevent="crearAreaDesdeGestor(null)"
              class="flex-1 rounded-full border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800"
            />
            <button
              type="button"
              @click="crearAreaDesdeGestor(null)"
              title="Crear área y asignarla"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500 font-black text-white shadow-sm hover:bg-amber-600"
            >
              +
            </button>
          </div>

          <!-- Lista de áreas con selección y botón lápiz para editar nombre -->
          <div class="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-1">
            <div
              v-for="area in listaAreasDisponibles"
              :key="area.id"
              class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition"
              :class="
                areasSeleccionadasNuevoCoordinador.includes(area.nombre_area)
                  ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700'
              "
            >
              <template v-if="areaEditandoId === area.id">
                <input
                  v-model="nombreAreaEditando"
                  type="text"
                  @keydown.enter.prevent="guardarEdicionArea(area)"
                  class="w-28 rounded-full border border-indigo-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-900"
                />
                <button
                  type="button"
                  @click="guardarEdicionArea(area)"
                  title="Guardar nombre"
                  class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white"
                >
                  ✓
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  @click="alternarAreaNuevoCoordinador(area.nombre_area)"
                  class="text-left"
                >
                  {{ area.nombre_area }}
                </button>
                <button
                  type="button"
                  @click.stop="iniciarEdicionArea(area)"
                  title="Editar nombre de esta área"
                  class="ml-1 flex h-4 w-4 items-center justify-center rounded-full opacity-70 hover:opacity-100"
                >
                  <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- Opción para practicantes: Tomar en cuenta Quiz Diario o dejarlo solo provisional -->
        <div v-if="nuevoRol === 'aprendiz'" class="flex items-center justify-between rounded-full border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-xs">
          <span class="font-bold text-[#26287A]">Tomar en cuenta Quiz Diario</span>
          <button
            type="button"
            @click="nuevoTomarQuizDiario = !nuevoTomarQuizDiario"
            :title="nuevoTomarQuizDiario ? 'Quiz Diario suma en nota y Dashboard' : 'Quiz Diario provisional (Solo importa Evaluación Final)'"
            class="flex h-7 w-12 items-center rounded-full p-1 transition"
            :class="nuevoTomarQuizDiario ? 'justify-end bg-emerald-500' : 'justify-start bg-slate-300'"
          >
            <span class="h-5 w-5 rounded-full bg-white shadow"></span>
          </button>
        </div>

        <div class="rounded-[1.75rem] border border-slate-200 bg-slate-50/90 p-3.5">
          <p class="mb-2 text-xs font-black text-[#26287A]">
            Permisos ({{ permisosSeleccionados.length }})
          </p>
          <div class="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-xs">
            <label
              v-for="p in catalogoPermisos"
              :key="p.codigo"
              class="flex cursor-pointer items-center gap-2.5 rounded-full bg-white px-3.5 py-1.5 font-semibold text-slate-700 shadow-sm transition hover:bg-indigo-50/50"
            >
              <input v-model="permisosSeleccionados" type="checkbox" :value="p.codigo" class="h-4 w-4 rounded-full text-[#26287A]" />
              <span>{{ p.etiqueta }}</span>
            </label>
          </div>
        </div>

        <button type="submit" class="w-full rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1e2270]">
          + Crear Usuario
        </button>
      </form>
    </section>

    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white/95 p-6 shadow-md sm:p-7 xl:col-span-8">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-black text-[#26287A] ring-4 ring-indigo-100">
            {{ usuariosFiltrados.length }}
          </div>
          <h3 class="text-base font-black text-slate-900">Personal Registrado</h3>
        </div>

        <!-- Buscador rápido con icono SVG -->
        <div class="relative min-w-[200px]">
          <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            v-model="busquedaUsuario"
            type="search"
            placeholder="Buscar personal..."
            class="w-full rounded-full border border-slate-300 bg-slate-50 py-1.5 pr-4 pl-9 text-xs font-semibold text-slate-800"
          />
        </div>
      </div>

      <!-- Barra de Filtro por Tipo de Usuario (Rol) con Iconos SVG Profesionales -->
      <div class="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="filtroRolUsuario = 'todos'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'todos'
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Todos ({{ contarPorRol('todos') }})</span>
        </button>

        <button
          type="button"
          @click="filtroRolUsuario = 'aprendiz'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'aprendiz'
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          <span>Practicantes ({{ contarPorRol('aprendiz') }})</span>
        </button>

        <button
          type="button"
          @click="filtroRolUsuario = 'colaborador'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'colaborador'
              ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg>
          <span>Colaboradores ({{ contarPorRol('colaborador') }})</span>
        </button>

        <button
          type="button"
          @click="filtroRolUsuario = 'coordinador'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'coordinador'
              ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          <span>Coordinadores ({{ contarPorRol('coordinador') }})</span>
        </button>

        <button
          type="button"
          @click="filtroRolUsuario = 'formador'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'formador'
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M9 7h6M9 11h4"/></svg>
          <span>Formadores ({{ contarPorRol('formador') }})</span>
        </button>

        <button
          type="button"
          @click="filtroRolUsuario = 'supervisor'"
          class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition"
          :class="
            filtroRolUsuario === 'supervisor'
              ? 'border-purple-600 bg-purple-600 text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
          "
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>Supervisores ({{ contarPorRol('supervisor') }})</span>
        </button>
      </div>

      <p
        v-if="mensajeEdicionExito"
        class="mt-3 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-900"
      >
        ✓ {{ mensajeEdicionExito }}
      </p>

      <div class="mt-5 grid max-h-[580px] gap-4 overflow-y-auto pr-1 sm:grid-cols-2 2xl:grid-cols-3">
        <div
          v-for="u in usuariosFiltrados"
          :key="u.id"
          class="flex flex-col justify-between rounded-[1.85rem] border p-4 text-xs shadow-sm transition hover:bg-white hover:shadow-md"
          :class="u.activo ? 'border-slate-200/90 bg-slate-50/60' : 'border-rose-200/80 bg-rose-50/30 opacity-75'"
        >
          <div class="flex items-center justify-between gap-2.5">
            <div class="flex min-w-0 items-center gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-black text-[#26287A]">
                {{ obtenerIniciales(u.nombre_completo) }}
              </div>
              <div class="min-w-0">
                <p class="truncate text-sm font-black text-slate-900">{{ limpiarNombre(u.nombre_completo) }}</p>
                <p class="truncate text-[11px] font-medium text-slate-500">{{ u.identificador_acceso }}</p>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1.5">
              <!-- Botón Editar Usuario Completo (Nombre, Usuario/Cédula, Contraseña, Rol y Permisos) -->
              <button
                type="button"
                @click="abrirEditorUsuario(u)"
                title="Editar nombre, usuario, contraseña, rol y permisos"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] transition hover:bg-[#26287A] hover:text-white"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </button>

              <!-- Botón por Icono para Coordinador: Asignar, Crear o Editar Áreas -->
              <button
                v-if="u.rol === 'coordinador'"
                type="button"
                @click="coordinadorEditandoAreas = coordinadorEditandoAreas?.id === u.id ? null : u"
                title="Asignar, crear o editar áreas de este Coordinador"
                class="flex h-8 w-8 items-center justify-center rounded-full border transition"
                :class="
                  coordinadorEditandoAreas?.id === u.id
                    ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                "
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
              </button>

              <!-- Interruptor por icono para Aprendiz: Tomar en cuenta Quiz Diario o no -->
              <button
                v-if="u.rol === 'aprendiz'"
                type="button"
                @click="alternarQuizDiarioUsuario(u)"
                :title="
                  u.tomar_en_cuenta_quiz_diario
                    ? 'Quiz Diario TOMADO EN CUENTA (Haz clic para dejarlo provisional)'
                    : 'Quiz Diario PROVISIONAL — Solo importa Evaluación Final (Haz clic para activar refuerzo con Quiz Diario)'
                "
                class="flex h-8 items-center gap-1 rounded-full border px-2.5 text-[10px] font-black transition"
                :class="
                  u.tomar_en_cuenta_quiz_diario
                    ? 'border-emerald-400 bg-emerald-500 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-indigo-300 hover:text-[#26287A]'
                "
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span>{{ u.tomar_en_cuenta_quiz_diario ? 'Diario: Sí' : 'Diario: No' }}</span>
              </button>

              <!-- Botón por Icono Activo / Desactivado -->
              <button
                type="button"
                @click="emitir('alternarEstado', u)"
                :title="u.activo ? 'Usuario Activo (Clic para desactivar)' : 'Usuario Desactivado (Clic para activar)'"
                class="flex h-8 w-8 items-center justify-center rounded-full border text-xs font-black transition"
                :class="u.activo ? 'border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200'"
              >
                <svg v-if="u.activo" class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                <svg v-else class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><line x1="4.9" y1="4.9" x2="19.1" y2="19.1"/></svg>
              </button>

              <!-- Botón Eliminar Usuario -->
              <button
                type="button"
                :disabled="eliminandoUsuarioId === u.id"
                @click="eliminarUsuario(u)"
                title="Eliminar usuario permanentemente"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Credencial / Contraseña visible para Formador y Supervisor -->
          <div class="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-[11px]">
            <div class="min-w-0 truncate">
              <span class="font-bold text-slate-400">Clave: </span>
              <span class="font-mono font-extrabold text-slate-800">
                {{ clavesVisibles[u.id] ? (u.clave_acceso || '—') : '••••••' }}
              </span>
            </div>
            <button
              type="button"
              @click="alternarVerClave(u.id)"
              :title="clavesVisibles[u.id] ? 'Ocultar contraseña' : 'Ver contraseña'"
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
              <span class="rounded-full bg-[#26287A]/10 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
                {{ u.rol }}
              </span>
              <span v-if="!u.activo" class="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black uppercase text-rose-700">
                Desactivado
              </span>
            </div>
            <span v-if="u.areas_asignadas?.length" class="truncate text-[11px] font-bold text-amber-800">
              {{ u.areas_asignadas.join(', ') }}
            </span>
            <span v-else-if="u.rol === 'coordinador'" class="text-[11px] font-semibold text-slate-400">
              Sin área asignada
            </span>
          </div>

          <!-- Panel Desplegable en la tarjeta del Coordinador para Agregar, Quitar, Crear o Editar Áreas -->
          <div
            v-if="u.rol === 'coordinador' && coordinadorEditandoAreas?.id === u.id"
            class="mt-3 space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-3 text-xs"
          >
            <div class="flex items-center gap-1.5">
              <input
                v-model="nombreNuevaArea"
                type="text"
                placeholder="Nueva área para este coordinador..."
                @keydown.enter.prevent="crearAreaDesdeGestor(u)"
                class="flex-1 rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-800"
              />
              <button
                type="button"
                @click="crearAreaDesdeGestor(u)"
                title="Crear y asignar área"
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 font-black text-white hover:bg-amber-600"
              >
                +
              </button>
            </div>

            <div class="flex flex-wrap gap-1.5">
              <div
                v-for="area in listaAreasDisponibles"
                :key="area.id"
                class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition"
                :class="
                  (u.areas_asignadas || []).some((a) => a.toLowerCase() === area.nombre_area.toLowerCase())
                    ? 'border-[#26287A] bg-[#26287A] text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                "
              >
                <template v-if="areaEditandoId === area.id">
                  <input
                    v-model="nombreAreaEditando"
                    type="text"
                    @keydown.enter.prevent="guardarEdicionArea(area)"
                    class="w-24 rounded-full border border-indigo-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    @click="guardarEdicionArea(area)"
                    title="Guardar nombre"
                    class="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white"
                  >
                    ✓
                  </button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    @click="alternarAreaCoordinadorExistente(u, area.nombre_area)"
                    :title="
                      (u.areas_asignadas || []).some((a) => a.toLowerCase() === area.nombre_area.toLowerCase())
                        ? 'Clic para quitar área'
                        : 'Clic para asignar área'
                    "
                  >
                    {{ area.nombre_area }}
                  </button>
                  <button
                    type="button"
                    @click.stop="iniciarEdicionArea(area)"
                    title="Editar nombre del área"
                    class="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full opacity-75 hover:opacity-100"
                  >
                    <svg class="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- MODAL DE EDICIÓN COMPLETA DE USUARIO (FORMADOR / SUPERVISOR) -->
    <div
      v-if="usuarioEditando"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      @click.self="cerrarEditorUsuario"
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
            @click="cerrarEditorUsuario"
            class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white hover:bg-white/25"
          >
            ✕
          </button>
        </div>

        <form @submit.prevent="guardarEdicionUsuario" class="max-h-[78vh] space-y-3.5 overflow-y-auto p-6 text-xs">
          <div>
            <label class="mb-1 block font-bold text-slate-600">Nombre Completo</label>
            <input
              v-model="editNombre"
              type="text"
              required
              class="w-full rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900"
            />
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1 block font-bold text-slate-600">Correo / Usuario / Cédula</label>
              <input
                v-model="editIdentificador"
                type="text"
                required
                class="w-full rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900"
              />
            </div>

            <div>
              <label class="mb-1 block font-bold text-slate-600">Contraseña (visible)</label>
              <input
                v-model="editClave"
                type="text"
                required
                class="w-full rounded-full border border-indigo-300 bg-indigo-50/40 px-4 py-2 font-mono text-sm font-bold text-slate-900"
              />
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1 block font-bold text-slate-600">Rol</label>
              <select
                v-model="editRol"
                class="w-full rounded-full border border-slate-300 px-4 py-2 text-sm font-bold text-slate-900"
              >
                <option value="aprendiz">Practicante / Aprendiz</option>
                <option value="colaborador">Colaborador (Capacitado)</option>
                <option value="formador">Formador</option>
                <option value="coordinador">Coordinador</option>
                <option value="supervisor">Supervisor / Velador</option>
              </select>
            </div>

            <div>
              <label class="mb-1 block font-bold text-slate-600">Estado de la Cuenta</label>
              <select
                v-model="editActivo"
                class="w-full rounded-full border border-slate-300 px-4 py-2 text-sm font-bold text-slate-900"
              >
                <option :value="true">Activa</option>
                <option :value="false">Suspendida</option>
              </select>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <p class="mb-2 text-[11px] font-black uppercase tracking-wider text-slate-600">
              Permisos asignados
            </p>
            <div class="grid gap-1.5 sm:grid-cols-2">
              <label
                v-for="perm in catalogoPermisos"
                :key="perm.codigo"
                class="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"
              >
                <input
                  type="checkbox"
                  :checked="editPermisos.includes(perm.codigo)"
                  @change="alternarPermisoEdicion(perm.codigo)"
                  class="rounded border-slate-300 text-[#26287A]"
                />
                <span>{{ perm.etiqueta }}</span>
              </label>
            </div>
          </div>

          <p v-if="mensajeEdicionError" class="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
            {{ mensajeEdicionError }}
          </p>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              v-if="usuarioEditando"
              type="button"
              :disabled="eliminandoUsuarioId === usuarioEditando.id"
              @click="eliminarUsuario(usuarioEditando)"
              class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-black text-rose-700 hover:bg-rose-600 hover:text-white disabled:opacity-50"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
              <span>{{ eliminandoUsuarioId === usuarioEditando.id ? 'Eliminando...' : 'Eliminar usuario' }}</span>
            </button>
            <div class="flex items-center gap-2">
              <button
                type="button"
                @click="cerrarEditorUsuario"
                class="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                :disabled="guardandoEdicion"
                class="rounded-full bg-[#26287A] px-6 py-2 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
              >
                {{ guardandoEdicion ? 'Guardando...' : 'Guardar Cambios' }}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
