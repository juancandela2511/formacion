<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelNotificacionesEscritorio.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel fijo en esquina superior derecha para notificaciones en Modo App PC
  (`/?modo=app_pc`) e integrado en la plataforma web hasta que el usuario
  confirma lectura.

¿Con qué otros archivos se conecta?
  - Importa utilidades desde: `./notificaciones/utilidades_notificaciones.ts`.
  - Importa estados y cliente HTTP: `sesion_usuario.ts`, `instalador_app_pc.ts`,
    `cliente_api.ts`.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { ItemVisualizacionPublicacion } from '../tipos/modelos'
import { obtenerEstilosCategoriaNotificacion } from './notificaciones/utilidades_notificaciones'

const { usuarioActual, estaAutenticado, guardarSesionUsuario, cerrarSesionUsuario } = usarSesionUsuario()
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

const notificacionActual = computed<ItemVisualizacionPublicacion | null>(() => colaPendientes.value[0] || null)

async function solicitarPermisoNotifWindows(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  try {
    permisoNotifWindows.value = await Notification.requestPermission()
  } catch { /* silencioso */ }
}

async function dispararNotificacionNativaWindows(item: ItemVisualizacionPublicacion): Promise<void> {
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
        await reg.showNotification(titulo, {
          body: cuerpo,
          tag: item.clave,
          requireInteraction: true,
          actions: [{ action: 'confirmar', title: 'Confirmar Leído' }],
          data: u
            ? {
                clave: item.clave,
                urlConfirmar: `${clienteApi.obtenerUrlDescargaAppPc().replace('/api/coordinador/descargar-app-pc', '')}/api/coordinador/notificaciones/${encodeURIComponent(item.clave)}/confirmar-lectura`,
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
      // Fallback directo a Notification API si el Service Worker rechaza actions/opciones
    }
  }

  try {
    const n = new Notification(titulo, {
      body: cuerpo,
      tag: item.clave,
      requireInteraction: true,
    })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    clavesNotificadasSistema.delete(item.clave)
  }
}

async function consultarNotificacionesPendientes(): Promise<void> {
  if (!usuarioActual.value) { colaPendientes.value = []; return }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    permisoNotifWindows.value = Notification.permission
  }
  try {
    const res = await clienteApi.listarNotificacionesPendientesUsuario(usuarioActual.value.id, usuarioActual.value.identificador_acceso)
    const lista = Array.isArray(res.notificaciones) ? res.notificaciones : []
    colaPendientes.value = lista
    if (lista.length > 0) {
      const ventanaSinFoco = typeof document !== 'undefined' && (document.hidden || !document.hasFocus())
      if (ventanaSinFoco || esModoAppPc.value) {
        for (const item of lista) {
          if (!clavesNotificadasSistema.has(item.clave)) {
            await dispararNotificacionNativaWindows(item)
          }
        }
      }
      if (esModoAppPc.value) {
        try {
          window.resizeTo(435, 395)
          window.moveTo(Math.max(12, (window.screen?.availWidth || 1280) - 450), 16)
          window.focus()
        } catch { /* silencioso */ }
      }
    }
  } catch { /* silencioso */ }
}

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
    errorConfirmacion.value = e instanceof Error ? e.message : 'No se pudo registrar la confirmación.'
  } finally {
    confirmando.value = false
  }
}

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

function arrancarPolling(): void {
  if (timerPolling) clearInterval(timerPolling)
  consultarNotificacionesPendientes()
  timerPolling = setInterval(consultarNotificacionesPendientes, esModoAppPc.value ? 5000 : 8000)
}

watch(estaAutenticado, (logueado) => {
  if (logueado) arrancarPolling()
  else { colaPendientes.value = []; if (timerPolling) clearInterval(timerPolling) }
})

onMounted(() => {
  if (estaAutenticado.value) arrancarPolling()
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data?.tipo === 'notificacion_confirmada_sw') consultarNotificacionesPendientes()
    })
  }
})
onBeforeUnmount(() => { if (timerPolling) clearInterval(timerPolling) })
</script>

