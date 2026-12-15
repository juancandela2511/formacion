<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/formador/PanelOperativoFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza el resumen de monitoreo operativo y acompañamiento individual del
  Formador:
  - En modo `panel_operativo` (`mostrarResumenCabecera = true`) presenta KPIs
    rápidos del grupo, alertas colectivas por área y accesos directos a los
    módulos de trabajo del Formador.
  - Incluye el formulario de "Observación Diaria" y el listado filtrable de
    "Métricas por Persona" (`TarjetaAfinidad`) con estado vacío limpio cuando
    no existen practicantes o la búsqueda no arroja coincidencias.

¿Con qué otros archivos se conecta?
  - Importa `TarjetaAfinidad` desde `../../componentes/TarjetaAfinidad.vue`.
  - Importa `clienteApi` y `SeccionMenuFormador`.
  - Es utilizado por `frontend/src/vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Importamos reactividad de Vue 3, TarjetaAfinidad, clienteApi y modelos.
import { computed, onMounted, ref, watch } from 'vue'
import TarjetaAfinidad from '../../componentes/TarjetaAfinidad.vue'
import type { SeccionMenuFormador } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AlertaColectivaFormador,
  AreaCapacitacion,
  ReporteMetricasAprendiz,
} from '../../tipos/modelos'

// [BLOQUE 2 - PROPIEDADES, EVENTOS Y ESTADOS]:
// Recibimos áreas, reportes y alertas; administramos observación diaria y búsqueda.
const props = defineProps<{
  areas: AreaCapacitacion[]
  reportes: ReporteMetricasAprendiz[]
  alertas: AlertaColectivaFormador[]
  nombreFormador: string
  mostrarResumenCabecera?: boolean
}>()

const emitir = defineEmits<{
  (e: 'actualizado'): void
  (e: 'irSeccion', seccion: SeccionMenuFormador): void
  (e: 'notificarExito', mensaje: string): void
  (e: 'notificarError', mensaje: string): void
}>()

const filtroBusqueda = ref('')
const aprendizObsId = ref(0)
const diaObs = ref(1)
const fortalezas = ref('')
const aReforzar = ref('')
const areaSugerida = ref('')
const temasCreados = ref<Array<{ id: number; nombre: string }>>([])
const observacionTexto = ref('')

onMounted(async () => {
  try {
    temasCreados.value = await clienteApi.listarTemasIa()
    if (temasCreados.value.length > 0) {
      areaSugerida.value = temasCreados.value[0].nombre
    }
  } catch {
    // Silencioso
  }
})

// [BLOQUE 3 - SINCRONIZACIÓN DE VALORES INICIALES Y ACCIONES]:
// Inicializamos selectores por defecto, filtramos practicantes y guardamos observación.
watch(
  () => [props.areas, props.reportes] as const,
  ([_nuevasAreas, nuevosReportes]) => {
    if (nuevosReportes.length > 0 && aprendizObsId.value === 0) {
      aprendizObsId.value = nuevosReportes[0].aprendiz_id
    }
  },
  { immediate: true },
)

const aprendicesFiltrados = computed(() => {
  const q = filtroBusqueda.value.trim().toLowerCase()
  if (!q) return props.reportes
  return props.reportes.filter(
    (r) =>
      r.cedula.toLowerCase().includes(q) ||
      r.nombre_completo.toLowerCase().includes(q) ||
      r.area_mayor_afinidad.toLowerCase().includes(q),
  )
})

const alertasConActividad = computed(() =>
  props.alertas.filter((a) => a.total_respuestas_grupo > 0),
)

const totalAprobados = computed(
  () => props.reportes.filter((r) => r.aprobado_para_ingreso).length,
)

const totalDocumentosIa = computed(() =>
  props.areas.reduce((acc, a) => acc + (a.materiales?.length || 0), 0),
)

async function guardarObservacion(): Promise<void> {
  if (!aprendizObsId.value) {
    emitir('notificarError', 'No hay practicantes disponibles para registrar observación.')
    return
  }
  try {
    await clienteApi.registrarObservacionDiaria({
      aprendiz_id: aprendizObsId.value,
      formador_nombre: props.nombreFormador,
      dia_organigrama: diaObs.value,
      fortalezas_detectadas: fortalezas.value.trim(),
      habilidades_a_reforzar: aReforzar.value.trim(),
      area_sugerida: areaSugerida.value.trim(),
      observacion_detallada: observacionTexto.value.trim(),
    })
    fortalezas.value = ''
    aReforzar.value = ''
    observacionTexto.value = ''
    emitir('notificarExito', 'Observación diaria y área sugerida registradas correctamente.')
    emitir('actualizado')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'Error al guardar observación.')
  }
}
</script>

<!-- [BLOQUE 4 - INTERFAZ OPERATIVA Y SEGUIMIENTO INDIVIDUAL]:
Muestra resumen táctico opcional, formulario de observación y tarjetas con estado vacío limpio. -->
<template>
  <div class="space-y-6">
    <section
      v-if="mostrarResumenCabecera"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md"
    >
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 class="text-lg font-black text-slate-900">Panel Operativo del Formador</h2>
          <p class="text-xs font-semibold text-slate-500">
            Monitoreo en vivo de practicantes, alertas colectivas por área y accesos rápidos.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" @click="emitir('irSeccion', 'contenido_ia')" class="rounded-full bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-700">Material IA ({{ totalDocumentosIa }})</button>
          <button type="button" @click="emitir('irSeccion', 'evaluaciones_quices')" class="rounded-full bg-[#26287A] px-4 py-2 text-xs font-black text-white hover:bg-[#1d2063]">Evaluaciones y Quices</button>
          <button type="button" @click="emitir('irSeccion', 'quices_evaluaciones')" class="rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-black text-[#26287A] hover:bg-indigo-100">Quices y Final</button>
          <button type="button" @click="emitir('irSeccion', 'metricas_general')" class="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-100">Analítica e Informe España</button>
        </div>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <p class="text-[11px] font-black uppercase text-slate-400">Personal en Formación</p>
          <p class="mt-1 text-2xl font-black text-slate-900">{{ reportes.length }}</p>
        </div>
        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p class="text-[11px] font-black uppercase text-emerald-700">Listos para Ingreso</p>
          <p class="mt-1 text-2xl font-black text-emerald-900">{{ totalAprobados }}</p>
        </div>
        <div class="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
          <p class="text-[11px] font-black uppercase text-[#26287A]">Áreas Activas</p>
          <p class="mt-1 text-2xl font-black text-[#26287A]">{{ areas.length }}</p>
        </div>
      </div>

      <div v-if="alertasConActividad.length > 0" class="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="al in alertasConActividad"
          :key="al.area_id"
          class="rounded-2xl border p-3 text-xs"
          :class="al.requiere_refuerzo_formador ? 'border-rose-300 bg-rose-50/70 text-rose-950' : 'border-slate-200 bg-slate-50 text-slate-700'"
        >
          <div class="flex items-center justify-between font-extrabold">
            <span>{{ al.nombre_area }}</span>
            <span class="rounded-full px-2 py-0.5 text-[10px]" :class="al.requiere_refuerzo_formador ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-900'">
              Fallos: {{ al.tasa_fallo_porcentaje }}%
            </span>
          </div>
          <p class="mt-1 text-[11px]">{{ al.mensaje_diagnostico_colectivo }}</p>
        </div>
      </div>
    </section>

    <div class="grid gap-7 xl:grid-cols-12">
      <form @submit.prevent="guardarObservacion" class="space-y-3.5 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-4 ring-emerald-100">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </div>
          <h3 class="text-base font-black text-slate-900">Observación Diaria</h3>
        </div>

        <select v-model.number="aprendizObsId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900">
          <option v-if="reportes.length === 0" :value="0">Sin personal en formación registrado</option>
          <option v-for="r in reportes" :key="r.aprendiz_id" :value="r.aprendiz_id">{{ r.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '') }}</option>
        </select>

        <select v-model.number="diaObs" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-[#26287A]">
          <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
        </select>

        <input v-model="fortalezas" type="text" required placeholder="Fortalezas..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />
        <input v-model="aReforzar" type="text" required placeholder="A reforzar..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />

        <select v-model="areaSugerida" class="w-full rounded-full border border-indigo-300 bg-indigo-50/40 px-4 py-2.5 text-sm font-extrabold text-[#26287A]">
          <option value="">Selecciona un tema creado (opcional)...</option>
          <option v-for="t in temasCreados" :key="t.id" :value="t.nombre">Tema: {{ t.nombre }}</option>
        </select>

        <textarea v-model="observacionTexto" rows="3" required placeholder="Observación detallada..." class="w-full rounded-3xl border border-slate-300 p-3.5 text-sm"></textarea>

        <button type="submit" :disabled="reportes.length === 0" class="w-full rounded-full bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50">
          Guardar Observación
        </button>
      </form>

      <section class="space-y-5 rounded-[2.25rem] border border-slate-200/90 bg-white/95 p-6 shadow-md sm:p-7 xl:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white ring-4 ring-indigo-100">{{ aprendicesFiltrados.length }}</div>
            <h3 class="text-base font-black text-slate-900">Métricas por Persona</h3>
          </div>
          <div class="relative min-w-[220px]">
            <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input v-model="filtroBusqueda" type="search" placeholder="Buscar por nombre, cédula o área..." class="w-full rounded-full border border-slate-300 bg-white py-2 pr-4 pl-9 text-xs font-semibold" />
          </div>
        </div>

        <div v-if="aprendicesFiltrados.length > 0" class="grid gap-5 2xl:grid-cols-2">
          <TarjetaAfinidad
            v-for="rep in aprendicesFiltrados"
            :key="rep.aprendiz_id"
            :reporte="rep"
            :mostrar-profundizar-inicial="true"
            @actualizado="emitir('actualizado')"
          />
        </div>

        <div v-else class="flex flex-col items-center justify-center rounded-[1.85rem] border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
          <div class="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </div>
          <p class="mt-3 text-xs font-black text-slate-800">
            {{ filtroBusqueda.trim() ? 'No se encontraron practicantes para esa búsqueda' : 'Aún no hay practicantes evaluados en seguimiento' }}
          </p>
          <p class="mt-1 text-[11px] font-semibold text-slate-500">
            {{ filtroBusqueda.trim() ? 'Prueba con otro nombre, cédula o área de afinidad.' : 'Registra practicantes para comenzar a monitorear su avance.' }}
          </p>
        </div>
      </section>
    </div>
  </div>
</template>
