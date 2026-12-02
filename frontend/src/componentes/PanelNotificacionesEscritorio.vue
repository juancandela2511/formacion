<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelNotificacionesEscritorio.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el **panel fijo en la esquina superior derecha** para notificaciones
  (`Publicación`, `Nuevo Contenido / Actualizado`, `Incidencia`) que NO se cierra
  hasta que el usuario pulse **"Confirmar Leído"**:
  - En **Modo App PC (`/?modo=app_pc`)**: actúa como aplicación ultraligera de
    escritorio (PWA nativa de Windows, cero alertas de antivirus) con inicio de
    sesión único persistente, notificaciones nativas de Windows (`requireInteraction: true`)
    y escucha continua cada 5 segundos.
  - En **Modo Web integrado**: se monta globalmente al iniciar sesión para que
    cualquier alerta aparezca fija en la esquina superior derecha hasta confirmar.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { CategoriaNotificacionPc, ItemVisualizacionPublicacion } from '../tipos/modelos'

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

// Estado de login rápido para Modo App PC
const identificadorPc = ref('')
const clavePc = ref('')
const cargandoLoginPc = ref(false)
const errorLoginPc = ref('')

let timerPolling: ReturnType<typeof setInterval> | null = null

const notificacionActual = computed<ItemVisualizacionPublicacion | null>(
  () => colaPendientes.value[0] || null,
)

function obtenerEstilosCategoria(cat?: CategoriaNotificacionPc): {
  etiqueta: string
  borde: string
  cabecera: string
  badge: string
  boton: string
} {
  if (cat === 'incidencia') {
    return {
      etiqueta: 'INCIDENCIA OPERATIVA',
      borde: 'border-rose-600',
      cabecera: 'bg-rose-700',
      badge: 'bg-rose-100 text-rose-900',
      boton: 'bg-rose-700 hover:bg-rose-800',
    }
  }
  if (cat === 'contenido_actualizado') {
    return {
      etiqueta: 'NUEVO CONTENIDO / ACTUALIZADO',
      borde: 'border-emerald-600',
      cabecera: 'bg-emerald-700',
      badge: 'bg-emerald-100 text-emerald-900',
      boton: 'bg-emerald-700 hover:bg-emerald-800',
    }
  }
  return {
    etiqueta: 'NUEVA PUBLICACIÓN',
    borde: 'border-[#282D8C]',
    cabecera: 'bg-[#282D8C]',
    badge: 'bg-indigo-100 text-[#282D8C]',
    boton: 'bg-[#282D8C] hover:bg-[#1d216e]',
  }
}

async function solicitarPermisoNotifWindows(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  try {
    permisoNotifWindows.value = await Notification.requestPermission()
  } catch {
    // Silencioso
  }
}

async function dispararNotificacionNativaWindows(item: ItemVisualizacionPublicacion): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  if (clavesNotificadasSistema.has(item.clave)) return
  clavesNotificadasSistema.add(item.clave)

  const meta = obtenerEstilosCategoria(item.categoria_notificacion)
  const titulo = `[${meta.etiqueta}] ${item.titulo}`
  const cuerpo = item.texto || 'Pulsa Confirmar Leído para registrar tu lectura.'
  const u = usuarioActual.value

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg && reg.showNotification) {
        await reg.showNotification(titulo, {
          body: cuerpo,
          icon: '/icono-app-pc.svg',
          tag: item.clave,
          requireInteraction: true,
          actions: [{ action: 'confirmar', title: '✓ Confirmar Leído' }],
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
    }
    const n = new Notification(titulo, {
      body: cuerpo,
      icon: '/icono-app-pc.svg',
      tag: item.clave,
      requireInteraction: true,
    })
    n.onclick = () => {
      window.focus()
      n.close()
    }
  } catch {
    // Silencioso si el navegador restringe notificaciones
  }
}

