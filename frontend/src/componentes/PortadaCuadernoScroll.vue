<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PortadaCuadernoScroll.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Es el orquestador a 60 FPS de la portada interactiva por scroll en el Home al
  iniciar sesión. Asigna un **tono diferente de azul corporativo** y una escena
  3D especializada para cada uno de los 4 roles:
  - **Estudiante (`aprendiz`)**: Azul Índigo Contigo (`#26287A` -> `#131547`) +
    `EscenaScrollEstudiante.vue` (Cuaderno 3D con volumen real de Back Office).
  - **Coordinador (`coordinador`)**: Azul Real / Cobalto Estratégico (`#1D4ED8` ->
    `#0F2357`) + `EscenaScrollCoordinador.vue` (Liderazgo y Estrategia).
  - **Formador (`formador`)**: Azul Pizarra / Cian Pedagógico (`#0369A1` ->
    `#082F49`) + `EscenaScrollFormador.vue` (Pizarrón que escribe solo).
  - **Supervisor (`supervisor`)**: Azul Marino Zafiro Táctico (`#1E3A5F` ->
    `#091326`) + `EscenaScrollSupervisor.vue` (Radar de Supervisión 360°).

¿Con qué otros archivos se conecta?
  - Importa las 4 escenas desde: `frontend/src/componentes/escenas_scroll/`.
  - Importa `LogoContigo` desde: `frontend/src/componentes/LogoContigo.vue`.
  - Es utilizado por: `frontend/src/Aplicacion.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onBeforeUnmount, onMounted, ref } from 'vue'`)
// importa el sistema reactivo de Vue 3.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import LogoContigo from './LogoContigo.vue'
import EscenaScrollCoordinador from './escenas_scroll/EscenaScrollCoordinador.vue'
import EscenaScrollEstudiante from './escenas_scroll/EscenaScrollEstudiante.vue'
import EscenaScrollFormador from './escenas_scroll/EscenaScrollFormador.vue'
import EscenaScrollSupervisor from './escenas_scroll/EscenaScrollSupervisor.vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí leemos el usuario y rol activo, y mantenemos el progreso interpolado a 60 FPS.
const { usuarioActual, rolActivo, cambiarSeccionFormador } = usarSesionUsuario()
const { solicitarInstalacionAppPc } = usarInstaladorAppPc()
const contenedorScrollRef = ref<HTMLElement | null>(null)
const progresoObjetivo = ref<number>(0)
const progresoSuave = ref<number>(0)
const ocultarPortada = ref<boolean>(false)
let idFrame = 0

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí interpolamos el scroll frame a frame y definimos el tono de azul único por rol.
function leerPosicionScroll(): void {
  const el = contenedorScrollRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const recorrido = Math.max(1, el.offsetHeight - window.innerHeight)
  progresoObjetivo.value = Math.min(1, Math.max(0, -rect.top / recorrido))
}

function bucle60Fps(): void {
  const diff = progresoObjetivo.value - progresoSuave.value
  progresoSuave.value = Math.abs(diff) > 0.0002 ? progresoSuave.value + diff * 0.095 : progresoObjetivo.value
  idFrame = requestAnimationFrame(bucle60Fps)
}

const temaPorRol = computed(() => {
  if (rolActivo.value === 'coordinador') {
    return {
      fondoGradiente:
        'radial-gradient(circle at 68% 45%, rgba(96,165,250,0.32) 0%, rgba(29,78,216,0.92) 48%, #0f2357 100%)',
      insignia: '👑 Liderazgo Operativo · Estrategia de Equipos Ontime',
      titulo1: 'El Liderazgo',
      titulo2: 'Construye Equipos.',
      descripcion:
        'Desliza para desplegar tu tablero de liderazgo: proyecta la demanda de personal de tus áreas y define el perfil de alto rendimiento.',
    }
  }
  if (rolActivo.value === 'formador') {
    return {
      fondoGradiente:
        'radial-gradient(circle at 68% 45%, rgba(56,189,248,0.32) 0%, rgba(3,105,161,0.92) 48%, #082f49 100%)',
      insignia: '✏️ Pizarrón Pedagógico Inteligente · Formación & IA',
      titulo1: 'Enseñar es',
      titulo2: 'Transformar.',
      descripcion:
        'Desliza para que el pizarrón escriba paso a paso la ruta de entrenamiento de Call Center y Back Office junto a la IA.',
    }
  }
  if (rolActivo.value === 'supervisor') {
    return {
      fondoGradiente:
        'radial-gradient(circle at 68% 45%, rgba(34,211,238,0.28) 0%, rgba(21,44,92,0.94) 48%, #091326 100%)',
      insignia: '🛡️ Centro de Supervisión 360° · Auditoría & Calidad',
      titulo1: 'Supervisar es',
      titulo2: 'Garantizar Excelencia.',
      descripcion:
        'Desliza para activar el radar de supervisión táctica: examina la preparación del personal, audita demandas y certifica la calidad para España.',
    }
  }
  return {
    fondoGradiente:
      'radial-gradient(circle at 68% 45%, rgba(56,189,248,0.25) 0%, rgba(38,40,122,0.94) 48%, #131547 100%)',
    insignia: '🎧 Back Office · Contact Center · Operaciones Ontime',
    titulo1: 'El Conocimiento',
    titulo2: 'es Poder.',
    descripcion:
      'Desliza para abrir tu cuaderno táctico de Contigo Call Center: protocolos de atención, tickets de Back Office y respuesta de correos SLA.',
  }
})

