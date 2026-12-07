// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/aprendiz/generador_quiz_aprendiz.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la lógica auxiliar del flujo evaluativo del aprendiz:
//   - Selección ponderada de áreas según prioridad operativa e historial de fallos.
//   - Filtrado de materiales del día o tema específico configurado.
//   - Generación en lotes paralelos (de 3 en 3) y persistencia de reactivos.
//   - Evaluación de promoción automática `aprendiz` -> `colaborador` (>=85%).
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos desde: `../../modelos/evaluacion.js` y `../../modelos/usuario.js`.
//   - Importa `formatearPreguntaParaFrontend` desde: `../../esquemas/quiz.js`.
//   - Importa `generarPreguntaConOllama` desde: `../../servicios/servicio_ollama.js`.
//   - Consumido por: `../rutas_aprendiz.js`.
// ==============================================================================

import { formatearPreguntaParaFrontend } from '../../esquemas/quiz.js'
import {
  insertarPreguntaQuiz,
  listarPreguntasDeSesion,
  marcarSesionCompletada,
} from '../../modelos/evaluacion.js'
import {
  PERMISOS_POR_DEFECTO,
  RolUsuario,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorId,
} from '../../modelos/usuario.js'
import { generarPreguntaConOllama } from '../../servicios/servicio_ollama.js'

/**
 * Selecciona un área de forma aleatoria ponderada según sus pesos calculados.
 * @param {Array<object>} areas - Áreas candidatas con material cargado.
 * @param {Array<number>} pesos - Peso numérico correspondiente a cada área.
 * @returns {object} Área seleccionada.
 */
export function elegirAreaPonderada(areas, pesos) {
  const sumaTotal = pesos.reduce((a, b) => a + b, 0)
  let umbral = Math.random() * sumaTotal
  for (let i = 0; i < areas.length; i += 1) {
    umbral -= pesos[i]
    if (umbral <= 0) return areas[i]
  }
  return areas[areas.length - 1]
}

/**
 * Calcula los pesos por área combinando importancia, demanda, refuerzo y fallos previos.
 * @param {Array<object>} areasConMaterial - Áreas que poseen al menos un material.
 * @param {Array<object>} historial - Historial de preguntas respondidas del aprendiz.
 * @returns {Array<number>} Pesos alineados por índice con `areasConMaterial`.
 */
export function calcularPesosAreas(areasConMaterial, historial) {
  const fallosPorArea = {}
  for (const r of historial) {
    if (!r.es_correcta) {
      fallosPorArea[r.area_id] = (fallosPorArea[r.area_id] || 0) + 1
    }
  }
  return areasConMaterial.map(
    (a) =>
      Number(a.nivel_importancia || 1) +
      (a.alta_demanda_operativa ? 4.0 : 0.0) +
      (a.prioridad_refuerzo ? 4.0 : 0.0) +
      (fallosPorArea[a.id] || 0) * 2.5,
  )
}

/**
 * Resuelve los pares `{ area, material }` elegibles para un quiz diario o por tema específico.
 * @param {Array<object>} areasConMaterial - Áreas con material cargado.
 * @param {object} datos - Petición validada del aprendiz.
 * @param {object} configEval - Configuración global de evaluaciones.
 * @returns {{ materiales: Array<{area: object, material: object}>, error: string|null }} Resultado o mensaje de error.
 */
export function seleccionarMaterialesQuiz(areasConMaterial, datos, configEval) {
  const materialEspecificoId = !datos.es_evaluacion_final
    ? datos.material_id ||
      (configEval.modo_quiz_diario === 'tema_especifico' ? configEval.material_diario_id : null)
    : null

  const materialesGlobalesDelDia = []
  if (!datos.es_evaluacion_final && materialEspecificoId) {
    for (const area of areasConMaterial) {
      for (const m of area.materiales || []) {
        if (Number(m.id) === Number(materialEspecificoId)) {
          materialesGlobalesDelDia.push({ area, material: m })
        }
      }
    }
    if (materialesGlobalesDelDia.length === 0) {
      return {
        materiales: [],
        error:
          'La tarjeta de tema específico seleccionada no fue encontrada en el material cargado.',
      }
    }
  } else if (!datos.es_evaluacion_final && datos.dia_organigrama) {
    for (const area of areasConMaterial) {
      for (const m of area.materiales || []) {
        if (Number(m.dia_organigrama || 1) === Number(datos.dia_organigrama)) {
          materialesGlobalesDelDia.push({ area, material: m })
        }
      }
    }
    if (materialesGlobalesDelDia.length === 0) {
      return {
        materiales: [],
        error: `No hay material subido por el Formador para el Día ${datos.dia_organigrama}. La IA no inventa preguntas sin material cargado.`,
      }
    }
  }

  return { materiales: materialesGlobalesDelDia, error: null }
}

