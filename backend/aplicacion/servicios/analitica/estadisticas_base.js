// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/analitica/estadisticas_base.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa funciones estadísticas descriptivas (media, percentiles,
//   desviación estándar, histograma), curva de rendimiento por los 12 días,
//   evaluación eliminatoria grupal y detección de falencias sistémicas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `MATRIZ_EVALUACION_ELIMINATORIA` y `PLAN_FORMACION_12_DIAS` desde:
//     `../../configuracion/plan_formacion.js`.
//   - Consumido por: `../motor_analitica.js`.
// ==============================================================================

import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  PLAN_FORMACION_12_DIAS,
} from '../../configuracion/plan_formacion.js'

// [BLOQUE 1 - ESTADÍSTICA DESCRIPTIVA BASE]:
export function calcularPromedio(valores = []) {
  if (!valores.length) return 0
  return Number((valores.reduce((a, b) => a + Number(b || 0), 0) / valores.length).toFixed(1))
}

export function calcularPercentil(valoresOrdenados = [], p = 0.5) {
  if (!valoresOrdenados.length) return 0
  const idx = (valoresOrdenados.length - 1) * p
  const base = Math.floor(idx)
  const resto = idx - base
  if (valoresOrdenados[base + 1] !== undefined) {
    return Number((valoresOrdenados[base] + resto * (valoresOrdenados[base + 1] - valoresOrdenados[base])).toFixed(1))
  }
  return Number(valoresOrdenados[base].toFixed(1))
}

export function calcularDesviacionEstandar(valores = [], media = 0) {
  if (valores.length <= 1) return 0
  const varianza = valores.reduce((acc, v) => acc + (Number(v || 0) - media) ** 2, 0) / valores.length
  return Number(Math.sqrt(varianza).toFixed(1))
}

export function construirHistogramaNotas(notasGlobales = [], totalAprendicesEvaluados = 0) {
  return [
    { rango: '0 - 59% (Crítico)', color: 'rose', cantidad: notasGlobales.filter((n) => n < 60).length },
    { rango: '60 - 74% (En desarrollo)', color: 'amber', cantidad: notasGlobales.filter((n) => n >= 60 && n < 75).length },
    { rango: '75 - 84% (Cerca del mínimo)', color: 'sky', cantidad: notasGlobales.filter((n) => n >= 75 && n < 85).length },
    { rango: '85 - 100% (Certificable ≥85%)', color: 'emerald', cantidad: notasGlobales.filter((n) => n >= 85).length },
  ].map((b) => ({
    ...b,
    porcentaje_grupo:
      totalAprendicesEvaluados > 0
        ? Number(((b.cantidad / totalAprendicesEvaluados) * 100).toFixed(1))
        : 0,
  }))
}

// [BLOQUE 2 - CURVA DE 12 DÍAS, MATRIZ GRUPAL Y FALENCIAS SISTÉMICAS]:
export function construirCurva12Dias(areas = [], todasRespuestas = []) {
  const totalMaterialesPorDia = {}
  for (const area of areas) {
    for (const m of area.materiales || []) {
      const d = Number(m.dia_organigrama || 1)
      totalMaterialesPorDia[d] = (totalMaterialesPorDia[d] || 0) + 1
    }
  }

  return PLAN_FORMACION_12_DIAS.map((itemPlan) => {
    const respDia = todasRespuestas.filter((r) => Number(r.dia_organigrama || 1) === itemPlan.dia)
    const aciertosDia = respDia.filter((r) => r.es_correcta).length
    const fallosDia = respDia.length - aciertosDia
    const personasEvaluadasDia = new Set(respDia.map((r) => r.aprendiz_id)).size
    const personasConFalloDia = new Set(respDia.filter((r) => !r.es_correcta).map((r) => r.aprendiz_id)).size
    const precisionDia = respDia.length > 0 ? Number(((aciertosDia / respDia.length) * 100).toFixed(1)) : 0
    const tasaFalloDia = respDia.length > 0 ? Number((100 - precisionDia).toFixed(1)) : 0
    const porcentajePersonasConFalencia =
      personasEvaluadasDia > 0 ? Number(((personasConFalloDia / personasEvaluadasDia) * 100).toFixed(1)) : 0

    return {
      dia: itemPlan.dia,
      modulo: itemPlan.modulo,
      contenidos_principales: itemPlan.contenidos_principales,
      evidencia_practica: itemPlan.evidencia_practica,
      componente_codigo: itemPlan.componente_codigo,
      materiales_cargados_ia: totalMaterialesPorDia[itemPlan.dia] || 0,
      total_respuestas: respDia.length,
      aciertos: aciertosDia,
      fallos: fallosDia,
      precision_porcentaje: precisionDia,
      tasa_fallo_porcentaje: tasaFalloDia,
      tiempo_promedio_segundos: calcularPromedio(respDia.map((r) => Number(r.tiempo_segundos || 0))),
      personas_evaluadas: personasEvaluadasDia,
      personas_con_fallo: personasConFalloDia,
      porcentaje_personas_con_falencia: porcentajePersonasConFalencia,
      es_punto_critico_formador:
        (respDia.length >= 2 && tasaFalloDia >= 40) ||
        (personasEvaluadasDia >= 1 && porcentajePersonasConFalencia >= 60),
    }
  })
}

