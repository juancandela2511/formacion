<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/EstudioBloquesInteractivosIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Permite al Formador generar módulos completos de Bloques Interactivos con IA
  (`clienteApi.generarJuegoIa`: retos prácticos, ordenar pasos, emparejar
  conceptos y lecturas), previsualizar cada bloque generado y publicarlos con
  `SelectorDestinatariosNotificacion` (`audiencia_roles`).

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde `../../servicios/cliente_api`.
  - Importa `SelectorFuenteConocimientoIa` y `SelectorDestinatariosNotificacion`.
  - Es utilizado por `CreadorContenidoIa.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, BloqueContenidoInteractivo } from '../../tipos/modelos'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'
import SelectorFuenteConocimientoIa from './SelectorFuenteConocimientoIa.vue'
import type { ModoFuenteContenido, TarjetaContenidoDisponible } from './tipos_y_fuentes_creador'

// [BLOQUE 2 - PROPIEDADES Y EVENTOS]:
const props = defineProps<{
  areas: AreaCapacitacion[]
  tarjetas: TarjetaContenidoDisponible[]
  cargandoTarjetas: boolean
}>()

const emit = defineEmits<{
  (e: 'recargarTarjetas'): void
  (e: 'bloquesPublicados', mensaje: string): void
  (e: 'error', mensaje: string): void
}>()

const { usuarioActual } = usarSesionUsuario()

// [BLOQUE 3 - ESTADO REACTIVO Y GENERACIÓN DE BLOQUES IA]:
const modoFuente = ref<ModoFuenteContenido>('material_especifico')
const tarjetaUid = ref('')
const nombreArchivo = ref('')
const textoArchivo = ref('')
const areaId = ref<number>(0)
const diaOrganigrama = ref<number>(1)
const instruccionExtra = ref('')
const generando = ref(false)
const publicando = ref(false)
const supervisado = ref(false)
const rolesNotificacion = ref<string[]>(['aprendiz'])
const retroalimentarIa = ref(false)

const borrador = ref<{
  titulo: string
  tema: string
  bloques: BloqueContenidoInteractivo[]
} | null>(null)

const modosDisponibles: Array<{ id: ModoFuenteContenido; etiqueta: string }> = [
  { id: 'material_especifico', etiqueta: 'Tarjeta IA' },
  { id: 'arrastrar_archivo', etiqueta: 'Archivo PDF/TXT' },
  { id: 'solo_prompt', etiqueta: 'Instrucción libre' },
]

const areaActual = computed(() => props.areas.find((a) => a.id === areaId.value) || null)
const tarjetaActiva = computed(() => props.tarjetas.find((t) => t.uid === tarjetaUid.value) || null)

const instruccionCompuesta = computed(() => {
  const foco = instruccionExtra.value.trim()
  if (modoFuente.value === 'material_especifico' && tarjetaActiva.value) {
    const base = `${tarjetaActiva.value.titulo_documento} (${tarjetaActiva.value.tema_especifico}):\n${tarjetaActiva.value.contenido_texto.slice(0, 5000)}`
    return foco ? `${foco}\n\nBasado estrictamente en:\n${base}` : base
  }
  if (modoFuente.value === 'arrastrar_archivo' && textoArchivo.value.trim()) {
    const base = textoArchivo.value.trim().slice(0, 5000)
    return foco ? `${foco}\n\nDocumento (${nombreArchivo.value}):\n${base}` : base
  }
  return foco
})

async function generarBloquesVistaPrevia(): Promise<void> {
  if (!instruccionCompuesta.value.trim() || generando.value) return
  emit('error', '')
  supervisado.value = false
  generando.value = true
  try {
    const res = await clienteApi.generarJuegoIa({
      instruccion: instruccionCompuesta.value,
      nombre_area: areaActual.value?.nombre_area || tarjetaActiva.value?.nombre_area || 'General',
      dia_organigrama: diaOrganigrama.value,
    })
    borrador.value = {
      titulo: res.titulo_sugerido,
      tema: res.tema_sugerido,
      bloques: res.bloques || [],
    }
  } catch (e) {
    emit('error', e instanceof Error ? e.message : 'No fue posible generar los bloques interactivos.')
  } finally {
    generando.value = false
  }
}

async function publicarBloques(): Promise<void> {
  if (!borrador.value || !supervisado.value || publicando.value) return
  publicando.value = true
  emit('error', '')
  try {
    await clienteApi.crearContenidoBloques({
      area_id: areaId.value || props.areas[0]?.id || 1,
      nombre_area: areaActual.value?.nombre_area || 'General',
      dia_organigrama: diaOrganigrama.value,
      tema: borrador.value.tema,
      titulo: borrador.value.titulo,
      creado_por: usuarioActual.value?.nombre_completo || 'Formador',
      retroalimentar_ia: retroalimentarIa.value,
      audiencia_roles: [...rolesNotificacion.value],
      bloques: borrador.value.bloques,
    })
    const tituloPublicado = borrador.value.titulo
    borrador.value = null
    instruccionExtra.value = ''
    supervisado.value = false
    emit('bloquesPublicados', `Módulo interactivo «${tituloPublicado}» publicado en Contenido por Bloques.`)
  } catch (e) {
    emit('error', e instanceof Error ? e.message : 'Error al publicar los bloques interactivos.')
  } finally {
    publicando.value = false
  }
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL ESTUDIO DE BLOQUES INTERACTIVOS]: -->
<template>
  <div class="grid gap-6 xl:grid-cols-12">
    <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5">
      <h4 class="text-sm font-black text-slate-900">Paso 1 · Generar Módulo de Bloques Interactivos IA</h4>

      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Área destino</label>
          <select v-model.number="areaId" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-bold">
            <option :value="0">General</option>
            <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan</label>
          <select v-model.number="diaOrganigrama" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-extrabold text-[#26287A]">
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
        </div>
      </div>

      <SelectorFuenteConocimientoIa
        v-model:modo-fuente="modoFuente"
        v-model:texto-archivo-adjunto="textoArchivo"
        :modos-disponibles="modosDisponibles"
        :tarjetas="tarjetas"
        :tarjeta-seleccionada-uid="tarjetaUid"
        :cargando-tarjetas="cargandoTarjetas"
        :dia-seleccionado="diaOrganigrama"
        :nombre-archivo-adjunto="nombreArchivo"
        @seleccionar-tarjeta="tarjetaUid = $event.uid"
        @recargar-tarjetas="emit('recargarTarjetas')"
        @archivo-procesado="nombreArchivo = $event.nombre; textoArchivo = $event.texto"
        @error-archivo="emit('error', $event)"
      >
        <template #camposExtra>
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-700">
              {{ modoFuente === 'solo_prompt' ? 'Tema y criterios de la actividad interactiva' : 'Enfoque específico (opcional)' }}
            </label>
            <textarea
              v-model="instruccionExtra"
              rows="3"
              placeholder="Ej: Crea actividades de ordenar pasos, emparejar definiciones y un reto operativo..."
              class="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs"
            ></textarea>
          </div>
        </template>
      </SelectorFuenteConocimientoIa>

      <button
        type="button"
        :disabled="generando || !instruccionCompuesta.trim()"
        @click="generarBloquesVistaPrevia"
        class="flex w-full items-center justify-center gap-2 rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
      >
        <span v-if="generando" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
        <span>{{ generando ? 'Construyendo bloques interactivos...' : 'Generar Bloques Interactivos' }}</span>
      </button>
    </div>

    <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
      <h4 class="border-b border-slate-100 pb-3 text-sm font-black text-slate-900">
        Paso 2 · Vista Previa de Bloques Generados
      </h4>

      <template v-if="borrador">
        <div class="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-600">Título del módulo</label>
            <input v-model="borrador.titulo" type="text" class="w-full rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-bold" />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-600">Tema</label>
            <input v-model="borrador.tema" type="text" class="w-full rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold" />
          </div>
        </div>

        <div class="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          <div
            v-for="(b, idx) in borrador.bloques"
            :key="b.id || idx"
            class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                Bloque {{ idx + 1 }} · {{ b.tipo }}
              </span>
              <span class="font-bold text-slate-700">{{ b.subtitulo }}</span>
            </div>
            <p v-if="b.contenido" class="mt-1.5 text-slate-600">{{ b.contenido }}</p>
            <ul v-if="b.pasos_orden_correcto?.length" class="mt-2 list-decimal space-y-1 pl-5 text-[11px] text-slate-700">
              <li v-for="(paso, pIdx) in b.pasos_orden_correcto" :key="pIdx">{{ paso }}</li>
            </ul>
            <div v-if="b.pares?.length" class="mt-2 grid gap-1.5 sm:grid-cols-2">
              <div v-for="(par, kIdx) in b.pares" :key="kIdx" class="rounded-xl border border-indigo-100 bg-white px-2.5 py-1.5 text-[11px]">
                <strong class="text-[#26287A]">{{ par.concepto }}:</strong> {{ par.definicion }}
              </div>
            </div>
          </div>
        </div>

        <label class="flex cursor-pointer items-center gap-2 text-xs font-bold text-indigo-950">
          <input v-model="retroalimentarIa" type="checkbox" class="h-4 w-4 accent-[#26287A]" />
          <span>Incorporar también este módulo a la memoria del Tutor IA</span>
        </label>

        <SelectorDestinatariosNotificacion
          v-model="rolesNotificacion"
          :compacto="true"
          titulo="¿A quiénes se notifica este módulo interactivo?"
        />

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <label class="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-slate-800">
            <input v-model="supervisado" type="checkbox" class="h-4 w-4 accent-emerald-600" />
            <span>Confirmo que supervisé los bloques generados.</span>
          </label>
          <div class="flex gap-2">
            <button type="button" @click="borrador = null" class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">Descartar</button>
            <button
              type="button"
              :disabled="!supervisado || publicando"
              @click="publicarBloques"
              class="rounded-full bg-emerald-600 px-5 py-2 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-40"
            >
              {{ publicando ? 'Publicando...' : 'Paso 3 · Publicar Bloques' }}
            </button>
          </div>
        </div>
      </template>

      <div v-else class="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
        <svg class="mb-2 h-8 w-8 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
        <p>Selecciona una fuente o escribe una instrucción para estructurar bloques interactivos de práctica.</p>
      </div>
    </div>
  </div>
</template>
