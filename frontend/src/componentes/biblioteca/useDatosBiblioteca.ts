/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/useDatosBiblioteca.ts
 * ----------------------------------------------------------------------------
 * Composable principal de datos, filtros y operaciones API de la Biblioteca:
 *  - Carga módulos por bloques, publicaciones de video, evaluaciones y áreas
 *  - Expone listas derivadas usando las funciones puras de filtrosBiblioteca.ts
 *  - Gestiona eliminación de módulos/videos y configuración de evaluaciones
 * ========================================================================= */

import { computed, ref, type Ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AreaCapacitacion,
  ConfiguracionEvaluaciones,
  ModuloContenidoBloques,
  PublicacionVideo,
} from '../../tipos/modelos'
import {
  agruparContenidoPorDia,
  construirTarjetasMateriales,
  filtrarJuegosPorTipo,
  filtrarModulosPorCriterios,
  filtrarVideosPorCriterios,
} from './filtrosBiblioteca'
import {
  TIPOS_BLOQUE_ESTUDIO,
  type FiltroTipoActividad,
  type SeccionBiblioteca,
} from './tiposBiblioteca'

/** Gestiona datos remotos, filtros y mutaciones CRUD de la Biblioteca de Contenido. */
export function useDatosBiblioteca(
  obtenerAreasPrecargadas: () => AreaCapacitacion[] | undefined,
  seccionActiva: Ref<SeccionBiblioteca>,
) {
  const areasLocales = ref<AreaCapacitacion[]>([])
  const modulosBloques = ref<ModuloContenidoBloques[]>([])
  const publicacionesVideo = ref<PublicacionVideo[]>([])
  const configEvaluaciones = ref<ConfiguracionEvaluaciones>({
    preguntas_por_quiz_diario: 5,
    evaluaciones_diarias_activas: true,
    dias_habilitados: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    evaluacion_final_disponible: true,
    modo_quiz_diario: 'todos_temas_dia',
    material_diario_id: null,
  })
  const guardandoConfigEval = ref(false)

  const areaFiltro = ref<string>('')
  const diaFiltro = ref<number>(0)
  const busquedaTema = ref<string>('')
  const filtroTipoActividad = ref<FiltroTipoActividad>('todas')
  const mensajeExito = ref<string>('')
  const mensajeError = ref<string>('')

  const areasFuente = computed(() => {
    const precargadas = obtenerAreasPrecargadas()
    return precargadas && precargadas.length > 0 ? precargadas : areasLocales.value
  })

  const todosLosModulosUnificados = computed(() =>
    filtrarModulosPorCriterios(modulosBloques.value, areaFiltro.value, diaFiltro.value, busquedaTema.value),
  )

  const modulosSoloDocumentos = computed(() =>
    todosLosModulosUnificados.value.filter((m) => m.bloques.some((b) => TIPOS_BLOQUE_ESTUDIO.has(b.tipo))),
  )

  const modulosSoloJuegos = computed(() =>
    todosLosModulosUnificados.value.filter((m) => m.bloques.some((b) => b.tipo.startsWith('juego_'))),
  )

  const juegosFiltradosPorActividad = computed(() =>
    filtrarJuegosPorTipo(modulosSoloJuegos.value, filtroTipoActividad.value),
  )

  const publicacionesVideoFiltradas = computed(() =>
    filtrarVideosPorCriterios(publicacionesVideo.value, areaFiltro.value, diaFiltro.value, busquedaTema.value),
  )

  const contenidoEstructuradoPorDia = computed(() =>
    agruparContenidoPorDia(modulosSoloDocumentos.value, publicacionesVideoFiltradas.value, modulosSoloJuegos.value),
  )

  const todosMaterialesTarjetas = computed(() => construirTarjetasMateriales(areasFuente.value))

  /** Retorna la cantidad de módulos disponibles para un día dado según la sección activa. */
  function conteoPorDia(d: number): number {
    const fuente =
      seccionActiva.value === 'documentos_estudio' ? modulosSoloDocumentos.value : modulosSoloJuegos.value
    return fuente.filter((m) => Number(m.dia_organigrama || 1) === d).length
  }

  /** Carga módulos por bloques, publicaciones de video, evaluaciones y áreas desde la API. */
  async function cargarDatosBloques(onModuloInicial?: (mod: ModuloContenidoBloques) => void): Promise<void> {
    try {
      const precargadas = obtenerAreasPrecargadas()
      const [resModulos, resVideos, resEval, resAreas] = await Promise.allSettled([
        clienteApi.listarContenidoBloques(),
        clienteApi.listarPublicacionesVideo(),
        clienteApi.obtenerConfiguracionEvaluaciones(),
        !precargadas || precargadas.length === 0 ? clienteApi.listarAreas() : Promise.resolve(precargadas),
      ])
      if (resModulos.status === 'fulfilled') modulosBloques.value = resModulos.value
      if (resVideos.status === 'fulfilled') publicacionesVideo.value = resVideos.value
      if (resEval.status === 'fulfilled') configEvaluaciones.value = resEval.value
      if (resAreas.status === 'fulfilled' && (!precargadas || precargadas.length === 0)) {
        areasLocales.value = resAreas.value
      }
      if (onModuloInicial && modulosSoloJuegos.value.length > 0) {
        onModuloInicial(modulosSoloJuegos.value[0])
      }
    } catch {
      // Manejo silencioso
    }
  }

  /** Elimina una publicación de video existente. */
  async function eliminarPublicacionVideo(id: number): Promise<void> {
    try {
      await clienteApi.eliminarPublicacionVideo(id)
      publicacionesVideo.value = publicacionesVideo.value.filter((p) => p.id !== id)
      mensajeExito.value = 'Publicación de video eliminada.'
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar la publicación.'
    }
  }

  /** Elimina un módulo publicado (o material de estudio si id >= 100000). */
  async function eliminarModuloPublicado(id: number, onActualizado: () => void): Promise<void> {
    if (id >= 100000) {
      await clienteApi.eliminarMaterialEstudio(id - 100000)
      areasLocales.value = await clienteApi.listarAreas().catch(() => areasLocales.value)
      onActualizado()
      return
    }
    await clienteApi.eliminarContenidoBloques(id)
    modulosBloques.value = modulosBloques.value.filter((m) => m.id !== id)
    areasLocales.value = await clienteApi.listarAreas().catch(() => areasLocales.value)
    onActualizado()
  }

  /** Activa o desactiva un día en la configuración de evaluaciones diarias. */
  function alternarDiaEvaluacionHabilitado(dia: number): void {
    const actuales = [...(configEvaluaciones.value.dias_habilitados || [])]
    const idx = actuales.indexOf(dia)
    if (idx >= 0) actuales.splice(idx, 1)
    else actuales.push(dia)
    configEvaluaciones.value.dias_habilitados = actuales.sort((a, b) => a - b)
  }

  /** Persiste la configuración de Evaluaciones Diarias y Final desde el panel del Formador. */
  async function guardarConfiguracionEvaluacionesFormador(): Promise<void> {
    guardandoConfigEval.value = true
    mensajeError.value = ''
    mensajeExito.value = ''
    try {
      configEvaluaciones.value = await clienteApi.actualizarConfiguracionEvaluaciones({
        preguntas_por_quiz_diario: configEvaluaciones.value.preguntas_por_quiz_diario,
        evaluaciones_diarias_activas: configEvaluaciones.value.evaluaciones_diarias_activas,
        dias_habilitados: configEvaluaciones.value.dias_habilitados,
        evaluacion_final_disponible: true,
        modo_quiz_diario: configEvaluaciones.value.modo_quiz_diario || 'todos_temas_dia',
        material_diario_id:
          configEvaluaciones.value.modo_quiz_diario === 'tema_especifico'
            ? configEvaluaciones.value.material_diario_id || null
            : null,
      })
      mensajeExito.value = 'Configuración de Evaluaciones Diarias y Final guardada correctamente.'
    } catch (e) {
      mensajeError.value = e instanceof Error ? e.message : 'Error al guardar configuración de evaluaciones.'
    } finally {
      guardandoConfigEval.value = false
    }
  }

  return {
    areasLocales,
    modulosBloques,
    publicacionesVideo,
    configEvaluaciones,
    guardandoConfigEval,
    areaFiltro,
    diaFiltro,
    busquedaTema,
    filtroTipoActividad,
    mensajeExito,
    mensajeError,
    areasFuente,
    todosLosModulosUnificados,
    modulosSoloDocumentos,
    modulosSoloJuegos,
    juegosFiltradosPorActividad,
    publicacionesVideoFiltradas,
    contenidoEstructuradoPorDia,
    todosMaterialesTarjetas,
    conteoPorDia,
    cargarDatosBloques,
    eliminarPublicacionVideo,
    eliminarModuloPublicado,
    alternarDiaEvaluacionHabilitado,
    guardarConfiguracionEvaluacionesFormador,
  }
}
