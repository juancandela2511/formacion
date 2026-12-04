// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/analitica/talento_y_areas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Calcula rendimiento por modalidad interactiva (correo, arrastre, caso),
//   matriz de cuadrantes de talento individual (velocidad vs precisión) y
//   brecha oferta-demanda + cobertura documental por cada área operativa.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `calcularPromedio` desde: `./estadisticas_base.js`.
//   - Consumido por: `../motor_analitica.js`.
// ==============================================================================

import { calcularPromedio } from './estadisticas_base.js'

// [BLOQUE 1 - MODALIDADES INTERACTIVAS Y CUADRANTES DE TALENTO INDIVIDUAL]:
export function construirRendimientoModalidad(todasRespuestas = []) {
  const modalidadesBase = [
    { codigo: 'correo_corporativo', titulo: 'Simulación de Correo Corporativo (SLA)' },
    { codigo: 'arrastrar_soltar', titulo: 'Arrastrar y Soltar al Flujo Operativo' },
    { codigo: 'seleccion_multiple', titulo: 'Resolución de Caso Táctico en Aplicativo' },
  ]

  return modalidadesBase.map((mod) => {
    const respMod = todasRespuestas.filter(
      (r) => (r.tipo_interaccion || 'seleccion_multiple') === mod.codigo,
    )
    const aciertos = respMod.filter((r) => r.es_correcta).length
    const precision = respMod.length > 0 ? Number(((aciertos / respMod.length) * 100).toFixed(1)) : 0
    return {
      codigo: mod.codigo,
      titulo: mod.titulo,
      total_respuestas: respMod.length,
      aciertos,
      fallos: respMod.length - aciertos,
      precision_porcentaje: precision,
      tiempo_promedio_segundos: calcularPromedio(respMod.map((r) => Number(r.tiempo_segundos || 0))),
    }
  })
}

export function construirConclusionesIndividuales(reportesIndividuales = [], todasSesiones = []) {
  return reportesIndividuales.map((rep) => {
    const total = rep.total_preguntas_respondidas || 0
    const precision = total > 0 ? Number((((rep.total_aciertos || 0) / total) * 100).toFixed(1)) : 0
    const tiempo = Number(rep.promedio_tiempo_segundos || 0)
    const notaGlobal = Number(rep.evaluacion_eliminatoria?.nota_global_ponderada || 0)
    const alertasCamara = todasSesiones
      .filter((s) => Number(s.aprendiz_id) === rep.aprendiz_id)
      .reduce((acc, s) => acc + Number(s.alertas_camara || 0), 0)

    let cuadrante = 'Sin Evaluaciones'
    let colorCuadrante = 'slate'
    if (total > 0) {
      if (precision >= 85 && tiempo <= 18) {
        cuadrante = 'Alto Rendimiento & Ágil (Top Talent)'
        colorCuadrante = 'emerald'
      } else if (precision >= 85) {
        cuadrante = 'Preciso pero Reflexivo (Reforzar Agilidad)'
        colorCuadrante = 'sky'
      } else if (tiempo <= 12) {
        cuadrante = 'Impulsivo / Responde Rápido con Errores'
        colorCuadrante = 'amber'
      } else {
        cuadrante = 'Riesgo Operativo (Requiere Nivelación Día 11)'
        colorCuadrante = 'rose'
      }
    }

    const componentesFallidos = (rep.evaluacion_eliminatoria?.componentes || []).filter(
      (c) => !c.aprobado_componente,
    )
    let conclusionSenior = ''
    if (total === 0) {
      conclusionSenior = `${rep.nombre_completo} aún no registra respuestas en los quices del Plan de 12 Días.`
    } else if (rep.evaluacion_eliminatoria?.certificado_aprobado) {
      conclusionSenior = `${rep.nombre_completo} alcanza ${notaGlobal}/100 global (≥85 exigido) con ${precision}% de precisión en ${tiempo}s. Listo para «${rep.area_mayor_afinidad}».`
    } else {
      const listaComp = componentesFallidos
        .map((c) => `${c.componente} (${c.nota_obtenida}% vs mín. ${c.nota_minima_exigida}%)`)
        .join(', ')
      conclusionSenior = `${rep.nombre_completo} obtiene ${notaGlobal}/100 y ${precision}% de precisión. Debe reforzar: ${listaComp || 'completar componentes'}. Afinidad: «${rep.area_mayor_afinidad}».`
    }

    return {
      aprendiz_id: rep.aprendiz_id,
      nombre_completo: rep.nombre_completo,
      cedula: rep.cedula,
      total_respuestas: total,
      aciertos: rep.total_aciertos || 0,
      fallos: rep.total_fallos || 0,
      precision_porcentaje: precision,
      tiempo_promedio_segundos: tiempo,
      nota_global_eliminatoria: notaGlobal,
      certificado_aprobado: Boolean(rep.evaluacion_eliminatoria?.certificado_aprobado),
      dias_completados: (rep.dias_completados || []).length,
      area_mayor_afinidad: rep.area_mayor_afinidad,
      alertas_camara: alertasCamara,
      cuadrante_talento: cuadrante,
      color_cuadrante: colorCuadrante,
      componentes_pendientes: componentesFallidos.map((c) => c.componente),
      conclusion_ejecutiva_individual: conclusionSenior,
    }
  })
}

