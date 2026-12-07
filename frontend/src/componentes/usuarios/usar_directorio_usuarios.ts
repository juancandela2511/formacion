// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/usuarios/usar_directorio_usuarios.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que administra filtros, búsqueda, gestión de áreas de
//   coordinadores, edición de perfil, eliminación y alternancia de Quiz Diario
//   en el directorio de personal.
//
// ¿Con qué otros archivos se conecta?
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Usa `limpiarNombreUsuario` desde: `./catalogo_permisos.ts`.
//   - Consumido por: `../GestorUsuariosPermisos.vue`.
// ==============================================================================

import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, RolUsuario, UsuarioAutenticado } from '../../tipos/modelos'
import { limpiarNombreUsuario } from './catalogo_permisos'

interface DatosEdicionUsuario {
  id: number
  nombre_completo: string
  identificador_acceso: string
  clave_acceso?: string
  rol: RolUsuario
  activo: boolean
  permisos: string[]
}

const FILTROS_ROL: Array<{ id: 'todos' | RolUsuario; etiqueta: string }> = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'aprendiz', etiqueta: 'Practicantes' },
  { id: 'colaborador', etiqueta: 'Colaboradores' },
  { id: 'coordinador', etiqueta: 'Coordinadores' },
  { id: 'formador', etiqueta: 'Formadores' },
  { id: 'supervisor', etiqueta: 'Supervisores' },
]

// Centraliza el estado reactivo y las operaciones API del directorio de usuarios.
export function usarDirectorioUsuarios(
  obtenerUsuarios: () => UsuarioAutenticado[],
  obtenerRolCreador: () => 'supervisor' | 'formador',
  onUsuarioEliminado: (usuarioId: number) => void,
) {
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

  const usuariosVisibles = computed(() =>
    obtenerUsuarios().filter((u) => !idsEliminados.value.includes(u.id)),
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

  // Cuenta cuántos usuarios visibles pertenecen a un rol específico (o total).
  function contarPorRol(rol: 'todos' | RolUsuario): number {
    if (rol === 'todos') return usuariosVisibles.value.length
    return usuariosVisibles.value.filter((u) => u.rol === rol).length
  }

  // Consulta las áreas de capacitación disponibles en el backend.
  async function cargarAreasDisponibles(): Promise<void> {
    try {
      listaAreasDisponibles.value = await clienteApi.listarAreas()
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No fue posible cargar áreas.'
    }
  }

  // Crea una nueva área rápida desde el formulario de alta de usuarios.
  async function crearAreaRapida(nombreArea: string): Promise<void> {
    guardandoArea.value = true
    mensajeError.value = ''
    try {
      await clienteApi.crearAreaCapacitacion({ nombre_area: nombreArea, creado_por: obtenerRolCreador() })
      await cargarAreasDisponibles()
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'Error al crear área.'
    } finally {
      guardandoArea.value = false
    }
  }

  // Agrega o retira un área asignada a un coordinador en el backend.
  async function alternarAreaUsuario(p: { usuario: UsuarioAutenticado; nombreArea: string }): Promise<void> {
    const actuales = Array.isArray(p.usuario.areas_asignadas) ? [...p.usuario.areas_asignadas] : []
    const idx = actuales.findIndex((a) => a.toLowerCase() === p.nombreArea.toLowerCase())
    if (idx >= 0) actuales.splice(idx, 1)
    else actuales.push(p.nombreArea)
    try {
      await clienteApi.actualizarPermisosUsuario(p.usuario.id, { areas_asignadas: actuales })
      p.usuario.areas_asignadas = actuales
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No se pudo actualizar el área.'
    }
  }

  // Crea un área nueva y la asigna inmediatamente al usuario seleccionado.
  async function crearAreaYAsignar(p: { usuario: UsuarioAutenticado; nombreArea: string }): Promise<void> {
    guardandoArea.value = true
    try {
      const creada = await clienteApi.crearAreaCapacitacion({
        nombre_area: p.nombreArea,
        creado_por: obtenerRolCreador(),
      })
      await cargarAreasDisponibles()
      await alternarAreaUsuario({ usuario: p.usuario, nombreArea: creada.nombre_area })
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No se pudo crear ni asignar el área.'
    } finally {
      guardandoArea.value = false
    }
  }

  // Renombra un área existente y actualiza las referencias locales en el listado.
  async function renombrarArea(p: { area: AreaCapacitacion; nuevoNombre: string }): Promise<void> {
    const anterior = p.area.nombre_area
    guardandoArea.value = true
    try {
      const actualizada = await clienteApi.editarAreaCapacitacion(p.area.id, p.nuevoNombre)
      for (const u of obtenerUsuarios()) {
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

  // Alterna si el Quiz Diario cuenta en la nota oficial de un practicante.
  async function alternarQuizDiarioUsuario(u: UsuarioAutenticado): Promise<void> {
    const nuevoValor = !Boolean(u.tomar_en_cuenta_quiz_diario)
    try {
      await clienteApi.actualizarPermisosUsuario(u.id, { tomar_en_cuenta_quiz_diario: nuevoValor })
      u.tomar_en_cuenta_quiz_diario = nuevoValor
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No se pudo cambiar modo de quiz.'
    }
  }

  // Persiste los cambios del modal de edición completa de usuario.
  async function guardarEdicionUsuario(datos: DatosEdicionUsuario): Promise<void> {
    guardandoEdicion.value = true
    mensajeError.value = ''
    mensajeExito.value = ''
    try {
      const { id, ...payload } = datos
      const actualizado = await clienteApi.editarUsuarioCompleto(id, payload)
      if (usuarioEditando.value) Object.assign(usuarioEditando.value, actualizado)
      mensajeExito.value = `Usuario "${actualizado.nombre_completo}" actualizado correctamente.`
      usuarioEditando.value = null
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No fue posible guardar cambios.'
    } finally {
      guardandoEdicion.value = false
    }
  }

  // Elimina un usuario del sistema y lo retira inmediatamente del directorio visible.
  async function eliminarUsuario(u: UsuarioAutenticado): Promise<void> {
    eliminandoUsuarioId.value = u.id
    mensajeError.value = ''
    mensajeExito.value = ''
    try {
      await clienteApi.eliminarUsuario(u.id)
      if (!idsEliminados.value.includes(u.id)) idsEliminados.value.push(u.id)
      if (usuarioEditando.value?.id === u.id) usuarioEditando.value = null
      onUsuarioEliminado(u.id)
      mensajeExito.value = `Usuario "${limpiarNombreUsuario(u.nombre_completo)}" eliminado.`
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No fue posible eliminar el usuario.'
    } finally {
      eliminandoUsuarioId.value = null
    }
  }

  onMounted(() => cargarAreasDisponibles())

  return {
    listaAreasDisponibles, guardandoArea, coordinadorEditandoAreas, filtroRolUsuario,
    busquedaUsuario, usuarioEditando, guardandoEdicion, eliminandoUsuarioId,
    mensajeExito, mensajeError, filtrosRol: FILTROS_ROL, usuariosVisibles, usuariosFiltrados,
    contarPorRol, crearAreaRapida, alternarAreaUsuario, crearAreaYAsignar,
    renombrarArea, alternarQuizDiarioUsuario, guardarEdicionUsuario, eliminarUsuario,
  }
}
