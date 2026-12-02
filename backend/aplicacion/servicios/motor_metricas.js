// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/motor_metricas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Calcula en Node.js todas las métricas accionables y no genéricas:
//   - Cuántas preguntas respondió bien (`total_aciertos`) y cuántas mal (`total_fallos`).
//   - Diagnósticos específicos por operación ("En esta operación está muy corto...").
//   - Observaciones diarias del Formador y área sugerida.
//   - Alertas colectivas si el grupo falla en una misma área.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes`, `area_material.js` y `evaluacion.js`.
//   - Es utilizado por: `rutas_metricas.js` y `servicio_cierre_espana.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ajustes } ...`) importa la meta de aprobación.
import { ajustes } from '../configuracion/ajustes.js'
import {
  listarAreasConMateriales,
  listarObservacionesPorAprendiz,
} from '../modelos/area_material.js'
import {
  listarRespuestasDeAprendiz,
  listarTodasLasRespuestasRespondidas,
} from '../modelos/evaluacion.js'
import { listarTodosLosUsuarios } from '../modelos/usuario.js'
import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  PLAN_FORMACION_12_DIAS,
} from '../configuracion/plan_formacion.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos cuántos puntos otorga cada acierto del practicante (25 pts).
export const PUNTOS_POR_ACIERTO = 25

