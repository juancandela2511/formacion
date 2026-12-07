// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/estados/instalador_app_pc.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Controla el modal de descarga de la aplicación local exclusiva de
//   notificaciones (`Contigo_Notificaciones_PC.hta`, v1.0), sin instalar la
//   plataforma web completa como PWA en el navegador.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `ModalInstalarAppPc.vue`, `VistaInicioSesion.vue`,
//     `ModuloVisualizacionPublicaciones.vue` y `Aplicacion.vue`.
// ==============================================================================

import { ref } from 'vue'

const mostrarModalGuiaPc = ref(false)
const mensajeEstadoInstalacion = ref('')
const esModoAppPc = ref<boolean>(detectarModoAppPc())

/** Detecta si la URL fue abierta explícitamente con `?modo=app_pc`. */
function detectarModoAppPc(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  return params.get('modo') === 'app_pc'
}

/** Inicializa el estado del instalador local (mantiene compatibilidad de arranque). */
export function inicializarInstaladorAppPc(): void {
  esModoAppPc.value = detectarModoAppPc()
}

/** Abre el modal dedicado para descargar únicamente el archivo local de notificaciones. */
function solicitarInstalacionAppPc(): void {
  mensajeEstadoInstalacion.value = ''
  mostrarModalGuiaPc.value = true
}

/** Expone el estado y acciones del instalador local de notificaciones PC. */
export function usarInstaladorAppPc() {
  inicializarInstaladorAppPc()
  return {
    esModoAppPc,
    mostrarModalGuiaPc,
    mensajeEstadoInstalacion,
    solicitarInstalacionAppPc,
  }
}
