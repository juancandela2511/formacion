<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/formador/GestorMaterialCerebroIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Gestiona el apartado "Subir Material para la IA" del Formador:
  - Formulario con Área y Día opcionales (`0`), alcance por área/transversal,
    sin selector redundante de "Tipo de Contenido", y carga universal de archivos
    que autocompleta los campos y transcribe el 100% del documento.
  - Guarda el material exclusivamente para el cerebro interno de la IA (Chat IA,
    Juegos y Quices) sin disparar notificaciones a practicantes ni otros roles.
  - Muestra el filtro circular de 12 días y las tarjetas de la Base Activa IA con
    confirmación explícita antes de eliminar y apertura de detalle con doble clic.

¿Con qué otros archivos se conecta?
  - Importa `clienteApi` desde `../../servicios/cliente_api`.
  - Importa `procesarArchivoUniversalIa` desde `./utilidades_material_ia`.
  - Es utilizado por `frontend/src/vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Importamos Vue 3, cliente API, tipos de modelos y el procesador documental IA.
import { computed, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, MaterialEstudio, TipoRecursoEstudio } from '../../tipos/modelos'
import { procesarArchivoUniversalIa, type MaterialConArea } from './utilidades_material_ia'

// [BLOQUE 2 - PROPIEDADES, EVENTOS Y ESTADOS DEL FORMULARIO]:
// Declaramos entradas de áreas y estados locales de carga y filtrado por día.
const props = defineProps<{
  areas: AreaCapacitacion[]
  nombreFormador: string
}>()

const emitir = defineEmits<{
  (e: 'actualizado'): void
  (e: 'abrirDetalle', material: MaterialConArea): void
  (e: 'notificarExito', mensaje: string): void
  (e: 'notificarError', mensaje: string): void
}>()

const areaSeleccionadaId = ref(0)
const diaSeleccionado = ref(0)
const tituloDocumentoDia = ref('')
const temaEspecificoDia = ref('')
const subtemaEspecifico = ref('')
const palabrasClave = ref('')
const alcanceContenido = ref<'especifico' | 'varias_areas' | 'transversal'>('transversal')
const otrasAreasSeleccionadas = ref<string[]>([])
const contenidoTextoIa = ref('')
const tipoRecursoSeleccionado = ref<TipoRecursoEstudio>('texto')
const nombreArchivoAdjunto = ref('')
const archivoBase64Adjunto = ref('')
const procesandoArchivo = ref(false)
const mostrarTodoElContenidoArea = ref(true)

// [BLOQUE 3 - LÓGICA DE FILTRADO, CARGA UNIVERSAL Y CRUD INTERNO IA]:
// Calculamos la lista de materiales y ejecutamos alta silenciosa y baja con confirmación.
const areaActiva = computed(() =>
  areaSeleccionadaId.value > 0
    ? props.areas.find((a) => a.id === areaSeleccionadaId.value) || null
    : null,
)

const todosLosMaterialesGlobal = computed<MaterialConArea[]>(() => {
  const lista: MaterialConArea[] = []
  for (const area of props.areas) {
    for (const mat of area.materiales || []) {
      lista.push({ ...mat, nombre_area: area.nombre_area })
    }
  }
  return lista.sort((a, b) => b.id - a.id)
})

function materialesDelDia(d: number): MaterialConArea[] {
  const fuente: MaterialConArea[] = areaActiva.value
    ? (areaActiva.value.materiales || []).map((m) => ({ ...m, nombre_area: areaActiva.value?.nombre_area }))
    : todosLosMaterialesGlobal.value
  return fuente.filter((m) => Number(m.dia_organigrama || 0) === d)
}

const materialesVisibles = computed<MaterialConArea[]>(() =>
  mostrarTodoElContenidoArea.value ? todosLosMaterialesGlobal.value : materialesDelDia(diaSeleccionado.value),
)

function alternarOtraArea(nombreArea: string): void {
  const idx = otrasAreasSeleccionadas.value.indexOf(nombreArea)
  if (idx >= 0) otrasAreasSeleccionadas.value.splice(idx, 1)
  else otrasAreasSeleccionadas.value.push(nombreArea)
}

function limpiarArchivoAdjunto(): void {
  nombreArchivoAdjunto.value = ''
  archivoBase64Adjunto.value = ''
  tipoRecursoSeleccionado.value = 'texto'
}

async function manejarSeleccionArchivoIa(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return
  procesandoArchivo.value = true
  try {
    const res = await procesarArchivoUniversalIa(archivo)
    nombreArchivoAdjunto.value = res.nombreArchivo
    archivoBase64Adjunto.value = res.archivoBase64
    tipoRecursoSeleccionado.value = res.tipoRecurso
    tituloDocumentoDia.value = res.tituloSugerido
    temaEspecificoDia.value = res.temaSugerido
    subtemaEspecifico.value = res.subtemaSugerido
    if (res.palabrasClaveSugeridas) palabrasClave.value = res.palabrasClaveSugeridas
    contenidoTextoIa.value = res.contenidoExtraido
    if (res.mensajeError) emitir('notificarError', res.mensajeError)
    else if (res.mensajeExito) emitir('notificarExito', res.mensajeExito)
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'Error al procesar el archivo seleccionado.')
  } finally {
    procesandoArchivo.value = false
    input.value = ''
  }
}

async function subirInformacionIa(): Promise<void> {
  try {
    const esGeneral = areaSeleccionadaId.value === 0 || alcanceContenido.value === 'transversal'
    const areaPrincipalNombre = areaActiva.value?.nombre_area || ''
    const areasAplicacion = esGeneral
      ? props.areas.map((a) => a.nombre_area)
      : alcanceContenido.value === 'varias_areas'
        ? Array.from(new Set([areaPrincipalNombre, ...otrasAreasSeleccionadas.value].filter(Boolean)))
        : areaPrincipalNombre
          ? [areaPrincipalNombre]
          : []

    await clienteApi.cargarMaterialEstudio({
      area_id: areaSeleccionadaId.value,
      dia_organigrama: diaSeleccionado.value,
      titulo_documento: tituloDocumentoDia.value.trim(),
      tema_especifico: temaEspecificoDia.value.trim() || tituloDocumentoDia.value.trim(),
      contenido_texto: contenidoTextoIa.value.trim(),
      tipo_recurso: tipoRecursoSeleccionado.value,
      nombre_archivo: nombreArchivoAdjunto.value,
      archivo_base64: archivoBase64Adjunto.value,
      es_transversal: esGeneral,
      areas_aplicacion: areasAplicacion,
      subtema: subtemaEspecifico.value.trim(),
      palabras_clave: palabrasClave.value.trim(),
      tipo_documento_objetivo: 'Base de Conocimiento IA',
      audiencia_roles: ['ninguno'],
      creado_por: props.nombreFormador,
    })
    const etiquetaDia = diaSeleccionado.value > 0 ? `Día ${diaSeleccionado.value}` : 'Sin día específico (General)'
    emitir(
      'notificarExito',
      `Información cargada internamente a la IA (${etiquetaDia} · ${esGeneral ? 'General / Todas las áreas' : areasAplicacion.join(', ')}). Lista para Chat IA y Creador de Juegos.`,
    )
    tituloDocumentoDia.value = ''
    temaEspecificoDia.value = ''
    subtemaEspecifico.value = ''
    palabrasClave.value = ''
    otrasAreasSeleccionadas.value = []
    contenidoTextoIa.value = ''
    limpiarArchivoAdjunto()
    emitir('actualizado')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'Error al subir contenido para la IA.')
  }
}

async function eliminarInformacionIa(material: MaterialEstudio): Promise<void> {
  const confirmado = window.confirm(
    `¿Seguro que deseas eliminar «${material.titulo_documento}» de la Base de Conocimiento IA?`,
  )
  if (!confirmado) return
  try {
    const res = await clienteApi.eliminarMaterialEstudio(material.id)
    emitir('notificarExito', `${res.mensaje} («${material.titulo_documento}» eliminado).`)
    emitir('actualizado')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'No fue posible eliminar el documento.')
  }
}
</script>

<!-- [BLOQUE 4 - INTERFAZ DEL GESTOR DE MATERIAL IA]:
Columna izquierda para carga documental universal y columna derecha con selector de días y tarjetas. -->
<template>
  <div class="grid gap-7 xl:grid-cols-12">
    <form @submit.prevent="subirInformacionIa" class="space-y-4 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
      <div class="flex items-center gap-3.5 border-b border-slate-100 pb-4">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-lg font-black text-white shadow-sm ring-4 ring-emerald-100">
          {{ diaSeleccionado > 0 ? `D${diaSeleccionado}` : 'IA' }}
        </div>
        <div>
          <h3 class="text-lg font-black text-slate-900">Subir Material para la IA</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Uso interno exclusivo del Chat IA, Creador de Juegos y Quices (no envía notificaciones).
          </p>
        </div>
      </div>

      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Área Principal (Opcional)</label>
        <select v-model.number="areaSeleccionadaId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900">
          <option :value="0">Sin área específica (General / Opcional)</option>
          <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }} ({{ a.materiales?.length || 0 }} docs)</option>
        </select>
      </div>

      <div class="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
        <label class="block text-[11px] font-black uppercase tracking-wider text-slate-600">¿A qué áreas aplica este contenido?</label>
        <div class="grid grid-cols-3 gap-1.5">
          <button type="button" @click="alcanceContenido = 'especifico'" class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition" :class="alcanceContenido === 'especifico' ? 'bg-[#26287A] text-white shadow-xs' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'">Solo esta área</button>
          <button type="button" @click="alcanceContenido = 'varias_areas'" class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition" :class="alcanceContenido === 'varias_areas' ? 'bg-indigo-600 text-white shadow-xs' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'">También a otras</button>
          <button type="button" @click="alcanceContenido = 'transversal'" class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition" :class="alcanceContenido === 'transversal' ? 'bg-amber-600 text-white shadow-xs' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'">Todas (General)</button>
        </div>
        <div v-if="alcanceContenido === 'varias_areas'" class="flex flex-wrap gap-1.5 pt-1">
          <button
            v-for="a in areas.filter((item) => item.id !== areaSeleccionadaId)"
            :key="a.id"
            type="button"
            @click="alternarOtraArea(a.nombre_area)"
            class="rounded-full border px-2.5 py-1 text-[11px] font-bold transition"
            :class="otrasAreasSeleccionadas.includes(a.nombre_area) ? 'border-indigo-500 bg-indigo-100 text-[#26287A]' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'"
          >
            {{ a.nombre_area }}
          </button>
        </div>
      </div>

      <div>
        <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan (Opcional)</label>
        <select v-model.number="diaSeleccionado" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-[#26287A]">
          <option :value="0">Sin día específico (General / Opcional)</option>
          <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
        </select>
      </div>

      <div class="rounded-[1.85rem] border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-center">
        <label class="block cursor-pointer">
          <span class="inline-flex items-center justify-center gap-1.5 text-xs font-black text-[#26287A]">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            <span>Adjuntar PDF, Word, PowerPoint, Excel, Imagen o TXT (transcribe todo)</span>
          </span>
          <input type="file" accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.json,image/*" @change="manejarSeleccionArchivoIa" class="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-1.5 file:text-xs file:font-extrabold file:text-white hover:file:bg-[#1e2270]" />
        </label>
        <div v-if="nombreArchivoAdjunto" class="mt-2.5 flex items-center justify-between rounded-full border border-indigo-100 bg-white px-4 py-1.5 text-xs shadow-sm">
          <span class="truncate font-bold text-slate-800">{{ nombreArchivoAdjunto }}</span>
          <button type="button" @click="limpiarArchivoAdjunto" class="ml-2 rounded-full bg-rose-50 px-2.5 py-0.5 font-extrabold text-rose-600">Quitar</button>
        </div>
        <img v-if="tipoRecursoSeleccionado === 'imagen' && archivoBase64Adjunto" :src="archivoBase64Adjunto" alt="Vista previa" class="mt-2.5 max-h-32 w-full rounded-2xl border border-slate-200 bg-white object-contain p-1" />
      </div>

      <input v-model="tituloDocumentoDia" type="text" required placeholder="Título de la tarjeta (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
      <input v-model="temaEspecificoDia" type="text" placeholder="Tema principal (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
      <input v-model="subtemaEspecifico" type="text" placeholder="Subtema o proceso exacto (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
      <input v-model="palabrasClave" type="text" placeholder="Palabras clave separadas por coma..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
      <textarea v-model="contenidoTextoIa" rows="4" required placeholder="Contenido extraído o protocolo verificado para la IA..." class="w-full rounded-3xl border border-slate-300 p-4 text-xs"></textarea>

      <button type="submit" :disabled="procesandoArchivo" class="w-full rounded-full bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50">
        {{ procesandoArchivo ? 'Procesando archivo...' : '+ Alimentar IA (Chat y Juegos)' }}
      </button>
    </form>

    <section class="space-y-6 xl:col-span-8">
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </span>
            <h3 class="text-base font-black text-slate-900">
              {{ areaActiva ? `${areaActiva.nombre_area} (${areaActiva.materiales?.length || 0})` : `Todas las áreas (${todosLosMaterialesGlobal.length})` }}
            </h3>
          </div>
          <button type="button" @click="mostrarTodoElContenidoArea = !mostrarTodoElContenidoArea" class="rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-extrabold text-[#26287A] hover:bg-indigo-100">
            {{ mostrarTodoElContenidoArea ? 'Filtrar por día' : 'Ver todos los documentos' }}
          </button>
        </div>

        <div class="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-6 xl:grid-cols-12">
          <button
            v-for="d in 12"
            :key="d"
            type="button"
            @click="diaSeleccionado = d; mostrarTodoElContenidoArea = false"
            class="flex flex-col items-center justify-center rounded-full border px-2 py-2.5 text-center transition-all"
            :class="diaSeleccionado === d && !mostrarTodoElContenidoArea ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100' : materialesDelDia(d).length > 0 ? 'border-indigo-300 bg-indigo-50/80 font-extrabold text-[#26287A]' : 'border-slate-200 bg-slate-50 text-slate-500'"
          >
            <span class="text-xs font-black">D{{ d }}</span>
            <span class="text-[10px] font-bold opacity-80">{{ materialesDelDia(d).length }}</span>
          </button>
        </div>
      </div>

      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-black text-emerald-800 ring-4 ring-emerald-100">{{ materialesVisibles.length }}</div>
            <h4 class="text-base font-black text-slate-900">Base Activa IA</h4>
          </div>
          <span class="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-[#26287A]">Doble clic en cualquier tarjeta para ver el análisis IA</span>
        </div>

        <div v-if="materialesVisibles.length > 0" class="mt-5 grid gap-4 md:grid-cols-2">
          <article
            v-for="m in materialesVisibles"
            :key="m.id"
            @dblclick="emitir('abrirDetalle', m)"
            class="flex cursor-pointer flex-col justify-between rounded-[1.85rem] border border-slate-200/90 bg-slate-50/70 p-5 text-xs shadow-sm transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
          >
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase" :class="m.tipo_recurso === 'pdf' ? 'bg-rose-100 text-rose-800' : m.tipo_recurso === 'imagen' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'">{{ m.tipo_recurso || 'texto' }}</span>
                  <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                    {{ m.es_transversal ? 'General' : (m.nombre_area || areaActiva?.nombre_area || 'General') }} · {{ Number(m.dia_organigrama || 0) > 0 ? `D${m.dia_organigrama}` : 'Sin día' }}
                  </span>
                </div>
                <button type="button" @click.stop="eliminarInformacionIa(m)" title="Eliminar de la IA" class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
              <h5 class="mt-2.5 text-sm font-black text-slate-900">{{ m.titulo_documento }}</h5>
              <p class="text-xs font-semibold text-[#26287A]">Tema: {{ m.tema_especifico }}</p>
              <p v-if="m.subtema" class="text-[11px] font-bold text-slate-600">Subtema: {{ m.subtema }}</p>
              <div v-if="m.tipo_recurso === 'pdf' && m.archivo_base64" class="mt-2.5">
                <button type="button" @click.stop="emitir('abrirDetalle', m)" class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-extrabold text-[#26287A] hover:bg-[#26287A] hover:text-white">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span>Ver PDF</span>
                </button>
              </div>
              <p class="mt-2.5 line-clamp-4 whitespace-pre-line rounded-2xl border border-slate-200/80 bg-white p-3 text-slate-700">{{ m.contenido_texto }}</p>
            </div>
          </article>
        </div>
        <div v-else class="mt-4 rounded-[1.85rem] border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs font-semibold text-slate-500">
          No hay documentos cargados para este filtro.
        </div>
      </div>
    </section>
  </div>
</template>
