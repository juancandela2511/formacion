// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/motor_analitica.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Orquestador principal del motor **Senior Data Analyst**. Pre-carga en un
//   solo lote paralelo usuarios, áreas, respuestas, observaciones y sesiones
//   (eliminando consultas N+1) y ensambla KPIs, curvas, falencias y talento.
//
// ¿Con qué otros archivos se conecta?
//   - Importa submódulos desde: `./analitica/`.
//   - Importa `construirReporteMetricasAprendiz` desde: `./motor_metricas.js`.
//   - Expuesto en: `GET /api/metricas/analitica-senior` (`rutas_metricas.js`).
// ==============================================================================

import { NOTA_MINIMA_GLOBAL } from '../configuracion/plan_formacion.js'
import {
  listarAreasConMateriales,
  listarTodasLasObservaciones,
} from '../modelos/area_material.js'
import {
  listarTodasLasRespuestasRespondidas,
  listarTodasLasSesionesQuiz,
} from '../modelos/evaluacion.js'
import { RolUsuario, listarTodosLosUsuarios } from '../modelos/usuario.js'
import {
  construirAnalisisGraficos,
  construirConclusionesGrupales,
} from './analitica/conclusiones_senior.js'
import {
  calcularDesviacionEstandar,
  calcularPercentil,
  calcularPromedio,
  construirCurva12Dias,
  construirHistogramaNotas,
  construirMatrizEliminatoriaGrupal,
  detectarFalenciasSistemicas,
} from './analitica/estadisticas_base.js'
import {
  construirBrechaYDetalleAreas,
  construirConclusionesIndividuales,
  construirRendimientoModalidad,
} from './analitica/talento_y_areas.js'
import { construirReporteMetricasAprendiz } from './motor_metricas.js'

