// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/analitica/calculador_eliminatorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el cálculo de rachas de aciertos y la **Matriz Oficial de
//   Evaluación Teórico-Práctica Eliminatoria** (4 componentes ponderados con
//   nota mínima exigida por componente y global >= 85%).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `MATRIZ_EVALUACION_ELIMINATORIA` desde: `../../configuracion/plan_formacion.js`.
//   - Consumido por: `../motor_metricas.js`.
// ==============================================================================

import { MATRIZ_EVALUACION_ELIMINATORIA } from '../../configuracion/plan_formacion.js'

// [BLOQUE 1 - CONSTANTES Y CÁLCULO DE RACHAS]:
export const PUNTOS_POR_ACIERTO = 25

export function calcularRachas(respuestas = []) {
  let rachaActual = 0
  let mejorRacha = 0
  for (const item of respuestas) {
    if (item.es_correcta) {
      rachaActual += 1
      if (rachaActual > mejorRacha) mejorRacha = rachaActual
    } else {
      rachaActual = 0
    }
  }
  return { rachaActual, mejorRacha }
}

// [BLOQUE 2 - MATRIZ ELIMINATORIA PONDERADA]:
export function calcularEvaluacionEliminatoria(respuestas = []) {
  const componentesCalculados = MATRIZ_EVALUACION_ELIMINATORIA.map((comp) => {
    const respuestasComp = respuestas.filter((r) => {
      const dia = Number(r.dia_organigrama || 1)
      if (comp.dias_asociados.includes(dia)) return true
      if (comp.codigo === 'comunicacion_cliente' && r.tipo_interaccion === 'correo_corporativo') return true
      if (comp.codigo === 'practica_aplicativo' && r.tipo_interaccion === 'arrastrar_soltar') return true
      return false
    })

    const total = respuestasComp.length
    const aciertos = respuestasComp.filter((r) => r.es_correcta).length
    const notaObtenida = total > 0 ? Number(((aciertos / total) * 100).toFixed(1)) : 0
    const cumpleMinimo = total > 0 && notaObtenida >= comp.nota_minima_exigida

    return {
      codigo: comp.codigo,
      componente: comp.componente,
      prueba_propuesta: comp.prueba_propuesta,
      peso_porcentaje: comp.peso_porcentaje,
      nota_minima_exigida: comp.nota_minima_exigida,
      criterio_aprobacion: comp.criterio_aprobacion,
      dias_asociados: comp.dias_asociados,
      preguntas_evaluadas: total,
      aciertos,
      nota_obtenida: notaObtenida,
      aprobado_componente: cumpleMinimo,
    }
  })

  const notaGlobalPonderada = Number(
    componentesCalculados
      .reduce((acc, c) => acc + (c.nota_obtenida * c.peso_porcentaje) / 100, 0)
      .toFixed(1),
  )

  const todosComponentesEvaluados = componentesCalculados.every((c) => c.preguntas_evaluadas > 0)
  const todosSuperanMinimoEliminatorio = componentesCalculados.every((c) => c.aprobado_componente)
  const certificadoAprobado =
    todosComponentesEvaluados && todosSuperanMinimoEliminatorio && notaGlobalPonderada >= 85

  return {
    nota_global_ponderada: notaGlobalPonderada,
    nota_minima_global_exigida: 85,
    todos_superan_minimo_eliminatorio: todosSuperanMinimoEliminatorio,
    certificado_aprobado: certificadoAprobado,
    componentes: componentesCalculados,
  }
}
