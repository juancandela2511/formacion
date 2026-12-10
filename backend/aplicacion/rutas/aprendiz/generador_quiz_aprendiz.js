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
import { obtenerConfiguracionEvaluaciones } from '../../modelos/area_material.js'
import {
  calcularHashContenidoMaterial,
  guardarPreguntasEnBanco,
  insertarPreguntaQuiz,
  listarBancoPreguntasPorMaterial,
  listarPreguntasDeSesion,
  marcarSesionCompletada,
} from '../../modelos/evaluacion.js'
import {
  PERMISOS_POR_DEFECTO,
  RolUsuario,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorId,
} from '../../modelos/usuario.js'
import { generarJsonIaUnificado } from '../../servicios/proveedor_ia.js'
import { equilibrarPreguntaQuiz } from '../../servicios/ia/generador_quiz_ia.js'
import { generarLotePreguntasConIa } from '../../servicios/servicio_ollama.js'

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

function mezclarArreglo(lista = []) {
  const copia = [...lista]
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

/**
 * Extrae línea por línea TODAS las preguntas de un material (funciona tanto si están
 * separadas por doble salto `\n\n` como por un solo salto `\n`).
 */
function parsearTodasLasPreguntasDelTexto(contenidoTexto = '') {
  const lineas = String(contenidoTexto || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const esOpcion = (l) => /^[a-e][\)\.\-:]\s+\S/i.test(l)
  const esRespuesta = (l) => /^(?:respuesta|correcta|clave|soluci[oó]n)\s*:\s*([a-e])/i.test(l)
  const esInicioPregunta = (l) =>
    !esOpcion(l) &&
    !esRespuesta(l) &&
    (/^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s+\S/i.test(l) || (/[¿?]/.test(l) && l.length >= 12))

  const resultado = []
  let enunciado = ''
  let opciones = []
  let indiceCorrecto = -1
  let letraExplicita = ''

  const guardarActual = () => {
    if (!enunciado || opciones.length < 2) return
    if (indiceCorrecto === -1 && letraExplicita) {
      const idx = letraExplicita.charCodeAt(0) - 97
      if (idx >= 0 && idx < opciones.length) indiceCorrecto = idx
    }
    const opcionesFinales = opciones.slice(0, 5)
    resultado.push({
      enunciado,
      opciones: opcionesFinales,
      indiceCorrecto:
        indiceCorrecto >= 0 && indiceCorrecto < opcionesFinales.length ? indiceCorrecto : -1,
    })
  }

  for (const linea of lineas) {
    if (esInicioPregunta(linea)) {
      guardarActual()
      enunciado = linea.replace(/^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s*/i, '').trim()
      opciones = []
      indiceCorrecto = -1
      letraExplicita = ''
      continue
    }
    if (!enunciado) continue

    const mResp = linea.match(/^(?:respuesta|correcta|clave|soluci[oó]n)\s*:\s*([a-e])/i)
    if (mResp) {
      letraExplicita = mResp[1].toLowerCase()
      continue
    }

    if (esOpcion(linea)) {
      const marcada = /\[CORRECTA\]/i.test(linea)
      const limpia = linea
        .replace(/\s*\[CORRECTA\]\s*/gi, '')
        .replace(/^[a-e][\)\.\-:]\s*/i, '')
        .trim()
      if (marcada && indiceCorrecto === -1) indiceCorrecto = opciones.length
      opciones.push(limpia)
      continue
    }

    // Si ya tiene 4 opciones y aparece otra línea sin a-e, es una nueva pregunta
    if (opciones.length >= 4) {
      guardarActual()
      enunciado = linea
      opciones = []
      indiceCorrecto = -1
      letraExplicita = ''
    }
  }
  guardarActual()
  return resultado
}

/**
 * Detecta si el texto subido ya es una Base de Preguntas con respuestas marcadas
 * (`[CORRECTA]` o `Respuesta: a/b/c/d`) y extrae TODAS las preguntas directamente.
 */
function extraerPreguntasConClaveDesdeTexto(contenidoTexto = '', material = {}, area = {}) {
  const todas = parsearTodasLasPreguntasDelTexto(contenidoTexto)
  const conClave = todas.filter(
    (p) => p.indiceCorrecto >= 0 && p.indiceCorrecto < p.opciones.length,
  )
  return conClave.map((p, idx) =>
    construirPreguntaBancoDesdeDatos({
      enunciado: p.enunciado,
      opciones: p.opciones,
      indiceCorrecto: p.indiceCorrecto,
      idxOrden: idx,
      material,
      area,
      motor: 'Base Oficial (Respuesta Marcada)',
    }),
  )
}

