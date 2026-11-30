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
// La primera línea ejecutiva (`import { computed, onMounted, ref } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onMounted, ref } from 'vue'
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
const mensajeExito = ref('')
const mensajeError = ref('')

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí calculamos los totales globales de aciertos/fallos y cargamos los reportes.
async function cargarDatosVelador(): Promise<void> {
  try {
    const [res, areas, usuarios, informes, analitica] = await Promise.all([
      clienteApi.obtenerResumenSupervisor(),
      clienteApi.listarAreas(),
      clienteApi.listarUsuarios(),
      clienteApi.listarInformesEspana(),
      clienteApi.obtenerAnaliticaSenior(),
    ])
    resumen.value = res
    demandasCoordinadores.value = areas
    listaUsuarios.value = usuarios
    informesEspana.value = informes
    analiticaSenior.value = analitica
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar métricas del Supervisor.'
  }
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
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el panel del Supervisor enfocado principalmente en todas las métricas y su profundización. -->
<template>
  <main class="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
    <!-- Barra superior del Supervisor con foco principal en Métricas -->
    <section class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <span class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-[#26287A]">
          CENTRO DE SUPERVISIÓN Y MÉTRICAS
        </span>
        <h2 class="mt-1 text-base font-extrabold text-slate-900">
          Monitoreo de Preparación del Personal, Calificaciones a Fondo y Demanda
        </h2>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" @click="seccionActiva = 'metricas'" class="rounded-xl px-4 py-2 text-xs font-bold" :class="seccionActiva === 'metricas' ? 'bg-[#26287A] text-white shadow' : 'bg-slate-100 text-slate-700'">
          📊 1. Vista Principal de Métricas
        </button>
        <button type="button" @click="seccionActiva = 'informes_espana'" class="rounded-xl px-3.5 py-2 text-xs font-bold" :class="seccionActiva === 'informes_espana' ? 'bg-[#26287A] text-white shadow' : 'bg-slate-100 text-slate-700'">
          🇪🇸 2. Informes España ({{ informesEspana.length }})
        </button>
        <button type="button" @click="seccionActiva = 'usuarios_permisos'" class="rounded-xl px-3.5 py-2 text-xs font-bold" :class="seccionActiva === 'usuarios_permisos' ? 'bg-[#26287A] text-white shadow' : 'bg-slate-100 text-slate-700'">
          🔐 3. Usuarios y Permisos
        </button>
      </div>
    </section>

    <p v-if="mensajeExito" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{{ mensajeError }}</p>

    <!-- =======================================================================
         VISTA PRINCIPAL (POR DEFECTO): MÉTRICAS GENERALES Y A FONDO
    ======================================================================== -->
    <div v-if="seccionActiva === 'metricas'" class="space-y-6">
      <!-- Panel Senior Data Analytics con todos los gráficos, conclusiones y puntos a mejorar del Formador -->
      <PanelAnaliticaSenior :analitica="analiticaSenior" />

      <!-- KPIs Globales de Métricas -->
      <section v-if="resumen" class="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-xs font-semibold text-slate-500">Preparación General</p>
          <p class="mt-1 text-2xl font-extrabold text-[#26287A]">{{ resumen.porcentaje_avance_general }}%</p>
          <p class="text-xs text-slate-400">{{ resumen.aprendices_aprobados }} / {{ resumen.total_aprendices }} aprobados</p>
        </div>
        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <p class="text-xs font-semibold text-emerald-800">Total Respuestas BIEN</p>
          <p class="mt-1 text-2xl font-extrabold text-emerald-900">✓ {{ totalAciertosGlobal }}</p>
          <p class="text-xs text-emerald-700">Aciertos acumulados</p>
        </div>
        <div class="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <p class="text-xs font-semibold text-rose-800">Total Respuestas MAL</p>
          <p class="mt-1 text-2xl font-extrabold text-rose-900">✕ {{ totalFallosGlobal }}</p>
          <p class="text-xs text-rose-700">Operaciones por reforzar</p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-xs font-semibold text-slate-500">Velocidad Promedio</p>
          <p class="mt-1 text-2xl font-extrabold text-sky-600">{{ resumen.promedio_tiempo_global_segundos }} s</p>
          <p class="text-xs text-slate-400">Por cada pregunta</p>
        </div>
        <div class="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <p class="text-xs font-semibold text-amber-900">Demanda Coordinadores</p>
          <p class="mt-1 text-2xl font-extrabold text-amber-800">
            {{ demandasCoordinadores.reduce((s, a) => s + (a.cupos_requeridos || 0), 0) }} cupos
          </p>
          <p class="text-xs text-amber-700">En {{ demandasConCupos.length }} áreas activas</p>
        </div>
      </section>

      <!-- Métricas de Desempeño Grupal por Área y Alertas de Refuerzo -->
      <section v-if="resumen?.alertas_formador?.some((a) => a.total_respuestas_grupo > 0)" class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-800">
          📈 Métricas de Dominio y Tasa de Fallo por Área Operativa
        </h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <div
            v-for="al in resumen.alertas_formador.filter((x) => x.total_respuestas_grupo > 0)"
            :key="al.area_id"
            class="rounded-xl border p-3.5 text-xs"
            :class="al.requiere_refuerzo_formador ? 'border-rose-300 bg-rose-50 text-rose-950' : 'border-slate-200 bg-slate-50 text-slate-700'"
          >
            <div class="flex items-center justify-between font-bold">
              <span>{{ al.nombre_area }}</span>
              <span>{{ al.aciertos_grupo }} bien / {{ al.fallos_grupo }} mal ({{ al.tasa_fallo_porcentaje }}% fallo)</span>
            </div>
            <p class="mt-1">{{ al.mensaje_diagnostico_colectivo }}</p>
          </div>
        </div>
      </section>

      <!-- Resumen compacto de Demanda de Personal de Coordinadores -->
      <section v-if="demandasConCupos.length" class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-800">
          📋 Demanda Activa de los Coordinadores ({{ demandasConCupos.length }} áreas)
        </h3>
        <div class="mt-3 grid gap-3 sm:grid-cols-3">
          <div v-for="area in demandasConCupos" :key="area.id" class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div class="flex justify-between font-bold text-slate-900">
              <span>{{ area.nombre_area }}</span>
              <span class="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Personal: {{ area.cupos_requeridos }}</span>
            </div>
            <p class="mt-1 text-slate-600"><strong>Características:</strong> {{ area.caracteristicas_principales }}</p>
          </div>
        </div>
      </section>

      <!-- Métricas Individuales y Profundización a Fondo por Practicante -->
      <section class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-base font-extrabold text-slate-900">
            Métricas Detalladas por Persona ({{ practicantesFiltrados.length }})
          </h3>
          <div class="flex flex-wrap items-center gap-2">
            <input v-model="filtroAprendiz" type="search" placeholder="Filtrar por nombre, cédula o área..." class="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs" />
            <button type="button" @click="expandirTodosAFondo = !expandirTodosAFondo" class="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-[#26287A]">
              {{ expandirTodosAFondo ? 'Contraer detalles' : '🔍 Ver todos a fondo' }}
            </button>
          </div>
        </div>
        <TarjetaAfinidad v-for="rep in practicantesFiltrados" :key="`${rep.aprendiz_id}_${expandirTodosAFondo}`" :reporte="rep" :mostrar-profundizar-inicial="expandirTodosAFondo" />
      </section>
    </div>

    <!-- Sección 2: Informes de Cierre para España -->
    <SeccionInformeEspana v-else-if="seccionActiva === 'informes_espana'" :informes="informesEspana" :permitir-cerrar="false" />

    <!-- Sección 3: Usuarios y Permisos -->
    <GestorUsuariosPermisos v-else :usuarios="listaUsuarios" rol-creador="supervisor" @crear-usuario="registrarUsuario" @alternar-estado="alternarEstadoUsuario" />
  </main>
</template>
