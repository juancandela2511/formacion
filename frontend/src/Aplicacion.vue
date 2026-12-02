<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/Aplicacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Es el componente contenedor raíz de Vue 3 (`Aplicacion.vue`):
  - Si NO hay sesión activa -> Muestra `VistaInicioSesion.vue` (que se mantiene
    exactamente como está con el diseño Hero 61 + Wave Grid 3D).
  - Cuando SÍ se inicia sesión -> Muestra en el Home la animación controlada por
    scroll del cuaderno 3D (`PortadaCuadernoScroll.vue`) con el azul corporativo
    de **Contigo Call Center**, seguida del panel operativo correspondiente al
    rol autenticado (`VistaSupervisor`, `VistaCoordinador`, `VistaFormador` o
    `VistaAprendiz`).
  - Incluye `InspectorCodigoDev.vue` (solo en desarrollo) para hacer clic en
    cualquier parte de la app e ir directamente a su línea de código.
============================================================================= -->

<script setup lang="ts">
import BarraNavegacion from './componentes/BarraNavegacion.vue'
import InspectorCodigoDev from './componentes/InspectorCodigoDev.vue'
import ModalInstalarAppPc from './componentes/ModalInstalarAppPc.vue'
import PanelNotificacionesEscritorio from './componentes/PanelNotificacionesEscritorio.vue'
import PortadaCuadernoScroll from './componentes/PortadaCuadernoScroll.vue'
import { usarInstaladorAppPc } from './estados/instalador_app_pc'
import { usarSesionUsuario } from './estados/sesion_usuario'
import VistaAprendiz from './vistas/VistaAprendiz.vue'
import VistaCoordinador from './vistas/VistaCoordinador.vue'
import VistaFormador from './vistas/VistaFormador.vue'
import VistaInicioSesion from './vistas/VistaInicioSesion.vue'
import VistaSupervisor from './vistas/VistaSupervisor.vue'

const { estaAutenticado, rolActivo, seccionFormadorActiva } = usarSesionUsuario()
const { esModoAppPc } = usarInstaladorAppPc()
</script>

<template>
  <!-- Modo App Ultraligera para PC (/?modo=app_pc) -->
  <PanelNotificacionesEscritorio v-if="esModoAppPc" />

  <div v-else class="min-h-screen bg-slate-50 text-slate-800">
    <!-- Sin sesión: Login intacto -->
    <VistaInicioSesion v-if="!estaAutenticado" />

    <!-- Con sesión iniciada:
         - Cuando seccionFormadorActiva === 'home' -> Muestra ÚNICAMENTE la animación de scroll (Home).
         - Cuando entra a cualquier otra parte del menú -> La animación de scroll NO está y se muestra solo esa sección. -->
    <template v-else>
      <BarraNavegacion />
      <PortadaCuadernoScroll v-if="seccionFormadorActiva === 'home'" />

      <div
        v-else
        id="panel-operativo-rol"
        class=" panel-operativo-circular relative min-h-[calc(100vh-5rem)] w-full overflow-x-hidden pb-14"
      >
        <!-- Halos circulares decorativos de fondo para dar cuerpo y profundidad visual -->
        <div class="pointer-events-none fixed -top-32 -left-32 z-0 h-[460px] w-[460px] rounded-full bg-indigo-300/20 blur-3xl"></div>
        <div class="pointer-events-none fixed top-1/3 -right-36 z-0 h-[520px] w-[520px] rounded-full bg-sky-300/20 blur-3xl"></div>
        <div class="pointer-events-none fixed -bottom-36 left-1/3 z-0 h-[440px] w-[440px] rounded-full bg-emerald-200/20 blur-3xl"></div>

        <div class="relative z-10 w-full">
          <VistaSupervisor v-if="rolActivo === 'supervisor'" />
          <VistaCoordinador v-else-if="rolActivo === 'coordinador'" />
          <VistaFormador v-else-if="rolActivo === 'formador'" />
          <VistaAprendiz v-else />
        </div>
      </div>

      <!-- Panel fijo superior derecho para notificaciones pendientes (no se cierra hasta confirmar leído) -->
      <PanelNotificacionesEscritorio />
    </template>

    <!-- Modal de instalación segura para Windows (sin alertas de antivirus) -->
    <ModalInstalarAppPc />

    <!-- Herramienta de desarrollo: haz clic en cualquier parte de la app para ir al código -->
    <InspectorCodigoDev />
  </div>
