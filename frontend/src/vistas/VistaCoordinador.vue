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
Aquí pintamos el panel del Coordinador con diseño circular limpio, sin repetir nombre ni rol del usuario. -->
<template>
  <main class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <!-- Barra limpia de Áreas Asignadas al Coordinador -->
    <section class="flex flex-wrap items-center justify-between gap-4 rounded-[2.25rem] border border-slate-200/90 bg-white px-6 py-4 shadow-sm">
      <div class="flex flex-wrap items-center gap-2.5">
        <span class="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-sm font-black text-amber-900">
          {{ misSolicitudesRegistradas.reduce((acc, s) => acc + s.cantidad_personal, 0) }}
        </span>
        <span class="text-sm font-black text-slate-900">Demanda de Personal</span>
        <div class="flex flex-wrap items-center gap-1.5 pl-2">
          <button
            v-for="area in misAreasAcceso"
            :key="area.id"
            type="button"
            @click="areaSeleccionadaId = area.id"
            class="rounded-full border px-3.5 py-1 text-xs font-extrabold transition"
            :class="
              areaSeleccionadaId === area.id
                ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
                : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
            "
          >
            {{ area.nombre_area }} ({{ area.cupos_requeridos }})
          </button>
        </div>
      </div>
    </section>

    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ mensajeError }}</p>

    <!-- Grilla Principal Full-Width: Formulario Circular a la Izquierda + Tarjetas de Pedidos a la Derecha -->
    <div class="grid gap-7 xl:grid-cols-12">
      <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
        <div class="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-lg font-black text-white shadow-sm ring-4 ring-amber-100">
            +
          </div>
          <h3 class="text-base font-black text-slate-900">Solicitar Personal</h3>
        </div>

        <form @submit.prevent="agregarSolicitudPersonal" class="mt-5 space-y-4">
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Área</label>
            <select
              v-model.number="areaSeleccionadaId"
              required
              class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900"
            >
              <option v-for="area in misAreasAcceso" :key="area.id" :value="area.id">
                {{ area.nombre_area }}
              </option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Cantidad de Personal</label>
            <div class="flex items-center gap-2">
              <input
                v-model.number="cantidadPersonal"
                type="number"
                min="1"
                max="500"
                required
                class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-black text-[#26287A]"
              />
              <div class="flex shrink-0 gap-1">
                <button
                  v-for="n in [1, 3, 5, 10]"
                  :key="n"
                  type="button"
                  @click="cantidadPersonal = n"
                  class="flex h-9 w-9 items-center justify-center rounded-full border text-xs font-extrabold"
                  :class="cantidadPersonal === n ? 'border-[#26287A] bg-[#26287A] text-white' : 'border-slate-200 bg-slate-100 text-slate-700'"
                >
                  {{ n }}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Características Requeridas</label>
            <textarea
              v-model="caracteristicasPersonal"
              rows="4"
              required
              placeholder="Perfil y competencias que necesita el área..."
              class="w-full rounded-3xl border border-slate-300 p-4 text-sm text-slate-800"
            ></textarea>
          </div>

          <button
            type="submit"
            class="w-full rounded-full bg-amber-600 py-3 text-sm font-black text-white shadow-md hover:bg-amber-700"
          >
            + Agregar Solicitud
          </button>
        </form>
      </section>

      <section class="space-y-5 rounded-[2.25rem] border border-slate-200/90 bg-white/95 p-6 shadow-md sm:p-7 xl:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-black text-[#26287A] ring-4 ring-indigo-100">
              {{ misSolicitudesRegistradas.length }}
            </div>
            <h3 class="text-base font-black text-slate-900">Solicitudes Registradas</h3>
          </div>

          <span class="rounded-full bg-[#26287A] px-4 py-1.5 text-xs font-extrabold text-white">
            Total: {{ misSolicitudesRegistradas.reduce((acc, s) => acc + s.cantidad_personal, 0) }} cupos
          </span>
        </div>

        <div
          v-if="misSolicitudesRegistradas.length === 0"
          class="rounded-[1.85rem] border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center text-xs text-slate-500"
        >
          No hay solicitudes activas en tus áreas.
        </div>

        <div v-else class="grid gap-4 md:grid-cols-2">
          <article
            v-for="sol in misSolicitudesRegistradas"
            :key="sol.id"
            class="flex flex-col justify-between rounded-[1.85rem] border border-slate-200/90 bg-slate-50/60 p-5 shadow-sm"
          >
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
                    {{ sol.nombre_area }}
                  </span>
                  <span class="rounded-full bg-[#26287A] px-3 py-1 text-xs font-black text-white">
                    {{ sol.cantidad_personal }} {{ sol.cantidad_personal === 1 ? 'cupo' : 'cupos' }}
                  </span>
                </div>
                <button
                  type="button"
                  @click="quitarSolicitud(sol.id)"
                  class="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                >
                  ✕ Eliminar
                </button>
              </div>

              <p class="mt-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 text-xs leading-relaxed text-slate-700">
                {{ sol.caracteristicas_personal }}
              </p>
            </div>
          </article>
        </div>
      </section>
    </div>
  </main>
</template>
