/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/useDatosBiblioteca.ts
 * ----------------------------------------------------------------------------
 * Composable de datos para Evaluaciones y Quices Publicados:
 *  - Carga configuración de evaluaciones y áreas/materiales disponibles
 *  - Expone tarjetas resumidas de materiales para asignar a Quices
 * ========================================================================= */

import { computed, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, ConfiguracionEvaluaciones } from '../../tipos/modelos'

export interface MaterialTarjetaItem {
  id: number
  dia_organigrama: number
  nombre_area: string
  tema_especifico: string
  titulo_documento: string
}

/** Gestiona datos remotos de Evaluaciones y materiales disponibles. */
export function useDatosBiblioteca(obtenerAreasPrecargadas: () => AreaCapacitacion[] | undefined) {
  const areasLocales = ref<AreaCapacitacion[]>([])
  const configEvaluaciones = ref<ConfiguracionEvaluaciones>({
    preguntas_por_quiz_diario: 5,
    evaluaciones_diarias_activas: true,
    dias_habilitados: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    evaluacion_final_disponible: true,
    modo_quiz_diario: 'todos_temas_dia',
    material_diario_id: null,
  })

  const areasFuente = computed(() => {
    const precargadas = obtenerAreasPrecargadas()
    return precargadas && precargadas.length > 0 ? precargadas : areasLocales.value
  })

  const todosMaterialesTarjetas = computed<MaterialTarjetaItem[]>(() => {
    const lista: MaterialTarjetaItem[] = []
    for (const a of areasFuente.value) {
      for (const m of a.materiales || []) {
        lista.push({
          id: m.id,
          dia_organigrama: Number(m.dia_organigrama || 1),
          nombre_area: a.nombre_area,
          tema_especifico: m.tema_especifico,
          titulo_documento: m.titulo_documento,
        })
      }
    }
    return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.id - a.id)
  })

  async function cargarDatosEvaluaciones(): Promise<void> {
    try {
      const precargadas = obtenerAreasPrecargadas()
      const [resEval, resAreas] = await Promise.allSettled([
        clienteApi.obtenerConfiguracionEvaluaciones(),
        !precargadas || precargadas.length === 0 ? clienteApi.listarAreas() : Promise.resolve(precargadas),
      ])
      if (resEval.status === 'fulfilled') configEvaluaciones.value = resEval.value
      if (resAreas.status === 'fulfilled' && (!precargadas || precargadas.length === 0)) {
        areasLocales.value = resAreas.value
      }
    } catch {
      // Manejo silencioso
    }
  }

  return {
    configEvaluaciones,
    todosMaterialesTarjetas,
    cargarDatosEvaluaciones,
  }
}