</template>

<style>
/* ============================================================================
   SISTEMA DE DISEÑO ORGÁNICO Y CIRCULAR (EXCLUSIVO PARA CONTENIDO FUERA DEL HOME)
   - Aprovecha todo el ancho de la pantalla con márgenes fluidos.
   - Geometría circular / cápsula ("no tan puntudo"), tarjetas con cuerpo,
     sombras suaves multicapa y lectura visual rápida para todos los roles.
============================================================================ */
.panel-operativo-circular {
  background:
    radial-gradient(circle at 12% 15%, rgba(38, 40, 122, 0.06) 0%, transparent 42%),
    radial-gradient(circle at 88% 22%, rgba(14, 165, 233, 0.07) 0%, transparent 45%),
    radial-gradient(circle at 50% 88%, rgba(16, 185, 129, 0.05) 0%, transparent 45%),
    linear-gradient(180deg, #f1f5fd 0%, #f8fafc 45%, #eef2ff 100%);
  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
}

/* Tarjetas principales con cuerpo, volumen y bordes super-redondeados */
.panel-operativo-circular .tarjeta-circular,
.panel-operativo-circular > div > main > section,
.panel-operativo-circular > div > main > div > section,
.panel-operativo-circular article {
  border-radius: 2.15rem !important;
  box-shadow:
    0 18px 42px -15px rgba(38, 40, 122, 0.09),
    0 4px 14px -4px rgba(15, 23, 42, 0.04),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.9);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;
}

/* Suavizado global de bordes puntudos dentro de los paneles operativos */
.panel-operativo-circular .rounded-2xl {
  border-radius: 2rem !important;
}

.panel-operativo-circular .rounded-xl {
  border-radius: 1.5rem !important;
}

.panel-operativo-circular .rounded-lg,
.panel-operativo-circular .rounded-md,
.panel-operativo-circular .rounded {
  border-radius: 1.15rem !important;
}

/* Botones tipo cápsula circular con relieve táctil (excluye controles de video y tarjetas de opción) */
.panel-operativo-circular button:not(.btn-sin-capsula) {
  border-radius: 9999px !important;
  transition: all 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-operativo-circular button:not(:disabled):not(.btn-sin-capsula):hover {
  transform: translateY(-1.5px);
}

.panel-operativo-circular button:not(:disabled):not(.btn-sin-capsula):active {
  transform: translateY(0);
}

/* Campos de texto y selectores tipo cápsula orgánica */
.panel-operativo-circular input[type="text"],
.panel-operativo-circular input[type="search"],
.panel-operativo-circular input[type="number"],
.panel-operativo-circular input[type="password"],
.panel-operativo-circular select {
  border-radius: 9999px !important;
  padding-left: 1.15rem !important;
  padding-right: 1.15rem !important;
  background-color: #f8fafc;
  border-color: #cbd5e1;
  box-shadow: inset 0 2px 4px 0 rgba(15, 23, 42, 0.03);
  transition: all 0.2s ease;
}

.panel-operativo-circular textarea {
  border-radius: 1.65rem !important;
  padding: 1rem 1.2rem !important;
  background-color: #f8fafc;
  border-color: #cbd5e1;
  box-shadow: inset 0 2px 4px 0 rgba(15, 23, 42, 0.03);
  transition: all 0.2s ease;
}

.panel-operativo-circular input:focus,
.panel-operativo-circular select:focus,
.panel-operativo-circular textarea:focus {
  background-color: #ffffff;
  border-color: #26287A !important;
  box-shadow: 0 0 0 4px rgba(38, 40, 122, 0.12) !important;
  outline: none;
}

/* Tablas con contenedor cápsula redondeado y filas suaves */
.panel-operativo-circular table {
  border-collapse: separate;
  border-spacing: 0;
}

/* Anillo circular animado para indicadores radiales */
.anillo-progreso-circular {
  transition: stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1);
}
</style>
