// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/estados/sesion_usuario.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Administra el estado reactivo global en Vue 3 (`ref` y `computed`) del
//   usuario autenticado, su token JWT, su rol activo (`supervisor`,
//   `coordinador`, `formador`, `aprendiz`, `colaborador`) y la sección activa
//   del menú superior, sincronizando con `localStorage`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `UsuarioAutenticado` y `RolUsuario` desde: `../tipos/modelos.ts`.
//   - Sincroniza la limpieza/guardado de JWT con: `../servicios/api/http_base.ts`.
//   - Utilizado por: `Aplicacion.vue`, `BarraNavegacion.vue` y las vistas por rol.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref } from 'vue'
import { guardarTokenJwt, limpiarTokenJwt } from '../servicios/api/http_base'
import type { RolUsuario, UsuarioAutenticado } from '../tipos/modelos'

// [BLOQUE 2 - TIPOS Y ESTADOS REACTIVOS DE SESIÓN]:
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
  | 'configuracion_ia'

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

// [BLOQUE 3 - ACCIONES DE GESTIÓN DE SESIÓN Y PROTECCIÓN DE EXAMEN]:
function guardarSesionUsuario(
  usuario: UsuarioAutenticado,
  tokenJwt?: string | null,
): void {
  usuarioActual.value = usuario
  seccionFormadorActiva.value = 'home'
  quizEnCurso.value = false
  localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(usuario))
  if (tokenJwt) {
    guardarTokenJwt(tokenJwt)
  }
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
  const esRolEvaluado =
    usuarioActual.value?.rol === 'aprendiz' ||
    usuarioActual.value?.rol === 'colaborador'

  if (
    quizEnCurso.value &&
    (nuevaSeccion === 'chat_ia' ||
      (nuevaSeccion === 'contenido_bloques' && esRolEvaluado))
  ) {
    return
  }
  seccionFormadorActiva.value = nuevaSeccion
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function establecerQuizEnCurso(activo: boolean): void {
  quizEnCurso.value = activo
  const esRolEvaluado =
    usuarioActual.value?.rol === 'aprendiz' ||
    usuarioActual.value?.rol === 'colaborador'

  if (
    activo &&
    (seccionFormadorActiva.value === 'chat_ia' ||
      (seccionFormadorActiva.value === 'contenido_bloques' && esRolEvaluado))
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
  limpiarTokenJwt()
}

const estaAutenticado = computed<boolean>(() => usuarioActual.value !== null)
const rolActivo = computed(() => usuarioActual.value?.rol ?? null)

// [BLOQUE 4 - EXPORTACIÓN DEL COMPOSABLE]:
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