export function construirMatrizEliminatoriaGrupal(reportesIndividuales = []) {
  return MATRIZ_EVALUACION_ELIMINATORIA.map((comp) => {
    const evaluados = reportesIndividuales.filter((r) => {
      const encontrado = r.evaluacion_eliminatoria?.componentes?.find((c) => c.codigo === comp.codigo)
      return Number(encontrado?.preguntas_evaluadas || 0) > 0
    })
    const notas = evaluados.map((r) => {
      const encontrado = r.evaluacion_eliminatoria?.componentes?.find((c) => c.codigo === comp.codigo)
      return Number(encontrado?.nota_obtenida || 0)
    })
    const aprobados = evaluados.filter((r) => {
      const encontrado = r.evaluacion_eliminatoria?.componentes?.find((c) => c.codigo === comp.codigo)
      return Boolean(encontrado?.aprobado_componente)
    }).length

    const promedioGrupo = evaluados.length > 0 ? calcularPromedio(notas) : 0
    return {
      codigo: comp.codigo,
      componente: comp.componente,
      prueba_propuesta: comp.prueba_propuesta,
      peso_porcentaje: comp.peso_porcentaje,
      nota_minima_exigida: comp.nota_minima_exigida,
      criterio_aprobacion: comp.criterio_aprobacion,
      dias_asociados: comp.dias_asociados,
      nota_promedio_grupo: promedioGrupo,
      brecha_vs_minimo: evaluados.length > 0 ? Number((promedioGrupo - comp.nota_minima_exigida).toFixed(1)) : 0,
      personas_evaluadas: evaluados.length,
      personas_aprobadas: aprobados,
      tasa_aprobacion_grupo: evaluados.length > 0 ? Number(((aprobados / evaluados.length) * 100).toFixed(1)) : 0,
      cumple_estandar_grupal: promedioGrupo >= comp.nota_minima_exigida,
    }
  })
}

export function detectarFalenciasSistemicas(todasRespuestas = []) {
  const mapaFalencias = {}
  const totalPersonas = Math.max(1, new Set(todasRespuestas.map((r) => r.aprendiz_id)).size)

  for (const r of todasRespuestas) {
    const clave = `${r.nombre_area}:::${r.habilidad_evaluada}:::${r.dia_organigrama || 1}`
    if (!mapaFalencias[clave]) {
      mapaFalencias[clave] = {
        nombre_area: r.nombre_area,
        habilidad_evaluada: r.habilidad_evaluada,
        dia_organigrama: Number(r.dia_organigrama || 1),
        total_intentos: 0,
        total_fallos: 0,
        personas_evaluadas_set: new Set(),
        personas_que_fallaron_set: new Set(),
      }
    }
    const item = mapaFalencias[clave]
    item.total_intentos += 1
    item.personas_evaluadas_set.add(r.aprendiz_id)
    if (!r.es_correcta) {
      item.total_fallos += 1
      item.personas_que_fallaron_set.add(r.aprendiz_id)
    }
  }

  return Object.values(mapaFalencias)
    .filter((f) => f.total_fallos > 0)
    .map((f) => {
      const fallaron = f.personas_que_fallaron_set.size
      const expuestas = Math.max(1, f.personas_evaluadas_set.size)
      const pctAfectados = Number(((fallaron / expuestas) * 100).toFixed(1))
      const pctGrupo = Number(((fallaron / totalPersonas) * 100).toFixed(1))
      const tasaFallo = Number(((f.total_fallos / f.total_intentos) * 100).toFixed(1))
      const infoDia = PLAN_FORMACION_12_DIAS.find((d) => d.dia === f.dia_organigrama) || PLAN_FORMACION_12_DIAS[0]

      return {
        nombre_area: f.nombre_area,
        habilidad_evaluada: f.habilidad_evaluada,
        dia_organigrama: f.dia_organigrama,
        modulo_dia: infoDia.modulo,
        personas_afectadas: fallaron,
        personas_evaluadas_en_tema: expuestas,
        porcentaje_personas_afectadas: pctAfectados,
        porcentaje_sobre_grupo_total: pctGrupo,
        total_intentos: f.total_intentos,
        total_fallos: f.total_fallos,
        tasa_fallo_porcentaje: tasaFallo,
        severidad: pctAfectados >= 80 || tasaFallo >= 70 ? 'CRÍTICA (CASI TODOS FALLAN)' : pctAfectados >= 60 || tasaFallo >= 50 ? 'ALTA (MAYORÍA FALLA)' : 'MODERADA',
        accion_pedagogica_formador:
          pctAfectados >= 65
            ? `El ${pctAfectados}% de evaluados (${fallaron}/${expuestas}) falla en «${f.habilidad_evaluada}» (Día ${f.dia_organigrama}: ${infoDia.modulo}). El FORMADOR debe re-explicar este procedimiento con guía práctica.`
            : `Error del ${tasaFallo}% en «${f.habilidad_evaluada}» (${f.nombre_area} · Día ${f.dia_organigrama}). Repasar antes de la certificación final.`,
        evidencia_a_reforzar: infoDia.evidencia_practica,
      }
    })
    .sort((a, b) => b.porcentaje_personas_afectadas - a.porcentaje_personas_afectadas || b.tasa_fallo_porcentaje - a.tasa_fallo_porcentaje)
}
