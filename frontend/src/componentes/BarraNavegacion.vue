<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/BarraNavegacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Muestra la barra superior fija de la aplicación en Vue 3:
  - **Esquina superior izquierda**: Logotipo oficial de **contigo CALL CENTER**.
  - **Centro (para el Formador)**: Un **menú desplegable hacia los lados**
    compuesto exclusivamente por **iconos vectoriales SVG puros (cero emojis)**.
    Al hacer clic en el botón central de menú (o pasar el cursor), se despliegan
    simétricamente hacia la izquierda y hacia la derecha los iconos de:
    1. **Home** (Icono Casa SVG)
    2. **Registrar Personal** (Icono Usuarios + SVG)
    3. **Contenido Subido & IA Ollama** (Icono Base de Conocimiento / Cerebro IA SVG)
    4. **Quiz Diario & Evaluación Final** (Icono Cuestionario / Check SVG)
    5. **Métricas & Cierre España** (Icono Barras Analíticas SVG)
  - **Esquina superior derecha**: Insignia del rol, nombre y correo del usuario
    y botón de **Cerrar sesión** con icono SVG de salida.

¿Con qué otros archivos se conecta?
  - Importa `usarSesionUsuario` y `SeccionMenuFormador` de: `estados/sesion_usuario.ts`.
  - Importa `LogoContigo` de: `componentes/LogoContigo.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, ref } from 'vue'`) importa la reactividad de Vue 3.
import { computed, ref } from 'vue'
import {
  type SeccionMenuFormador,
  usarSesionUsuario,
} from '../estados/sesion_usuario'
import CampanaNotificacionesBarra from './CampanaNotificacionesBarra.vue'
import LogoContigo from './LogoContigo.vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí obtenemos la sesión activa y el estado booleano que abre/cierra el menú hacia los lados.
const {
  usuarioActual,
  rolActivo,
  seccionFormadorActiva,
  quizEnCurso,
  cambiarSeccionFormador,
  cerrarSesionUsuario,
} = usarSesionUsuario()

const menuAbierto = ref<boolean>(true)

// Iconos que se despliegan hacia la izquierda del botón central según el rol
const iconosIzquierda = computed<Array<{ id: SeccionMenuFormador; titulo: string; deshabilitado?: boolean }>>(() => {
  if (rolActivo.value === 'formador') {
    return [
      { id: 'home', titulo: 'Home (Animación Scroll)' },
      { id: 'visualizacion_publicaciones', titulo: 'Visualización de Publicación (Confirmados en App PC y Web)' },
      { id: 'registrar_personal', titulo: 'Registrar Personal' },
      { id: 'contenido_ia', titulo: 'Subir Contenido IA Ollama' },
      { id: 'contenido_bloques', titulo: 'Contenido por Bloques (PDFs, Guías y Juegos para Aprendices)' },
    ]
  }
  if (rolActivo.value === 'aprendiz' || rolActivo.value === 'colaborador') {
    return [
      { id: 'home', titulo: 'Home (Animación Scroll)' },
      {
        id: 'contenido_bloques',
        titulo: quizEnCurso.value
          ? 'Contenido por Bloques (Bloqueado durante el Quiz)'
          : 'Contenido por Bloques (PDFs, Guías y Juegos Interactivos)',
        deshabilitado: quizEnCurso.value,
      },
    ]
  }
  return [
    { id: 'home', titulo: 'Home (Animación Scroll)' },
  ]
})

// Iconos que se despliegan hacia la derecha del botón central según el rol
const iconosDerecha = computed<Array<{ id: SeccionMenuFormador; titulo: string; deshabilitado?: boolean }>>(() => {
  if (rolActivo.value === 'formador') {
    return [
      { id: 'quices_evaluaciones', titulo: 'Quiz Diario & Final' },
      { id: 'metricas_general', titulo: 'Métricas Generales' },
      {
        id: 'chat_ia',
        titulo: quizEnCurso.value
          ? 'Chat IA (Bloqueado mientras resuelves un Quiz)'
          : 'Chat Tutor IA Retroalimentada',
        deshabilitado: quizEnCurso.value,
      },
    ]
  }
  if (rolActivo.value === 'aprendiz' || rolActivo.value === 'colaborador') {
    return [
      { id: 'panel_operativo', titulo: 'Evaluaciones & Mis Métricas' },
      {
        id: 'chat_ia',
        titulo: quizEnCurso.value
          ? 'Chat IA (Bloqueado durante el Quiz)'
          : 'Chat Tutor IA Retroalimentada (Estudiar / Resolver Dudas)',
        deshabilitado: quizEnCurso.value,
      },
    ]
  }
  return [
    { id: 'panel_operativo', titulo: 'Panel Operativo Principal' },
  ]
})

