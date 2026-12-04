<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/Aplicacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Componente contenedor raíz de Vue 3:
  - En modo App PC (`/?modo=app_pc`) muestra `PanelNotificacionesEscritorio`.
  - Sin sesión activa muestra `VistaInicioSesion.vue`.
  - Con sesión activa alterna entre la portada 3D (`PortadaCuadernoScroll.vue`)
    y la vista operativa del rol autenticado sobre el sistema de diseño
    modular importado en `principal.ts` (`sistema_diseno.css`).

¿Con qué otros archivos se conecta?
  - Estados: `sesion_usuario.ts` e `instalador_app_pc.ts`.
  - Vistas por rol en: `frontend/src/vistas/`.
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
    <VistaInicioSesion v-if="!estaAutenticado" />

    <template v-else>
      <BarraNavegacion />
      <PortadaCuadernoScroll v-if="seccionFormadorActiva === 'home'" />

      <div
        v-else
        id="panel-operativo-rol"
        class="panel-operativo-circular relative min-h-[calc(100vh-5rem)] w-full overflow-x-hidden pb-14"
      >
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
    </template>

    <ModalInstalarAppPc />
    <InspectorCodigoDev />
  </div>
</template>