/**
 * Genera preguntas con IA en lotes paralelos de 3 y las persiste en la sesión creada.
 * @param {object} params - Parámetros de planificación y persistencia del quiz.
 * @returns {Promise<Array<object>>} Preguntas creadas y formateadas para el frontend.
 */
export async function generarYGuardarPreguntasQuiz({
  nuevaSesion,
  datos,
  diaObjetivo,
  areasConMaterial,
  pesosAreas,
  materialesGlobalesDelDia,
}) {
  const planPreguntas = Array.from({ length: datos.cantidad_preguntas }, (_, indice) => {
    let areaElegida
    let materialElegido
    if (materialesGlobalesDelDia.length > 0) {
      const par = materialesGlobalesDelDia[indice % materialesGlobalesDelDia.length]
      areaElegida = par.area
      materialElegido = par.material
    } else {
      areaElegida = elegirAreaPonderada(areasConMaterial, pesosAreas)
      const cands = areaElegida.materiales || []
      materialElegido = cands[Math.floor(Math.random() * cands.length)]
    }
    return {
      indice,
      areaElegida,
      materialElegido,
      diaDelMaterial: Number(materialElegido.dia_organigrama || diaObjetivo || 1),
    }
  })

  const preguntasGeneradas = []
  for (let i = 0; i < planPreguntas.length; i += 3) {
    const lote = planPreguntas.slice(i, i + 3)
    const resultadosLote = await Promise.all(
      lote.map((item) =>
        generarPreguntaConOllama({
          nombre_area: item.areaElegida.nombre_area,
          habilidades_clave:
            item.areaElegida.caracteristicas_principales || item.areaElegida.habilidades_clave,
          tema_especifico: item.materialElegido.tema_especifico,
          contenido_texto: item.materialElegido.contenido_texto,
          dia_organigrama: item.diaDelMaterial,
          numero_orden: item.indice + 1,
        }).then((preguntaIa) => ({ item, preguntaIa })),
      ),
    )
    preguntasGeneradas.push(...resultadosLote)
  }

  const preguntasCreadas = []
  for (const { item, preguntaIa } of preguntasGeneradas) {
    const guardada = await insertarPreguntaQuiz({
      sesion_id: nuevaSesion.id,
      aprendiz_id: datos.aprendiz_id,
      area_id: item.areaElegida.id,
      nombre_area: item.areaElegida.nombre_area,
      dia_organigrama: item.diaDelMaterial,
      es_evaluacion_final: datos.es_evaluacion_final,
      tipo_interaccion: preguntaIa.tipo_interaccion,
      contexto_interactivo_json: JSON.stringify(preguntaIa.contexto_interactivo || {}),
      habilidad_evaluada: preguntaIa.habilidad_evaluada,
      enunciado_pregunta: preguntaIa.enunciado_pregunta,
      opciones_json: JSON.stringify(preguntaIa.opciones),
      indice_correcto: preguntaIa.indice_correcto,
      explicacion_refuerzo: preguntaIa.explicacion_refuerzo,
    })
    preguntasCreadas.push(formatearPreguntaParaFrontend(guardada))
  }
  return preguntasCreadas
}

/**
 * Evalúa si la Evaluación Final se completó con >=85% y promueve al aprendiz a colaborador.
 * @param {object} preguntaResultado - Pregunta recién respondida.
 * @param {number|string} aprendizId - ID del aprendiz.
 * @returns {Promise<{ascendidoAColaborador: boolean, nuevoRol: string|null, porcentajeFinalSesion: number|null}>}
 */
export async function evaluarPromocionAColaborador(preguntaResultado, aprendizId) {
  let ascendidoAColaborador = false
  let nuevoRol = null
  let porcentajeFinalSesion = null

  if (!Boolean(preguntaResultado?.es_evaluacion_final)) {
    return { ascendidoAColaborador, nuevoRol, porcentajeFinalSesion }
  }

  const preguntasSesion = await listarPreguntasDeSesion(preguntaResultado.sesion_id)
  const todasRespondidas =
    preguntasSesion.length > 0 && preguntasSesion.every((p) => Boolean(p.respondida))

  if (todasRespondidas) {
    await marcarSesionCompletada(preguntaResultado.sesion_id)
    const aciertos = preguntasSesion.filter((p) => Boolean(p.es_correcta)).length
    porcentajeFinalSesion = Number(((aciertos / preguntasSesion.length) * 100).toFixed(1))

    if (porcentajeFinalSesion >= 85) {
      const usuarioBd = await buscarUsuarioPorId(aprendizId)
      if (usuarioBd && usuarioBd.rol === RolUsuario.APRENDIZ) {
        await actualizarPermisosYRolUsuario(usuarioBd.id, {
          rol: RolUsuario.COLABORADOR,
          permisos: PERMISOS_POR_DEFECTO.colaborador,
        })
        ascendidoAColaborador = true
        nuevoRol = RolUsuario.COLABORADOR
      }
    }
  }

  return { ascendidoAColaborador, nuevoRol, porcentajeFinalSesion }
}
