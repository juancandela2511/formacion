// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/motor_metricas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Calcula métricas individuales y alertas grupales del Formador sin consultas
//   N+1 redundantes (acepta colecciones precargadas para máximo rendimiento):
//   - Aciertos, fallos, rachas, tiempos promedio y porcentaje eliminatorio.
//   - Diagnósticos específicos por área operativa y alertas colectivas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `calculador_eliminatorio.js` desde: `./analitica/calculador_eliminatorio.js`.
//   - Es utilizado por: `rutas_metricas.js`, `motor_analitica.js` y `servicio_cierre_espana.js`.
// ==============================================================================

import { ajustes } from '../configuracion/ajustes.js'
import { PLAN_FORMACION_12_DIAS } from '../configuracion/plan_formacion.js'
import {
  listarAreasConMateriales,
  listarObservacionesPorAprendiz,
  obtenerConfiguracionEvaluaciones,
} from '../modelos/area_material.js'
import {
  listarRespuestasDeAprendiz,
  listarTodasLasRespuestasRespondidas,
} from '../modelos/evaluacion.js'
import { listarTodosLosUsuarios } from '../modelos/usuario.js'
import {
  PUNTOS_POR_ACIERTO,
  calcularEvaluacionEliminatoria,
  calcularRachas,
} from './analitica/calculador_eliminatorio.js'

export { PUNTOS_POR_ACIERTO }