// [BLOQUE 2 - BRECHA OFERTA-DEMANDA Y COBERTURA DOCUMENTAL POR ÁREA]:
export function construirBrechaYDetalleAreas(areas = [], reportesIndividuales = [], todasRespuestas = []) {
  const brechaOfertaDemandaAreas = areas.map((area) => {
    const afinidades = reportesIndividuales.filter(
      (r) => String(r.area_mayor_afinidad || '').toLowerCase() === area.nombre_area.toLowerCase(),
    )
    const listos = afinidades.filter((r) => r.aprobado_para_ingreso).length
    const demandados = Number(area.cupos_requeridos || 0)
    return {
      area_id: area.id,
      nombre_area: area.nombre_area,
      cupos_demandados_coordinador: demandados,
      candidatos_afines: afinidades.length,
      candidatos_aprobados_listos: listos,
      deficit_cupos: Math.max(0, demandados - listos),
      materiales_ia_subidos: (area.materiales || []).length,
    }
  })

  const todosMateriales = areas.flatMap((a) =>
    (Array.isArray(a.materiales) ? a.materiales : []).map((m) => ({
      ...m,
      area_origen_id: a.id,
    })),
  )

  const analisisDetalladoPorArea = areas.map((area) => {
    const materialesArea = todosMateriales.filter((m) => {
      if (Number(m.area_origen_id) === Number(area.id) || m.es_transversal) return true
      return Array.isArray(m.areas_aplicacion)
        ? m.areas_aplicacion.some((nom) => String(nom).toLowerCase() === String(area.nombre_area).toLowerCase())
        : false
    })
    const respArea = todasRespuestas.filter((r) => Number(r.area_id) === Number(area.id))
    const aciertosArea = respArea.filter((r) => r.es_correcta).length
    const precisionArea = respArea.length > 0 ? Number(((aciertosArea / respArea.length) * 100).toFixed(1)) : 0
    const temasSubidos = materialesArea.map((m) => ({
      id: m.id,
      dia_organigrama: Number(m.dia_organigrama || 1),
      titulo_documento: m.titulo_documento,
      tema_especifico: m.tema_especifico,
      tipo_recurso: m.tipo_recurso || 'texto',
      resumen_contenido: String(m.contenido_texto || '').slice(0, 160).trim(),
    }))
    const diasCubiertos = Array.from(new Set(materialesArea.map((m) => Number(m.dia_organigrama || 1)))).sort((a, b) => a - b)

    const deQueTrataArea = materialesArea.length
      ? `Información oficial cargada (${materialesArea.length} doc.): ${temasSubidos.map((t) => `«${t.tema_especifico}» (Día ${t.dia_organigrama})`).join(', ')}.`
      : 'Sin material cargado por el Formador en «Contenido & IA».'

    const diagnosticoArea = !materialesArea.length
      ? 'Pendiente cargar documentación de esta área.'
      : respArea.length === 0
        ? `Material disponible (Días ${diasCubiertos.join(', ')}). Aún sin evaluaciones registradas.`
        : precisionArea >= 85
          ? `Dominio sólido (${precisionArea}% en ${respArea.length} reactivos).`
          : `Requiere refuerzo: ${precisionArea}% de precisión (${respArea.length - aciertosArea} fallo(s)).`

    return {
      area_id: area.id,
      nombre_area: area.nombre_area,
      descripcion_operacion: area.descripcion || `Operación ${area.nombre_area}`,
      tiene_material_subido: materialesArea.length > 0,
      total_materiales: materialesArea.length,
      dias_cubiertos: diasCubiertos,
      temas_subidos: temasSubidos,
      de_que_trata_area: deQueTrataArea,
      rendimiento_cohorte: {
        total_respuestas: respArea.length,
        aciertos: aciertosArea,
        fallos: respArea.length - aciertosArea,
        precision_porcentaje: precisionArea,
        tiempo_promedio_segundos: calcularPromedio(respArea.map((r) => Number(r.tiempo_segundos || 0))),
      },
      diagnostico_area: diagnosticoArea,
      materiales_ia_subidos: materialesArea.length,
    }
  })

  return { brechaOfertaDemandaAreas, analisisDetalladoPorArea }
}
