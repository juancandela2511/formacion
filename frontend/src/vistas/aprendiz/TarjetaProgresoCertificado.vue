<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/TarjetaProgresoCertificado.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Muestra la barra de avance real del aprendiz (% de módulos completados,
  promedio de evaluaciones) y habilita el botón oficial para abrir/descargar
  su Certificado de Capacitación en PDF/HTML.

¿Con qué otros archivos se conecta?
  - Importa `usarSesionUsuario` desde `../../estados/sesion_usuario`.
  - Importa `clienteApi` desde `../../servicios/cliente_api`.
  - Montado en: `../VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import type { ResumenProgresoAprendiz } from '../../servicios/api/api_progreso_lms'
import { clienteApi } from '../../servicios/cliente_api'

const { usuarioActual } = usarSesionUsuario()
const progreso = ref<ResumenProgresoAprendiz | null>(null)
const cargando = ref(false)

const urlCertificado = computed(() =>
  usuarioActual.value ? clienteApi.obtenerUrlCertificadoUsuario(usuarioActual.value.id) : '#',
)

/** Consulta el avance real y elegibilidad de certificado del aprendiz activo. */
async function cargarProgreso(): Promise<void> {
  if (!usuarioActual.value) return
  cargando.value = true
  try {
    progreso.value = await clienteApi.obtenerProgresoUsuario(usuarioActual.value.id)
  } catch {
    progreso.value = null
  } finally {
    cargando.value = false
  }
}

onMounted(cargarProgreso)
</script>

<template>
  <section
    v-if="usuarioActual && progreso"
    class="rounded-[2rem] border border-indigo-200/80 bg-gradient-to-r from-[#1e2478] via-[#26287A] to-emerald-800 p-5 text-white shadow-lg"
  >
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="space-y-1">
        <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
          Seguimiento Real LMS · Progreso de Capacitación
        </span>
        <h3 class="text-base font-black">
          Avance acumulado: {{ progreso.porcentaje_avance }}% ({{ progreso.total_completados }} de {{ progreso.total_recursos }} módulos)
        </h3>
        <p class="text-xs text-indigo-100/90">
          Mejor Prueba Final: <strong>{{ (progreso as any).mejor_puntaje_final ?? progreso.promedio_evaluaciones }} / 100 pts</strong>
          · Mínimo para aprobar: <strong>{{ (progreso as any).puntaje_minimo_aprobacion_final ?? 85 }} / 100 pts</strong>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <a
          v-if="progreso.elegible_certificado"
          :href="urlCertificado"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-2 rounded-full bg-amber-300 px-5 py-2.5 text-xs font-black text-slate-950 shadow-md transition hover:bg-amber-200"
        >
          <span>🎓 Descargar Constancia</span>
        </a>
        <span
          v-else
          class="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold text-indigo-100"
        >
          Aprueba la Prueba Final con mínimo {{ (progreso as any).puntaje_minimo_aprobacion_final ?? 85 }} / 100 pts para descargar tu constancia
        </span>
      </div>
    </div>

    <div class="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-950/35">
      <div
        class="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-300 transition-all duration-500"
        :style="{ width: `${Math.max(4, progreso.porcentaje_avance)}%` }"
      />
    </div>
  </section>
</template>
