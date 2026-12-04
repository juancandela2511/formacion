<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SeccionInformeEspana.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Permite al **Formador** (y al **Supervisor**) cerrar el ciclo de un grupo
  capacitado —liberando la memoria de preguntas y sesiones detalladas— y
  visualizar el **Informe Oficial para España** con el resumen del porcentaje
  que aprobó cada persona, a qué Coordinador de Ontime se entrega y la
  certificación de calidad solicitada.

¿Con qué otros archivos se conecta?
  - Importa `InformeCierreEspana` desde: `frontend/src/tipos/modelos.ts`.
  - Es utilizado por: `VistaFormador.vue` y `VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ref } from 'vue'`) importa la reactividad de Vue 3.
import { ref } from 'vue'
import type { InformeCierreEspana } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos la lista de informes cerrados y controlamos el formulario de cierre.
defineProps<{
  informes: InformeCierreEspana[]
  permitirCerrar?: boolean
  cerrando?: boolean
}>()

const emitir = defineEmits<{
  (
    evento: 'cerrarCiclo',
    datos: { nombreGrupo: string; observacionCalidad: string },
  ): void
}>()

const nombreGrupo = ref<string>('')
const observacionCalidad = ref<string>(
  'El personal capacitado cumple con los estándares de calidad y las características solicitadas por cada Coordinador de Ontime.',
)
const confirmandoCierre = ref<boolean>(false)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Solicitamos confirmación explícita porque cerrar el ciclo archiva y limpia las sesiones activas.
function solicitarConfirmacionCierre(): void {
  if (!nombreGrupo.value.trim()) return
  confirmandoCierre.value = true
}

