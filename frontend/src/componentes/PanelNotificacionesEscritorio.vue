<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelNotificacionesEscritorio.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la tarjeta estética de anuncios/notificaciones en tiempo real para
  el Modo App PC (`/?modo=app_pc`) y la plataforma web, exigiendo confirmación
  explícita de lectura.

¿Con qué otros archivos se conecta?
  - Importa estado y lógica desde: `../estados/notificaciones_escritorio.ts`.
  - Importa estilos de categoría desde: `./notificaciones/utilidades_notificaciones.ts`.
============================================================================= -->

<script setup lang="ts">
import { usarNotificacionesEscritorio } from '../estados/notificaciones_escritorio'
import {
  formatearFechaNotificacion,
  obtenerEstilosCategoriaNotificacion,
} from './notificaciones/utilidades_notificaciones'

const {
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
} = usarNotificacionesEscritorio()
</script>

<template>
  <!-- Vista dedicada cuando se abre en Modo App PC -->
  <div v-if="esModoAppPc" class="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-4 font-sans">
    <div v-if="!estaAutenticado" class="w-full max-w-md overflow-hidden rounded-3xl border border-indigo-200 bg-white shadow-2xl">
      <div class="bg-gradient-to-br from-[#1e2478] to-[#3138a8] px-6 py-5 text-white">
        <div class="flex items-center justify-between">
          <span class="rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-sky-100">Contigo Call Center · App PC</span>
          <span class="rounded-full bg-slate-950/25 px-2.5 py-0.5 font-mono text-[10px] font-bold">v1.0</span>
        </div>
        <h1 class="mt-2.5 text-xl font-black">Activar Alertas en Escritorio</h1>
        <p class="mt-1 text-xs text-indigo-100">Inicia sesión una sola vez para recibir anuncios e incidencias al instante.</p>
      </div>
      <form @submit.prevent="iniciarSesionModoAppPc" class="space-y-4 p-6">
        <input v-model="identificadorPc" type="text" required placeholder="Correo, usuario o cédula" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:bg-white focus:outline-none" />
        <input v-model="clavePc" type="password" required placeholder="Tu contraseña" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:bg-white focus:outline-none" />
        <p v-if="errorLoginPc" class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{{ errorLoginPc }}</p>
        <button type="submit" :disabled="cargandoLoginPc" class="w-full rounded-full bg-gradient-to-r from-[#282D8C] to-[#3b42b8] py-3 text-xs font-black text-white shadow-md transition hover:opacity-95 disabled:opacity-50">
          {{ cargandoLoginPc ? 'Verificando...' : 'Iniciar Sesión y Mantener Activa' }}
        </button>
      </form>
    </div>

    <div v-else-if="!notificacionActual" class="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-xl">
      <div class="bg-gradient-to-br from-emerald-800 to-teal-600 px-6 py-5 text-white">
        <div class="flex items-center justify-between">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase text-emerald-100">
            <span class="h-2 w-2 rounded-full bg-emerald-300"></span>Sesión Activa · Tiempo real
          </span>
          <span class="rounded-full bg-slate-950/25 px-2.5 py-0.5 font-mono text-[10px] font-bold">v1.0</span>
        </div>
        <h2 class="mt-2.5 text-lg font-black">{{ usuarioActual?.nombre_completo }}</h2>
        <p class="text-xs text-emerald-100">Sin anuncios pendientes por confirmar.</p>
      </div>
      <div class="space-y-3 p-5">
        <button v-if="permisoNotifWindows !== 'granted'" type="button" @click="solicitarPermisoNotifWindows" class="w-full rounded-full bg-[#282D8C] py-2.5 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]">Activar avisos emergentes de Windows</button>
        <div class="flex items-center justify-between gap-2 text-xs">
          <a href="/" class="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 font-bold text-slate-700 hover:bg-slate-100">Abrir plataforma web</a>
          <button type="button" @click="cerrarSesionUsuario" class="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 font-bold text-rose-700 hover:bg-rose-100">Cambiar cuenta</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Tarjeta estética flotante de anuncio / notificación -->
  <aside
    v-if="estaAutenticado && notificacionActual"
    class="z-[9999] w-[calc(100vw-2rem)] max-w-[420px] overflow-hidden rounded-[1.75rem] border-2 bg-white shadow-2xl"
    :class="[esModoAppPc ? 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' : 'fixed top-4 right-4', obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).bordeFuerte]"
  >
    <div class="px-5 py-4 text-white" :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).cabecera">
      <div class="flex items-center justify-between gap-2">
        <span class="rounded-full bg-white/20 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
          {{ obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).etiquetaLarga }}
        </span>
        <span v-if="colaPendientes.length > 1" class="rounded-full bg-slate-950/30 px-2.5 py-0.5 text-[10px] font-black text-white">
          1 de {{ colaPendientes.length }}
        </span>
      </div>
      <h3 class="mt-2.5 text-base font-black leading-snug text-white">{{ notificacionActual.titulo }}</h3>
      <p class="mt-1 text-[11px] text-white/85">Enviado por: {{ notificacionActual.creado_por || 'Formador' }}</p>
    </div>

    <div class="space-y-3 px-5 py-4">
      <div class="flex items-center justify-between text-[11px] font-semibold text-slate-500">
        <span>{{ formatearFechaNotificacion(notificacionActual.fecha) || 'Recién publicado' }}</span>
        <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
          {{ notificacionActual.audiencia_area ? `Área: ${notificacionActual.audiencia_area}` : 'Anuncio oficial' }}
        </span>
      </div>
      <div
        class="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 border-l-4 bg-slate-50/90 px-4 py-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-700"
        :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).bordeFuerte"
      >
        {{ notificacionActual.texto || 'Revisa esta nueva notificación.' }}
      </div>
    </div>

    <div class="space-y-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
      <p v-if="errorConfirmacion" class="text-center text-[11px] font-bold text-rose-700">{{ errorConfirmacion }}</p>
      <button type="button" :disabled="confirmando" @click="confirmarLeidoActual" class="btn-sin-capsula flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-black text-white shadow-md transition disabled:opacity-50" :class="obtenerEstilosCategoriaNotificacion(notificacionActual.categoria_notificacion).boton">
        <span>{{ confirmando ? 'Confirmando...' : '✓ Confirmar Leído' }}</span>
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