function calcularEvaluacionEliminatoria(respuestas) {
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

  // Nota global ponderada sobre 100 según los pesos oficiales (20%, 30%, 35%, 15%)
  const notaGlobalPonderada = Number(
    componentesCalculados
      .reduce(
        (acc, c) => acc + (c.nota_obtenida * c.peso_porcentaje) / 100,
        0,
      )
      .toFixed(1),
  )

  const todosComponentesEvaluados = componentesCalculados.every(
    (c) => c.preguntas_evaluadas > 0,
  )
  const todosSuperanMinimoEliminatorio = componentesCalculados.every(
    (c) => c.aprobado_componente,
  )
  const certificadoAprobado =
    todosComponentesEvaluados &&
    todosSuperanMinimoEliminatorio &&
    notaGlobalPonderada >= 85

  return {
    nota_global_ponderada: notaGlobalPonderada,
    nota_minima_global_exigida: 85,
    todos_superan_minimo_eliminatorio: todosSuperanMinimoEliminatorio,
    certificado_aprobado: certificadoAprobado,
    componentes: componentesCalculados,
  }
}

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CÁLCULO DE MÉTRICAS Y ALERTAS COLECTIVAS)]:
// Aquí procesamos las respuestas de cada practicante y las tasas de fallo grupales.
function calcularRachas(respuestas) {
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

export async function construirReporteMetricasAprendiz(aprendiz, opciones = {}) {
  const [listaAreas, respuestas, observaciones] = await Promise.all([
    listarAreasConMateriales(),
    listarRespuestasDeAprendiz(aprendiz.id),
    listarObservacionesPorAprendiz(aprendiz.id),
  ])

  const tomarEnCuentaQuizDiario =
    opciones.incluirDiarios !== undefined
      ? Boolean(opciones.incluirDiarios)
      : Boolean(aprendiz.tomar_en_cuenta_quiz_diario)
  const respuestasFinal = respuestas.filter((r) => Boolean(r.es_evaluacion_final))
  const respuestasDiarias = respuestas.filter((r) => !r.es_evaluacion_final)

  // Si tomar_en_cuenta_quiz_diario está desactivado, los quices diarios son
  // provisionales y no suman a la nota oficial (solo importa la Evaluación Final).
  // Si está activo (por defecto para aprendices) o si el Dashboard pide incluir diarios,
  // se incluyen todas las respuestas en el cálculo de métricas.
  const respuestasComputables = tomarEnCuentaQuizDiario
    ? respuestas
    : respuestasFinal

  const totalRespondidas = respuestasComputables.length
  const totalAciertos = respuestasComputables.filter((r) => r.es_correcta).length
  const totalFallos = totalRespondidas - totalAciertos
  const puntajeActual = totalAciertos * PUNTOS_POR_ACIERTO
  const puntajeMeta = ajustes.PUNTAJE_META_APROBACION
  const puntajeFaltante = Math.max(0, puntajeMeta - puntajeActual)
  const { rachaActual, mejorRacha } = calcularRachas(respuestasComputables)
  const sumaTiempos = respuestasComputables.reduce((ac, r) => ac + Number(r.tiempo_segundos || 0), 0)
  const promedioTiempo = totalRespondidas > 0 ? Number((sumaTiempos / totalRespondidas).toFixed(1)) : 0.0

  // Métricas informativas de práctica provisional (quices diarios)
  const totalDiariasProvisional = respuestasDiarias.length
  const aciertosDiariosProvisional = respuestasDiarias.filter((r) => r.es_correcta).length
  const fallosDiariosProvisional = totalDiariasProvisional - aciertosDiariosProvisional

  const conteoPorArea = {}
  const habilidadesAcertadas = {}
  const fallosPorHabilidad = {}
  const diasCompletadosSet = new Set()
  let evalFinalPresentada = respuestasFinal.length > 0
  let aciertosFinal = respuestasFinal.filter((r) => r.es_correcta).length
  let totalFinal = respuestasFinal.length

  for (const r of respuestasComputables) {
    if (r.dia_organigrama) diasCompletadosSet.add(Number(r.dia_organigrama))
    if (!conteoPorArea[r.area_id]) {
      conteoPorArea[r.area_id] = { respondidas: 0, aciertos: 0, fallos: 0, habFalladas: {} }
    }
    conteoPorArea[r.area_id].respondidas += 1
    if (r.es_correcta) {
      conteoPorArea[r.area_id].aciertos += 1
      habilidadesAcertadas[r.habilidad_evaluada] = (habilidadesAcertadas[r.habilidad_evaluada] || 0) + 1
    } else {
      conteoPorArea[r.area_id].fallos += 1
      conteoPorArea[r.area_id].habFalladas[r.habilidad_evaluada] = (conteoPorArea[r.area_id].habFalladas[r.habilidad_evaluada] || 0) + 1
      const k = `${r.nombre_area}:::${r.habilidad_evaluada}`
      fallosPorHabilidad[k] = {
        nombre_area: r.nombre_area,
        habilidad: r.habilidad_evaluada,
        fallos: (fallosPorHabilidad[k]?.fallos || 0) + 1,
        ultimo_refuerzo: r.explicacion_refuerzo,
      }
    }
  }

  const desglosePorArea = listaAreas.map((area) => {
    const est = conteoPorArea[area.id] || { respondidas: 0, aciertos: 0, fallos: 0, habFalladas: {} }
    const porcentaje = est.respondidas > 0 ? Number(((est.aciertos / est.respondidas) * 100).toFixed(1)) : 0.0
    const habCriticas = Object.entries(est.habFalladas).sort((a, b) => b[1] - a[1]).map(([h, c]) => `${h} (${c} fallos)`)
    const diag = est.respondidas === 0
      ? `Sin evaluaciones computables en ${area.nombre_area}.`
      : porcentaje >= 80
        ? `Operación sólida en ${area.nombre_area} (${est.aciertos} bien / ${est.fallos} mal).`
        : `En esta operación (${area.nombre_area}) está muy corto en: ${habCriticas.join(', ') || area.habilidades_clave}. Toca reforzar.`
    return {
      area_id: Number(area.id),
      nombre_area: area.nombre_area,
      preguntas_respondidas: est.respondidas,
      aciertos: est.aciertos,
      fallos: est.fallos,
      porcentaje_dominio: porcentaje,
      alta_demanda_operativa: Boolean(area.alta_demanda_operativa),
      diagnostico_especifico: diag,
    }
  })

  const diagnosticosEspecificos = Object.values(fallosPorHabilidad)
    .sort((a, b) => b.fallos - a.fallos)
    .map((i) => `En la operación de «${i.nombre_area}» está muy corto en «${i.habilidad}» (${i.fallos} fallo(s)); toca reforzar: ${i.ultimo_refuerzo}`)

  for (const obs of observaciones) {
    if (obs.habilidades_a_reforzar) {
      diagnosticosEspecificos.push(`[Observación Formador - Día ${obs.dia_organigrama}]: Reforzar «${obs.habilidades_a_reforzar}». ${obs.observacion_detallada}`)
    }
  }

  const areasConIntentos = desglosePorArea.filter((d) => d.preguntas_respondidas > 0)
  let areaMayorAfinidad = aprendiz.area_sugerida_formador || 'Por determinar (pendiente Evaluación Final)'
  let recomendacion = tomarEnCuentaQuizDiario
    ? 'Evaluando con Evaluación Final + Refuerzo de Quices Diarios activo.'
    : 'Pendiente presentar la Evaluación Final (Quices diarios en modo provisional).'

  if (areasConIntentos.length > 0) {
    const mejor = [...areasConIntentos].sort((a, b) => b.porcentaje_dominio - a.porcentaje_dominio || b.aciertos - a.aciertos)[0]
    areaMayorAfinidad = aprendiz.area_sugerida_formador || mejor.nombre_area
    recomendacion = `Sugerido para «${areaMayorAfinidad}» — Rendimiento computable: ${mejor.aciertos} bien / ${mejor.fallos} mal (${mejor.porcentaje_dominio}% dominio).`
  } else if (aprendiz.area_sugerida_formador) {
    recomendacion = `Asignación sugerida por el Formador: «${aprendiz.area_sugerida_formador}».`
  }

  const porcentajeEvalFinal = totalFinal > 0 ? Number(((aciertosFinal / totalFinal) * 100).toFixed(1)) : 0
  const evaluacionEliminatoria = calcularEvaluacionEliminatoria(respuestasComputables)

  // Si solo cuenta la Evaluación Final y ya la presentó, la nota global se alinea con la Evaluación Final
  if (!tomarEnCuentaQuizDiario && evalFinalPresentada && evaluacionEliminatoria.nota_global_ponderada < porcentajeEvalFinal) {
    evaluacionEliminatoria.nota_global_ponderada = porcentajeEvalFinal
  }

  const aprobadoOficial =
    (evalFinalPresentada && porcentajeEvalFinal >= 85) ||
    evaluacionEliminatoria.certificado_aprobado ||
    (totalRespondidas > 0 && puntajeFaltante === 0)

  return {
    aprendiz_id: Number(aprendiz.id),
    cedula: aprendiz.identificador_acceso,
    nombre_completo: aprendiz.nombre_completo,
    tomar_en_cuenta_quiz_diario: tomarEnCuentaQuizDiario,
    quices_diarios_provisionales: totalDiariasProvisional,
    aciertos_diarios_provisionales: aciertosDiariosProvisional,
    fallos_diarios_provisionales: fallosDiariosProvisional,
    puntaje_actual: puntajeActual,
    puntaje_meta: puntajeMeta,
    puntaje_faltante_para_aprobar: puntajeFaltante,
    aprobado_para_ingreso: aprobadoOficial,
    racha_aciertos_actual: rachaActual,
    mejor_racha_aciertos: mejorRacha,
    promedio_tiempo_segundos: promedioTiempo,
    total_preguntas_respondidas: totalRespondidas,
    total_aciertos: totalAciertos,
    total_fallos: totalFallos,
    dias_completados: Array.from(diasCompletadosSet).sort((a, b) => a - b),
    total_dias_plan: PLAN_FORMACION_12_DIAS.length,
    evaluacion_final_presentada: evalFinalPresentada,
    porcentaje_evaluacion_final: porcentajeEvalFinal,
    evaluacion_eliminatoria: evaluacionEliminatoria,
    area_mayor_afinidad: areaMayorAfinidad,
    area_sugerida_formador: aprendiz.area_sugerida_formador || '',
    habilidades_dominadas: Object.entries(habilidadesAcertadas).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([h]) => h),
    diagnosticos_refuerzo_especificos: diagnosticosEspecificos,
    observaciones_diarias: observaciones,
    recomendacion_candidato: recomendacion,
    desglose_por_area: desglosePorArea,
  }
}

