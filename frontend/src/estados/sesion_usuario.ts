// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/estados/sesion_usuario.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Administra el estado reactivo global en Vue 3 (`ref` y `computed`) del
//   usuario autenticado, su rol activo (`supervisor`, `coordinador`, `formador`,
//   `aprendiz`) y la sección seleccionada del menú superior del **Formador**
//   (`home`, `registrar_personal`, `contenido_ia`, `quices_evaluaciones`,
//   `metricas_general`), sincronizando la sesión con `localStorage`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `UsuarioAutenticado` desde: `frontend/src/tipos/modelos.ts`.
//   - Es utilizado por: `Aplicacion.vue`, `BarraNavegacion.vue` y las 5 vistas.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, ref } from 'vue'`) trae el
// sistema de reactividad de la Composition API de Vue 3.
import { computed, ref } from 'vue'
import type { RolUsuario, UsuarioAutenticado } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí guardamos el usuario autenticado y la sección activa del menú del Formador.
export type SeccionMenuFormador =
  | 'home'
  | 'visualizacion_publicaciones'
  | 'registrar_personal'
  | 'contenido_ia'
  | 'contenido_bloques'
  | 'quices_evaluaciones'
  | 'metricas_general'
  | 'chat_ia'
  | 'panel_operativo'

const CLAVE_ALMACENAMIENTO = 'sesion_capacitacion_ia_vue'

function leerUsuarioGuardado(): UsuarioAutenticado | null {
  try {
    const texto = localStorage.getItem(CLAVE_ALMACENAMIENTO)
    return texto ? (JSON.parse(texto) as UsuarioAutenticado) : null
  } catch {
    return null
  }
}

const usuarioActual = ref<UsuarioAutenticado | null>(leerUsuarioGuardado())
const seccionFormadorActiva = ref<SeccionMenuFormador>('home')
const quizEnCurso = ref<boolean>(false)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí definimos las acciones para guardar sesión, cambiar de módulo en el
// menú desplegable superior (ocultando el Home cuando se entra a otro apartado),
// bloquear el Chat IA cuando un quiz está activo y cerrar sesión.
function guardarSesionUsuario(usuario: UsuarioAutenticado): void {
  usuarioActual.value = usuario
  seccionFormadorActiva.value = 'home'
  quizEnCurso.value = false
  localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(usuario))
}

function actualizarRolUsuarioActual(nuevoRol: RolUsuario): void {
  if (!usuarioActual.value) return
  const actualizado: UsuarioAutenticado = {
    ...usuarioActual.value,
    rol: nuevoRol,
  }
  usuarioActual.value = actualizado
  localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(actualizado))
}

function cambiarSeccionFormador(nuevaSeccion: SeccionMenuFormador): void {
  if (
    (nuevaSeccion === 'chat_ia' ||
      (nuevaSeccion === 'contenido_bloques' &&
        (usuarioActual.value?.rol === 'aprendiz' || usuarioActual.value?.rol === 'colaborador'))) &&
    quizEnCurso.value
  ) {
    return
  }
  seccionFormadorActiva.value = nuevaSeccion
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function establecerQuizEnCurso(activo: boolean): void {
  quizEnCurso.value = activo
  if (
    activo &&
    (seccionFormadorActiva.value === 'chat_ia' ||
      (seccionFormadorActiva.value === 'contenido_bloques' &&
        (usuarioActual.value?.rol === 'aprendiz' || usuarioActual.value?.rol === 'colaborador')))
  ) {
    seccionFormadorActiva.value =
      usuarioActual.value?.rol === 'formador'
        ? 'quices_evaluaciones'
        : 'panel_operativo'
  }
}

function cerrarSesionUsuario(): void {
  usuarioActual.value = null
  seccionFormadorActiva.value = 'home'
  quizEnCurso.value = false
  localStorage.removeItem(CLAVE_ALMACENAMIENTO)
}

const estaAutenticado = computed<boolean>(() => usuarioActual.value !== null)
const rolActivo = computed(() => usuarioActual.value?.rol ?? null)

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos el composable `usarSesionUsuario` para cualquier componente `.vue`.
export function usarSesionUsuario() {
  return {
    usuarioActual,
    estaAutenticado,
    rolActivo,
    seccionFormadorActiva,
    quizEnCurso,
    cambiarSeccionFormador,
    establecerQuizEnCurso,
    guardarSesionUsuario,
    actualizarRolUsuarioActual,
    cerrarSesionUsuario,
  }
}