function construirPreguntaBancoDesdeDatos({
  enunciado,
  opciones,
  indiceCorrecto,
  idxOrden,
  material,
  area,
  motor,
}) {
  const modalidades = ['seleccion_multiple', 'correo_corporativo', 'arrastrar_soltar']
  const modalidad = modalidades[idxOrden % modalidades.length]
  const tema = material.tema_especifico || material.titulo_documento || 'Base de Preguntas'
  const nombreArea = area?.nombre_area || 'General'
  const dia = Number(material.dia_organigrama || 1)
  return equilibrarPreguntaQuiz({
    enunciado_pregunta: enunciado,
    opciones,
    indice_correcto: indiceCorrecto,
    habilidad_evaluada: tema,
    explicacion_refuerzo: `Respuesta correcta según «${tema}»: ${opciones[indiceCorrecto]}.`,
    tipo_interaccion: modalidad,
    contexto_interactivo:
      modalidad === 'correo_corporativo'
        ? {
            remitente_correo: `operaciones.${String(nombreArea).toLowerCase().replace(/[^a-z0-9]/g, '')}@ontime.es`,
            destinatario_correo: 'practicante.turno@ontime.es',
            asunto_correo: `[${tema}] Validación operativa`,
            cuerpo_correo: `Hola equipo,\n\nPor favor confirma la respuesta correcta según el protocolo de "${tema}".`,
            firma_sugerida: `Formación — ${tema}`,
          }
        : modalidad === 'arrastrar_soltar'
          ? {
              instruccion_arrastre: `Arrastra la respuesta correcta hacia el contenedor de «${tema}»:`,
              zona_destino_titulo: `${tema}`,
              pista_operativa: `Tema: ${tema}`,
            }
          : { escenario_operativo: `Evaluación — ${tema}` },
    es_respaldo: false,
    motor_generacion: motor,
  })
}

/**
 * Si el documento YA contiene preguntas con opciones (a, b, c, d) pero SIN marca [CORRECTA],
 * extrae TODAS las preguntas al instante y resuelve sus índices correctos en lotes rápidos.
 */
async function extraerYResolverCuestionarioSinClave(contenidoTexto = '', material = {}, area = {}) {
  const candidatas = parsearTodasLasPreguntasDelTexto(contenidoTexto)
  if (candidatas.length < 2) return []

  const resultado = []
  const tamLote = 15

  for (let inicio = 0; inicio < candidatas.length; inicio += tamLote) {
    const lote = candidatas.slice(inicio, inicio + tamLote)
    const resumenCompacto = lote
      .map(
        (c, i) =>
          `${i + 1}. ${c.enunciado}\n${c.opciones.map((o, j) => `${j}) ${o}`).join('\n')}`,
      )
      .join('\n\n')

    const promptClaves = `Analiza estas ${lote.length} preguntas y responde ÚNICAMENTE con un JSON indicando el índice correcto (empezando en 0) para cada pregunta en orden exacto:
{"indices": [0, 1, ...]}

PREGUNTAS:
${resumenCompacto}`

    let indices = lote.map((c) => (c.indiceCorrecto >= 0 ? c.indiceCorrecto : 0))
    let motor = 'Base Cuestionario'
    const faltanClaves = lote.some((c) => c.indiceCorrecto < 0)

    if (faltanClaves) {
      try {
        const res = await generarJsonIaUnificado({
          prompt: promptClaves,
          temperature: 0.1,
          timeoutMs: 25000,
          longitudDocumento: resumenCompacto.length,
          numCtx: 3072,
          numPredict: Math.max(100, lote.length * 8),
        })
        motor = `${res.motor} (Clave Rápida)`
        if (Array.isArray(res.datos?.indices)) {
          indices = lote.map((c, i) => {
            if (c.indiceCorrecto >= 0) return c.indiceCorrecto
            const val = Number(res.datos.indices[i])
            return !Number.isNaN(val) && val >= 0 && val <= 3 ? val : 0
          })
        }
      } catch (err) {
        console.warn(`[Banco Rápido]: No se pudieron resolver claves con IA (${err.message}).`)
      }
    }

    lote.forEach((c, idx) => {
      resultado.push(
        construirPreguntaBancoDesdeDatos({
          enunciado: c.enunciado,
          opciones: c.opciones,
          indiceCorrecto: indices[idx],
          idxOrden: inicio + idx,
          material,
          area,
          motor,
        }),
      )
    })
  }

  return resultado
}

