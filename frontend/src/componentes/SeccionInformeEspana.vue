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

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí emitimos la orden de cierre de ciclo al componente padre.
function enviarCierre(): void {
  emitir('cerrarCiclo', {
    nombreGrupo: nombreGrupo.value.trim(),
    observacionCalidad: observacionCalidad.value.trim(),
  })
  nombreGrupo.value = ''
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el generador de cierre y las tablas del Informe para España. -->
<template>
  <div class="grid gap-6" :class="permitirCerrar ? 'lg:grid-cols-3' : 'lg:grid-cols-1'">
    <!-- Formulario de Cierre de Ciclo (Ahorro de Memoria) -->
    <section v-if="permitirCerrar" class="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
      <span class="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-extrabold text-indigo-900">
        Cierre de Grupo &amp; Optimización de Memoria
      </span>
      <h3 class="mt-2 text-base font-bold text-slate-900">
        Cerrar Ciclo y Generar Informe para España
      </h3>
      <p class="mt-1 text-xs text-slate-500">
        Al cerrar el ciclo se guarda solo el resumen de porcentaje con que pasó cada persona y a quién se entrega, borrando el resto para ahorrar memoria.
      </p>

      <form @submit.prevent="enviarCierre" class="mt-4 space-y-3">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-700">Nombre del Grupo</label>
          <input v-model="nombreGrupo" type="text" required placeholder="Ej: Promoción Ontime" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-700">Certificación de Calidad para España</label>
          <textarea v-model="observacionCalidad" rows="3" required class="w-full rounded-xl border border-slate-300 p-2.5 text-sm"></textarea>
        </div>
        <button type="submit" :disabled="cerrando" class="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">
          {{ cerrando ? 'Cerrando ciclo...' : 'Cerrar Ciclo y Emitir Informe España' }}
        </button>
      </form>
    </section>

    <!-- Listado de Informes Oficiales para España -->
    <section class="space-y-4" :class="permitirCerrar ? 'lg:col-span-2' : ''">
      <h3 class="text-base font-bold text-slate-900">
        Informes Oficiales para España ({{ informes.length }})
      </h3>

      <div v-if="informes.length === 0" class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
        Aún no se ha cerrado ningún ciclo de formación.
      </div>

      <article v-for="inf in informes" :key="inf.id" class="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-900">
              INFORME ONTIME ESPAÑA
            </span>
            <h4 class="mt-1 text-base font-extrabold text-slate-900">{{ inf.nombre_grupo }}</h4>
            <p class="text-xs text-slate-500">Formador: {{ inf.formador_responsable }}</p>
          </div>
          <div class="flex gap-2 text-center text-xs">
            <div class="rounded-xl bg-slate-50 px-3 py-1.5">
              <p class="text-[10px] text-slate-500">Evaluados</p>
              <p class="font-extrabold text-slate-900">{{ inf.total_evaluados }}</p>
            </div>
            <div class="rounded-xl bg-emerald-50 px-3 py-1.5">
              <p class="text-[10px] text-emerald-700">Aprobados</p>
              <p class="font-extrabold text-emerald-900">{{ inf.total_aprobados }}</p>
            </div>
            <div class="rounded-xl bg-indigo-50 px-3 py-1.5">
              <p class="text-[10px] text-indigo-700">Promedio</p>
              <p class="font-extrabold text-indigo-900">{{ inf.promedio_general_porcentaje }}%</p>
            </div>
          </div>
        </div>

        <p class="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">
          <strong>Calidad Certificada:</strong> {{ inf.observacion_calidad_espana }}
        </p>

        <!-- Entregas agrupadas por Coordinador y Área -->
        <div v-if="inf.entregas_por_coordinador?.length" class="grid gap-2 sm:grid-cols-2">
          <div v-for="(ent, i) in inf.entregas_por_coordinador" :key="i" class="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
            <div class="flex justify-between font-bold text-slate-900">
              <span>Área: {{ ent.area }}</span>
              <span class="text-emerald-800">{{ ent.cantidad_entregada }} entregados</span>
            </div>
            <p class="mt-0.5 text-indigo-800"><strong>Se entrega a:</strong> {{ ent.coordinador_destino }}</p>
            <p class="mt-0.5 text-slate-600"><strong>Perfil pedido:</strong> {{ ent.caracteristicas_exigidas }}</p>
          </div>
        </div>

        <!-- Tabla de resumen de porcentaje por persona -->
        <div v-if="inf.resumen_personal?.length" class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="border-b bg-slate-50 text-slate-600">
              <tr>
                <th class="p-2">Personal</th>
                <th class="p-2">% Pasó</th>
                <th class="p-2">Área</th>
                <th class="p-2">Se Entrega a</th>
                <th class="p-2">Calidad</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr v-for="p in inf.resumen_personal" :key="p.aprendiz_id">
                <td class="p-2 font-bold">{{ p.nombre_completo }} ({{ p.cedula }})</td>
                <td class="p-2 font-extrabold text-indigo-700">{{ p.porcentaje_aprobacion }}%</td>
                <td class="p-2 font-semibold">{{ p.area_entrega }}</td>
                <td class="p-2">{{ p.entregado_a_coordinador }}</td>
                <td class="p-2">
                  <span class="rounded-full px-2 py-0.5 text-[10px] font-bold" :class="p.aprobado ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'">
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
