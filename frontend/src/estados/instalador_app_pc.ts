// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/estados/instalador_app_pc.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la instalación nativa 100% segura (PWA de Chrome/Edge, cero alertas
//   de Windows Defender / Antivirus) de **Contigo Notificaciones PC**, además
//   de detectar si se abrió en modo App PC (`/?modo=app_pc`) y permitir abrirla
//   en ventana flotante compacta cuando el navegador ya la tiene instalada.
// ==============================================================================

import { ref } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const eventoInstalacionDiferido = ref<BeforeInstallPromptEvent | null>(null)
const appYaInstalada = ref(false)
const mostrarModalGuiaPc = ref(false)
const mensajeEstadoInstalacion = ref('')
let inicializado = false

function detectarModoAppPc(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  return params.get('modo') === 'app_pc'
}

const esModoAppPc = ref<boolean>(detectarModoAppPc())

export function inicializarInstaladorAppPc(): void {
  if (inicializado || typeof window === 'undefined') return
  inicializado = true

  // Detectar si corre como PWA instalada
  const esStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  if (esStandalone) {
    appYaInstalada.value = true
  }

  // Registrar Service Worker ultraligero
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault()
    eventoInstalacionDiferido.value = e as BeforeInstallPromptEvent
  })

  window.addEventListener('appinstalled', () => {
    appYaInstalada.value = true
    eventoInstalacionDiferido.value = null
    mensajeEstadoInstalacion.value =
      'App instalada en tu PC sin alertas de seguridad. Activa "Iniciar al iniciar sesión" en Chrome/Edge para que abra sola al encender el equipo.'
  })
}

async function solicitarInstalacionAppPc(): Promise<void> {
  mensajeEstadoInstalacion.value = ''

  // Solicitar permiso de notificaciones nativas de Windows desde el clic del usuario
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {})
  }

  if (eventoInstalacionDiferido.value) {
    try {
      await eventoInstalacionDiferido.value.prompt()
      const eleccion = await eventoInstalacionDiferido.value.userChoice
      if (eleccion.outcome === 'accepted') {
        eventoInstalacionDiferido.value = null
        mostrarModalGuiaPc.value = true
        mensajeEstadoInstalacion.value =
          '¡App instalada en Windows! Ahora puedes activar el arranque automático al encender el PC.'
        return
      }
    } catch {
      // Si falla el prompt, abrimos la guía rápida con botón directo
    }
  }

  mostrarModalGuiaPc.value = true
}

function abrirVentanaCompactaAppPc(): void {
  if (typeof window === 'undefined') return
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {})
  }
  const ancho = 430
  const alto = 500
  const izq = Math.max(20, (window.screen?.availWidth || 1280) - ancho - 20)
  const sup = 20
  window.open(
    '/?modo=app_pc',
    'ContigoNotificacionesPC',
    `width=${ancho},height=${alto},left=${izq},top=${sup},popup=yes,resizable=yes`,
  )
  mostrarModalGuiaPc.value = false
}

export function usarInstaladorAppPc() {
  inicializarInstaladorAppPc()
  return {
    esModoAppPc,
    appYaInstalada,
    tienePromptNativo: eventoInstalacionDiferido,
    mostrarModalGuiaPc,
    mensajeEstadoInstalacion,
    solicitarInstalacionAppPc,
    abrirVentanaCompactaAppPc,
  }
}