export async function analizarAlertasGlobalesFormador(opciones = {}) {
  const [listaAreas, todasRespuestas, usuarios] = await Promise.all([
    listarAreasConMateriales(),
    listarTodasLasRespuestasRespondidas(),
    listarTodosLosUsuarios(),
  ])
  const incluirTodosDiarios = opciones.incluirDiarios !== false
  const mapaTomarDiario = new Map(
    usuarios.map((u) => [Number(u.id), Boolean(u.tomar_en_cuenta_quiz_diario)]),
  )
  // En el Dashboard se muestran por defecto los quices diarios + evaluación final,
  // salvo cuando se filtra explícitamente solo a los oficiales.
  const respuestasDashboard = incluirTodosDiarios
    ? todasRespuestas
    : todasRespuestas.filter(
        (r) =>
          Boolean(r.es_evaluacion_final) ||
          Boolean(mapaTomarDiario.get(Number(r.aprendiz_id))),
      )

  return listaAreas.map((area) => {
    const resp = respuestasDashboard.filter((r) => Number(r.area_id) === Number(area.id))
    const total = resp.length
    const fallos = resp.filter((r) => !r.es_correcta).length
    const aciertos = total - fallos
    const tasa = total > 0 ? Number(((fallos / total) * 100).toFixed(1)) : 0
    const alerta = total >= 2 && tasa >= 50
    return {
      area_id: Number(area.id),
      nombre_area: area.nombre_area,
      total_respuestas_grupo: total,
      aciertos_grupo: aciertos,
      fallos_grupo: fallos,
      tasa_fallo_porcentaje: tasa,
      requiere_refuerzo_formador: alerta,
      mensaje_diagnostico_colectivo: total === 0
        ? `Sin respuestas grupales en «${area.nombre_area}».`
        : alerta
          ? `⚠️ ALERTA COLECTIVA (${tasa}% fallos en ${area.nombre_area}): Como la mayoría falla aquí, quien debe reforzar la explicación del tema es el FORMADOR.`
          : `✅ El grupo asimila adecuadamente «${area.nombre_area}» (${aciertos} bien / ${fallos} mal).`,
    }
  })
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos el motor de métricas para rutas y cierre de ciclo.
export default { PUNTOS_POR_ACIERTO, construirReporteMetricasAprendiz, analizarAlertasGlobalesFormador }