// [BLOQUE 1 - REPORTE INDIVIDUAL POR PRACTICANTE / COLABORADOR]:
export async function construirReporteMetricasAprendiz(aprendiz, opciones = {}) {
  const [listaAreas, respuestas, observaciones] = await Promise.all([
    Array.isArray(opciones.areasPreCargadas)
      ? Promise.resolve(opciones.areasPreCargadas)
      : listarAreasConMateriales(),
    Array.isArray(opciones.respuestasPreCargadas)
      ? Promise.resolve(opciones.respuestasPreCargadas)
      : listarRespuestasDeAprendiz(aprendiz.id),
    Array.isArray(opciones.observacionesPreCargadas)
      ? Promise.resolve(opciones.observacionesPreCargadas)
      : listarObservacionesPorAprendiz(aprendiz.id),
  ])

  const tomarEnCuentaQuizDiario =
    opciones.incluirDiarios !== undefined
      ? Boolean(opciones.incluirDiarios)
      : Boolean(aprendiz.tomar_en_cuenta_quiz_diario)
  const respuestasFinal = respuestas.filter((r) => Boolean(r.es_evaluacion_final))
  const respuestasDiarias = respuestas.filter((r) => !r.es_evaluacion_final)
  const respuestasComputables = tomarEnCuentaQuizDiario ? respuestas : respuestasFinal

  const totalRespondidas = respuestasComputables.length
  const totalAciertos = respuestasComputables.filter((r) => r.es_correcta).length
  const totalFallos = totalRespondidas - totalAciertos
  const puntajeActual = totalAciertos * PUNTOS_POR_ACIERTO
  const puntajeMeta = ajustes.PUNTAJE_META_APROBACION
  const puntajeFaltante = Math.max(0, puntajeMeta - puntajeActual)
  const { rachaActual, mejorRacha } = calcularRachas(respuestasComputables)
  const sumaTiempos = respuestasComputables.reduce((ac, r) => ac + Number(r.tiempo_segundos || 0), 0)
  const promedioTiempo = totalRespondidas > 0 ? Number((sumaTiempos / totalRespondidas).toFixed(1)) : 0.0

  const totalDiariasProvisional = respuestasDiarias.length
  const aciertosDiariosProvisional = respuestasDiarias.filter((r) => r.es_correcta).length
  const fallosDiariosProvisional = totalDiariasProvisional - aciertosDiariosProvisional

  const conteoPorArea = {}
  const habilidadesAcertadas = {}
  const fallosPorHabilidad = {}
  const diasCompletadosSet = new Set()
  const evalFinalPresentada = respuestasFinal.length > 0
  const aciertosFinal = respuestasFinal.filter((r) => r.es_correcta).length
  const totalFinal = respuestasFinal.length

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
      conteoPorArea[r.area_id].habFalladas[r.habilidad_evaluada] =
        (conteoPorArea[r.area_id].habFalladas[r.habilidad_evaluada] || 0) + 1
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
    const habCriticas = Object.entries(est.habFalladas)
      .sort((a, b) => b[1] - a[1])
      .map(([h, c]) => `${h} (${c} fallos)`)
    const diag =
      est.respondidas === 0
        ? `Sin evaluaciones computables en ${area.nombre_area}.`
        : porcentaje >= 80
          ? `Operación sólida en ${area.nombre_area} (${est.aciertos} bien / ${est.fallos} mal).`
          : `En esta operación (${area.nombre_area}) requiere refuerzo en: ${habCriticas.join(', ') || area.habilidades_clave}.`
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
    .map((i) => `En «${i.nombre_area}» refuerza «${i.habilidad}» (${i.fallos} fallo(s)): ${i.ultimo_refuerzo}`)

  for (const obs of observaciones) {
    if (obs.habilidades_a_reforzar) {
      diagnosticosEspecificos.push(
        `[Observación Formador - Día ${obs.dia_organigrama}]: Reforzar «${obs.habilidades_a_reforzar}». ${obs.observacion_detallada}`,
      )
    }
  }

  const areasConIntentos = desglosePorArea.filter((d) => d.preguntas_respondidas > 0)
  let areaMayorAfinidad = aprendiz.area_sugerida_formador || 'Por determinar (pendiente Evaluación Final)'
  let recomendacion = tomarEnCuentaQuizDiario
    ? 'Evaluando con Evaluación Final + Refuerzo de Quices Diarios activo.'
    : 'Pendiente presentar la Evaluación Final (Quices diarios en modo provisional).'

  if (areasConIntentos.length > 0) {
    const mejor = [...areasConIntentos].sort(
      (a, b) => b.porcentaje_dominio - a.porcentaje_dominio || b.aciertos - a.aciertos,
    )[0]
    areaMayorAfinidad = aprendiz.area_sugerida_formador || mejor.nombre_area
    recomendacion = `Sugerido para «${areaMayorAfinidad}» — Rendimiento computable: ${mejor.aciertos} bien / ${mejor.fallos} mal (${mejor.porcentaje_dominio}% dominio).`
  } else if (aprendiz.area_sugerida_formador) {
    recomendacion = `Asignación sugerida por el Formador: «${aprendiz.area_sugerida_formador}».`
  }

  const porcentajeEvalFinal = totalFinal > 0 ? Number(((aciertosFinal / totalFinal) * 100).toFixed(1)) : 0
  const evaluacionEliminatoria = calcularEvaluacionEliminatoria(respuestasComputables)
  if (!tomarEnCuentaQuizDiario && evalFinalPresentada && evaluacionEliminatoria.nota_global_ponderada < porcentajeEvalFinal) {
    evaluacionEliminatoria.nota_global_ponderada = porcentajeEvalFinal
  }

  const cfgEval = await obtenerConfiguracionEvaluaciones().catch(() => ({
    puntaje_minimo_aprobacion_final: 85,
  }))
  const puntajeMinimoFinal = Math.min(
    100,
    Math.max(1, Number(cfgEval?.puntaje_minimo_aprobacion_final || 85)),
  )

  // Aprobación oficial basada NETAMENTE en la Prueba Final (base 100 puntos repartidos entre las preguntas)
  const aprobadoOficial = evalFinalPresentada && porcentajeEvalFinal >= puntajeMinimoFinal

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

// [BLOQUE 2 - ALERTAS COLECTIVAS POR ÁREA PARA EL FORMADOR]:
export async function analizarAlertasGlobalesFormador(opciones = {}) {
  const [listaAreas, todasRespuestas, usuarios] = await Promise.all([
    Array.isArray(opciones.areasPreCargadas) ? Promise.resolve(opciones.areasPreCargadas) : listarAreasConMateriales(),
    Array.isArray(opciones.respuestasPreCargadas) ? Promise.resolve(opciones.respuestasPreCargadas) : listarTodasLasRespuestasRespondidas(),
    Array.isArray(opciones.usuariosPreCargados) ? Promise.resolve(opciones.usuariosPreCargados) : listarTodosLosUsuarios(),
  ])
  const incluirTodosDiarios = opciones.incluirDiarios !== false
  const mapaTomarDiario = new Map(usuarios.map((u) => [Number(u.id), Boolean(u.tomar_en_cuenta_quiz_diario)]))
  const respuestasDashboard = incluirTodosDiarios
    ? todasRespuestas
    : todasRespuestas.filter((r) => Boolean(r.es_evaluacion_final) || Boolean(mapaTomarDiario.get(Number(r.aprendiz_id))))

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
      mensaje_diagnostico_colectivo:
        total === 0
          ? `Sin respuestas grupales en «${area.nombre_area}».`
          : alerta
            ? `ALERTA COLECTIVA (${tasa}% fallos en ${area.nombre_area}): Como la mayoría falla aquí, el FORMADOR debe reforzar la explicación del tema.`
            : `El grupo asimila adecuadamente «${area.nombre_area}» (${aciertos} bien / ${fallos} mal).`,
    }
  })
}

export default { PUNTOS_POR_ACIERTO, construirReporteMetricasAprendiz, analizarAlertasGlobalesFormador }
