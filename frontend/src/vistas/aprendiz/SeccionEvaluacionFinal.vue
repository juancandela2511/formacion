<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/SeccionEvaluacionFinal.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Pestaña de Certificación Final Oficial (nota mínima 85% con ascenso
  automático de Practicante a Colaborador) y ejecución supervisada con cámara.

¿Con qué otros archivos se conecta?
  - Renderiza `./PantallaQuizProctoring.vue`.
  - Consumido por: `../VistaAprendiz.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - CONTRATOS]:
import type { PreguntaQuiz } from '../../tipos/modelos'
import PantallaQuizProctoring from './PantallaQuizProctoring.vue'

defineProps<{
  generandoQuiz: boolean
  tieneQuizActivo: boolean
  modoEvaluacionFinal: boolean
  mensajeError: string
  preguntasQuiz: PreguntaQuiz[]
  indiceActual: number
  enviandoRespuesta: boolean
  bloqueadoPorCamara: boolean
  personasDetectadas: number
  motivoBloqueoCamara: string
  mensajeAscenso: string
}>()

const emitir = defineEmits<{
  (evento: 'iniciarFinal'): void
  (evento: 'cambioBloqueo', datos: { bloqueado: boolean; personasDetectadas: number; motivo: string }): void
  (evento: 'responder', datos: { preguntaId: number; indiceElegido: number; tiempoSegundos: number }): void
  (evento: 'irIndice', nuevoIndice: number): void
}>()

const componentesCertificacion = [
  { codigo: 'Componente 1', titulo: 'Dominio Teórico' },
  { codigo: 'Componente 2', titulo: 'Aplicativos Operativos' },
  { codigo: 'Componente 3', titulo: 'Casos Integrados' },
  { codigo: 'Componente 4', titulo: 'Atención y Protocolo' },
]
</script>

<!-- [BLOQUE 2 - PORTADA Y EXAMEN FINAL]: -->
<template>
  <div class="space-y-6">
    <section class="rounded-[2.25rem] border-2 border-[#26287A]/20 bg-gradient-to-br from-[#26287A] via-[#21256b] to-slate-900 p-7 text-white shadow-xl sm:p-8">
      <div class="flex flex-wrap items-start justify-between gap-6">
        <div class="max-w-2xl space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-indigo-100">
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
              Certificación Final Ontime
            </span>
            <span class="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-black text-emerald-200">
              Nota mínima aprobatoria: 85%
            </span>
          </div>

          <h2 class="text-2xl font-black tracking-tight">Evaluación Final Oficial de Certificación</h2>
          <p class="text-xs leading-relaxed text-indigo-100/90">
            Define tu calificación definitiva y afinidad operativa real en Coordinación. Exige supervisión activa por cámara y pantalla completa durante todo el examen. Al alcanzar el 85% o más, tu rol asciende automáticamente a Colaborador.
          </p>

          <div class="grid gap-2.5 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div v-for="comp in componentesCertificacion" :key="comp.codigo" class="rounded-2xl border border-white/15 bg-white/10 p-3">
              <p class="text-[10px] font-black uppercase text-emerald-300">{{ comp.codigo }}</p>
              <p class="mt-0.5 text-xs font-extrabold">{{ comp.titulo }}</p>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-stretch gap-3 sm:min-w-[240px]">
          <button
            type="button"
            :disabled="generandoQuiz || tieneQuizActivo"
            @click="emitir('iniciarFinal')"
            class="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 py-3.5 text-xs font-black text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
            <span>{{ generandoQuiz && modoEvaluacionFinal ? 'Preparando Examen...' : 'Iniciar Evaluación Final' }}</span>
          </button>
          <p class="text-center text-[11px] font-semibold text-indigo-200">
            Cámara anti-fraude activa · Chat IA bloqueado durante el examen
          </p>
        </div>
      </div>

      <p v-if="mensajeError" class="mt-4 rounded-full border border-rose-400/40 bg-rose-500/20 px-5 py-2.5 text-xs font-extrabold text-rose-100">
        {{ mensajeError }}
      </p>
    </section>

    <PantallaQuizProctoring
      v-if="modoEvaluacionFinal && preguntasQuiz.length > 0"
      :preguntas="preguntasQuiz"
      :indice-actual="indiceActual"
      :enviando-respuesta="enviandoRespuesta"
      :bloqueado-por-camara="bloqueadoPorCamara"
      :personas-detectadas="personasDetectadas"
      :motivo-bloqueo-camara="motivoBloqueoCamara"
      :es-final="true"
      :mensaje-ascenso="mensajeAscenso"
      @cambio-bloqueo="emitir('cambioBloqueo', $event)"
      @responder="emitir('responder', $event)"
      @ir-indice="emitir('irIndice', $event)"
    />
  </div>
</template>