function enviarCierre(): void {
  emitir('cerrarCiclo', {
    nombreGrupo: nombreGrupo.value.trim(),
    observacionCalidad: observacionCalidad.value.trim(),
  })
  nombreGrupo.value = ''
  confirmandoCierre.value = false
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el generador de cierre y las tarjetas circulares del Informe Oficial para España. -->
<template>
  <div class="grid gap-7" :class="permitirCerrar ? 'xl:grid-cols-12' : 'xl:grid-cols-1'">
    <!-- Formulario de Cierre de Ciclo (Ahorro de Memoria) -->
    <section v-if="permitirCerrar" class="rounded-[2.5rem] border border-indigo-200/90 bg-white p-6 shadow-lg sm:p-7 xl:col-span-4">
      <div class="flex items-center gap-3.5 border-b border-slate-100 pb-4">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md ring-4 ring-indigo-100">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">
            Emitir Informe Oficial 
          </h3>
        </div>
      </div>

      

      <form @submit.prevent="solicitarConfirmacionCierre" class="mt-5 space-y-4">
        <div>
          <label class="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">Nombre de  Grupo</label>
          <input v-model="nombreGrupo" type="text" required placeholder="Ej: Promoción Ontime Madrid Q4" class="w-full rounded-full border border-slate-300 px-4 py-3 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">Certificación de Calidad </label>
          <textarea v-model="observacionCalidad" rows="3" required class="w-full rounded-3xl border border-slate-300 p-4 text-sm"></textarea>
        </div>

        <div v-if="confirmandoCierre" class="space-y-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <p class="font-bold">¿Confirmas el cierre de ciclo para «{{ nombreGrupo }}»?</p>
          <p class="text-[11px] text-amber-800">Esta acción genera el informe consolidado y reinicia el historial de quices para el siguiente grupo.</p>
          <div class="flex gap-2">
            <button type="button" :disabled="cerrando" @click="enviarCierre" class="flex-1 rounded-full bg-rose-600 py-2 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">
              {{ cerrando ? 'Cerrando...' : 'Sí, cerrar ciclo' }}
            </button>
            <button type="button" @click="confirmandoCierre = false" class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">
              Cancelar
            </button>
          </div>
        </div>

        <button v-else type="submit" :disabled="cerrando" class="w-full rounded-full bg-gradient-to-r from-[#26287A] to-indigo-600 py-3.5 text-sm font-black text-white shadow-lg hover:from-[#1e2270] hover:to-indigo-700 disabled:opacity-50">
          {{ cerrando ? 'Cerrando ciclo...' : 'Cerrar Ciclo y Emitir Informe España' }}
        </button>
      </form>
    </section>

    <!-- Listado de Informes Oficiales para España -->
    <section class="space-y-5" :class="permitirCerrar ? 'xl:col-span-8' : ''">
      <div class="flex items-center gap-3.5 rounded-[2rem] border border-slate-200/90 bg-white px-6 py-4 shadow-sm">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-base font-black text-[#26287A] ring-4 ring-indigo-100">
          {{ informes.length }}
        </div>
        <div>
          <h3 class="text-lg font-black text-slate-900">
            Informes Oficiales Emitidos

          </h3>
          
        </div>
      </div>

      <div v-if="informes.length === 0" class="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
          <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        </div>
        <p class="mt-3 text-sm font-black text-slate-800">Aún no se ha cerrado ningún ciclo de formación</p>
      </div>

      <article v-for="inf in informes" :key="inf.id" class="space-y-4 rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span class="rounded-full bg-indigo-100 px-3.5 py-1 text-[11px] font-black text-[#26287A]">
              INFORME OFICIAL ONTIME ESPAÑA
            </span>
            <h4 class="mt-2 text-lg font-black text-slate-900">{{ inf.nombre_grupo }}</h4>
            <p class="text-xs font-semibold text-slate-500">Formador responsable: {{ inf.formador_responsable }}</p>
          </div>
          <div class="flex flex-wrap gap-3 text-center text-xs">
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-slate-200 bg-slate-50">
              <p class="text-[10px] font-bold text-slate-500">Evaluados</p>
              <p class="text-base font-black text-slate-900">{{ inf.total_evaluados }}</p>
            </div>
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
              <p class="text-[10px] font-bold text-emerald-700">Aprobados</p>
              <p class="text-base font-black text-emerald-900">{{ inf.total_aprobados }}</p>
            </div>
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-indigo-200 bg-indigo-50">
              <p class="text-[10px] font-bold text-indigo-700">Promedio</p>
              <p class="text-base font-black text-[#26287A]">{{ inf.promedio_general_porcentaje }}%</p>
            </div>
          </div>
        </div>

        <p class="rounded-full border border-slate-200/80 bg-slate-50 px-5 py-3 text-xs text-slate-700">
          <strong>Calidad Certificada:</strong> {{ inf.observacion_calidad_espana }}
        </p>

        <!-- Entregas agrupadas por Coordinador y Área -->
        <div v-if="inf.entregas_por_coordinador?.length" class="grid gap-3 sm:grid-cols-2">
          <div v-for="(ent, i) in inf.entregas_por_coordinador" :key="i" class="rounded-[1.75rem] border border-slate-200 bg-slate-50/80 p-4 text-xs">
            <div class="flex items-center justify-between font-extrabold text-slate-900">
              <span>Área: {{ ent.area }}</span>
              <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-emerald-900">{{ ent.cantidad_entregada }} entregados</span>
            </div>
            <p class="mt-1.5 text-[#26287A]"><strong>Se entrega a:</strong> {{ ent.coordinador_destino }}</p>
            <p class="mt-1 text-slate-600"><strong>Perfil pedido:</strong> {{ ent.caracteristicas_exigidas }}</p>
          </div>
        </div>

        <!-- Tabla de resumen de porcentaje por persona -->
        <div v-if="inf.resumen_personal?.length" class="overflow-x-auto rounded-[1.75rem] border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#26287A] text-white">
              <tr>
                <th class="px-4 py-3 font-extrabold">Personal</th>
                <th class="px-4 py-3 font-extrabold">% Aprobación</th>
                <th class="px-4 py-3 font-extrabold">Área</th>
                <th class="px-4 py-3 font-extrabold">Coordinador Destino</th>
                <th class="px-4 py-3 font-extrabold">Estándar Calidad</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              <tr v-for="p in inf.resumen_personal" :key="p.aprendiz_id">
                <td class="px-4 py-2.5 font-extrabold text-slate-900">{{ p.nombre_completo }} ({{ p.cedula }})</td>
                <td class="px-4 py-2.5 font-black text-[#26287A]">{{ p.porcentaje_aprobacion }}%</td>
                <td class="px-4 py-2.5 font-semibold">{{ p.area_entrega }}</td>
                <td class="px-4 py-2.5">{{ p.entregado_a_coordinador }}</td>
                <td class="px-4 py-2.5">
                  <span class="rounded-full px-3 py-1 text-[10px] font-black" :class="p.aprobado ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'">
                    {{ p.cumple_calidad_exigida }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </section>
  </div>
</template>