// [BLOQUE 1 - ORQUESTACIÓN SIN CONSULTAS N+1 DE ANALÍTICA SENIOR]:
export async function construirAnaliticaSeniorCompleta(opciones = {}) {
  const [usuarios, areas, todasRespuestasCrudas, todasSesiones, todasObservaciones] =
    await Promise.all([
      listarTodosLosUsuarios(),
      listarAreasConMateriales(),
      listarTodasLasRespuestasRespondidas(),
      listarTodasLasSesionesQuiz(),
      listarTodasLasObservaciones(),
    ])

  const incluirDiarios = opciones.incluirDiarios !== false
  const aprendices = usuarios.filter(
    (u) => u.rol === RolUsuario.APRENDIZ || u.rol === RolUsuario.COLABORADOR,
  )
  const mapaTomarQuizDiario = new Map(
    aprendices.map((u) => [Number(u.id), Boolean(u.tomar_en_cuenta_quiz_diario)]),
  )

  const todasRespuestas = incluirDiarios
    ? todasRespuestasCrudas
    : todasRespuestasCrudas.filter(
        (r) =>
          Boolean(r.es_evaluacion_final) ||
          Boolean(mapaTomarQuizDiario.get(Number(r.aprendiz_id))),
      )

  const reportesIndividuales = await Promise.all(
    aprendices.map((ap) =>
      construirReporteMetricasAprendiz(ap, {
        incluirDiarios: incluirDiarios ? true : undefined,
        areasPreCargadas: areas,
        respuestasPreCargadas: todasRespuestasCrudas.filter(
          (r) => Number(r.aprendiz_id) === Number(ap.id),
        ),
        observacionesPreCargadas: todasObservaciones.filter(
          (o) => Number(o.aprendiz_id) === Number(ap.id),
        ),
      }),
    ),
  )

  const totalAprendices = reportesIndividuales.length
  const reportesEvaluados = reportesIndividuales.filter(
    (r) => Number(r.total_preguntas_respondidas || 0) > 0,
  )
  const totalAprendicesEvaluados = reportesEvaluados.length
  const totalAprendicesSinEvaluar = Math.max(0, totalAprendices - totalAprendicesEvaluados)

  const totalRespuestas = todasRespuestas.length
  const totalAciertos = todasRespuestas.filter((r) => r.es_correcta).length
  const totalFallos = totalRespuestas - totalAciertos
  const tasaAciertoGlobal =
    totalRespuestas > 0 ? Number(((totalAciertos / totalRespuestas) * 100).toFixed(1)) : 0

  const notasGlobales = reportesEvaluados
    .map((r) => Number(r.evaluacion_eliminatoria?.nota_global_ponderada || 0))
    .sort((a, b) => a - b)

  const mediaNotaGlobal = calcularPromedio(notasGlobales)
  const medianaNotaGlobal = calcularPercentil(notasGlobales, 0.5)
  const p25NotaGlobal = calcularPercentil(notasGlobales, 0.25)
  const p75NotaGlobal = calcularPercentil(notasGlobales, 0.75)
  const desviacionNotaGlobal = calcularDesviacionEstandar(notasGlobales, mediaNotaGlobal)

  const distribucionNotas = construirHistogramaNotas(notasGlobales, totalAprendicesEvaluados)
  const rendimientoPor12Dias = construirCurva12Dias(areas, todasRespuestas)
  const rendimientoComponentesEliminatorios = construirMatrizEliminatoriaGrupal(reportesIndividuales)
  const falenciasSistemicasFormador = detectarFalenciasSistemicas(todasRespuestas)
  const diasSinMaterialIa = rendimientoPor12Dias
    .filter((d) => d.materiales_cargados_ia === 0)
    .map((d) => ({
      dia: d.dia,
      modulo: d.modulo,
      recomendacion: `El Día ${d.dia} (${d.modulo}) aún no tiene material subido para la IA en «Contenido & IA».`,
    }))

  const rendimientoPorModalidad = construirRendimientoModalidad(todasRespuestas)
  const conclusionesIndividuales = construirConclusionesIndividuales(reportesIndividuales, todasSesiones)
  const { brechaOfertaDemandaAreas, analisisDetalladoPorArea } = construirBrechaYDetalleAreas(
    areas,
    reportesIndividuales,
    todasRespuestas,
  )
  const { conclusionesGrupales, totalAlertasCamara } = construirConclusionesGrupales({
    totalRespuestas, totalAciertos, totalFallos, tasaAciertoGlobal,
    totalAprendices, totalAprendicesEvaluados, totalAprendicesSinEvaluar,
    mediaNotaGlobal, medianaNotaGlobal, desviacionNotaGlobal,
    falenciasSistemicasFormador, rendimientoComponentesEliminatorios, conclusionesIndividuales,
  })
  const analisisGraficos = construirAnalisisGraficos({
    totalRespuestas, totalAprendicesEvaluados, mediaNotaGlobal, medianaNotaGlobal,
    p25NotaGlobal, p75NotaGlobal, desviacionNotaGlobal,
    rendimientoPor12Dias, rendimientoComponentesEliminatorios, conclusionesIndividuales, rendimientoPorModalidad,
  })

  return {
    fecha_corte: new Date().toISOString(),
    modo_incluir_diarios: incluirDiarios,
    total_respuestas_crudas: todasRespuestasCrudas.length,
    kpis_estadisticos: {
      total_aprendices: totalAprendices,
      aprendices_evaluados: totalAprendicesEvaluados,
      aprendices_sin_evaluar: totalAprendicesSinEvaluar,
      total_respuestas_evaluadas: totalRespuestas,
      total_aciertos: totalAciertos,
      total_fallos: totalFallos,
      tasa_acierto_global: tasaAciertoGlobal,
      media_nota_global: mediaNotaGlobal,
      mediana_nota_global: medianaNotaGlobal,
      p25_nota_global: p25NotaGlobal,
      p75_nota_global: p75NotaGlobal,
      desviacion_estandar_nota: desviacionNotaGlobal,
      nota_minima_certificacion: NOTA_MINIMA_GLOBAL,
      total_alertas_camara: totalAlertasCamara,
    },
    distribucion_notas_grupo: distribucionNotas,
    curva_12_dias: rendimientoPor12Dias,
    evaluacion_eliminatoria_grupal: rendimientoComponentesEliminatorios,
    falencias_sistemicas_formador: falenciasSistemicasFormador,
    dias_sin_material_ia: diasSinMaterialIa,
    rendimiento_por_modalidad: rendimientoPorModalidad,
    brecha_oferta_demanda_areas: brechaOfertaDemandaAreas,
    conclusiones_grupales: conclusionesGrupales,
    conclusiones_individuales: conclusionesIndividuales,
    analisis_graficos: analisisGraficos,
    analisis_detallado_por_area: analisisDetalladoPorArea,
  }
}

export default { construirAnaliticaSeniorCompleta }