function bajarAlPanel(): void {
  if (rolActivo.value === 'formador') {
    cambiarSeccionFormador('metricas_general')
    return
  }
  cambiarSeccionFormador('panel_operativo')
}

onMounted(() => {
  window.addEventListener('scroll', leerPosicionScroll, { passive: true })
  leerPosicionScroll()
  idFrame = requestAnimationFrame(bucle60Fps)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', leerPosicionScroll)
  cancelAnimationFrame(idFrame)
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el escenario sticky con el tono de azul del rol y su animación 3D. -->
<template>
  <section v-if="!ocultarPortada" ref="contenedorScrollRef" class="relative h-[250vh] w-full select-none">
    <div
      class="sticky top-14 flex h-[calc(100vh-56px)] w-full flex-col justify-between overflow-hidden px-6 py-7 text-white transition-colors duration-500 sm:px-12"
      :style="{ background: temaPorRol.fondoGradiente }"
    >
      <!-- Cabecera con Logo Contigo exacto y salto al panel -->
      <div class="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4">
       
        <div class="flex flex-wrap items-center gap-2.5">
          <span class="hidden rounded-full border border-white/20 bg-white/10 px-4 py-1.5 font-mono text-xs font-bold text-sky-200 sm:inline-block">
            Scroll: {{ Math.round(progresoSuave * 100) }}%
          </span>
          <button
            v-if="rolActivo === 'formador'"
            type="button"
            @click="cambiarSeccionFormador('visualizacion_publicaciones')"
            class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-400/20 px-4 py-2 text-xs font-extrabold text-white shadow-md hover:bg-emerald-400 hover:text-slate-950"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span>Visualización de Publicación</span>
          </button>
          <button type="button" @click="bajarAlPanel" class="rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#26287A] shadow-lg hover:bg-sky-100">
            Ir al Panel Operativo ↓
          </button>
        </div>
      </div>

      <!-- Cuerpo Central: Mensaje a la izquierda + Escena 3D del Rol a la derecha -->
      <div class="relative z-20 mx-auto grid w-full max-w-7xl flex-1 items-center gap-6 lg:grid-cols-12">
        <div class="space-y-4 lg:col-span-5">
          <span class="inline-flex rounded-full border border-sky-300/30 bg-sky-400/10 px-3.5 py-1 text-xs font-bold text-sky-200">
            {{ temaPorRol.insignia }}
          </span>
          <h2 class="text-4xl font-black leading-[1.04] tracking-tight text-white sm:text-6xl">
            {{ temaPorRol.titulo1 }}<br />
            <span class="bg-gradient-to-r from-sky-300 via-cyan-200 to-white bg-clip-text text-transparent">
              {{ temaPorRol.titulo2 }}
            </span>
          </h2>
          <p class="max-w-md text-sm leading-relaxed text-sky-100/90 sm:text-base">
            Hola, <strong class="text-white">{{ usuarioActual?.nombre_completo }}</strong>. {{ temaPorRol.descripcion }}
          </p>
          <div class="max-w-sm pt-2">
            <div class="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div class="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300" :style="{ width: `${(progresoSuave * 100).toFixed(1)}%` }"></div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7">
          <EscenaScrollCoordinador
            v-if="rolActivo === 'coordinador'"
            :progreso="progresoSuave"
            :nombre-usuario="usuarioActual?.nombre_completo || 'Coordinador'"
            :areas-asignadas="usuarioActual?.areas_asignadas || []"
          />
          <EscenaScrollFormador
            v-else-if="rolActivo === 'formador'"
            :progreso="progresoSuave"
            :nombre-usuario="usuarioActual?.nombre_completo || 'Formador'"
          />
          <EscenaScrollSupervisor
            v-else-if="rolActivo === 'supervisor'"
            :progreso="progresoSuave"
            :nombre-usuario="usuarioActual?.nombre_completo || 'Supervisor'"
          />
          <EscenaScrollEstudiante
            v-else
            :progreso="progresoSuave"
            :nombre-usuario="usuarioActual?.nombre_completo || 'Estudiante'"
          />
        </div>
      </div>

      <!-- Pie -->
      <div class="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-sky-200">
        <span>Contigo Call Center · Back Office &amp; Operaciones</span>
        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            @click="solicitarInstalacionAppPc"
            class="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-white hover:text-[#26287A]"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            <span>Descargar App para PC</span>
          </button>
          <button type="button" @click="bajarAlPanel" class="font-semibold underline hover:text-white">
            Ir directo al panel operativo →
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
