// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/formador/usar_gestor_material_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que gestiona el formulario de carga universal de documentos para
//   el cerebro interno de la IA, el filtrado por área/día y la eliminación con
//   confirmación explícita.
//
// ¿Con qué otros archivos se conecta?
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Importa `procesarArchivoUniversalIa` desde: `./utilidades_material_ia.ts`.
//   - Consumido por: `./GestorMaterialCerebroIa.vue`.
// ==============================================================================

import { computed, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, MaterialEstudio, TipoRecursoEstudio } from '../../tipos/modelos'
import { procesarArchivoUniversalIa, type MaterialConArea } from './utilidades_material_ia'

// Centraliza la carga documental, filtrado y CRUD silencioso de la Base de Conocimiento IA.
export function usarGestorMaterialIa(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerNombreFormador: () => string,
  callbacks: {
    onActualizado: () => void
    onExito: (msg: string) => void
    onError: (msg: string) => void
  },
) {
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

  const areaActiva = computed(() =>
    areaSeleccionadaId.value > 0
      ? obtenerAreas().find((a) => a.id === areaSeleccionadaId.value) || null
      : null,
  )

  const todosLosMaterialesGlobal = computed<MaterialConArea[]>(() => {
    const lista: MaterialConArea[] = []
    for (const area of obtenerAreas()) {
      for (const mat of area.materiales || []) {
        lista.push({ ...mat, nombre_area: area.nombre_area })
      }
    }
    return lista.sort((a, b) => b.id - a.id)
  })

  // Filtra los materiales cargados que corresponden a una jornada específica del plan.
  function materialesDelDia(d: number): MaterialConArea[] {
    const fuente: MaterialConArea[] = areaActiva.value
      ? (areaActiva.value.materiales || []).map((m) => ({
          ...m,
          nombre_area: areaActiva.value?.nombre_area,
        }))
      : todosLosMaterialesGlobal.value
    return fuente.filter((m) => Number(m.dia_organigrama || 0) === d)
  }

  const materialesVisibles = computed<MaterialConArea[]>(() =>
    mostrarTodoElContenidoArea.value
      ? todosLosMaterialesGlobal.value
      : materialesDelDia(diaSeleccionado.value),
  )

  // Agrega o retira un área secundaria cuando el alcance es multi-área.
  function alternarOtraArea(nombreArea: string): void {
    const idx = otrasAreasSeleccionadas.value.indexOf(nombreArea)
    if (idx >= 0) otrasAreasSeleccionadas.value.splice(idx, 1)
    else otrasAreasSeleccionadas.value.push(nombreArea)
  }

  // Restablece los campos asociados al archivo adjunto.
  function limpiarArchivoAdjunto(): void {
    nombreArchivoAdjunto.value = ''
    archivoBase64Adjunto.value = ''
    tipoRecursoSeleccionado.value = 'texto'
  }

  // Procesa un archivo universal (PDF, Office, imagen o TXT) y autocompleta el formulario.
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
      if (res.mensajeError) callbacks.onError(res.mensajeError)
      else if (res.mensajeExito) callbacks.onExito(res.mensajeExito)
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'Error al procesar el archivo seleccionado.',
      )
    } finally {
      procesandoArchivo.value = false
      input.value = ''
    }
  }

  // Envía el material al cerebro interno de la IA sin disparar notificaciones a practicantes.
  async function subirInformacionIa(): Promise<void> {
    try {
      const esGeneral = areaSeleccionadaId.value === 0 || alcanceContenido.value === 'transversal'
      const areaPrincipalNombre = areaActiva.value?.nombre_area || ''
      const areasAplicacion = esGeneral
        ? obtenerAreas().map((a) => a.nombre_area)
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
        creado_por: obtenerNombreFormador(),
      })
      const etiquetaDia =
        diaSeleccionado.value > 0 ? `Día ${diaSeleccionado.value}` : 'Sin día específico (General)'
      callbacks.onExito(
        `Información cargada internamente a la IA (${etiquetaDia} · ${esGeneral ? 'General / Todas las áreas' : areasAplicacion.join(', ')}). Lista para Chat IA y Creador de Juegos.`,
      )
      tituloDocumentoDia.value = ''
      temaEspecificoDia.value = ''
      subtemaEspecifico.value = ''
      palabrasClave.value = ''
      otrasAreasSeleccionadas.value = []
      contenidoTextoIa.value = ''
      limpiarArchivoAdjunto()
      callbacks.onActualizado()
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'Error al subir contenido para la IA.',
      )
    }
  }

  // Solicita confirmación explícita y elimina un documento de la Base de Conocimiento IA.
  async function eliminarInformacionIa(material: MaterialEstudio): Promise<void> {
    const confirmado = window.confirm(
      `¿Seguro que deseas eliminar «${material.titulo_documento}» de la Base de Conocimiento IA?`,
    )
    if (!confirmado) return
    try {
      const res = await clienteApi.eliminarMaterialEstudio(material.id)
      callbacks.onExito(`${res.mensaje} («${material.titulo_documento}» eliminado).`)
      callbacks.onActualizado()
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'No fue posible eliminar el documento.',
      )
    }
  }

  return {
    areaSeleccionadaId,
    diaSeleccionado,
    tituloDocumentoDia,
    temaEspecificoDia,
    subtemaEspecifico,
    palabrasClave,
    alcanceContenido,
    otrasAreasSeleccionadas,
    contenidoTextoIa,
    tipoRecursoSeleccionado,
    nombreArchivoAdjunto,
    archivoBase64Adjunto,
    procesandoArchivo,
    mostrarTodoElContenidoArea,
    areaActiva,
    todosLosMaterialesGlobal,
    materialesVisibles,
    materialesDelDia,
    alternarOtraArea,
    limpiarArchivoAdjunto,
    manejarSeleccionArchivoIa,
    subirInformacionIa,
    eliminarInformacionIa,
  }
}
