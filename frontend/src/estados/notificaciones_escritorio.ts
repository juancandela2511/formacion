// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/estados/notificaciones_escritorio.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable Vue que encapsula toda la lógica del panel de notificaciones de
//   escritorio y modo App PC: polling de pendientes, notificaciones nativas de
//   Windows (Service Worker + Notification API), confirmación de lectura e
//   inicio de sesión rápido en modo ventana compacta.
//
// ¿Con qué otros archivos se conecta?
//   - Importa estados y cliente desde: `./sesion_usuario.ts`,
//     `./instalador_app_pc.ts` y `../servicios/cliente_api.ts`.
//   - Consumido por: `../componentes/PanelNotificacionesEscritorio.vue`.
// ==============================================================================

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { obtenerEstilosCategoriaNotificacion } from '../componentes/notificaciones/utilidades_notificaciones'
import { clienteApi } from '../servicios/cliente_api'
import type { ItemVisualizacionPublicacion } from '../tipos/modelos'
import { usarInstaladorAppPc } from './instalador_app_pc'
import { usarSesionUsuario } from './sesion_usuario'

/**
 * Controla la cola de notificaciones pendientes, permisos de Windows y flujo
 * de confirmación obligatoria tanto en la web como en el modo App PC.
 */
export function usarNotificacionesEscritorio() {
  const { usuarioActual, estaAutenticado, guardarSesionUsuario, cerrarSesionUsuario } =
    usarSesionUsuario()
  const { esModoAppPc } = usarInstaladorAppPc()

  const colaPendientes = ref<ItemVisualizacionPublicacion[]>([])
  const confirmando = ref(false)
  const errorConfirmacion = ref('')
  const permisoNotifWindows = ref<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied',
  )
  const clavesNotificadasSistema = new Set<string>()
  const identificadorPc = ref('')
  const clavePc = ref('')
  const cargandoLoginPc = ref(false)
  const errorLoginPc = ref('')
  let timerPolling: ReturnType<typeof setInterval> | null = null

  const notificacionActual = computed<ItemVisualizacionPublicacion | null>(
    () => colaPendientes.value[0] || null,
  )

  /** Solicita permiso nativo de notificaciones emergentes del sistema operativo. */
  async function solicitarPermisoNotifWindows(): Promise<void> {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    try {
      permisoNotifWindows.value = await Notification.requestPermission()
    } catch {
      /* silencioso */
    }
  }

  /** Lanza una notificación nativa de Windows vía Service Worker o Notification API. */
  async function dispararNotificacionNativaWindows(
    item: ItemVisualizacionPublicacion,
  ): Promise<void> {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    permisoNotifWindows.value = Notification.permission
    if (Notification.permission !== 'granted') return
    if (clavesNotificadasSistema.has(item.clave)) return
    clavesNotificadasSistema.add(item.clave)

    const meta = obtenerEstilosCategoriaNotificacion(item.categoria_notificacion)
    const titulo = `[${meta.etiquetaLarga}] ${item.titulo}`
    const cuerpo = item.texto || 'Pulsa Confirmar Leído para registrar tu lectura.'
    const u = usuarioActual.value

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg?.showNotification) {
          const base = clienteApi
            .obtenerUrlDescargaAppPc()
            .replace('/api/coordinador/descargar-app-pc', '')
          await reg.showNotification(titulo, {
            body: cuerpo,
            tag: item.clave,
            requireInteraction: true,
            actions: [{ action: 'confirmar', title: 'Confirmar Leído' }],
            data: u
              ? {
                  clave: item.clave,
                  urlConfirmar: `${base}/api/coordinador/notificaciones/${encodeURIComponent(item.clave)}/confirmar-lectura`,
                  payload: {
                    usuario_id: u.id,
                    identificador_acceso: u.identificador_acceso,
                    nombre_completo: u.nombre_completo,
                    rol: u.rol,
                    origen_confirmacion: esModoAppPc.value ? 'app_pc' : 'web',
                  },
                }
              : {},
          } as NotificationOptions)
          return
        }
      } catch {
        // Fallback directo a Notification API si el Service Worker rechaza opciones
      }
    }

    try {
      const n = new Notification(titulo, { body: cuerpo, tag: item.clave, requireInteraction: true })
      n.onclick = () => {
        window.focus()
        n.close()
      }
    } catch {
      clavesNotificadasSistema.delete(item.clave)
    }
  }

  /** Consulta al backend las notificaciones pendientes de confirmación del usuario. */
  async function consultarNotificacionesPendientes(): Promise<void> {
    if (!usuarioActual.value) {
      colaPendientes.value = []
      return
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      permisoNotifWindows.value = Notification.permission
    }
    try {
      const res = await clienteApi.listarNotificacionesPendientesUsuario(
        usuarioActual.value.id,
        usuarioActual.value.identificador_acceso,
      )
      const lista = Array.isArray(res.notificaciones) ? res.notificaciones : []
      colaPendientes.value = lista
      if (lista.length > 0) {
        const sinFoco = typeof document !== 'undefined' && (document.hidden || !document.hasFocus())
        if (sinFoco || esModoAppPc.value) {
          for (const item of lista) {
            if (!clavesNotificadasSistema.has(item.clave)) {
              await dispararNotificacionNativaWindows(item)
            }
          }
        }
        if (esModoAppPc.value) {
          try {
            window.resizeTo(445, 455)
            window.moveTo(Math.max(12, (window.screen?.availWidth || 1280) - 460), 16)
            window.focus()
          } catch {
            /* silencioso */
          }
        }
      }
    } catch {
      /* silencioso */
    }
  }

  /** Registra la confirmación de lectura de la notificación activa en el servidor. */
  async function confirmarLeidoActual(): Promise<void> {
    if (!notificacionActual.value || !usuarioActual.value) return
    confirmando.value = true
    errorConfirmacion.value = ''
    try {
      await clienteApi.confirmarLecturaNotificacion(notificacionActual.value.clave, {
        usuario_id: usuarioActual.value.id,
        identificador_acceso: usuarioActual.value.identificador_acceso,
        nombre_completo: usuarioActual.value.nombre_completo,
        rol: usuarioActual.value.rol,
        origen_confirmacion: esModoAppPc.value ? 'app_pc' : 'web',
      })
      colaPendientes.value = colaPendientes.value.slice(1)
    } catch (e) {
      errorConfirmacion.value =
        e instanceof Error ? e.message : 'No se pudo registrar la confirmación.'
    } finally {
      confirmando.value = false
    }
  }

  /** Autentica al usuario directamente desde la vista compacta de App PC. */
  async function iniciarSesionModoAppPc(): Promise<void> {
    errorLoginPc.value = ''
    cargandoLoginPc.value = true
    try {
      const res = await clienteApi.iniciarSesion(identificadorPc.value.trim(), clavePc.value)
      guardarSesionUsuario(res.usuario, res.token || res.token_simulado)
      identificadorPc.value = ''
      clavePc.value = ''
      await solicitarPermisoNotifWindows()
      await consultarNotificacionesPendientes()
    } catch (e) {
      errorLoginPc.value = e instanceof Error ? e.message : 'Credenciales inválidas.'
    } finally {
      cargandoLoginPc.value = false
    }
  }

  /** Inicia el ciclo periódico de sondeo de notificaciones pendientes. */
  function arrancarPolling(): void {
    if (timerPolling) clearInterval(timerPolling)
    consultarNotificacionesPendientes()
    timerPolling = setInterval(consultarNotificacionesPendientes, esModoAppPc.value ? 5000 : 8000)
  }

  watch(estaAutenticado, (logueado) => {
    if (logueado) arrancarPolling()
    else {
      colaPendientes.value = []
      if (timerPolling) clearInterval(timerPolling)
    }
  })

  const manejarMensajeSw = (ev: MessageEvent) => {
    if (ev.data?.tipo === 'notificacion_confirmada_sw') consultarNotificacionesPendientes()
  }

  onMounted(() => {
    if (estaAutenticado.value) arrancarPolling()
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', manejarMensajeSw)
    }
  })
  onBeforeUnmount(() => {
    if (timerPolling) clearInterval(timerPolling)
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', manejarMensajeSw)
    }
  })

  return {
    usuarioActual,
    estaAutenticado,
    esModoAppPc,
    cerrarSesionUsuario,
    colaPendientes,
    notificacionActual,
    confirmando,
    errorConfirmacion,
    permisoNotifWindows,
    identificadorPc,
    clavePc,
    cargandoLoginPc,
    errorLoginPc,
    solicitarPermisoNotifWindows,
    confirmarLeidoActual,
    iniciarSesionModoAppPc,
  }
}
