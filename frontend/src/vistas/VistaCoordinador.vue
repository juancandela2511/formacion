<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaCoordinador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el panel del **Coordinador Ontime** en Vue 3:
  1. Muestra las áreas habilitadas para el coordinador autenticado y permite
     crear nuevas áreas si lo requiere.
  2. Permite escoger el **Área**, indicar en **Personal** cuántos necesita y en
     **Características** describir el perfil, pudiendo agregar varios pedidos.

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde: `frontend/src/servicios/cliente_api.ts`.
  - Importa `usarSesionUsuario` desde: `frontend/src/estados/sesion_usuario.ts`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onMounted, ref } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onMounted, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí guardamos las áreas del coordinador y los campos del pedido de personal.
const { usuarioActual, guardarSesionUsuario } = usarSesionUsuario()
const todasLasAreas = ref<AreaCapacitacion[]>([])
const areaSeleccionadaId = ref<number>(0)
const cantidadPersonal = ref<number>(1)
const caracteristicasPersonal = ref<string>('')
const mostrarCrearArea = ref<boolean>(false)
const nombreNuevaArea = ref<string>('')
const mensajeExito = ref<string>('')
const mensajeError = ref<string>('')

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí filtramos las áreas asignadas al coordinador y guardamos sus solicitudes.
const misAreasAcceso = computed<AreaCapacitacion[]>(() => {
  const asignadas = usuarioActual.value?.areas_asignadas || []
  if (!asignadas.length) return todasLasAreas.value
  const normalizadas = asignadas.map((a) => a.toLowerCase())
  return todasLasAreas.value.filter((area) =>
    normalizadas.includes(area.nombre_area.toLowerCase()),
  )
})

const misSolicitudesRegistradas = computed(() => {
  const lista = []
  for (const area of misAreasAcceso.value) {
    for (const sol of area.solicitudes || []) lista.push(sol)
  }
  return lista.sort((a, b) => b.id - a.id)
})

async function cargarAreas(): Promise<void> {
  try {
    todasLasAreas.value = await clienteApi.listarAreas()
    if (misAreasAcceso.value.length > 0 && !areaSeleccionadaId.value) {
      areaSeleccionadaId.value = misAreasAcceso.value[0].id
    }
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar áreas.'
  }
}

async function agregarSolicitudPersonal(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  try {
    await clienteApi.crearSolicitudPersonal({
      area_id: areaSeleccionadaId.value,
      coordinador_correo: usuarioActual.value?.identificador_acceso || 'coordinador@ontime.es',
      coordinador_nombre: usuarioActual.value?.nombre_completo || 'Coordinador Ontime',
      cantidad_personal: Number(cantidadPersonal.value || 1),
      caracteristicas_personal: caracteristicasPersonal.value.trim(),
    })
    mensajeExito.value = 'Solicitud de personal agregada correctamente.'
    cantidadPersonal.value = 1
    caracteristicasPersonal.value = ''
    await cargarAreas()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al registrar pedido.'
  }
}

async function crearNuevaAreaCoordinador(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  try {
    const creada = await clienteApi.crearAreaCapacitacion({
      nombre_area: nombreNuevaArea.value.trim(),
      coordinador_correo: usuarioActual.value?.identificador_acceso,
    })
    if (usuarioActual.value) {
      const actuales = usuarioActual.value.areas_asignadas || []
      if (!actuales.includes(creada.nombre_area)) {
        guardarSesionUsuario({
          ...usuarioActual.value,
          areas_asignadas: [...actuales, creada.nombre_area],
        })
      }
    }
    nombreNuevaArea.value = ''
    mostrarCrearArea.value = false
    await cargarAreas()
    areaSeleccionadaId.value = creada.id
    mensajeExito.value = `Área «${creada.nombre_area}» creada y habilitada.`
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo crear el área.'
  }
}

async function quitarSolicitud(id: number): Promise<void> {
  await clienteApi.eliminarSolicitudPersonal(id)
  await cargarAreas()
}

onMounted(() => cargarAreas())
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el selector de área, cantidad de personal, características y lista de pedidos. -->
<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <section class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 class="text-lg font-bold text-slate-900">Demanda de Personal — {{ usuarioActual?.nombre_completo }}</h2>
        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-semibold text-slate-500">Áreas habilitadas:</span>
          <span v-for="area in misAreasAcceso" :key="area.id" class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            {{ area.nombre_area }}
          </span>
        </div>
      </div>
      <button type="button" @click="mostrarCrearArea = !mostrarCrearArea" class="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
        {{ mostrarCrearArea ? 'Cancelar' : '+ Crear Nueva Área' }}
      </button>
    </section>

    <section v-if="mostrarCrearArea" class="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-sm">
      <form @submit.prevent="crearNuevaAreaCoordinador" class="flex flex-wrap items-end gap-3">
        <div class="min-w-[220px] flex-1">
          <label class="mb-1 block text-xs font-bold text-slate-700">Nombre de la Nueva Área</label>
          <input v-model="nombreNuevaArea" type="text" required placeholder="Nombre del área..." class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
        </div>
        <button type="submit" class="rounded-xl bg-[#26287A] px-5 py-2 text-sm font-bold text-white hover:bg-[#1e2270]">Guardar Área</button>
      </form>
    </section>

    <p v-if="mensajeExito" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{{ mensajeError }}</p>

    <div class="grid gap-6 lg:grid-cols-3">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 class="text-base font-bold text-slate-900">Solicitar Personal</h3>
        <form @submit.prevent="agregarSolicitudPersonal" class="mt-4 space-y-4">
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-700">Área</label>
            <select v-model.number="areaSeleccionadaId" required class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-900">
              <option v-for="area in misAreasAcceso" :key="area.id" :value="area.id">{{ area.nombre_area }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-700">Personal (¿Cuántos necesitas?)</label>
            <input v-model.number="cantidadPersonal" type="number" min="1" max="500" required class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-bold text-slate-900" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-700">Características del Personal</label>
            <textarea v-model="caracteristicasPersonal" rows="4" required placeholder="Características principales del personal..." class="w-full rounded-xl border border-slate-300 p-3 text-sm"></textarea>
          </div>
          <button type="submit" class="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-700">
            + Agregar Solicitud de Personal
          </button>
        </form>
      </section>

      <section class="space-y-4 lg:col-span-2">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-slate-900">Solicitudes Registradas ({{ misSolicitudesRegistradas.length }})</h3>
          <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            Total solicitado: {{ misSolicitudesRegistradas.reduce((acc, s) => acc + s.cantidad_personal, 0) }}
          </span>
        </div>

        <div v-if="misSolicitudesRegistradas.length === 0" class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay solicitudes activas en tus áreas.
        </div>

        <article v-for="sol in misSolicitudesRegistradas" :key="sol.id" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">{{ sol.nombre_area }}</span>
              <span class="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-extrabold text-indigo-800">Personal: {{ sol.cantidad_personal }}</span>
            </div>
            <button type="button" @click="quitarSolicitud(sol.id)" class="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100">Eliminar</button>
          </div>
          <p class="mt-2.5 text-sm text-slate-800"><strong class="text-slate-600">Características:</strong> {{ sol.caracteristicas_personal }}</p>
        </article>
      </section>
    </div>
  </main>
</template>
