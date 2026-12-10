// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/formador/usar_gestor_material_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que gestiona la Base de Conocimiento IA organizada por TEMAS
//   independientes creados por el Formador (ej. "Padua"):
//   - Los Temas existen de forma independiente al contenido.
//   - Cada contenido/archivo subido se vincula a UNO o VARIOS temas elegidos
//     por el Formador (`temas_vinculados`).
//
// ¿Con qué otros archivos se conecta?
//   - Consume `clienteApi` desde: `../../servicios/cliente_api.ts`.
//   - Importa `procesarArchivoUniversalIa` desde: `./utilidades_material_ia.ts`.
//   - Consumido por: `./GestorMaterialCerebroIa.vue`.
// ==============================================================================

import { computed, onMounted, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, MaterialEstudio, TipoRecursoEstudio } from '../../tipos/modelos'
import {
  contarPreguntasDetectadas,
  procesarArchivoUniversalIa,
  type MaterialConArea,
} from './utilidades_material_ia'

export interface TemaConocimientoItem {
  id: number
  nombre: string
  descripcion: string
}

export function obtenerTemasDeMaterial(m: MaterialConArea): string[] {
  if (Array.isArray(m.temas_vinculados) && m.temas_vinculados.length > 0) {
    return m.temas_vinculados.map((t) => String(t).trim()).filter(Boolean)
  }
  return []
}

