<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaSupervisor.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel principal del **Velador / Supervisor (`jcandela@ontime.es`)** en Vue 3,
  **centrado primordialmente en la vista de Métricas**:
  1. **Métricas Globales y por Área (Vista Principal)**: Muestra de inmediato
     qué tan bien o mal está preparado el personal, total de respuestas BIEN vs.
     MAL, alertas de áreas donde el grupo falla, la demanda solicitada por los
     Coordinadores y la lista de practicantes con el botón **"🔍 Profundizar más
     a fondo"**.
  2. Incluye un selector superior limpio para cambiar cuando lo necesite a
     **Informes para España** o **Usuarios y Permisos**, manteniendo la pantalla
     principal 100% dedicada a las métricas.

¿Con qué otros archivos se conecta?
  - Importa `TarjetaAfinidad`, `GestorUsuariosPermisos` y `SeccionInformeEspana`.
  - Importa `clienteApi` desde: `frontend/src/servicios/cliente_api.ts`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onMounted, ref, watch } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onMounted, ref, watch } from 'vue'
import GestorUsuariosPermisos from '../componentes/GestorUsuariosPermisos.vue'
import PanelAnaliticaSenior from '../componentes/PanelAnaliticaSenior.vue'
import SeccionInformeEspana from '../componentes/SeccionInformeEspana.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AnaliticaSeniorCompleta,
  AreaCapacitacion,
  DatosCrearUsuario,
  InformeCierreEspana,
  ResumenGlobalSupervisor,
  UsuarioAutenticado,
} from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí priorizamos la vista `'metricas'` como foco principal del Supervisor.
type SeccionSupervisor = 'metricas' | 'informes_espana' | 'usuarios_permisos'
const seccionActiva = ref<SeccionSupervisor>('metricas')

const resumen = ref<ResumenGlobalSupervisor | null>(null)
const analiticaSenior = ref<AnaliticaSeniorCompleta | null>(null)
const demandasCoordinadores = ref<AreaCapacitacion[]>([])
const listaUsuarios = ref<UsuarioAutenticado[]>([])
const informesEspana = ref<InformeCierreEspana[]>([])
const filtroAprendiz = ref('')
const expandirTodosAFondo = ref(true)
const incluirDiariosDashboard = ref(true)
const cargandoMetricas = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos los totales globales de aciertos/fallos y cargamos los reportes.
async function cargarDatosVelador(): Promise<void> {
  cargandoMetricas.value = true
  try {
    const incluir = incluirDiariosDashboard.value
    const resultados = await Promise.allSettled([
      clienteApi.obtenerResumenSupervisor(incluir),
      clienteApi.listarAreas(),
      clienteApi.listarUsuarios(true),
      clienteApi.listarInformesEspana(),
      clienteApi.obtenerAnaliticaSenior(incluir),
    ])

    const [resResumen, resAreas, resUsuarios, resInformes, resAnalitica] = resultados
    if (resResumen.status === 'fulfilled') resumen.value = resResumen.value
    if (resAreas.status === 'fulfilled') demandasCoordinadores.value = resAreas.value
    if (resUsuarios.status === 'fulfilled') listaUsuarios.value = resUsuarios.value
    if (resInformes.status === 'fulfilled') informesEspana.value = resInformes.value
    if (resAnalitica.status === 'fulfilled') analiticaSenior.value = resAnalitica.value

    const primerFallo = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
    if (primerFallo) {
      mensajeError.value =
        primerFallo.reason instanceof Error
          ? primerFallo.reason.message
          : 'Error parcial al cargar métricas del Supervisor.'
    }
  } finally {
    cargandoMetricas.value = false
  }
}

function cambiarModoDiariosDashboard(valor: boolean): void {
  incluirDiariosDashboard.value = valor
  cargarDatosVelador()
}

const totalAciertosGlobal = computed(() =>
  (resumen.value?.ranking_aprendices || []).reduce((acc, r) => acc + (r.total_aciertos || 0), 0),
)
const totalFallosGlobal = computed(() =>
  (resumen.value?.ranking_aprendices || []).reduce((acc, r) => acc + (r.total_fallos || 0), 0),
)

const practicantesFiltrados = computed(() => {
  if (!resumen.value) return []
  const q = filtroAprendiz.value.trim().toLowerCase()
  if (!q) return resumen.value.ranking_aprendices
  return resumen.value.ranking_aprendices.filter(
    (r) =>
      r.nombre_completo.toLowerCase().includes(q) ||
      r.cedula.toLowerCase().includes(q) ||
      r.area_mayor_afinidad.toLowerCase().includes(q),
  )
})