/**
 * Pre-genera en segundo plano un banco de preguntas de calidad al subir un material,
 * para que las evaluaciones de los aprendices carguen en < 1 segundo.
 */
export function pregenerarBancoMaterialEnSegundoPlano(material, area) {
  if (!material?.id || !String(material.contenido_texto || '').trim()) return
  const hash = calcularHashContenidoMaterial(material.contenido_texto)
  setImmediate(async () => {
    try {
      const existentes = await listarBancoPreguntasPorMaterial(material.id, hash)

      // 1. Si el documento ya trae preguntas con [CORRECTA] (negrilla/resaltado/marca), importarlas TODAS directamente
      const directas = extraerPreguntasConClaveDesdeTexto(material.contenido_texto, material, area)
      if (directas.length >= 2) {
        const guardadas = await guardarPreguntasEnBanco(material.id, hash, directas)
        console.info(
          `[Banco Oficial]: Importadas ${guardadas.length} preguntas con respuesta marcada desde «${material.tema_especifico}».`,
        )
        return
      }

      // 2. Si el documento trae preguntas con opciones a-d sin marca [CORRECTA], resolver solo las claves en 1-2s
      const resueltasRapido = await extraerYResolverCuestionarioSinClave(
        material.contenido_texto,
        material,
        area,
      )
      if (resueltasRapido.length >= 2) {
        const guardadas = await guardarPreguntasEnBanco(material.id, hash, resueltasRapido)
        console.info(
          `[Banco Rápido]: Importadas ${guardadas.length} preguntas con clave resuelta desde «${material.tema_especifico}».`,
        )
        return
      }

      if (existentes.length >= 8) return
      const cantidadObjetivo = Math.min(10, Math.max(6, 10 - existentes.length))
      console.info(
        `[Banco IA]: Pre-generando ${cantidadObjetivo} preguntas en segundo plano para «${material.tema_especifico}»...`,
      )
      const lote = await generarLotePreguntasConIa({
        nombre_area: area?.nombre_area || 'General',
        habilidades_clave: area?.caracteristicas_principales || area?.habilidades_clave || '',
        tema_especifico: material.tema_especifico || material.titulo_documento,
        contenido_texto: material.contenido_texto,
        dia_organigrama: Number(material.dia_organigrama || 1),
        cantidad: cantidadObjetivo,
        ordenInicial: existentes.length + 1,
        enunciadosEvitar: existentes.map((e) => e.enunciado_pregunta),
      })
      const deCalidad = lote.filter((p) => !p.es_respaldo)
      if (deCalidad.length > 0) {
        await guardarPreguntasEnBanco(material.id, hash, deCalidad)
        console.info(
          `[Banco IA]: Guardadas ${deCalidad.length} preguntas listas para «${material.tema_especifico}» (${deCalidad[0].motor_generacion}).`,
        )
      }
    } catch (err) {
      console.warn(`[Banco IA]: No se pudo pre-generar banco: ${err.message}`)
    }
  })
}