const mapaEtiquetasRol: Record<string, { titulo: string; color: string }> = {
  supervisor: { titulo: 'SUPERVISOR', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  coordinador: { titulo: 'COORDINADOR', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  formador: { titulo: 'FORMADOR', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  aprendiz: { titulo: 'PRACTICANTE', color: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  colaborador: { titulo: 'COLABORADOR', color: 'bg-teal-100 text-teal-800 border-teal-300' },
}

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos el estilo de la insignia del rol y cambiamos la sección activa.
const datosInsignia = computed(() => {
  const clave = rolActivo.value || 'aprendiz'
  return mapaEtiquetasRol[clave] || mapaEtiquetasRol.aprendiz
})

function seleccionarSeccion(id: SeccionMenuFormador, deshabilitado?: boolean): void {
  if (deshabilitado) return
  cambiarSeccionFormador(id)
}

const nombrePersonaLimpio = computed(() => {
  const crudo = usuarioActual.value?.nombre_completo || 'Usuario'
  return crudo.replace(/\s*\([^)]*\)\s*$/, '').trim()
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos la barra fija con logo a la izquierda, dock desplegable de iconos SVG al centro y sesión en la esquina superior derecha. -->
<template>
  <header class="sticky top-0 z-40 h-20 border-b border-slate-200 bg-white/95 backdrop-blur">
    <div class="relative mx-auto flex h-full w-full items-center justify-between px-4 sm:px-6">
      <!-- Esquina Superior Izquierda: Logo Oficial Contigo Call Center -->
      <div class="flex shrink-0 items-center">
        <LogoContigo modo="completo" :tamano-dibujo="38" />
      </div>

      <!-- Centro Exacto: Menú Desplegable Hacia los Lados (Solo Iconos SVG, Cero Emojis) -->
      <div
        class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        @mouseenter="menuAbierto = true"
      >
        <div class="flex items-center rounded-full border border-slate-200 bg-slate-100/95 p-1 shadow-md transition-all duration-300">
          <!-- Ala Izquierda que se despliega hacia la izquierda -->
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
              class="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all"
              :class="
                item.deshabilitado
                  ? 'cursor-not-allowed bg-rose-100 text-rose-400 opacity-60'
                  : seccionFormadorActiva === item.id
                    ? 'bg-[#26287A] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-[#26287A]'
              "
            >
              <!-- Icono SVG: Home -->
              <svg v-if="item.id === 'home'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" />
              </svg>
              <!-- Icono SVG: Visualización de Publicación (Ojo de Confirmación) -->
              <svg v-else-if="item.id === 'visualizacion_publicaciones'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <!-- Icono SVG: Registrar Personal -->
              <svg v-else-if="item.id === 'registrar_personal'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
              <!-- Icono SVG: Contenido Subido & IA Ollama -->
              <svg v-else-if="item.id === 'contenido_ia'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                <path d="M9 7h6M9 11h4" />
              </svg>
              <!-- NUEVO ICONO SVG DE MENÚ: Contenido por Bloques (PDFs, Guías y Juegos Interactivos) -->
              <svg v-else-if="item.id === 'contenido_bloques'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                <path d="m2 17 10 5 10-5" />
                <path d="m2 12 10 5 10-5" />
              </svg>
            </button>
          </div>

          <!-- Botón Disparador Central (Abre / Cierra los iconos hacia ambos lados) -->
          <button
            type="button"
            :title="menuAbierto ? 'Contraer menú' : 'Desplegar menú de herramientas'"
            @click="menuAbierto = !menuAbierto"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow transition-transform duration-300 hover:bg-[#1e2270]"
            :class="menuAbierto ? 'rotate-90 ring-2 ring-[#26287A]/25' : ''"
          >
            <svg v-if="!menuAbierto" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>

          <!-- Ala Derecha que se despliega hacia la derecha -->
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
              class="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all"
              :class="
                item.deshabilitado
                  ? 'cursor-not-allowed bg-rose-100 text-rose-400 opacity-60'
                  : seccionFormadorActiva === item.id
                    ? 'bg-[#26287A] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-[#26287A]'
              "
            >
              <!-- Icono SVG: Quiz Diario & Evaluación Final / Panel Operativo -->
              <svg v-if="item.id === 'quices_evaluaciones' || item.id === 'panel_operativo'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="2" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <!-- Icono SVG: Métricas Generales & Cierre -->
              <svg v-else-if="item.id === 'metricas_general'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              <!-- Icono SVG: Chat con IA Retroalimentada -->
              <svg v-else-if="item.id === 'chat_ia'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                <path d="M8 9h8M8 13h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Esquina Superior Derecha: Insignia de Rol, Logo de Usuario con Nombre Debajo (sin correo) y Botón Cerrar Sesión -->
      <div v-if="usuarioActual" class="ml-auto flex shrink-0 items-center gap-3.5">
        <span
          title="Versión del software"
          class="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-600"
        >
          1.0
        </span>

        <span
          class="rounded-full border px-3 py-1 text-xs font-semibold tracking-wide"
          :class="datosInsignia.color"
        >
          {{ datosInsignia.titulo }}
        </span>

        <!-- Ícono de Notificaciones en la mitad entre el Tipo de Usuario y el Nombre (todos los roles menos Formador) -->
        <CampanaNotificacionesBarra v-if="rolActivo !== 'formador'" />

        <!-- Logo de Usuario arriba y Nombre de la persona debajo (Cero Correo) -->
        <div class="flex flex-col items-center justify-center px-1 text-center">
          <div class="flex h-8 w-8 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] shadow-sm">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <p class="mt-0.5 max-w-[165px] truncate text-[11px] font-extrabold leading-tight text-slate-800">
            {{ nombrePersonaLimpio }}
          </p>
        </div>

        <button
          type="button"
          @click="cerrarSesionUsuario"
          class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-xs font-bold text-rose-700 shadow-sm transition hover:bg-rose-100"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  </header>
</template>