<template>
  <div v-if="esModoAppPc" class="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4 font-sans">
    <div v-if="!estaAutenticado" class="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#282D8C] bg-white shadow-2xl">
      <div class="bg-[#282D8C] px-6 py-5 text-white">
        <span class="rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-200">Contigo Call Center · App PC</span>
        <h1 class="mt-2 text-xl font-black">Activar Alertas en Escritorio</h1>
        <p class="mt-1 text-xs text-indigo-100">Inicia sesión una sola vez para recibir notificaciones al instante.</p>
      </div>
      <form @submit.prevent="iniciarSesionModoAppPc" class="space-y-4 p-6">
        <input v-model="identificadorPc" type="text" required placeholder="Correo, usuario o cédula" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <input v-model="clavePc" type="password" required placeholder="Tu contraseña" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <p v-if="errorLoginPc" class="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{{ errorLoginPc }}</p>
        <button type="submit" :disabled="cargandoLoginPc" class="w-full rounded-full bg-[#282D8C] py-3 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50">
          {{ cargandoLoginPc ? 'Verificando...' : 'Iniciar Sesión y Mantener Activa' }}
        </button>
      </form>
    </div>

    <div v-else-if="!notificacionActual" class="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-300 bg-white shadow-xl">
      <div class="bg-emerald-700 px-6 py-5 text-white">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase text-emerald-100">Sesión Activa · Tiempo real</span>
        <h2 class="mt-2 text-lg font-black">{{ usuarioActual?.nombre_completo }}</h2>
        <p class="text-xs text-emerald-100">Sin notificaciones pendientes.</p>
      </div>
      <div class="space-y-3 p-5">
        <button v-if="permisoNotifWindows !== 'granted'" type="button" @click="solicitarPermisoNotifWindows" class="w-full rounded-full bg-[#282D8C] py-2.5 text-xs font-black text-white">Activar avisos emergentes de Windows</button>
        <div class="flex items-center justify-between gap-2 text-xs">
          <a href="/" class="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 font-bold text-slate-700">Abrir plataforma web</a>
          <button type="button" @click="cerrarSesionUsuario" class="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 font-bold text-rose-700">Cambiar cuenta</button>
        </div>
      </div>
    </div>
  </div>

  <aside
    v-if="estaAutenticado && notificacionActual"
    class="z-[9999] w-[calc(100vw-2rem)] max-w-[405px] overflow-hidden rounded-[1.5rem] border-2 bg-white shadow-2xl"
    :class="[esModoAppPc ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' : 'fixed top-4 right-4', obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).bordeFuerte]"
  >
    <div class="px-5 py-4 text-white" :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).cabecera">
      <div class="flex items-center justify-between gap-2">
        <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide" :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).badge">{{ obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).etiquetaLarga }}</span>
        <span v-if="colaPendientes.length > 1" class="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black text-white">1 de {{ colaPendientes.length }}</span>
      </div>
      <h3 class="mt-2 text-sm font-black leading-snug text-white sm:text-base">{{ notificacionActual.titulo }}</h3>
      <p class="mt-0.5 text-[11px] text-white/85">Enviado por: {{ notificacionActual.creado_por || 'Formador' }}</p>
    </div>
    <div class="max-h-56 overflow-y-auto px-5 py-4 text-xs leading-relaxed whitespace-pre-line text-slate-700">{{ notificacionActual.texto || 'Revisa esta nueva notificación.' }}</div>
    <div class="space-y-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
      <p v-if="errorConfirmacion" class="text-[11px] font-bold text-rose-700">{{ errorConfirmacion }}</p>
      <button type="button" :disabled="confirmando" @click="confirmarLeidoActual" class="btn-sin-capsula flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-black text-white shadow-md transition disabled:opacity-50" :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).boton">
        <span>{{ confirmando ? 'Confirmando...' : 'Confirmar Leído' }}</span>
      </button>
      <button
        v-if="esModoAppPc && permisoNotifWindows !== 'granted'"
        type="button"
        @click="solicitarPermisoNotifWindows"
        class="w-full rounded-full border border-indigo-200 bg-white py-2 text-[11px] font-extrabold text-[#282D8C] hover:bg-indigo-50"
      >
        Activar avisos emergentes de Windows
      </button>
    </div>
  </aside>
</template>
