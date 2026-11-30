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
import PortadaCuadernoScroll from './componentes/PortadaCuadernoScroll.vue'
import { usarSesionUsuario } from './estados/sesion_usuario'
import VistaAprendiz from './vistas/VistaAprendiz.vue'
import VistaCoordinador from './vistas/VistaCoordinador.vue'
import VistaFormador from './vistas/VistaFormador.vue'
import VistaInicioSesion from './vistas/VistaInicioSesion.vue'
import VistaSupervisor from './vistas/VistaSupervisor.vue'

const { estaAutenticado, rolActivo, seccionFormadorActiva } = usarSesionUsuario()
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-800">
    <!-- Sin sesión: Login intacto -->
    <VistaInicioSesion v-if="!estaAutenticado" />

    <!-- Con sesión iniciada:
         - Cuando seccionFormadorActiva === 'home' -> Muestra ÚNICAMENTE la animación de scroll (Home).
         - Cuando entra a cualquier otra parte del menú -> La animación de scroll NO está y se muestra solo esa sección. -->
    <template v-else>
      <BarraNavegacion />
      <PortadaCuadernoScroll v-if="seccionFormadorActiva === 'home'" />

      <div v-else id="panel-operativo-rol">
        <VistaSupervisor v-if="rolActivo === 'supervisor'" />
        <VistaCoordinador v-else-if="rolActivo === 'coordinador'" />
        <VistaFormador v-else-if="rolActivo === 'formador'" />
        <VistaAprendiz v-else />
      </div>
    </template>

    <!-- Herramienta de desarrollo: haz clic en cualquier parte de la app para ir al código -->
    <InspectorCodigoDev />
  </div>
</template>