const demandasConCupos = computed(() =>
  demandasCoordinadores.value.filter((a) => a.cupos_requeridos > 0),
)

async function registrarUsuario(datos: DatosCrearUsuario): Promise<void> {
  try {
    const creado = await clienteApi.crearUsuario(datos)
    mensajeExito.value = `Usuario creado: ${creado.nombre_completo} (${creado.rol}).`
    await cargarDatosVelador()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo crear la cuenta.'
  }
}

async function alternarEstadoUsuario(u: UsuarioAutenticado): Promise<void> {
  await clienteApi.actualizarPermisosUsuario(u.id, { activo: !u.activo })
  await cargarDatosVelador()
}

onMounted(() => cargarDatosVelador())
watch(seccionActiva, (nueva) => {
  if (nueva === 'metricas') {
    cargarDatosVelador()
  }
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el panel del Supervisor manejado principalmente por iconos SVG, sin banners repetidos y con recarga en vivo si se activa/desactiva el Quiz Diario por persona. -->
<template>
  <main class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <!-- Barra limpia de Sub-Secciones del Supervisor por Iconos SVG -->
    <section class="flex flex-wrap items-center justify-between gap-4 rounded-[2.25rem] border border-slate-200/90 bg-white px-6 py-3.5 shadow-sm">
      <div class="flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-xs font-black text-[#26287A] ring-4 ring-indigo-100" title="Preparación General">
          {{ resumen?.porcentaje_avance_general || 0 }}%
        </div>
        <div v-if="resumen" class="flex flex-wrap items-center gap-2">
          <!-- Píldoras KPI por Icono SVG -->
          <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-black text-emerald-900" title="Total Respuestas BIEN (Computables en Dashboard)">
            <svg class="h-3.5 w-3.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M20 6 9 17l-5-5"/></svg>
            {{ totalAciertosGlobal }}
          </span>
          <span class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-black text-rose-900" title="Total Respuestas MAL (Computables en Dashboard)">
            <svg class="h-3.5 w-3.5 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M18 6 6 18M6 6l12 12"/></svg>
            {{ totalFallosGlobal }}
          </span>
          <span class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-black text-sky-900" title="Velocidad Promedio por Pregunta">
            <svg class="h-3.5 w-3.5 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            {{ resumen.promedio_tiempo_global_segundos }}s
          </span>
          <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-black text-amber-900" title="Cupos Solicitados por Coordinadores">
            <svg class="h-3.5 w-3.5 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            {{ demandasCoordinadores.reduce((s, a) => s + (a.cupos_requeridos || 0), 0) }}
          </span>
        </div>
      </div>

      <!-- Dock de Iconos SVG para Cambiar de Sub-Vista -->
      <div class="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100/90 p-1.5">
        <button
          type="button"
          @click="seccionActiva = 'metricas'"
          title="Métricas y Analítica"
          class="flex h-10 w-10 items-center justify-center rounded-full transition"
          :class="seccionActiva === 'metricas' ? 'bg-[#26287A] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#26287A]'"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
        </button>
        <button
          type="button"
          @click="seccionActiva = 'informes_espana'"
          :title="`Informes España (${informesEspana.length})`"
          class="relative flex h-10 w-10 items-center justify-center rounded-full transition"
          :class="seccionActiva === 'informes_espana' ? 'bg-[#26287A] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#26287A]'"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          <span v-if="informesEspana.length" class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-black text-white">{{ informesEspana.length }}</span>
        </button>
        <button
          type="button"
          @click="seccionActiva = 'usuarios_permisos'"
          :title="`Personal y Permisos (${listaUsuarios.length})`"
          class="relative flex h-10 w-10 items-center justify-center rounded-full transition"
          :class="seccionActiva === 'usuarios_permisos' ? 'bg-[#26287A] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#26287A]'"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
        </button>
      </div>
    </section>

    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ mensajeError }}</p>

    <!-- =======================================================================
         VISTA PRINCIPAL (POR DEFECTO): MÉTRICAS GENERALES Y A FONDO
    ======================================================================== -->
    <div v-if="seccionActiva === 'metricas'" class="space-y-6">
      <!-- Panel Senior Data Analytics -->
      <PanelAnaliticaSenior
        :analitica="analiticaSenior"
        :incluir-diarios="incluirDiariosDashboard"
        :cargando="cargandoMetricas"
        @cambiar-modo-diarios="cambiarModoDiariosDashboard"
        @actualizar="cargarDatosVelador"
      />

      <!-- Grilla Dual: Dominio por Área + Demanda de Coordinadores -->
      <div v-if="resumen?.alertas_formador?.some((a) => a.total_respuestas_grupo > 0) || demandasConCupos.length" class="grid gap-6 xl:grid-cols-12">
        <section
          v-if="resumen?.alertas_formador?.some((a) => a.total_respuestas_grupo > 0)"
          class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md xl:col-span-6"
        >
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100/70">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            </div>
            <h3 class="text-sm font-black text-slate-900">Dominio por Área</h3>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              v-for="al in resumen.alertas_formador.filter((x) => x.total_respuestas_grupo > 0)"
              :key="al.area_id"
              class="rounded-[1.5rem] border p-3.5 text-xs"
              :class="al.requiere_refuerzo_formador ? 'border-rose-300 bg-rose-50/70 text-rose-950' : 'border-slate-200 bg-slate-50/80 text-slate-700'"
            >
              <div class="flex items-center justify-between gap-2 font-extrabold">
                <span>{{ al.nombre_area }}</span>
                <span class="rounded-full px-2.5 py-0.5 text-[10px]" :class="al.requiere_refuerzo_formador ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-900'">
                  {{ al.aciertos_grupo }}✓ / {{ al.fallos_grupo }}✕
                </span>
              </div>
            </div>
          </div>
        </section>

        <section
          v-if="demandasConCupos.length"
          class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md"
          :class="resumen?.alertas_formador?.some((a) => a.total_respuestas_grupo > 0) ? 'xl:col-span-6' : 'xl:col-span-12'"
        >
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-4 ring-amber-100/80">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <h3 class="text-sm font-black text-slate-900">Demanda Coordinadores ({{ demandasConCupos.length }})</h3>
          </div>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div v-for="area in demandasConCupos" :key="area.id" class="rounded-[1.5rem] border border-amber-200/70 bg-amber-50/30 p-3.5 text-xs">
              <div class="flex items-center justify-between gap-2 font-extrabold text-slate-900">
                <span>{{ area.nombre_area }}</span>
                <span class="rounded-full bg-amber-500 px-3 py-0.5 text-[11px] font-black text-white">
                  {{ area.cupos_requeridos }}
                </span>
              </div>
              <p class="mt-1.5 line-clamp-2 text-slate-600">{{ area.caracteristicas_principales }}</p>
            </div>
          </div>
        </section>
      </div>

      <!-- Métricas Individuales por Persona -->
      <section class="rounded-[2.25rem] border border-slate-200/90 bg-white/95 p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white ring-4 ring-indigo-100">
              {{ practicantesFiltrados.length }}
            </div>
            <h3 class="text-base font-black text-slate-900">Métricas por Persona</h3>
          </div>

          <div class="flex items-center gap-2">
            <div class="relative">
              <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                v-model="filtroAprendiz"
                type="search"
                placeholder="Filtrar..."
                class="w-48 rounded-full border border-slate-300 bg-slate-50 py-2 pr-4 pl-9 text-xs font-semibold text-slate-800 sm:w-64"
              />
            </div>
            <button
              type="button"
              @click="expandirTodosAFondo = !expandirTodosAFondo"
              :title="expandirTodosAFondo ? 'Contraer todos' : 'Expandir todos'"
              class="flex h-9 w-9 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
            >
              <svg v-if="!expandirTodosAFondo" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
            </button>
          </div>
        </div>

        <div class="mt-5 grid gap-5 xl:grid-cols-2">
          <TarjetaAfinidad
            v-for="rep in practicantesFiltrados"
            :key="`${rep.aprendiz_id}_${expandirTodosAFondo}`"
            :reporte="rep"
            :mostrar-profundizar-inicial="expandirTodosAFondo"
            @actualizado="cargarDatosVelador"
          />
        </div>
      </section>
    </div>

    <!-- Sección 2: Informes de Cierre para España -->
    <SeccionInformeEspana v-else-if="seccionActiva === 'informes_espana'" :informes="informesEspana" :permitir-cerrar="false" />

    <!-- Sección 3: Usuarios y Permisos -->
    <GestorUsuariosPermisos v-else :usuarios="listaUsuarios" rol-creador="supervisor" @crear-usuario="registrarUsuario" @alternar-estado="alternarEstadoUsuario" />
  </main>
</template>
