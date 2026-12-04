// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/analitica/conclusiones_senior.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Construye las conclusiones ejecutivas grupales y el análisis descriptivo
//   detallado por cada gráfico del tablero senior (curva 12 días, componentes
//   eliminatorios, dispersión de talento, distribución de notas y formatos).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `NOTA_MINIMA_GLOBAL` desde: `../../configuracion/plan_formacion.js`.
//   - Consumido por: `../motor_analitica.js`.
// ==============================================================================

import { NOTA_MINIMA_GLOBAL } from '../../configuracion/plan_formacion.js'

// [BLOQUE 1 - CONCLUSIONES EJECUTIVAS DE COHORTE]:
export function construirConclusionesGrupales({
  totalRespuestas,
  totalAciertos,
  totalFallos,
  tasaAciertoGlobal,
  totalAprendices,
  totalAprendicesEvaluados,
  totalAprendicesSinEvaluar,
  mediaNotaGlobal,
  medianaNotaGlobal,
  desviacionNotaGlobal,
  falenciasSistemicasFormador,
  rendimientoComponentesEliminatorios,
  conclusionesIndividuales,
}) {
  const conclusiones = []

  if (totalRespuestas === 0) {
    conclusiones.push({
      tipo: 'info',
      titulo: 'Cohorte en Fase Inicial de Captura de Datos',
      detalle:
        'Aún no se registran respuestas reales en los quices del Plan de 12 Días. Las estadísticas aparecerán automáticamente cuando cada practicante presente su primera evaluación.',
    })
  } else {
    conclusiones.push({
      tipo: mediaNotaGlobal >= NOTA_MINIMA_GLOBAL ? 'exito' : 'alerta',
      titulo: `Rendimiento Real de Evaluados: Media ${mediaNotaGlobal}/100 · Mediana ${medianaNotaGlobal}/100 (σ = ${desviacionNotaGlobal})`,
      detalle: `Calculado sobre ${totalAprendicesEvaluados} de ${totalAprendices} integrante(s) evaluados (${totalRespuestas} reactivos: ${totalAciertos} bien / ${totalFallos} mal · ${tasaAciertoGlobal}% acierto). ${totalAprendicesSinEvaluar > 0 ? `${totalAprendicesSinEvaluar} pendiente(s) por presentar pruebas.` : 'Cohorte 100% medida.'}`,
    })
  }

  const falenciasCriticas = falenciasSistemicasFormador.filter(
    (f) => f.porcentaje_personas_afectadas >= 60 || f.tasa_fallo_porcentaje >= 50,
  )
  if (falenciasCriticas.length > 0) {
    const topF = falenciasCriticas[0]
    conclusiones.push({
      tipo: 'critico',
      titulo: `Alerta Pedagógica: Falencia Compartida por el ${topF.porcentaje_personas_afectadas}% del Grupo`,
      detalle: `Error colectivo en «${topF.habilidad_evaluada}» (${topF.nombre_area} · Día ${topF.dia_organigrama}: ${topF.modulo_dia}, ${topF.tasa_fallo_porcentaje}% fallo). El Formador debe reforzar este módulo con ejemplos guiados.`,
    })
  }

  const compMasDebil = [...rendimientoComponentesEliminatorios].sort(
    (a, b) => a.brecha_vs_minimo - b.brecha_vs_minimo,
  )[0]
  if (compMasDebil && totalRespuestas > 0) {
    conclusiones.push({
      tipo: compMasDebil.cumple_estandar_grupal ? 'exito' : 'alerta',
      titulo: `Cuello de Botella Eliminatorio: ${compMasDebil.componente} (Peso ${compMasDebil.peso_porcentaje}%)`,
      detalle: `Promedio grupal de ${compMasDebil.nota_promedio_grupo}% vs mínimo ${compMasDebil.nota_minima_exigida}% (brecha ${compMasDebil.brecha_vs_minimo}%). Días ${compMasDebil.dias_asociados.join(', ')}.`,
    })
  }

  const totalAlertasCamara = conclusionesIndividuales.reduce((acc, c) => acc + c.alertas_camara, 0)
  if (totalAlertasCamara > 0) {
    conclusiones.push({
      tipo: 'critico',
      titulo: `Auditoría Anti-Fraude (Proctoring): ${totalAlertasCamara} Incidencia(s) de Cámara`,
      detalle: 'El sistema de supervisión bloqueó sesiones al detectar anomalías o múltiples rostros en cámara.',
    })
  }

  return { conclusionesGrupales: conclusiones, totalAlertasCamara }
}

