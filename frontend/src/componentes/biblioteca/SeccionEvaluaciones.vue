<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/SeccionEvaluaciones.vue
---------------------------------------------------------------------------------
Sección 4 de la Biblioteca: Evaluaciones (Diarias opcionales + Final Oficial).
  - Bloque A: Configuración de Quices Diarios (D1..D12, preguntas, alcance por
    día o tema específico) para Formadores, y vista de días activos + acceso
    directo para Aprendices
  - Bloque B: Tarjeta de Evaluación Final Oficial siempre disponible
============================================================================= -->

<script setup lang="ts">
import type { ConfiguracionEvaluaciones } from '../../tipos/modelos'
import type { MaterialTarjetaItem } from './tiposBiblioteca'

defineProps<{
  esFormador: boolean
  configEvaluaciones: ConfiguracionEvaluaciones
  guardandoConfigEval: boolean
  todosMaterialesTarjetas: MaterialTarjetaItem[]
}>()

const emit = defineEmits<{
  (e: 'alternarDia', dia: number): void
  (e: 'guardarConfig'): void
  (e: 'irAQuicesDiarios'): void
  (e: 'irAEvaluacionFinal'): void
}>()
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-12">
    <!-- Bloque A: Evaluaciones Diarias -->
    <div class="space-y-5 rounded-[2.25rem] border border-slate-200 bg-white p-6 shadow-md lg:col-span-7">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="rounded-full bg-teal-100 px-3 py-0.5 text-[10px] font-black uppercase text-teal-900">
            Opcionales según el avance del grupo
          </span>
          <h3 class="mt-1 text-base font-black text-slate-900">Evaluaciones Diarias (D1 a D12)</h3>
        </div>

        <button
          v-if="esFormador"
          type="button"
          @click="configEvaluaciones.evaluaciones_diarias_activas = !configEvaluaciones.evaluaciones_diarias_activas"
          class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
          :class="configEvaluaciones.evaluaciones_diarias_activas ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'"
        >
          <span>{{ configEvaluaciones.evaluaciones_diarias_activas ? 'Diarias Habilitadas' : 'Diarias Pausadas' }}</span>
        </button>
      </div>

      <template v-if="esFormador">
        <div class="space-y-3 text-xs">
          <p class="font-semibold text-slate-600">
            Activa o desactiva qué días del plan tienen evaluación diaria disponible para los aprendices:
          </p>
          <div class="grid grid-cols-4 gap-2 sm:grid-cols-6">
            <button
              v-for="d in 12"
              :key="d"
              type="button"
              @click="emit('alternarDia', d)"
              class="rounded-full border py-2 text-xs font-black transition"
              :class="
                configEvaluaciones.dias_habilitados.includes(d)
                  ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              "
            >
              D{{ d }} {{ configEvaluaciones.dias_habilitados.includes(d) ? '✓' : '' }}
            </button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <label class="font-extrabold text-slate-800">Preguntas por cada Quiz Diario:</label>
            <input
              v-model.number="configEvaluaciones.preguntas_por_quiz_diario"
              type="number"
              min="3"
              max="20"
              class="w-24 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-center font-black text-[#26287A]"
            />
          </div>

          <div class="space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
            <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
              ¿Qué evalúa el Quiz Diario?
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                @click="configEvaluaciones.modo_quiz_diario = 'todos_temas_dia'; configEvaluaciones.material_diario_id = null"
                class="rounded-full px-4 py-1.5 text-xs font-black transition"
                :class="
                  (configEvaluaciones.modo_quiz_diario || 'todos_temas_dia') === 'todos_temas_dia'
                    ? 'bg-[#26287A] text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700'
                "
              >
                Todos los temas subidos del Día
              </button>
              <button
                type="button"
                @click="configEvaluaciones.modo_quiz_diario = 'tema_especifico'"
                class="rounded-full px-4 py-1.5 text-xs font-black transition"
                :class="
                  configEvaluaciones.modo_quiz_diario === 'tema_especifico'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700'
                "
              >
                Un tema / tarjeta específica subida
              </button>
            </div>

            <select
              v-if="configEvaluaciones.modo_quiz_diario === 'tema_especifico'"
              v-model.number="configEvaluaciones.material_diario_id"
              class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold"
            >
              <option :value="null">Selecciona la tarjeta de tema específico...</option>
              <option v-for="mat in todosMaterialesTarjetas" :key="mat.id" :value="mat.id">
                [Día {{ mat.dia_organigrama }} · {{ mat.nombre_area }}] {{ mat.tema_especifico }} — {{ mat.titulo_documento }}
              </option>
            </select>
          </div>

          <button
            type="button"
            :disabled="guardandoConfigEval"
            @click="emit('guardarConfig')"
            class="w-full rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
          >
            {{ guardandoConfigEval ? 'Guardando...' : 'Guardar Configuración de Evaluaciones' }}
          </button>
        </div>
      </template>

      <template v-else>
        <p class="text-xs text-slate-600">
          {{
            configEvaluaciones.evaluaciones_diarias_activas
              ? `Tienes ${configEvaluaciones.dias_habilitados.length} día(s) habilitados por tu Formador (${configEvaluaciones.preguntas_por_quiz_diario} preguntas por quiz).`
              : 'Las evaluaciones diarias están pausadas temporalmente por el Formador.'
          }}
        </p>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="d in configEvaluaciones.dias_habilitados"
            :key="d"
            class="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-black text-teal-900"
          >
            Día {{ d }} activo
          </span>
        </div>
        <button
          v-if="configEvaluaciones.evaluaciones_diarias_activas"
          type="button"
          @click="emit('irAQuicesDiarios')"
          class="rounded-full bg-teal-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-teal-700"
        >
          Ir a Quices Diarios →
        </button>
      </template>
    </div>

    <!-- Bloque B: Evaluación Final Oficial -->
    <div class="flex flex-col justify-between rounded-[2.25rem] border-2 border-[#26287A]/20 bg-gradient-to-br from-[#26287A] to-slate-900 p-6 text-white shadow-xl lg:col-span-5">
      <div class="space-y-3">
        <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-[10px] font-black uppercase text-emerald-200">
          Siempre disponible como opción de cierre
        </span>
        <h3 class="text-lg font-black">Quiz / Evaluación Final Oficial</h3>
        <p class="text-xs leading-relaxed text-indigo-100/90">
          La Evaluación Final permanece habilitada en todo momento para certificar el dominio del aprendiz (nota mínima 85% y supervisión por cámara anti-fraude).
        </p>
      </div>

      <div class="mt-6">
        <button
          v-if="!esFormador"
          type="button"
          @click="emit('irAEvaluacionFinal')"
          class="w-full rounded-full bg-emerald-500 py-3 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
        >
          Presentar Evaluación Final Oficial →
        </button>
        <p v-else class="rounded-2xl border border-white/15 bg-white/10 p-3 text-center text-[11px] font-bold text-indigo-100">
          Estado: Activa permanentemente para cierre de formación
        </p>
      </div>
    </div>
  </div>
</template>
