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
  listarQuicesPublicados,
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
  const [
    usuarios,
    areas,
    todasRespuestasCrudas,
    todasSesiones,
    todasObservaciones,
    quicesPublicados,
  ] = await Promise.all([
    listarTodosLosUsuarios(),
    listarAreasConMateriales({ incluirBase64: false }),
    listarTodasLasRespuestasRespondidas(),
    listarTodasLasSesionesQuiz(),
    listarTodasLasObservaciones(),
    listarQuicesPublicados().catch(() => []),
  ])

  const incluirDiarios = opciones.incluirDiarios !== false
  const aprendices = usuarios.filter(
    (u) => u.rol === RolUsuario.APRENDIZ || u.rol === RolUsuario.COLABORADOR,
  )
  const mapaTomarQuizDiario = new Map(
    aprendices.map((u) => [Number(u.id), Boolean(u.tomar_en_cuenta_quiz_diario)]),
  )

  // Si incluirDiarios es true -> Quices Diarios + Evaluación Final.
  // Si incluirDiarios es false -> estrictamente SOLO Evaluación Final.
  const todasRespuestas = incluirDiarios
    ? todasRespuestasCrudas
    : todasRespuestasCrudas.filter((r) => Boolean(r.es_evaluacion_final))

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

  const clasificarCalidadNota = (porcentaje) => {
    if (porcentaje >= 85) return 'Excelente'
    if (porcentaje >= 70) return 'Bueno'
    if (porcentaje >= 55) return 'Regular'
    return 'Bajo'
  }

  const mapaSesiones = new Map(todasSesiones.map((s) => [Number(s.id), s]))
  const mapaQuicesPub = new Map(quicesPublicados.map((q) => [Number(q.id), q]))

  // 1. Buenas vs Malas por cada Quiz
  const accQuiz = new Map()
  for (const r of todasRespuestas) {
    const sesion = mapaSesiones.get(Number(r.sesion_id))
    const quizPub = sesion?.quiz_publicado_id
      ? mapaQuicesPub.get(Number(sesion.quiz_publicado_id))
      : null
    const clave = quizPub
      ? `pub-${quizPub.id}`
      : r.es_evaluacion_final
        ? 'eval-final'
        : `tema-${String(r.habilidad_evaluada || 'General').toLowerCase()}`
    const titulo = quizPub
      ? quizPub.titulo
      : r.es_evaluacion_final
        ? 'Evaluación Final Oficial'
        : `Quiz · ${r.habilidad_evaluada || 'General'}`
    const tema = quizPub?.tema || r.habilidad_evaluada || 'General'

    if (!accQuiz.has(clave)) {
      accQuiz.set(clave, { clave, titulo, tema, buenas: 0, malas: 0, total: 0 })
    }
    const g = accQuiz.get(clave)
    g.total += 1
    if (r.es_correcta) g.buenas += 1
    else g.malas += 1
  }
  const metricasPorQuiz = Array.from(accQuiz.values())
    .map((g) => {
      const pct = g.total > 0 ? Number(((g.buenas / g.total) * 100).toFixed(1)) : 0
      return {
        ...g,
        porcentaje: pct,
        nota_sobre_5: Number(((pct / 100) * 5).toFixed(2)),
        calidad: clasificarCalidadNota(pct),
      }
    })
    .sort((a, b) => b.total - a.total)

  // 2. Rendimiento por Día (fecha) con Calidad de Nota
  const accDia = new Map()
  for (const r of todasRespuestas) {
    const fechaRaw = r.fecha_respuesta || mapaSesiones.get(Number(r.sesion_id))?.fecha_creacion
    const fechaIso = fechaRaw ? new Date(fechaRaw).toISOString().slice(0, 10) : 'Sin fecha'
    if (!accDia.has(fechaIso)) {
      accDia.set(fechaIso, { fecha: fechaIso, buenas: 0, malas: 0, total: 0 })
    }
    const d = accDia.get(fechaIso)
    d.total += 1
    if (r.es_correcta) d.buenas += 1
    else d.malas += 1
  }
  const metricasPorDia = Array.from(accDia.values())
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((d) => {
      const pct = d.total > 0 ? Number(((d.buenas / d.total) * 100).toFixed(1)) : 0
      return {
        ...d,
        porcentaje: pct,
        nota_sobre_5: Number(((pct / 100) * 5).toFixed(2)),
        calidad: clasificarCalidadNota(pct),
      }
    })

  // 3. Comparativa de todos los aprendices
  const comparativaAprendices = aprendices
    .map((u) => {
      const respU = todasRespuestas.filter((r) => Number(r.aprendiz_id) === Number(u.id))
      const buenas = respU.filter((r) => r.es_correcta).length
      const malas = respU.length - buenas
      const pct = respU.length > 0 ? Number(((buenas / respU.length) * 100).toFixed(1)) : 0
      return {
        aprendiz_id: Number(u.id),
        nombre_completo: u.nombre_completo,
        identificador_acceso: u.identificador_acceso,
        buenas,
        malas,
        total: respU.length,
        porcentaje: pct,
        nota_sobre_5: Number(((pct / 100) * 5).toFixed(2)),
        calidad: respU.length > 0 ? clasificarCalidadNota(pct) : 'Sin evaluar',
      }
    })
    .sort((a, b) => b.porcentaje - a.porcentaje || b.buenas - a.buenas)

  // 4. Temas a reforzar más (ordenados por mayor tasa de fallos)
  const accTema = new Map()
  for (const r of todasRespuestas) {
    const sesion = mapaSesiones.get(Number(r.sesion_id))
    const quizPub = sesion?.quiz_publicado_id
      ? mapaQuicesPub.get(Number(sesion.quiz_publicado_id))
      : null
    const temaNombre = String(quizPub?.tema || r.habilidad_evaluada || 'General').trim()
    const clave = temaNombre.toLowerCase()
    if (!accTema.has(clave)) {
      accTema.set(clave, { tema: temaNombre, buenas: 0, malas: 0, total: 0 })
    }
    const t = accTema.get(clave)
    t.total += 1
    if (r.es_correcta) t.buenas += 1
    else t.malas += 1
  }
  const refuerzoPorTema = Array.from(accTema.values())
    .map((t) => {
      const tasaFallo = t.total > 0 ? Number(((t.malas / t.total) * 100).toFixed(1)) : 0
      const pctAcierto = Number((100 - tasaFallo).toFixed(1))
      const prioridad =
        tasaFallo >= 45 ? 'Reforzar Urgente' : tasaFallo >= 25 ? 'Reforzar' : 'Dominado'
      return {
        ...t,
        tasa_fallo: tasaFallo,
        porcentaje_acierto: pctAcierto,
        prioridad,
      }
    })
    .sort((a, b) => b.tasa_fallo - a.tasa_fallo || b.malas - a.malas)

  return {
    fecha_corte: new Date().toISOString(),
    modo_incluir_diarios: incluirDiarios,
    total_respuestas_crudas: todasRespuestasCrudas.length,
    metricas_por_quiz: metricasPorQuiz,
    metricas_por_dia: metricasPorDia,
    comparativa_aprendices: comparativaAprendices,
    refuerzo_por_tema: refuerzoPorTema,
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