/**
 * Obtiene preguntas del banco pre-generado (carga instantánea) o genera un único lote
 * con IA por material, guardándolo en el banco para futuras evaluaciones.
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
  historial = [],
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

  // Agrupar por material para hacer UNA sola consulta al banco o UNA sola llamada por lote a la IA
  const gruposPorMaterial = new Map()
  for (const item of planPreguntas) {
    const matId = Number(item.materialElegido.id)
    if (!gruposPorMaterial.has(matId)) {
      gruposPorMaterial.set(matId, {
        areaElegida: item.areaElegida,
        materialElegido: item.materialElegido,
        diaDelMaterial: item.diaDelMaterial,
        items: [],
      })
    }
    gruposPorMaterial.get(matId).items.push(item)
  }

  const vistasPorAprendiz = new Set(
    (historial || []).map((h) => String(h.enunciado_pregunta || '').trim().toLowerCase()),
  )

  const preguntasPorIndice = new Map()

  for (const grupo of gruposPorMaterial.values()) {
    const { areaElegida, materialElegido, diaDelMaterial, items } = grupo
    const requeridas = items.length
    const hash = calcularHashContenidoMaterial(materialElegido.contenido_texto)

    // Si el material ya contiene preguntas con [CORRECTA], tomar y sortear DIRECTAMENTE esas
    // preguntas exactas del material (sin reescribir ni usar filas viejas de IA).
    const directasDelMaterial = extraerPreguntasConClaveDesdeTexto(
      materialElegido.contenido_texto,
      materialElegido,
      areaElegida,
    )

    let bancoActual = []
    if (directasDelMaterial.length >= 2) {
      bancoActual = directasDelMaterial
    } else {
      bancoActual = await listarBancoPreguntasPorMaterial(materialElegido.id, hash)
      if (bancoActual.length === 0) {
        const resueltas = await extraerYResolverCuestionarioSinClave(
          materialElegido.contenido_texto,
          materialElegido,
          areaElegida,
        )
        if (resueltas.length >= 2) {
          bancoActual = await guardarPreguntasEnBanco(materialElegido.id, hash, resueltas)
        }
      }
    }
    const noVistas = mezclarArreglo(
      bancoActual.filter((p) => !vistasPorAprendiz.has(p.enunciado_pregunta.trim().toLowerCase())),
    )
    const yaVistas = mezclarArreglo(
      bancoActual.filter((p) => vistasPorAprendiz.has(p.enunciado_pregunta.trim().toLowerCase())),
    )

    const esBasePreguntas =
      parsearTodasLasPreguntasDelTexto(materialElegido.contenido_texto).length >= 2

    const seleccionadas = []
    for (const p of [...noVistas, ...yaVistas]) {
      if (seleccionadas.length >= requeridas) break
      seleccionadas.push(equilibrarPreguntaQuiz(p))
    }

    // Si es una Base de Preguntas ya cargada, NUNCA reescribir ni inventar preguntas con IA:
    // solo seleccionar aleatoriamente las preguntas exactas que existen en el material.
    if (!esBasePreguntas && seleccionadas.length < requeridas) {
      const faltantes = requeridas - seleccionadas.length
      const cantidadLote = Math.min(8, faltantes)
      const enunciadosEvitar = [
        ...bancoActual.map((p) => p.enunciado_pregunta),
        ...seleccionadas.map((p) => p.enunciado_pregunta),
      ]
      const generadas = await generarLotePreguntasConIa({
        nombre_area: areaElegida.nombre_area,
        habilidades_clave:
          areaElegida.caracteristicas_principales || areaElegida.habilidades_clave,
        tema_especifico: materialElegido.tema_especifico,
        contenido_texto: materialElegido.contenido_texto,
        dia_organigrama: diaDelMaterial,
        cantidad: cantidadLote,
        ordenInicial: items[0].indice + 1,
        enunciadosEvitar,
      })

      const deCalidad = generadas.filter((p) => !p.es_respaldo)
      if (deCalidad.length > 0) {
        await guardarPreguntasEnBanco(materialElegido.id, hash, deCalidad)
      }

      for (const p of generadas) {
        if (seleccionadas.length >= requeridas) break
        seleccionadas.push(p)
      }
    }

    items.forEach((item, pos) => {
      if (seleccionadas[pos]) {
        preguntasPorIndice.set(item.indice, {
          item,
          preguntaIa: seleccionadas[pos],
        })
      }
    })
  }

  const preguntasGeneradas = planPreguntas
    .map((p) => preguntasPorIndice.get(p.indice))
    .filter(Boolean)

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
    // Base 100 puntos repartidos equitativamente entre todas las preguntas (100 / N por pregunta)
    porcentajeFinalSesion = Number(((aciertos / preguntasSesion.length) * 100).toFixed(1))

    const cfgEval = await obtenerConfiguracionEvaluaciones().catch(() => ({
      puntaje_minimo_aprobacion_final: 85,
    }))
    const puntajeMinimo = Math.min(
      100,
      Math.max(1, Number(cfgEval?.puntaje_minimo_aprobacion_final || 85)),
    )

    if (porcentajeFinalSesion >= puntajeMinimo) {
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
