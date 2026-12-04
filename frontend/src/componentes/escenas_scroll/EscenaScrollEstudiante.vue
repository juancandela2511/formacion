<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/escenas_scroll/EscenaScrollEstudiante.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el **Cuaderno 3D con volumen real** (grosor de hojas, lomo con
  anillos, tapa de doble cara y tarjetas emergentes de Call Center y Back Office)
  exclusivamente para el rol **Estudiante / Aprendiz**, usando el tono **Azul
  Índigo Corporativo Contigo (`#26287A` -> `#131547`)**.

¿Con qué otros archivos se conecta?
  - Importa `LogoContigo` desde: `frontend/src/componentes/LogoContigo.vue`.
  - Es montado por: `frontend/src/componentes/PortadaCuadernoScroll.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed } from 'vue'`) importa las
// propiedades calculadas reactivas de Vue 3.
import { computed } from 'vue'
import LogoContigo from '../LogoContigo.vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos el progreso suavizado del scroll (0 a 1) y el nombre del estudiante.
const propiedades = defineProps<{
  progreso: number
  nombreUsuario: string
}>()

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos la curva de apertura de la tapa 3D (-166°) y la emergencia de tarjetas.
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

const anguloTapa = computed(() => -(easeInOutCubic(Math.min(1, propiedades.progreso * 1.12)) * 166))
const inclinacionX = computed(() => 24 - propiedades.progreso * 8)
const rotacionY = computed(() => -18 + propiedades.progreso * 14)
const rotacionZ = computed(() => -9 + propiedades.progreso * 9)
const desplazamientoX = computed(() => propiedades.progreso * 85)
const emergencia = computed(() => {
  if (propiedades.progreso < 0.16) return 0
  return easeInOutCubic(Math.min(1, (propiedades.progreso - 0.16) / 0.68))
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos en pantalla el cuaderno 3D con grosor de hojas y tarjetas de Back Office. -->
<template>
  <div class="relative flex h-[430px] items-center justify-center">
    <!-- Tarjetas flotantes de Call Center y Back Office -->
    <div class="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" :style="{ opacity: emergencia }">
      <div
        class="absolute flex items-center gap-2.5 rounded-2xl border border-sky-300/60 bg-[#161852]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
        :style="{ transform: `translate3d(${-45 - emergencia * 145}px, ${-25 - emergencia * 95}px, 50px) scale(${0.6 + emergencia * 0.4})` }"
      >
        <span class="rounded-lg bg-sky-400/20 px-2 py-1 font-mono text-xs font-black text-sky-300">#BO</span>
        <div class="text-left">
          <p class="text-[11px] font-black text-white">TICKETS BACK OFFICE</p>
          <p class="text-[10px] text-indigo-200">Facturación · Siniestros · SLA</p>
        </div>
      </div>

      <div
        class="absolute flex items-center gap-2.5 rounded-2xl border border-emerald-300/60 bg-[#161852]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
        :style="{ transform: `translate3d(${40 + emergencia * 125}px, ${-30 - emergencia * 100}px, 60px) scale(${0.6 + emergencia * 0.4})` }"
      >
        <span class="rounded-lg bg-emerald-400/20 px-2 py-1 text-xs font-black text-emerald-300">FCR</span>
        <div class="text-left">
          <p class="text-[11px] font-black text-white">CONTACT CENTER &amp; ATC</p>
          <p class="text-[10px] text-indigo-200">ATC Padua · Acotral · Recogidas</p>
        </div>
      </div>

      <div
        class="absolute flex items-center gap-2.5 rounded-2xl border border-amber-300/60 bg-[#161852]/95 px-3.5 py-2 shadow-xl backdrop-blur-md"
        :style="{ transform: `translate3d(${50 + emergencia * 135}px, ${35 + emergencia * 85}px, 50px) scale(${0.6 + emergencia * 0.4})` }"
      >
        <span class="rounded-lg bg-amber-400/20 p-1.5 text-amber-300">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
        </span>
        <div class="text-left">
          <p class="text-[10px] font-extrabold text-amber-300">BANDEJA CORPORATIVA</p>
          <p class="text-[11px] font-bold text-white">Protocolo Correo &amp; Escalado</p>
        </div>
      </div>
    </div>

    <!-- Cuaderno 3D con volumen real -->
    <div class="relative flex items-center justify-center" style="perspective: 1800px">
      <div
        class="relative h-[335px] w-[270px] will-change-transform"
        :style="{
          transformStyle: 'preserve-3d',
          transform: `translate3d(${desplazamientoX}px, 0, 0) rotateX(${inclinacionX}deg) rotateY(${rotacionY}deg) rotateZ(${rotacionZ}deg)`,
        }"
      >
        <!-- Sombra en mesa y contratapa trasera -->
        <div class="pointer-events-none absolute -bottom-6 right-0 h-full rounded-3xl bg-black/55 blur-2xl" :style="{ width: `${100 + emergencia * 85}%`, transform: 'translateZ(-26px)' }"></div>
        <div class="absolute inset-0 rounded-r-3xl rounded-l-md border-2 border-[#151750] bg-[#151750]" style="transform: translateZ(-16px)"></div>

        <!-- Canto volumétrico de 80 hojas apiladas -->
        <div class="absolute inset-y-1.5 -right-3 w-3.5 rounded-r border border-slate-300" style="transform: rotateY(75deg) translateZ(-5px); background: repeating-linear-gradient(90deg,#f8fafc 0px,#f8fafc 1.5px,#cbd5e1 1.5px,#cbd5e1 3px)"></div>
        <div class="absolute inset-x-2 -bottom-2.5 h-3 rounded-b border border-slate-300" style="transform: rotateX(-75deg) translateZ(-5px); background: repeating-linear-gradient(0deg,#f8fafc 0px,#f8fafc 1.5px,#cbd5e1 1.5px,#cbd5e1 3px)"></div>

        <!-- Página Derecha: Manual Back Office & Call Center -->
        <div class="absolute inset-0 rounded-r-2xl border border-slate-300 bg-[#fdfcf7] p-4 text-slate-800" style="transform: translateZ(-2px)">
          <div class="flex h-full flex-col justify-between rounded-xl border border-indigo-200 p-3">
            <div class="flex items-center justify-between border-b border-indigo-200 pb-1 text-[10px] font-black text-[#26287A]">
              <span>MANUAL BACK OFFICE</span>
              <span class="rounded bg-[#26287A] px-1.5 py-0.5 text-[9px] text-white">SLA &lt; 15s</span>
            </div>
            <div class="space-y-2 text-[9px]">
              <div class="rounded border border-indigo-200 bg-white p-2 font-bold text-[#26287A]">
                Llamada / Correo → Triaje B.O. → Cierre FCR
              </div>
              <div class="rounded border border-indigo-200 bg-indigo-50/70 p-2 text-slate-700">
                <strong>Operaciones:</strong> Coca-Cola · Acotral · Siniestros · Facturación · ATC Padua · Recogidas · Top &amp; Premium
              </div>
            </div>
            <div class="flex justify-between border-t border-indigo-200 pt-1 text-[9px] font-bold text-[#26287A]">
              <span>Contigo Call Center</span>
              <span>Hoja 02</span>
            </div>
          </div>
          <!-- Lápiz lateral -->
          <div class="absolute -right-4 top-1/2 flex h-32 w-3 -translate-y-1/2 flex-col rounded-full bg-amber-400 shadow">
            <div class="h-3 w-full rounded-t-full bg-rose-400"></div>
            <div class="my-auto -ml-1 h-9 w-4 rounded bg-[#26287A]"></div>
          </div>
        </div>

        <!-- Tapa Dura de Doble Cara (Exterior + Página Izquierda Interior) -->
        <div class="absolute inset-0 origin-left will-change-transform" :style="{ transformStyle: 'preserve-3d', transform: `rotateY(${anguloTapa}deg)` }">
          <!-- Portada Exterior -->
          <div class="absolute inset-0 rounded-r-3xl rounded-l-md border-2 border-[#3b3f9e] p-5 shadow-2xl" style="backface-visibility: hidden; background: linear-gradient(145deg, #2e3180 0%, #26287a 55%, #181a57 100%)">
            <div class="flex h-full flex-col justify-between pl-2">
              <span class="text-[10px] font-extrabold text-sky-200">CUADERNO DEL ESTUDIANTE</span>
              <div class="rounded-2xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-lg">
                <LogoContigo modo="completo" :tamano-dibujo="32" />
                <p class="mt-2 border-t pt-1 text-[10px] font-bold text-[#26287A]">{{ nombreUsuario }}</p>
              </div>
              <span class="text-center text-[10px] text-sky-200">Desliza para abrir →</span>
            </div>
          </div>

          <!-- Página Izquierda Interior -->
          <div class="absolute inset-0 rounded-l-2xl border-2 border-[#26287A] bg-[#fdfcf7] p-4 text-slate-800 shadow-2xl" style="backface-visibility: hidden; transform: rotateY(180deg)">
            <div class="flex h-full flex-col justify-between rounded-xl border border-indigo-200 p-3 text-[9px]">
              <span class="border-b pb-1 font-mono text-[10px] font-black text-[#26287A]">PROTOCOLO DE GESTIÓN</span>
              <div class="space-y-2 text-left text-slate-700">
                <p><strong>1.</strong> Validar ID de albarán/expedición.</p>
                <p><strong>2.</strong> Clasificar ticket Back Office.</p>
                <p><strong>3.</strong> Responder correo cumpliendo SLA.</p>
              </div>
              <span class="border-t pt-1 font-bold text-[#26287A]">Hoja 01 · El Conocimiento es Poder</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