// [BLOQUE 2 - LECTURA EJECUTIVA POR CADA GRÁFICO]:
export function construirAnalisisGraficos({
  totalRespuestas,
  totalAprendicesEvaluados,
  mediaNotaGlobal,
  medianaNotaGlobal,
  p25NotaGlobal,
  p75NotaGlobal,
  desviacionNotaGlobal,
  rendimientoPor12Dias,
  rendimientoComponentesEliminatorios,
  conclusionesIndividuales,
  rendimientoPorModalidad,
}) {
  const diasConDatos = rendimientoPor12Dias.filter((d) => d.total_respuestas > 0)
  const diaMayorDificultad = diasConDatos.length ? [...diasConDatos].sort((a, b) => a.precision_porcentaje - b.precision_porcentaje)[0] : null
  const diaMayorDominio = diasConDatos.length ? [...diasConDatos].sort((a, b) => b.precision_porcentaje - a.precision_porcentaje)[0] : null
  const diasCriticos = rendimientoPor12Dias.filter((d) => d.es_punto_critico_formador || (d.total_respuestas > 0 && d.precision_porcentaje < 85))

  const compEval = rendimientoComponentesEliminatorios.filter((c) => c.personas_evaluadas > 0)
  const compCritico = compEval.length ? [...compEval].sort((a, b) => a.brecha_vs_minimo - b.brecha_vs_minimo)[0] : null
  const compDestacado = compEval.length ? [...compEval].sort((a, b) => b.nota_promedio_grupo - a.nota_promedio_grupo)[0] : null

  const evals = conclusionesIndividuales.filter((c) => c.total_respuestas > 0).length
  const top = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Top Talent')).length
  const refx = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Reflexivo')).length
  const imp = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Impulsivo')).length
  const ries = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Riesgo')).length

  const modDatos = rendimientoPorModalidad.filter((m) => m.total_respuestas > 0)
  const modBest = modDatos.length ? [...modDatos].sort((a, b) => b.precision_porcentaje - a.precision_porcentaje)[0] : null
  const modWorst = modDatos.length ? [...modDatos].sort((a, b) => a.precision_porcentaje - b.precision_porcentaje)[0] : null

  return {
    curva_12_dias: {
      titulo: 'Análisis de la Curva de Rendimiento por Días',
      resumen_ejecutivo: totalRespuestas > 0 && diaMayorDominio && diaMayorDificultad
        ? `Mayor dominio en Día ${diaMayorDominio.dia} (${diaMayorDominio.modulo}: ${diaMayorDominio.precision_porcentaje}%). Mayor dificultad en Día ${diaMayorDificultad.dia} (${diaMayorDificultad.tasa_fallo_porcentaje}% error).`
        : 'Sin evaluaciones respondidas todavía.',
      dia_critico_nombre: diaMayorDificultad ? `Día ${diaMayorDificultad.dia}: ${diaMayorDificultad.modulo}` : 'Sin datos aún',
      dia_destacado_nombre: diaMayorDominio ? `Día ${diaMayorDominio.dia}: ${diaMayorDominio.modulo}` : 'Sin datos aún',
      dias_criticos_count: diasCriticos.length,
      diagnostico_pedagogico: diasCriticos.length > 0 ? `${diasCriticos.length} día(s) por debajo del 85% (${diasCriticos.map((d) => `Día ${d.dia}`).join(', ')}).` : totalRespuestas > 0 ? 'Días evaluados sobre el estándar del 85%.' : 'Sin respuestas registradas todavía.',
      accion_recomendada: diaMayorDificultad && diaMayorDificultad.precision_porcentaje < 85 ? `Reforzar Día ${diaMayorDificultad.dia} con ejemplos reales del material.` : 'Mantener seguimiento diario sobre los módulos restantes.',
    },
    componentes_eliminatorios: {
      titulo: 'Análisis de la Matriz de Evaluación Eliminatoria',
      resumen_ejecutivo: compCritico && compDestacado ? `Mayor brecha en «${compCritico.componente}» (${compCritico.nota_promedio_grupo}% vs mín. ${compCritico.nota_minima_exigida}%). Mejor en «${compDestacado.componente}» (${compDestacado.nota_promedio_grupo}%).` : 'Sin evaluaciones en componentes eliminatorios todavía.',
      componente_cuello_botella: compCritico ? compCritico.componente : 'Sin datos aún',
      brecha_mas_critica: compCritico ? compCritico.brecha_vs_minimo : 0,
      diagnostico_cumplimiento: compCritico && compCritico.brecha_vs_minimo < 0 ? `Promedio ${Math.abs(compCritico.brecha_vs_minimo)}% bajo el mínimo en «${compCritico.componente}».` : compCritico ? 'Cumplimiento positivo en componentes evaluados.' : 'Sin evaluaciones registradas.',
      accion_recomendada: compCritico && compCritico.brecha_vs_minimo < 0 ? `Reforzar Días ${compCritico.dias_asociados.join(', ')}.` : 'Completar evaluaciones en los 4 componentes.',
    },
    dispersion_talento: {
      titulo: 'Análisis de la Matriz de Dispersión (Velocidad vs. Precisión)',
      resumen_ejecutivo: evals > 0 ? `Sobre ${evals} persona(s): ${Math.round((top / evals) * 100)}% Top Talent, ${Math.round((refx / evals) * 100)}% Reflexivos, ${Math.round((imp / evals) * 100)}% Impulsivos y ${Math.round((ries / evals) * 100)}% Riesgo.` : 'Sin personas evaluadas todavía.',
      distribucion_cuadrantes: evals > 0 ? `${top} Top Talent · ${refx} Reflexivos · ${imp} Impulsivos · ${ries} Riesgo` : '0 personas evaluadas',
      diagnostico_talento: evals === 0 ? 'Se ubicará cada integrante conforme responda quices reales.' : imp > 0 ? `${imp} persona(s) responden rápido (<12s) con errores evitables.` : ries > 0 ? `${ries} persona(s) requieren acompañamiento en Día 11.` : 'Equilibrio positivo entre velocidad y precisión.',
      accion_recomendada: evals === 0 ? 'Aplicar el primer quiz diario.' : ries > 0 ? 'Programar nivelación uno a uno en Día 11.' : 'Mantener ritmo y reforzar simulaciones prácticas.',
    },
    distribucion_notas: {
      titulo: 'Análisis Estadístico de Distribución de Notas',
      resumen_ejecutivo: totalAprendicesEvaluados > 0 ? `${totalAprendicesEvaluados} evaluado(s): media ${mediaNotaGlobal}/100, mediana ${medianaNotaGlobal}/100, σ = ±${desviacionNotaGlobal} (P25=${p25NotaGlobal}% · P75=${p75NotaGlobal}%).` : 'Sin evaluaciones registradas aún.',
      diagnostico_forma: totalAprendicesEvaluados <= 1 ? 'Distribución inicial en formación.' : desviacionNotaGlobal > 15 ? 'Alta dispersión real: existen brechas que requieren nivelación focalizada.' : 'Ritmo de asimilación homogéneo en la cohorte.',
    },
    modalidades_interactivas: {
      titulo: 'Análisis de Desempeño por Formato Interactivo',
      resumen_ejecutivo: modBest && modWorst ? `Mayor precisión en «${modBest.titulo}» (${modBest.precision_porcentaje}%). Menor en «${modWorst.titulo}» (${modWorst.precision_porcentaje}%).` : 'Sin respuestas en formatos interactivos todavía.',
      modalidad_mas_efectiva: modBest ? modBest.titulo : 'Sin datos aún',
      diagnostico_operativo: totalRespuestas > 0 ? 'Compara redacción SLA, flujos operativos y resolución táctica.' : 'Se activará con las primeras respuestas reales.',
    },
  }
}
