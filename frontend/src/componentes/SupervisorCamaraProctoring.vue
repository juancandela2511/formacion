<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SupervisorCamaraProctoring.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Vigilancia biométrica por cámara web en tiempo real (Proctoring Anti-Fraude)
  durante quices diarios y evaluación final. Muestra el visor en vivo, el motor
  de detección activo y el botón de reintento si la cámara fue denegada.

¿Con qué otros archivos se conecta?
  - Usa la lógica de cámara y detección desde: `./proctoring/usar_proctoring_camara.ts`.
  - Consumido por: `../vistas/aprendiz/PantallaQuizProctoring.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS Y COMPOSABLE DE PROCTORING]:
import { usarProctoringCamara } from './proctoring/usar_proctoring_camara'

const propiedades = defineProps<{ activo: boolean }>()

const emitir = defineEmits<{
  (
    evento: 'cambioBloqueo',
    datos: { bloqueado: boolean; personasDetectadas: number; motivo: string },
  ): void
}>()

const {
  videoRef,
  canvasOverlayRef,
  camaraConectada,
  camaraDenegada,
  personasEnPantalla,
  motorDeteccionActivo,
  mensajeEstadoCamara,
  iniciarCamara,
} = usarProctoringCamara(
  () => propiedades.activo,
  (datos) => emitir('cambioBloqueo', datos),
)
</script>

<!-- [BLOQUE 2 - VISOR DE PROCTORING EN VIVO]: -->
<template>
  <section
    class="rounded-[2.25rem] border p-5 shadow-md transition"
    :class="
      camaraDenegada || personasEnPantalla !== 1
        ? 'border-rose-400 bg-rose-50 text-rose-950'
        : 'border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/50 text-slate-800'
    "
  >
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <div class="relative h-24 w-36 overflow-hidden rounded-[1.5rem] border-2 border-slate-800 bg-slate-950 shadow-md ring-4 ring-emerald-200/60">
          <video ref="videoRef" autoplay playsinline muted class="h-full w-full object-cover"></video>
          <canvas ref="canvasOverlayRef" class="pointer-events-none absolute inset-0 h-full w-full object-cover"></canvas>
          <div class="absolute top-1.5 left-1.5 flex items-center gap-1 rounded-full bg-slate-900/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
            <span class="h-2 w-2 rounded-full" :class="personasEnPantalla === 1 ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500 animate-ping'"></span>
            <span>{{ personasEnPantalla }} {{ personasEnPantalla === 1 ? 'rostro' : 'rostros' }}</span>
          </div>
        </div>

        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black"
              :class="personasEnPantalla === 1 && !camaraDenegada ? 'bg-emerald-200 text-emerald-950' : 'bg-rose-600 text-white'"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span>
                {{
                  camaraDenegada
                    ? 'CÁMARA REQUERIDA PARA EVALUAR'
                    : personasEnPantalla === 1
                      ? 'CÁMARA EN VIVO: 1 SOLA PERSONA'
                      : personasEnPantalla === 0
                        ? 'BLOQUEO: SIN ROSTRO EN CÁMARA'
                        : `BLOQUEO DE SEGURIDAD: ${personasEnPantalla} PERSONAS`
                }}
              </span>
            </span>
            <span class="rounded-full bg-slate-200/80 px-3 py-1 text-[10px] font-bold text-slate-700">
              Motor: {{ motorDeteccionActivo }}
            </span>
          </div>
          <p class="mt-1.5 text-xs font-bold">{{ mensajeEstadoCamara }}</p>
        </div>
      </div>

      <button
        v-if="camaraDenegada || !camaraConectada"
        type="button"
        @click="iniciarCamara"
        class="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-rose-700"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
          <path d="M21 2v6h-6" />
          <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
          <path d="M3 22v-6h6" />
          <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        </svg>
        <span>Reintentar Cámara</span>
      </button>
    </div>
  </section>
</template>