async function consultarNotificacionesPendientes(): Promise<void> {
  if (!usuarioActual.value) {
    colaPendientes.value = []
    return
  }
  try {
    const res = await clienteApi.listarNotificacionesPendientesUsuario(
      usuarioActual.value.id,
      usuarioActual.value.identificador_acceso,
    )
    const lista = Array.isArray(res.notificaciones) ? res.notificaciones : []
    colaPendientes.value = lista

    if (lista.length > 0) {
      // Solo disparamos toast nativo si la ventana está minimizada/oculta; si está visible ya se muestra la tarjeta fija
      if (document.hidden) {
        dispararNotificacionNativaWindows(lista[0])
      }
      if (esModoAppPc.value) {
        try {
          window.resizeTo(435, 395)
          window.moveTo(Math.max(12, (window.screen?.availWidth || 1280) - 450), 16)
          window.focus()
        } catch {
          // Silencioso
        }
      }
    }
  } catch {
    // Silencioso para no molestar en caso de reconexión
  }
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
    errorConfirmacion.value =
      e instanceof Error ? e.message : 'No se pudo registrar la confirmación. Intenta de nuevo.'
  } finally {
    confirmando.value = false
  }
}

async function iniciarSesionModoAppPc(): Promise<void> {
  errorLoginPc.value = ''
  cargandoLoginPc.value = true
  try {
    const res = await clienteApi.iniciarSesion(identificadorPc.value.trim(), clavePc.value)
    guardarSesionUsuario(res.usuario)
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
  if (logueado) {
    arrancarPolling()
  } else {
    colaPendientes.value = []
    if (timerPolling) clearInterval(timerPolling)
  }
})

onMounted(() => {
  if (estaAutenticado.value) {
    arrancarPolling()
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      if (ev.data?.tipo === 'notificacion_confirmada_sw') {
        consultarNotificacionesPendientes()
      }
    })
  }
})

onBeforeUnmount(() => {
  if (timerPolling) clearInterval(timerPolling)
})
</script>

