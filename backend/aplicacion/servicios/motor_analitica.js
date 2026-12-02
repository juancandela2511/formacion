// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/motor_analitica.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el motor de **Analítica Avanzada (Senior Data Analyst)** para el
//   Formador y el Supervisor, estructurado sobre el **Plan de Formación Robusto
//   de 12 Días** y la **Evaluación Teórico-Práctica Eliminatoria** (que definen
//   la estructura de la aplicación, NO el material de la IA):
//   1. **Estadística Descriptiva y Dispersión del Grupo**:
//      - Media, Mediana, Desviación Estándar, Mínimo, Máximo, Cuartiles (P25, P50,
//        P75) e Histograma de distribución de notas globales.
//   2. **Detección de Falencias Sistémicas para el Formador**:
//      - Identifica automáticamente en qué Día (1..12), Módulo, Área Operativa o
//        Habilidad está fallando la mayoría (o casi todas las personas) del grupo.
//      - Genera **Puntos Pedagógicos a Mejorar para el Formador** indicando qué
//        porcentaje de personas tiene la misma falencia y cómo debe re-explicar
//        ese módulo o procedimiento.
//   3. **Curva de Rendimiento por los 12 Días del Plan**:
//      - Tasa de acierto, tasa de fallo, velocidad de respuesta, volumen de
//        evaluaciones y cobertura de material subido en cada uno de los 12 días.
//   4. **Evaluación Eliminatoria Grupal por Componente**:
//      - Compara el promedio del grupo vs. la nota mínima exigida en:
//        * Teoría aplicada (Peso 20% · Mín. 85%)
//        * Práctica en aplicativo (Peso 30% · Mín. 90%)
//        * Simulación integral (Peso 35% · Mín. 85%)
//        * Comunicación con el cliente (Peso 15% · Mín. 80%)
//   5. **Matriz Velocidad vs. Precisión (Cuadrantes de Talento)** y **Desempeño
//      por Modalidad Interactiva** (Correo Corporativo, Arrastrar al Flujo,
//      Caso Operativo), además de **Brecha Oferta vs. Demanda de Coordinadores**.
//   6. **Conclusiones Ejecutivas Grupales e Individuales** accionables.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `PLAN_FORMACION_12_DIAS` y `MATRIZ_EVALUACION_ELIMINATORIA` desde:
//     `configuracion/plan_formacion.js`.
//   - Importa `construirReporteMetricasAprendiz` desde: `servicios/motor_metricas.js`.
//   - Es expuesto en: `GET /api/metricas/analitica-senior` (`rutas_metricas.js`).
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { MATRIZ_EVALUACION_ELIMINATORIA, ... }`)
// importa la estructura oficial de 12 días de la aplicación.
import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  NOTA_MINIMA_GLOBAL,
  PLAN_FORMACION_12_DIAS,
} from '../configuracion/plan_formacion.js'
import { listarAreasConMateriales } from '../modelos/area_material.js'
import {
  listarTodasLasRespuestasRespondidas,
  listarTodasLasSesionesQuiz,
} from '../modelos/evaluacion.js'
import { RolUsuario, listarTodosLosUsuarios } from '../modelos/usuario.js'
import { construirReporteMetricasAprendiz } from './motor_metricas.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS (FUNCIONES ESTADÍSTICAS BASE)]:
// Aquí definimos funciones matemáticas puras para media, mediana, percentiles y desviación estándar.
function calcularPromedio(valores = []) {
  if (!valores.length) return 0
  return Number(
    (valores.reduce((a, b) => a + Number(b || 0), 0) / valores.length).toFixed(1),
  )
}

function calcularPercentil(valoresOrdenados = [], p = 0.5) {
  if (!valoresOrdenados.length) return 0
  const idx = (valoresOrdenados.length - 1) * p
  const base = Math.floor(idx)
  const resto = idx - base
  if (valoresOrdenados[base + 1] !== undefined) {
    return Number(
      (
        valoresOrdenados[base] +
        resto * (valoresOrdenados[base + 1] - valoresOrdenados[base])
      ).toFixed(1),
    )
  }
  return Number(valoresOrdenados[base].toFixed(1))
}

function calcularDesviacionEstandar(valores = [], media = 0) {
  if (valores.length <= 1) return 0
  const varianza =
    valores.reduce((acc, v) => acc + (Number(v || 0) - media) ** 2, 0) /
    valores.length
  return Number(Math.sqrt(varianza).toFixed(1))
}

// [BLOQUE 3 - LÓGICA Y FUNCIONES (MOTOR SENIOR DATA ANALYST)]:
// Aquí procesamos todos los datos grupales e individuales para construir gráficos y conclusiones.
export async function construirAnaliticaSeniorCompleta(opciones = {}) {
  const [usuarios, areas, todasRespuestasCrudas, todasSesiones] = await Promise.all([
    listarTodosLosUsuarios(),
    listarAreasConMateriales(),
    listarTodasLasRespuestasRespondidas(),
    listarTodasLasSesionesQuiz(),
  ])

  const incluirDiarios = opciones.incluirDiarios !== false
  const aprendices = usuarios.filter((u) => u.rol === RolUsuario.APRENDIZ)
  const mapaTomarQuizDiario = new Map(
    aprendices.map((u) => [Number(u.id), Boolean(u.tomar_en_cuenta_quiz_diario)]),
  )

  // Por defecto el Dashboard muestra todos los quices (diarios + evaluación final) para que
  // las métricas sean visibles desde el primer día; si se filtra a "Solo Eval. Final",
  // se restringe a Evaluación Final o a quienes tengan activo `tomar_en_cuenta_quiz_diario`.
  const todasRespuestas = incluirDiarios
    ? todasRespuestasCrudas
    : todasRespuestasCrudas.filter(
        (r) =>
          Boolean(r.es_evaluacion_final) ||
          Boolean(mapaTomarQuizDiario.get(Number(r.aprendiz_id))),
      )

  const reportesIndividuales = []
  for (const ap of aprendices) {
    reportesIndividuales.push(
      await construirReporteMetricasAprendiz(ap, {
        incluirDiarios: incluirDiarios ? true : undefined,
      }),
    )
  }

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
    totalRespuestas > 0
      ? Number(((totalAciertos / totalRespuestas) * 100).toFixed(1))
      : 0

  // 1. ESTADÍSTICA DESCRIPTIVA REALISTA (SOLO SOBRE APRENDICES CON EVALUACIONES REALES)
  // No incluimos ceros artificiales de aprendices que aún no presentan ningún quiz.
  const notasGlobales = reportesEvaluados
    .map((r) => Number(r.evaluacion_eliminatoria?.nota_global_ponderada || 0))
    .sort((a, b) => a - b)

  const mediaNotaGlobal = calcularPromedio(notasGlobales)
  const medianaNotaGlobal = calcularPercentil(notasGlobales, 0.5)
  const p25NotaGlobal = calcularPercentil(notasGlobales, 0.25)
  const p75NotaGlobal = calcularPercentil(notasGlobales, 0.75)
  const desviacionNotaGlobal = calcularDesviacionEstandar(
    notasGlobales,
    mediaNotaGlobal,
  )

  // Histograma de distribución de notas del grupo (solo personas realmente evaluadas)
  const distribucionNotas = [
    {
      rango: '0 - 59% (Crítico)',
      color: 'rose',
      cantidad: notasGlobales.filter((n) => n < 60).length,
    },
    {
      rango: '60 - 74% (En desarrollo)',
      color: 'amber',
      cantidad: notasGlobales.filter((n) => n >= 60 && n < 75).length,
    },
    {
      rango: '75 - 84% (Cerca del mínimo)',
      color: 'sky',
      cantidad: notasGlobales.filter((n) => n >= 75 && n < 85).length,
    },
    {
      rango: '85 - 100% (Certificable ≥85%)',
      color: 'emerald',
      cantidad: notasGlobales.filter((n) => n >= 85).length,
    },
  ].map((b) => ({
    ...b,
    porcentaje_grupo:
      totalAprendicesEvaluados > 0
        ? Number(((b.cantidad / totalAprendicesEvaluados) * 100).toFixed(1))
        : 0,
  }))

  // 2. CURVA DE RENDIMIENTO ESTRUCTURAL POR LOS 12 DÍAS DEL PLAN
  const totalMaterialesPorDia = {}
  for (const area of areas) {
    for (const m of area.materiales || []) {
      const d = Number(m.dia_organigrama || 1)
      totalMaterialesPorDia[d] = (totalMaterialesPorDia[d] || 0) + 1
    }
  }

  const rendimientoPor12Dias = PLAN_FORMACION_12_DIAS.map((itemPlan) => {
    const respDia = todasRespuestas.filter(
      (r) => Number(r.dia_organigrama || 1) === itemPlan.dia,
    )
    const aciertosDia = respDia.filter((r) => r.es_correcta).length
    const fallosDia = respDia.length - aciertosDia
    const personasEvaluadasDia = new Set(respDia.map((r) => r.aprendiz_id)).size
    const personasConFalloDia = new Set(
      respDia.filter((r) => !r.es_correcta).map((r) => r.aprendiz_id),
    ).size
    const precisionDia =
      respDia.length > 0
        ? Number(((aciertosDia / respDia.length) * 100).toFixed(1))
        : 0
    const tasaFalloDia =
      respDia.length > 0 ? Number((100 - precisionDia).toFixed(1)) : 0
    const tiempoPromedioDia = calcularPromedio(
      respDia.map((r) => Number(r.tiempo_segundos || 0)),
    )
    const porcentajePersonasConFalencia =
      personasEvaluadasDia > 0
        ? Number(((personasConFalloDia / personasEvaluadasDia) * 100).toFixed(1))
        : 0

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
      tiempo_promedio_segundos: tiempoPromedioDia,
      personas_evaluadas: personasEvaluadasDia,
      personas_con_fallo: personasConFalloDia,
      porcentaje_personas_con_falencia: porcentajePersonasConFalencia,
      es_punto_critico_formador:
        (respDia.length >= 2 && tasaFalloDia >= 40) ||
        (personasEvaluadasDia >= 1 && porcentajePersonasConFalencia >= 60),
    }
  })

  // 3. EVALUACIÓN TEÓRICO-PRÁCTICA ELIMINATORIA (PROMEDIO GRUPAL VS. MÍNIMO EXIGIDO)
  const rendimientoComponentesEliminatorios = MATRIZ_EVALUACION_ELIMINATORIA.map(
    (comp) => {
      const aprendicesEvaluadosComp = reportesIndividuales.filter((r) => {
        const encontrado = r.evaluacion_eliminatoria?.componentes?.find(
          (c) => c.codigo === comp.codigo,
        )
        return Number(encontrado?.preguntas_evaluadas || 0) > 0
      })
      const notasGrupoComp = aprendicesEvaluadosComp.map((r) => {
        const encontrado = r.evaluacion_eliminatoria?.componentes?.find(
          (c) => c.codigo === comp.codigo,
        )
        return Number(encontrado?.nota_obtenida || 0)
      })
      const aprobadosComp = aprendicesEvaluadosComp.filter((r) => {
        const encontrado = r.evaluacion_eliminatoria?.componentes?.find(
          (c) => c.codigo === comp.codigo,
        )
        return Boolean(encontrado?.aprobado_componente)
      }).length

      const promedioGrupo = aprendicesEvaluadosComp.length > 0 ? calcularPromedio(notasGrupoComp) : 0
      const brechaContraMinimo = aprendicesEvaluadosComp.length > 0
        ? Number((promedioGrupo - comp.nota_minima_exigida).toFixed(1))
        : 0

      return {
        codigo: comp.codigo,
        componente: comp.componente,
        prueba_propuesta: comp.prueba_propuesta,
        peso_porcentaje: comp.peso_porcentaje,
        nota_minima_exigida: comp.nota_minima_exigida,
        criterio_aprobacion: comp.criterio_aprobacion,
        dias_asociados: comp.dias_asociados,
        nota_promedio_grupo: promedioGrupo,
        brecha_vs_minimo: brechaContraMinimo,
        personas_evaluadas: aprendicesEvaluadosComp.length,
        personas_aprobadas: aprobadosComp,
        tasa_aprobacion_grupo:
          aprendicesEvaluadosComp.length > 0
            ? Number(
                ((aprobadosComp / aprendicesEvaluadosComp.length) * 100).toFixed(1),
              )
            : 0,
        cumple_estandar_grupal: promedioGrupo >= comp.nota_minima_exigida,
      }
    },
  )

  // 4. DETECCIÓN DE FALENCIAS SISTÉMICAS Y PUNTOS A MEJORAR PARA EL FORMADOR
  // Si muchas, casi todas o todas las personas fallan en una misma habilidad, día o área:
  const mapaFalenciasHabilidad = {}
  const personasEvaluadasGlobalSet = new Set(
    todasRespuestas.map((r) => r.aprendiz_id),
  )
  const totalPersonasEvaluadas = Math.max(1, personasEvaluadasGlobalSet.size)

  for (const r of todasRespuestas) {
    const clave = `${r.nombre_area}:::${r.habilidad_evaluada}:::${r.dia_organigrama || 1}`
    if (!mapaFalenciasHabilidad[clave]) {
      mapaFalenciasHabilidad[clave] = {
        nombre_area: r.nombre_area,
        habilidad_evaluada: r.habilidad_evaluada,
        dia_organigrama: Number(r.dia_organigrama || 1),
        total_intentos: 0,
        total_fallos: 0,
        personas_evaluadas_set: new Set(),
        personas_que_fallaron_set: new Set(),
        ejemplo_refuerzo: r.explicacion_refuerzo,
      }
    }
    const item = mapaFalenciasHabilidad[clave]
    item.total_intentos += 1
    item.personas_evaluadas_set.add(r.aprendiz_id)
    if (!r.es_correcta) {
      item.total_fallos += 1
      item.personas_que_fallaron_set.add(r.aprendiz_id)
      if (r.explicacion_refuerzo) item.ejemplo_refuerzo = r.explicacion_refuerzo
    }
  }

  const falenciasSistemicasFormador = Object.values(mapaFalenciasHabilidad)
    .filter((f) => f.total_fallos > 0)
    .map((f) => {
      const personasQueFallaron = f.personas_que_fallaron_set.size
      const personasExpuestas = Math.max(1, f.personas_evaluadas_set.size)
      const porcentajeAfectadosEnTema = Number(
        ((personasQueFallaron / personasExpuestas) * 100).toFixed(1),
      )
      const porcentajeSobreTotalGrupo = Number(
        ((personasQueFallaron / totalPersonasEvaluadas) * 100).toFixed(1),
      )
      const tasaFalloIntentos = Number(
        ((f.total_fallos / f.total_intentos) * 100).toFixed(1),
      )
      const infoDia =
        PLAN_FORMACION_12_DIAS.find((d) => d.dia === f.dia_organigrama) ||
        PLAN_FORMACION_12_DIAS[0]

      const esFalenciaMasiva =
        porcentajeAfectadosEnTema >= 60 || tasaFalloIntentos >= 50

      return {
        nombre_area: f.nombre_area,
        habilidad_evaluada: f.habilidad_evaluada,
        dia_organigrama: f.dia_organigrama,
        modulo_dia: infoDia.modulo,
        personas_afectadas: personasQueFallaron,
        personas_evaluadas_en_tema: personasExpuestas,
        porcentaje_personas_afectadas: porcentajeAfectadosEnTema,
        porcentaje_sobre_grupo_total: porcentajeSobreTotalGrupo,
        total_intentos: f.total_intentos,
        total_fallos: f.total_fallos,
        tasa_fallo_porcentaje: tasaFalloIntentos,
        severidad:
          porcentajeAfectadosEnTema >= 80 || tasaFalloIntentos >= 70
            ? 'CRÍTICA (CASI TODOS FALLAN)'
            : esFalenciaMasiva
              ? 'ALTA (MAYORÍA FALLA)'
              : 'MODERADA',
        accion_pedagogica_formador:
          porcentajeAfectadosEnTema >= 65
            ? `El ${porcentajeAfectadosEnTema}% de las personas evaluadas en este tema (${personasQueFallaron}/${personasExpuestas}) presenta la misma falencia en «${f.habilidad_evaluada}» (Día ${f.dia_organigrama}: ${infoDia.modulo}). No es un problema aislado del alumno: el FORMADOR debe re-explicar este procedimiento paso a paso con una demostración práctica en vivo y subir una guía visual/PDF de refuerzo.`
            : `Se detecta un ${tasaFalloIntentos}% de error en «${f.habilidad_evaluada}» (${f.nombre_area} · Día ${f.dia_organigrama}). Se recomienda al Formador repasar este punto antes de la certificación final.`,
        evidencia_a_reforzar: infoDia.evidencia_practica,
      }
    })
    .sort(
      (a, b) =>
        b.porcentaje_personas_afectadas - a.porcentaje_personas_afectadas ||
        b.tasa_fallo_porcentaje - a.tasa_fallo_porcentaje,
    )

  // Si aún no hay suficientes fallos registrados, también detectamos qué días del Plan de 12 Días no tienen material de IA subido por el Formador
  const diasSinMaterialIa = rendimientoPor12Dias
    .filter((d) => d.materiales_cargados_ia === 0)
    .map((d) => ({
      dia: d.dia,
      modulo: d.modulo,
      recomendacion: `El Día ${d.dia} (${d.modulo}) aún no tiene documentos, PDFs ni imágenes subidos para la IA. Sube material en "Contenido & IA Ollama" para habilitar quices específicos de este módulo.`,
    }))

  // 5. RENDIMIENTO POR MODALIDAD INTERACTIVA (CORREO, ARRASTRAR Y CASO OPERATIVO)
  const modalidadesBase = [
    {
      codigo: 'correo_corporativo',
      titulo: 'Simulación de Correo Corporativo (SLA)',
    },
    {
      codigo: 'arrastrar_soltar',
      titulo: 'Arrastrar y Soltar al Flujo Operativo',
    },
    {
      codigo: 'seleccion_multiple',
      titulo: 'Resolución de Caso Táctico en Aplicativo',
    },
  ]

  const rendimientoPorModalidad = modalidadesBase.map((mod) => {
    const respMod = todasRespuestas.filter(
      (r) => (r.tipo_interaccion || 'seleccion_multiple') === mod.codigo,
    )
    const aciertosMod = respMod.filter((r) => r.es_correcta).length
    const fallosMod = respMod.length - aciertosMod
    const precisionMod =
      respMod.length > 0
        ? Number(((aciertosMod / respMod.length) * 100).toFixed(1))
        : 0
    return {
      codigo: mod.codigo,
      titulo: mod.titulo,
      total_respuestas: respMod.length,
      aciertos: aciertosMod,
      fallos: fallosMod,
      precision_porcentaje: precisionMod,
      tiempo_promedio_segundos: calcularPromedio(
        respMod.map((r) => Number(r.tiempo_segundos || 0)),
      ),
    }
  })

  // 6. MATRIZ DE TALENTO INDIVIDUAL (CUADRANTES PRECISIÓN VS. VELOCIDAD + DIAGNÓSTICO)
  const conclusionesIndividuales = reportesIndividuales.map((rep) => {
    const total = rep.total_preguntas_respondidas || 0
    const precision =
      total > 0
        ? Number((((rep.total_aciertos || 0) / total) * 100).toFixed(1))
        : 0
    const tiempo = Number(rep.promedio_tiempo_segundos || 0)
    const notaGlobal = Number(
      rep.evaluacion_eliminatoria?.nota_global_ponderada || 0,
    )
    const sesionesPersona = todasSesiones.filter(
      (s) => Number(s.aprendiz_id) === rep.aprendiz_id,
    )
    const alertasCamara = sesionesPersona.reduce(
      (acc, s) => acc + Number(s.alertas_camara || 0),
      0,
    )

    let cuadrante = 'Sin Evaluaciones'
    let colorCuadrante = 'slate'
    if (total > 0) {
      if (precision >= 85 && tiempo <= 18) {
        cuadrante = 'Alto Rendimiento & Ágil (Top Talent)'
        colorCuadrante = 'emerald'
      } else if (precision >= 85 && tiempo > 18) {
        cuadrante = 'Preciso pero Reflexivo (Reforzar Agilidad)'
        colorCuadrante = 'sky'
      } else if (precision < 85 && tiempo <= 12) {
        cuadrante = 'Impulsivo / Responde Rápido con Errores'
        colorCuadrante = 'amber'
      } else {
        cuadrante = 'Riesgo Operativo (Requiere Nivelación Día 11)'
        colorCuadrante = 'rose'
      }
    }

    const componentesFallidos = (
      rep.evaluacion_eliminatoria?.componentes || []
    ).filter((c) => !c.aprobado_componente)

    let conclusionSenior = ''
    if (total === 0) {
      conclusionSenior = `${rep.nombre_completo} aún no registra respuestas en los quices del Plan de 12 Días. Debe iniciar por el Día 1 (Inducción y contexto logístico).`
    } else if (rep.evaluacion_eliminatoria?.certificado_aprobado) {
      conclusionSenior = `${rep.nombre_completo} alcanza ${notaGlobal}/100 global (≥85 exigido) y supera todos los mínimos eliminatorios con ${precision}% de precisión en ${tiempo}s promedio. Candidato listo para asignación en «${rep.area_mayor_afinidad}».`
    } else {
      const listaComp = componentesFallidos
        .map(
          (c) =>
            `${c.componente} (${c.nota_obtenida}% vs mín. ${c.nota_minima_exigida}%)`,
        )
        .join(', ')
      conclusionSenior = `${rep.nombre_completo} tiene una nota global ponderada de ${notaGlobal}/100 y precisión de ${precision}% (${rep.total_aciertos} bien / ${rep.total_fallos} mal). Para aprobar la certificación eliminatoria debe reforzar en el Día 11: ${listaComp || 'completar todos los componentes'}. Mejor afinidad actual: «${rep.area_mayor_afinidad}».`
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
      certificado_aprobado: Boolean(
        rep.evaluacion_eliminatoria?.certificado_aprobado,
      ),
      dias_completados: (rep.dias_completados || []).length,
      area_mayor_afinidad: rep.area_mayor_afinidad,
      alertas_camara: alertasCamara,
      cuadrante_talento: cuadrante,
      color_cuadrante: colorCuadrante,
      componentes_pendientes: componentesFallidos.map((c) => c.componente),
      conclusion_ejecutiva_individual: conclusionSenior,
    }
  })

  // 7. BRECHA OFERTA VS. DEMANDA POR ÁREA DE COORDINADORES
  const brechaOfertaDemandaAreas = areas.map((area) => {
    const afinidadesArea = reportesIndividuales.filter(
      (r) =>
        String(r.area_mayor_afinidad || '').toLowerCase() ===
        area.nombre_area.toLowerCase(),
    )
    const listosArea = afinidadesArea.filter((r) => r.aprobado_para_ingreso).length
    const demandados = Number(area.cupos_requeridos || 0)

    return {
      area_id: area.id,
      nombre_area: area.nombre_area,
      cupos_demandados_coordinador: demandados,
      candidatos_afines: afinidadesArea.length,
      candidatos_aprobados_listos: listosArea,
      deficit_cupos: Math.max(0, demandados - listosArea),
      materiales_ia_subidos: (area.materiales || []).length,
    }
  })

  // 7.5. ANÁLISIS DETALLADO DE CADA ÁREA BASADO EN LA INFORMACIÓN SUBIDA (CERO INVENCIÓN)
  const todosMaterialesConOrigen = areas.flatMap((a) =>
    (Array.isArray(a.materiales) ? a.materiales : []).map((m) => ({
      ...m,
      area_origen_id: a.id,
      area_origen_nombre: a.nombre_area,
    })),
  )

  const analisisDetalladoPorArea = areas.map((area) => {
    const materialesArea = todosMaterialesConOrigen.filter((m) => {
      if (Number(m.area_origen_id) === Number(area.id)) return true
      if (m.es_transversal) return true
      if (Array.isArray(m.areas_aplicacion)) {
        return m.areas_aplicacion.some(
          (nom) => String(nom).toLowerCase() === String(area.nombre_area).toLowerCase(),
        )
      }
      return false
    })
    const tieneMaterial = materialesArea.length > 0
    const respArea = todasRespuestas.filter((r) => Number(r.area_id) === Number(area.id))
    const totalRespuestasArea = respArea.length
    const aciertosArea = respArea.filter((r) => r.es_correcta).length
    const fallosArea = totalRespuestasArea - aciertosArea
    const precisionArea = totalRespuestasArea > 0 ? Number(((aciertosArea / totalRespuestasArea) * 100).toFixed(1)) : 0

    // Extraer temas reales estrictamente de los materiales subidos
    const temasSubidos = materialesArea.map((m) => ({
      id: m.id,
      dia_organigrama: Number(m.dia_organigrama || 1),
      titulo_documento: m.titulo_documento,
      tema_especifico: m.tema_especifico,
      tipo_recurso: m.tipo_recurso || 'texto',
      resumen_contenido: String(m.contenido_texto || '').slice(0, 160).trim(),
    }))

    const diasCubiertos = Array.from(new Set(materialesArea.map((m) => Number(m.dia_organigrama || 1)))).sort((a, b) => a - b)

    // De qué trata el área según los documentos cargados (cero invención)
    let deQueTrataArea = ''
    if (tieneMaterial) {
      const listaTemas = temasSubidos.map((t) => `«${t.tema_especifico}» (Día ${t.dia_organigrama}: ${t.titulo_documento})`).join(', ')
      deQueTrataArea = `Información oficial cargada por el Formador (${materialesArea.length} documento(s)): Cubre los procedimientos de ${listaTemas}.`
    } else {
      deQueTrataArea = 'Sin material cargado por el Formador. La IA no conoce el contenido de esta área hasta que se suban documentos en «Contenido & IA».'
    }

    // Diagnóstico operativo del área
    let diagnosticoArea = ''
    if (!tieneMaterial) {
      diagnosticoArea = 'Pendiente que el Formador cargue la documentación de esta área para habilitar sus evaluaciones e interpretaciones.'
    } else if (totalRespuestasArea === 0) {
      diagnosticoArea = `Material cargado y disponible (${materialesArea.length} documento(s) en Días ${diasCubiertos.join(', ')}). Aún no se registran evaluaciones respondidas por practicantes en esta área.`
    } else if (precisionArea >= 85) {
      diagnosticoArea = `Dominio sólido de la cohorte (${precisionArea}% de precisión en ${totalRespuestasArea} reactivos). El grupo asimila correctamente los procedimientos subidos.`
    } else {
      diagnosticoArea = `Requiere refuerzo pedagógico: ${precisionArea}% de precisión (${fallosArea} fallo(s) de ${totalRespuestasArea}). El Formador debe repasar los temas de los documentos subidos.`
    }

    return {
      area_id: area.id,
      nombre_area: area.nombre_area,
      descripcion_operacion: area.descripcion || `Operación ${area.nombre_area}`,
      tiene_material_subido: tieneMaterial,
      total_materiales: materialesArea.length,
      dias_cubiertos: diasCubiertos,
      temas_subidos: temasSubidos,
      de_que_trata_area: deQueTrataArea,
      rendimiento_cohorte: {
        total_respuestas: totalRespuestasArea,
        aciertos: aciertosArea,
        fallos: fallosArea,
        precision_porcentaje: precisionArea,
        tiempo_promedio_segundos: calcularPromedio(respArea.map((r) => Number(r.tiempo_segundos || 0))),
      },
      diagnostico_area: diagnosticoArea,
      materiales_ia_subidos: materialesArea.length,
    }
  })

  // 8. CONCLUSIONES EJECUTIVAS GRUPALES (SENIOR DATA INSIGHTS)
  const conclusionesGrupales = []

  if (totalRespuestas === 0) {
    conclusionesGrupales.push({
      tipo: 'info',
      titulo: 'Cohorte en Fase Inicial de Captura de Datos',
      detalle:
        'Aún no se registran respuestas reales en los quices del Plan de 12 Días. No se muestran promedios simulados ni datos de prueba: las estadísticas aparecerán en cuanto cada practicante presente su primera evaluación.',
    })
  } else {
    conclusionesGrupales.push({
      tipo: mediaNotaGlobal >= NOTA_MINIMA_GLOBAL ? 'exito' : 'alerta',
      titulo: `Rendimiento Real de Evaluados: Media ${mediaNotaGlobal}/100 · Mediana ${medianaNotaGlobal}/100 (σ = ${desviacionNotaGlobal})`,
      detalle: `Calculado únicamente sobre ${totalAprendicesEvaluados} de ${totalAprendices} practicante(s) con respuestas reales (${totalRespuestas} reactivos: ${totalAciertos} bien / ${totalFallos} mal · ${tasaAciertoGlobal}% acierto). ${totalAprendicesSinEvaluar > 0 ? `${totalAprendicesSinEvaluar} practicante(s) pendiente(s) por presentar pruebas no distorsionan el promedio.` : 'Toda la cohorte cuenta con medición real.'}`,
    })
  }

  const falenciasCriticas = falenciasSistemicasFormador.filter(
    (f) => f.porcentaje_personas_afectadas >= 60 || f.tasa_fallo_porcentaje >= 50,
  )
  if (falenciasCriticas.length > 0) {
    const topF = falenciasCriticas[0]
    conclusionesGrupales.push({
      tipo: 'critico',
      titulo: `Alerta Pedagógica para el Formador: Falencia Compartida por el ${topF.porcentaje_personas_afectadas}% del Grupo`,
      detalle: `Casi todas las personas evaluadas fallan en «${topF.habilidad_evaluada}» (${topF.nombre_area} · Día ${topF.dia_organigrama}: ${topF.modulo_dia}). Cuando la tasa de fallo es colectiva (${topF.tasa_fallo_porcentaje}%), la causa raíz está en la transmisión del contenido: el Formador debe reforzar la explicación de este módulo y realizar ejemplos guiados antes de continuar.`,
    })
  }

  const compMasDebil = [...rendimientoComponentesEliminatorios].sort(
    (a, b) => a.brecha_vs_minimo - b.brecha_vs_minimo,
  )[0]
  if (compMasDebil && totalRespuestas > 0) {
    conclusionesGrupales.push({
      tipo: compMasDebil.cumple_estandar_grupal ? 'exito' : 'alerta',
      titulo: `Cuello de Botella en Matriz Eliminatoria: ${compMasDebil.componente} (Peso ${compMasDebil.peso_porcentaje}%)`,
      detalle: `El componente con mayor brecha frente al mínimo eliminatorio (${compMasDebil.nota_minima_exigida}%) es «${compMasDebil.componente}» con un promedio grupal de ${compMasDebil.nota_promedio_grupo}% (brecha de ${compMasDebil.brecha_vs_minimo}%). Corresponde a los Días ${compMasDebil.dias_asociados.join(', ')}.`,
    })
  }

  const totalAlertasCamara = conclusionesIndividuales.reduce(
    (acc, c) => acc + c.alertas_camara,
    0,
  )
  if (totalAlertasCamara > 0) {
    conclusionesGrupales.push({
      tipo: 'critico',
      titulo: `Auditoría Anti-Fraude (Proctoring): ${totalAlertasCamara} Bloqueo(s) por Múltiples Personas en Cámara`,
      detalle:
        'El sistema de visión artificial detectó 2 o más rostros frente a la pantalla durante sesiones de evaluación y bloqueó preventivamente los cuestionarios.',
    })
  }

  // 9. ANÁLISIS EXCLUSIVO Y PROFUNDO POR CADA GRÁFICO (SENIOR DATA ANALYST INSIGHTS)
  const diasConDatos = rendimientoPor12Dias.filter((d) => d.total_respuestas > 0)
  const diaMayorDificultad = diasConDatos.length > 0
    ? [...diasConDatos].sort((a, b) => a.precision_porcentaje - b.precision_porcentaje)[0]
    : null
  const diaMayorDominio = diasConDatos.length > 0
    ? [...diasConDatos].sort((a, b) => b.precision_porcentaje - a.precision_porcentaje)[0]
    : null
  const diasCriticos = rendimientoPor12Dias.filter(
    (d) => d.es_punto_critico_formador || (d.total_respuestas > 0 && d.precision_porcentaje < 85),
  )

  const componentesEvaluados = rendimientoComponentesEliminatorios.filter(
    (c) => c.personas_evaluadas > 0,
  )
  const compCritico = componentesEvaluados.length > 0
    ? [...componentesEvaluados].sort((a, b) => a.brecha_vs_minimo - b.brecha_vs_minimo)[0]
    : null
  const compDestacado = componentesEvaluados.length > 0
    ? [...componentesEvaluados].sort((a, b) => b.nota_promedio_grupo - a.nota_promedio_grupo)[0]
    : null

  const totalConRespuestas = conclusionesIndividuales.filter((c) => c.total_respuestas > 0)
  const totalConRespuestasCount = totalConRespuestas.length
  const topTalentCount = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Top Talent')).length
  const reflexivosCount = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Reflexivo')).length
  const impulsivosCount = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Impulsivo')).length
  const riesgoCount = conclusionesIndividuales.filter((c) => c.cuadrante_talento.includes('Riesgo')).length

  const modalidadesConDatos = rendimientoPorModalidad.filter((m) => m.total_respuestas > 0)
  const modalidadMasEfectiva = modalidadesConDatos.length > 0
    ? [...modalidadesConDatos].sort((a, b) => b.precision_porcentaje - a.precision_porcentaje)[0]
    : null
  const modalidadMasDificil = modalidadesConDatos.length > 0
    ? [...modalidadesConDatos].sort((a, b) => a.precision_porcentaje - b.precision_porcentaje)[0]
    : null

  const analisisGraficos = {
    curva_12_dias: {
      titulo: 'Análisis de la Curva de Rendimiento por Días',
      resumen_ejecutivo: totalRespuestas > 0 && diaMayorDominio && diaMayorDificultad
        ? `Mayor dominio real en el Día ${diaMayorDominio.dia} (${diaMayorDominio.modulo}: ${diaMayorDominio.precision_porcentaje}% de acierto). Mayor dificultad en el Día ${diaMayorDificultad.dia} (${diaMayorDificultad.modulo}: ${diaMayorDificultad.tasa_fallo_porcentaje}% de error).`
        : 'Sin evaluaciones respondidas todavía. Los resultados reales por día aparecerán a medida que los practicantes presenten sus quices.',
      dia_critico_nombre: diaMayorDificultad ? `Día ${diaMayorDificultad.dia}: ${diaMayorDificultad.modulo}` : 'Sin datos aún',
      dia_destacado_nombre: diaMayorDominio ? `Día ${diaMayorDominio.dia}: ${diaMayorDominio.modulo}` : 'Sin datos aún',
      dias_criticos_count: diasCriticos.length,
      diagnostico_pedagogico: diasCriticos.length > 0
        ? `Se registran ${diasCriticos.length} día(s) por debajo del estándar eliminatorio del 85% (${diasCriticos.map((d) => `Día ${d.dia}`).join(', ')}). Se requiere refuerzo guiado con casos del material subido.`
        : totalRespuestas > 0
          ? 'Los días evaluados hasta el momento superan el umbral eliminatorio del 85%.'
          : 'Sin respuestas registradas todavía para diagnosticar la curva de aprendizaje.',
      accion_recomendada: diaMayorDificultad && diaMayorDificultad.precision_porcentaje < 85
        ? `Re-explicar el procedimiento del Día ${diaMayorDificultad.dia} (${diaMayorDificultad.modulo}) usando ejemplos reales del material subido.`
        : totalRespuestas > 0
          ? 'Mantener el seguimiento diario sobre los módulos restantes.'
          : 'Sube material específico por área y habilita los quices diarios para iniciar la medición real.',
    },
    componentes_eliminatorios: {
      titulo: 'Análisis de la Matriz de Evaluación Eliminatoria',
      resumen_ejecutivo: compCritico && compDestacado
        ? `Componente con mayor brecha real: «${compCritico.componente}» (${compCritico.nota_promedio_grupo}% vs. mín. ${compCritico.nota_minima_exigida}%). Mejor desempeño en «${compDestacado.componente}» (${compDestacado.nota_promedio_grupo}%).`
        : 'Sin evaluaciones registradas en los 4 componentes eliminatorios todavía.',
      componente_cuello_botella: compCritico ? compCritico.componente : 'Sin datos aún',
      brecha_mas_critica: compCritico ? compCritico.brecha_vs_minimo : 0,
      diagnostico_cumplimiento: compCritico && compCritico.brecha_vs_minimo < 0
        ? `El promedio real del grupo está ${Math.abs(compCritico.brecha_vs_minimo)}% por debajo del mínimo en «${compCritico.componente}».`
        : compCritico
          ? 'Los componentes con evaluaciones registradas cumplen actualmente con el estándar mínimo.'
          : 'Aún no hay evaluaciones respondidas para comparar contra los mínimos eliminatorios.',
      accion_recomendada: compCritico && compCritico.brecha_vs_minimo < 0
        ? `Reforzar la práctica en los Días ${compCritico.dias_asociados.join(', ')} vinculados a «${compCritico.componente}».`
        : 'Esperar nuevas respuestas reales o completar evaluaciones en los 4 componentes.',
    },
    dispersion_talento: {
      titulo: 'Análisis de la Matriz de Dispersión (Velocidad vs. Precisión)',
      resumen_ejecutivo: totalConRespuestasCount > 0
        ? `Sobre ${totalConRespuestasCount} persona(s) evaluada(s): ${Math.round((topTalentCount / totalConRespuestasCount) * 100)}% Top Talent, ${Math.round((reflexivosCount / totalConRespuestasCount) * 100)}% Reflexivos, ${Math.round((impulsivosCount / totalConRespuestasCount) * 100)}% Impulsivos y ${Math.round((riesgoCount / totalConRespuestasCount) * 100)}% en Riesgo Operativo.`
        : 'Sin personas evaluadas todavía para ubicar en los cuadrantes de Velocidad vs. Precisión.',
      distribucion_cuadrantes: totalConRespuestasCount > 0
        ? `${topTalentCount} Top Talent · ${reflexivosCount} Reflexivos · ${impulsivosCount} Impulsivos · ${riesgoCount} Riesgo`
        : '0 personas evaluadas',
      diagnostico_talento: totalConRespuestasCount === 0
        ? 'A medida que cada practicante responda quices reales, su punto se ubicará automáticamente según su tiempo promedio y precisión.'
        : impulsivosCount > 0
          ? `${impulsivosCount} persona(s) responden en menos de 12s con errores evitables; requieren revisión antes de confirmar.`
          : riesgoCount > 0
            ? `${riesgoCount} persona(s) presentan precisión por debajo del 85% con tiempos altos; priorizar acompañamiento individual.`
            : reflexivosCount > 0
              ? 'Alta precisión técnica en los evaluados; se puede entrenar mayor agilidad operativa.'
              : 'Los evaluados muestran equilibrio óptimo entre velocidad y precisión.',
      accion_recomendada: totalConRespuestasCount === 0
        ? 'Aplicar el primer quiz diario para comenzar a medir a cada persona individualmente.'
        : impulsivosCount > 0
          ? 'Indicar a los perfiles impulsivos verificar el procedimiento completo antes de seleccionar respuesta.'
          : riesgoCount > 0
            ? 'Programar refuerzo uno a uno en el Día 11 con las personas en Riesgo Operativo.'
            : 'Mantener el ritmo y reforzar agilidad en simulaciones prácticas.',
    },
    distribucion_notas: {
      titulo: 'Análisis Estadístico de Distribución de Notas',
      resumen_ejecutivo: totalAprendicesEvaluados > 0
        ? `Basado en ${totalAprendicesEvaluados} persona(s) evaluada(s): media ${mediaNotaGlobal}/100, mediana ${medianaNotaGlobal}/100 y desviación estándar σ = ±${desviacionNotaGlobal} (P25=${p25NotaGlobal}% · P75=${p75NotaGlobal}%).`
        : 'Aún no hay personas con evaluaciones registradas para calcular la distribución de notas.',
      diagnostico_forma: totalAprendicesEvaluados === 0
        ? 'No se incluyen ceros de personas sin evaluar para mantener métricas 100% realistas.'
        : totalAprendicesEvaluados === 1
          ? 'Solo 1 persona evaluada hasta el momento; la dispersión se estabilizará conforme se evalúen más integrantes.'
          : desviacionNotaGlobal > 15
            ? 'Alta dispersión real entre los evaluados: existen brechas marcadas que requieren nivelación focalizada.'
            : 'Ritmo de asimilación homogéneo entre las personas evaluadas.',
    },
    modalidades_interactivas: {
      titulo: 'Análisis de Desempeño por Formato Interactivo',
      resumen_ejecutivo: modalidadMasEfectiva && modalidadMasDificil
        ? `Mayor precisión real en «${modalidadMasEfectiva.titulo}» (${modalidadMasEfectiva.precision_porcentaje}%). Mayor complejidad en «${modalidadMasDificil.titulo}» (${modalidadMasDificil.precision_porcentaje}%).`
        : 'Sin respuestas registradas en los formatos interactivos todavía.',
      modalidad_mas_efectiva: modalidadMasEfectiva ? modalidadMasEfectiva.titulo : 'Sin datos aún',
      diagnostico_operativo: totalRespuestas > 0
        ? 'Compara el desempeño real entre redacción bajo SLA, secuenciación de flujos y casos tácticos.'
        : 'Las métricas por formato se activarán con las primeras respuestas reales.',
    },
  }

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

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `construirAnaliticaSeniorCompleta` para `rutas_metricas.js`.
export default { construirAnaliticaSeniorCompleta }
