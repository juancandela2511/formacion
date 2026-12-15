<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/BarraNavegacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza la barra superior fija de la plataforma:
  - Izquierda: Logotipo oficial de Contigo Call Center.
  - Centro: Dock desplegable hacia los lados con iconos SVG puros.
  - Derecha: Versión, insignia de rol, campana de notificaciones (entre insignia
    de rol y nombre del usuario para todos los roles excepto `formador`),
    avatar/nombre sin correo y botón de cierre de sesión.

¿Con qué otros archivos se conecta?
  - Configuración de menú: `./navegacion/configuracion_menu.ts`.
  - Estado global: `../estados/sesion_usuario.ts`.
  - Campana de avisos: `./CampanaNotificacionesBarra.vue`.
============================================================================= -->

<script setup lang="ts">
import { computed, ref } from 'vue'
import { type SeccionMenuFormador, usarSesionUsuario } from '../estados/sesion_usuario'
import CampanaNotificacionesBarra from './CampanaNotificacionesBarra.vue'
import LogoContigo from './LogoContigo.vue'
import {
  MAPA_ETIQUETAS_ROL,
  obtenerMenuDerechoPorRol,
  obtenerMenuIzquierdoPorRol,
} from './navegacion/configuracion_menu'

const {
  usuarioActual,
  rolActivo,
  seccionFormadorActiva,
  quizEnCurso,
  cambiarSeccionFormador,
  cerrarSesionUsuario,
} = usarSesionUsuario()

const menuAbierto = ref<boolean>(true)
const iconosIzquierda = computed(() => obtenerMenuIzquierdoPorRol(rolActivo.value, quizEnCurso.value))
const iconosDerecha = computed(() => obtenerMenuDerechoPorRol(rolActivo.value, quizEnCurso.value))
const esMasterEnFormacion = computed(
  () => String(usuarioActual.value?.identificador_acceso || '').replace(/\D/g, '') === '1007474051',
)
const datosInsignia = computed(() => {
  if (esMasterEnFormacion.value) {
    return {
      titulo: '👑 EL MASTER EN FORMACIÓN',
      color: 'bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-200 text-amber-950 border-amber-400 shadow-sm font-black',
    }
  }
  return MAPA_ETIQUETAS_ROL[rolActivo.value || 'aprendiz'] || MAPA_ETIQUETAS_ROL.aprendiz
})
const nombrePersonaLimpio = computed(() =>
  (usuarioActual.value?.nombre_completo || 'Usuario').replace(/\s*\([^)]*\)\s*$/, '').trim(),
)

function seleccionarSeccion(id: SeccionMenuFormador, deshabilitado?: boolean): void {
  if (!deshabilitado) cambiarSeccionFormador(id)
}
</script>

<template>
  <header class="sticky top-0 z-40 h-20 border-b border-slate-200 bg-white/95 backdrop-blur">
    <div class="relative mx-auto flex h-full w-full items-center justify-between px-4 sm:px-6">
      <div class="flex shrink-0 items-center">
        <LogoContigo modo="completo" :tamano-dibujo="38" />
      </div>

      <div class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" @mouseenter="menuAbierto = true">
        <div class="flex items-center rounded-full border border-slate-200 bg-slate-100/95 p-1 shadow-md transition-all duration-300">
          <div
            class="flex items-center overflow-hidden transition-all duration-300 ease-out"
            :class="menuAbierto ? 'mr-1 max-w-[390px] gap-1 opacity-100' : 'max-w-0 gap-0 opacity-0'"
          >
            <button
              v-for="item in iconosIzquierda"
              :key="item.id"
              type="button"
              :disabled="item.deshabilitado"
              :title="item.titulo"
              @click="seleccionarSeccion(item.id, item.deshabilitado)"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all"
              :class="item.deshabilitado ? 'cursor-not-allowed bg-rose-100 text-rose-400 opacity-60' : seccionFormadorActiva === item.id ? 'bg-[#26287A] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#26287A]'"
            >
              <svg v-if="item.id === 'home'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" /></svg>
              <svg v-else-if="item.id === 'visualizacion_publicaciones'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
              <svg v-else-if="item.id === 'registrar_personal'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>
              <svg v-else-if="item.id === 'contenido_ia'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /><path d="M9 7h6M9 11h4" /></svg>
              <svg v-else-if="item.id === 'evaluaciones_quices'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M12 2 2 7l10 5 10-5-10-5Z" /><path d="m2 17 10 5 10-5" /><path d="m2 12 10 5 10-5" /></svg>
            </button>
          </div>

          <button
            type="button"
            :title="menuAbierto ? 'Contraer menú' : 'Desplegar menú'"
            @click="menuAbierto = !menuAbierto"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow transition-transform duration-300 hover:bg-[#1e2270]"
            :class="menuAbierto ? 'rotate-90 ring-2 ring-[#26287A]/25' : ''"
          >
            <svg v-if="!menuAbierto" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
            <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>

          <div
            class="flex items-center overflow-hidden transition-all duration-300 ease-out"
            :class="menuAbierto ? 'ml-1 max-w-[260px] gap-1 opacity-100' : 'max-w-0 gap-0 opacity-0'"
          >
            <button
              v-for="item in iconosDerecha"
              :key="item.id"
              type="button"
              :disabled="item.deshabilitado"
              :title="item.titulo"
              @click="seleccionarSeccion(item.id, item.deshabilitado)"
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all"
              :class="item.deshabilitado ? 'cursor-not-allowed bg-rose-100 text-rose-400 opacity-60' : seccionFormadorActiva === item.id ? 'bg-[#26287A] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#26287A]'"
            >
              <svg v-if="item.id === 'quices_evaluaciones' || item.id === 'panel_operativo'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m9 12 2 2 4-4" /></svg>
              <svg v-else-if="item.id === 'metricas_general'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>
              <svg v-else-if="item.id === 'chat_ia'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 9h8M8 13h5" /></svg>
              <svg v-else-if="item.id === 'configuracion_ia'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div v-if="usuarioActual" class="ml-auto flex shrink-0 items-center gap-3.5">
        <span title="Versión del software" class="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-600">1.3</span>
        <span class="rounded-full border px-3 py-1 text-xs font-semibold tracking-wide" :class="datosInsignia.color">{{ datosInsignia.titulo }}</span>
        <span
          v-if="esMasterEnFormacion"
          class="rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-black tracking-wide text-emerald-800"
        >
          FORMADOR
        </span>

        <!-- Campana entre tipo de rol y nombre de usuario para todos los roles excepto Formador -->
        <CampanaNotificacionesBarra v-if="rolActivo !== 'formador'" />

        <div class="flex flex-col items-center justify-center px-1 text-center">
          <div class="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] shadow-sm">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
          </div>
          <p class="mt-0.5 max-w-[165px] truncate text-[11px] font-extrabold leading-tight text-slate-800">{{ nombrePersonaLimpio }}</p>
        </div>

        <button
          type="button"
          @click="cerrarSesionUsuario"
          class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-bold text-rose-700 shadow-sm transition hover:bg-rose-100"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  </header>
</template>