<template>
  <!-- =========================================================================
       MODO 1: APP ULTRALIGERA PARA PC (/?modo=app_pc)
  ========================================================================== -->
  <div
    v-if="esModoAppPc"
    class="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4 font-sans"
  >
    <!-- Login único permanente -->
    <div
      v-if="!estaAutenticado"
      class="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#282D8C] bg-white shadow-2xl"
    >
      <div class="bg-[#282D8C] px-6 py-5 text-white">
        <span class="rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-200">
          Contigo Call Center · App PC
        </span>
        <h1 class="mt-2 text-xl font-black">Activar Alertas en Escritorio</h1>
        <p class="mt-1 text-xs text-indigo-100">
          Inicia sesión una sola vez. Tu cuenta quedará guardada para recibir notificaciones al instante.
        </p>
      </div>

      <form @submit.prevent="iniciarSesionModoAppPc" class="space-y-4 p-6">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-700">Correo, usuario o cédula</label>
          <input
            v-model="identificadorPc"
            type="text"
            required
            placeholder="Ej: practicante o correo@ontime.es"
            class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none"
          />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-700">Contraseña</label>
          <input
            v-model="clavePc"
            type="password"
            required
            placeholder="Tu contraseña"
            class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none"
          />
        </div>
        <p v-if="errorLoginPc" class="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
          {{ errorLoginPc }}
        </p>
        <button
          type="submit"
          :disabled="cargandoLoginPc"
          class="w-full rounded-full bg-[#282D8C] py-3 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
        >
          {{ cargandoLoginPc ? 'Verificando...' : 'Iniciar Sesión y Mantener Activa' }}
        </button>
      </form>
    </div>

    <!-- Sesión activa en modo App PC (sin alertas pendientes) -->
    <div
      v-else-if="!notificacionActual"
      class="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-300 bg-white shadow-xl"
    >
      <div class="bg-emerald-700 px-6 py-5 text-white">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase text-emerald-100">
          <span class="h-2 w-2 animate-pulse rounded-full bg-emerald-300"></span>
          Sesión Activa · Escuchando en tiempo real
        </span>
        <h2 class="mt-2 text-lg font-black">{{ usuarioActual?.nombre_completo }}</h2>
        <p class="text-xs text-emerald-100">
          No tienes notificaciones pendientes. Cuando llegue una publicación, contenido actualizado o incidencia aparecerá aquí automáticamente.
        </p>
      </div>

      <div class="space-y-3 p-5">
        <button
          v-if="permisoNotifWindows !== 'granted'"
          type="button"
          @click="solicitarPermisoNotifWindows"
          class="w-full rounded-full bg-[#282D8C] py-2.5 text-xs font-black text-white shadow-sm hover:bg-[#1d216e]"
        >
          Activar avisos emergentes de Windows
        </button>

        <div class="flex items-center justify-between gap-2 pt-1 text-xs">
          <a
            href="/"
            class="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 font-bold text-slate-700 hover:bg-slate-100"
          >
            Abrir plataforma web
          </a>
          <button
            type="button"
            @click="cerrarSesionUsuario"
            class="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 font-bold text-rose-700 hover:bg-rose-100"
          >
            Cambiar cuenta
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- =========================================================================
       PANEL FIJO EN ESQUINA SUPERIOR DERECHA (NO SE CIERRA SIN CONFIRMAR LEÍDO)
       Se muestra tanto en Modo App PC como integrado en la plataforma web.
  ========================================================================== -->
  <aside
    v-if="estaAutenticado && notificacionActual"
    class="z-[9999] w-[calc(100vw-2rem)] max-w-[405px] overflow-hidden rounded-[1.5rem] border-2 bg-white shadow-2xl"
    :class="[
      esModoAppPc
        ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'
        : 'fixed top-4 right-4',
      obtenerEstilosCategoria(notificacionActual.categoria_notificacion).borde,
    ]"
  >
    <div
      class="px-5 py-4 text-white"
      :class="obtenerEstilosCategoria(notificacionActual.categoria_notificacion).cabecera"
    >
      <div class="flex items-center justify-between gap-2">
        <span
          class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide"
          :class="obtenerEstilosCategoria(notificacionActual.categoria_notificacion).badge"
        >
          {{ obtenerEstilosCategoria(notificacionActual.categoria_notificacion).etiqueta }}
        </span>
        <span v-if="colaPendientes.length > 1" class="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black text-white">
          1 de {{ colaPendientes.length }}
        </span>
      </div>
      <h3 class="mt-2 text-sm font-black leading-snug text-white sm:text-base">
        {{ notificacionActual.titulo }}
      </h3>
      <p class="mt-0.5 text-[11px] text-white/85">
        Enviado por: {{ notificacionActual.creado_por || 'Formador' }}
      </p>
    </div>

    <div class="max-h-56 overflow-y-auto px-5 py-4 text-xs leading-relaxed whitespace-pre-line text-slate-700">
      {{ notificacionActual.texto || 'Revisa esta nueva notificación publicada en la plataforma.' }}
    </div>

    <div class="border-t border-slate-100 bg-slate-50 px-5 py-3.5">
      <p v-if="errorConfirmacion" class="mb-2 text-[11px] font-bold text-rose-700">
        {{ errorConfirmacion }}
      </p>
      <p class="mb-2.5 text-[10.5px] font-semibold text-slate-500">
        Esta pestaña permanecerá fija hasta que confirmes la lectura.
      </p>
      <button
        type="button"
        :disabled="confirmando"
        @click="confirmarLeidoActual"
        class="btn-sin-capsula flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-black text-white shadow-md transition disabled:opacity-50"
        :class="obtenerEstilosCategoria(notificacionActual.categoria_notificacion).boton"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <span>{{ confirmando ? 'Confirmando...' : 'Confirmar Leído' }}</span>
      </button>
    </div>
  </aside>
</template>