export function usarGestorMaterialIa(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerNombreFormador: () => string,
  callbacks: {
    onActualizado: () => void
    onExito: (msg: string) => void
    onError: (msg: string) => void
  },
) {
  const temasCreados = ref<TemaConocimientoItem[]>([])
  const nuevoTemaNombre = ref('')
  const creandoTema = ref(false)
  const temaFiltroActivo = ref<string>('__TODOS__')
  const temasSeleccionadosSubida = ref<string[]>([])

  const tituloDocumentoDia = ref('')
  const subtemaEspecifico = ref('')
  const palabrasClave = ref('')
  const contenidoTextoIa = ref('')
  const tipoRecursoSeleccionado = ref<TipoRecursoEstudio>('texto')
  const nombreArchivoAdjunto = ref('')
  const archivoBase64Adjunto = ref('')
  const procesandoArchivo = ref(false)
  const progresoEscaneo = ref('')

  const preguntasDetectadasTexto = computed(() =>
    contarPreguntasDetectadas(contenidoTextoIa.value),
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

  function materialPerteneceATema(m: MaterialConArea, nombreTema: string): boolean {
    const objetivo = nombreTema.trim().toLowerCase()
    const vinculados = obtenerTemasDeMaterial(m)
    if (vinculados.some((t) => t.toLowerCase() === objetivo)) return true
    return String(m.tema_especifico || '').trim().toLowerCase() === objetivo
  }

  function contarMaterialesPorTema(nombreTema: string): number {
    return todosLosMaterialesGlobal.value.filter((m) => materialPerteneceATema(m, nombreTema)).length
  }

  const materialesVisibles = computed<MaterialConArea[]>(() => {
    if (temaFiltroActivo.value === '__TODOS__') {
      return todosLosMaterialesGlobal.value
    }
    return todosLosMaterialesGlobal.value.filter((m) =>
      materialPerteneceATema(m, temaFiltroActivo.value),
    )
  })

  async function cargarTemas(): Promise<void> {
    try {
      temasCreados.value = await clienteApi.listarTemasIa()
    } catch {
      // Mantener lista actual si falla temporalmente
    }
  }

  function alternarTemaSubida(nombreTema: string): void {
    const idx = temasSeleccionadosSubida.value.findIndex(
      (t) => t.toLowerCase() === nombreTema.toLowerCase(),
    )
    if (idx >= 0) {
      temasSeleccionadosSubida.value.splice(idx, 1)
    } else {
      temasSeleccionadosSubida.value.push(nombreTema)
    }
  }

  function estaTemaSeleccionadoSubida(nombreTema: string): boolean {
    return temasSeleccionadosSubida.value.some(
      (t) => t.toLowerCase() === nombreTema.toLowerCase(),
    )
  }

  async function crearNuevoTema(): Promise<void> {
    const limpio = nuevoTemaNombre.value.replace(/\s+/g, ' ').trim()
    if (limpio.length < 2) {
      callbacks.onError('Escribe un nombre para el tema (mínimo 2 caracteres).')
      return
    }
    creandoTema.value = true
    try {
      const creado = await clienteApi.crearTemaIa(limpio)
      nuevoTemaNombre.value = ''
      await cargarTemas()
      if (!estaTemaSeleccionadoSubida(creado.nombre)) {
        temasSeleccionadosSubida.value.push(creado.nombre)
      }
      temaFiltroActivo.value = creado.nombre
      callbacks.onExito(`Tema «${creado.nombre}» creado. Ya puedes vincularle documentos.`)
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'No se pudo crear el tema.')
    } finally {
      creandoTema.value = false
    }
  }

  async function eliminarTemaPersonalizado(tema: TemaConocimientoItem): Promise<void> {
    const ok = window.confirm(
      `¿Eliminar el tema «${tema.nombre}»? (Los documentos ya subidos no se borran).`,
    )
    if (!ok) return
    try {
      await clienteApi.eliminarTemaIa(tema.id)
      if (temaFiltroActivo.value.toLowerCase() === tema.nombre.toLowerCase()) {
        temaFiltroActivo.value = '__TODOS__'
      }
      temasSeleccionadosSubida.value = temasSeleccionadosSubida.value.filter(
        (t) => t.toLowerCase() !== tema.nombre.toLowerCase(),
      )
      await cargarTemas()
      callbacks.onExito(`Tema «${tema.nombre}» eliminado.`)
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'No se pudo eliminar el tema.')
    }
  }

  function seleccionarTemaFiltro(nombreTema: string): void {
    temaFiltroActivo.value = nombreTema
    if (nombreTema !== '__TODOS__' && temasSeleccionadosSubida.value.length === 0) {
      temasSeleccionadosSubida.value = [nombreTema]
    }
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
    progresoEscaneo.value = 'Iniciando escaneo completo del documento...'
    try {
      const res = await procesarArchivoUniversalIa(archivo, (msg) => {
        progresoEscaneo.value = msg
      })
      nombreArchivoAdjunto.value = res.nombreArchivo
      archivoBase64Adjunto.value = res.archivoBase64
      tipoRecursoSeleccionado.value = res.tipoRecurso
      tituloDocumentoDia.value = res.tituloSugerido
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
      progresoEscaneo.value = ''
      input.value = ''
    }
  }

  async function subirInformacionIa(): Promise<void> {
    if (temasSeleccionadosSubida.value.length === 0) {
      callbacks.onError('Selecciona al menos un Tema de los que creaste para vincular este contenido.')
      return
    }
    const temasElegidos = [...temasSeleccionadosSubida.value]
    try {
      await clienteApi.cargarMaterialEstudio({
        area_id: 0,
        dia_organigrama: 0,
        titulo_documento: tituloDocumentoDia.value.trim(),
        tema_especifico: temasElegidos[0],
        temas_vinculados: temasElegidos,
        contenido_texto: contenidoTextoIa.value.trim(),
        tipo_recurso: tipoRecursoSeleccionado.value,
        nombre_archivo: nombreArchivoAdjunto.value,
        archivo_base64: archivoBase64Adjunto.value,
        es_transversal: true,
        areas_aplicacion: obtenerAreas().map((a) => a.nombre_area),
        subtema: subtemaEspecifico.value.trim(),
        palabras_clave: palabrasClave.value.trim(),
        tipo_documento_objetivo: 'Base de Conocimiento IA',
        audiencia_roles: ['ninguno'],
        creado_por: obtenerNombreFormador(),
      })
      callbacks.onExito(
        `Contenido vinculado a: ${temasElegidos.join(', ')}. Listo para evaluaciones y Chat IA.`,
      )
      tituloDocumentoDia.value = ''
      subtemaEspecifico.value = ''
      palabrasClave.value = ''
      contenidoTextoIa.value = ''
      limpiarArchivoAdjunto()
      temaFiltroActivo.value = temasElegidos[0]
      callbacks.onActualizado()
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'Error al subir contenido para la IA.',
      )
    }
  }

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

  onMounted(() => cargarTemas())

  return {
    temasCreados,
    nuevoTemaNombre,
    creandoTema,
    temaFiltroActivo,
    temasSeleccionadosSubida,
    tituloDocumentoDia,
    subtemaEspecifico,
    palabrasClave,
    contenidoTextoIa,
    tipoRecursoSeleccionado,
    nombreArchivoAdjunto,
    archivoBase64Adjunto,
    procesandoArchivo,
    progresoEscaneo,
    preguntasDetectadasTexto,
    todosLosMaterialesGlobal,
    materialesVisibles,
    contarMaterialesPorTema,
    obtenerTemasDeMaterial,
    alternarTemaSubida,
    estaTemaSeleccionadoSubida,
    crearNuevoTema,
    eliminarTemaPersonalizado,
    seleccionarTemaFiltro,
    limpiarArchivoAdjunto,
    manejarSeleccionArchivoIa,
    subirInformacionIa,
    eliminarInformacionIa,
  }
}
