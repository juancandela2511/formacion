// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_aprendiz.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa en Node.js + Express el flujo de evaluación del Practicante y las
//   pruebas unitarias diarias configuradas por el Formador:
//   1. `POST /api/aprendiz/generar-quiz`: Recibe la cantidad de preguntas, el
//      día del organigrama (Día 1 al 14) o si es la Evaluación Final. Selecciona
//      el material subido por el Formador para ese día y genera preguntas
//      aleatorias e interactivas con la IA (fondo de correo corporativo,
//      arrastrar y soltar elementos de la operación y casos tácticos).
//   2. `POST /api/aprendiz/responder`: Registra la respuesta y devuelve el
//      diagnóstico específico de la operación (no genérico).
//   3. `POST /api/aprendiz/alerta-camara`: Registra cuando la cámara detecta
//      2 o más personas viendo la pantalla durante un examen y bloquea el quiz.
// ==============================================================================

import { Router } from 'express'
import {
  formatearPreguntaParaFrontend,
  validarPeticionGenerarQuiz,
} from '../esquemas/quiz.js'
import {
  listarAreasConMateriales,
  obtenerConfiguracionEvaluaciones,
} from '../modelos/area_material.js'
import {
  crearSesionQuiz,
  guardarRespuestaDePregunta,
  insertarPreguntaQuiz,
  listarPreguntasDeSesion,
  listarRespuestasDeAprendiz,
  marcarSesionCompletada,
  obtenerPreguntaPorIdYAprendiz,
  registrarAlertaCamaraEnSesion,
} from '../modelos/evaluacion.js'
import {
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorId,
  PERMISOS_POR_DEFECTO,
  RolUsuario,
} from '../modelos/usuario.js'
import { generarPreguntaConOllama } from '../servicios/servicio_ollama.js'

export const enrutadorAprendiz = Router()

function elegirAreaPonderada(areas, pesos) {
  const sumaTotal = pesos.reduce((a, b) => a + b, 0)
  let umbral = Math.random() * sumaTotal
  for (let i = 0; i < areas.length; i += 1) {
    umbral -= pesos[i]
    if (umbral <= 0) return areas[i]
  }
  return areas[areas.length - 1]
}

enrutadorAprendiz.post('/generar-quiz', async (req, res) => {
  try {
    const datos = validarPeticionGenerarQuiz(req.body)
    const todasLasAreas = await listarAreasConMateriales()
    const areasConMaterial = todasLasAreas.filter(
      (a) => Array.isArray(a.materiales) && a.materiales.length > 0,
    )

    if (areasConMaterial.length === 0) {
      return res.status(400).json({
        detail:
          'No hay áreas con información cargada aún. El Formador debe subir material al organigrama de 14 días.',
      })
    }

    const historial = await listarRespuestasDeAprendiz(datos.aprendiz_id)
    const fallosPorArea = {}
    for (const r of historial) {
      if (!r.es_correcta) {
        fallosPorArea[r.area_id] = (fallosPorArea[r.area_id] || 0) + 1
      }
    }

    const pesosAreas = areasConMaterial.map(
      (a) =>
        Number(a.nivel_importancia || 1) +
        (a.alta_demanda_operativa ? 4.0 : 0.0) +
        (a.prioridad_refuerzo ? 4.0 : 0.0) +
        (fallosPorArea[a.id] || 0) * 2.5,
    )

    const diaObjetivo = datos.dia_organigrama || 1
    const configEval = await obtenerConfiguracionEvaluaciones()

    // Determinamos si se debe evaluar un tema específico (tarjeta subida) o todos los temas del día
    const materialEspecificoId =
      !datos.es_evaluacion_final
        ? datos.material_id ||
          (configEval.modo_quiz_diario === 'tema_especifico' ? configEval.material_diario_id : null)
        : null

    // Recolectamos los materiales disponibles del día o del tema específico solicitado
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
        return res.status(400).json({
          detail: 'La tarjeta de tema específico seleccionada no fue encontrada en el material cargado. Selecciona un tema subido válido.',
        })
      }
    } else if (!datos.es_evaluacion_final && datos.dia_organigrama) {
      for (const area of areasConMaterial) {
        for (const m of area.materiales || []) {
          if (Number(m.dia_organigrama || 1) === Number(datos.dia_organigrama)) {
            materialesGlobalesDelDia.push({ area, material: m })
          }
        }
      }

      // REGLA ESTRICTA CONTRA INVENCIÓN: Si no hay material subido para ese día, NO usar materiales de otros días ni inventar
      if (materialesGlobalesDelDia.length === 0) {
        return res.status(400).json({
          detail: `No hay material subido por el Formador para el Día ${datos.dia_organigrama}. La IA no puede inventar preguntas sin información cargada; el Formador debe subir la información en «Contenido & IA».`,
        })
      }
    }

    const nuevaSesion = await crearSesionQuiz(
      datos.aprendiz_id,
      datos.cantidad_preguntas,
      diaObjetivo,
      datos.es_evaluacion_final,
    )

    const preguntasCreadas = []
    for (let indice = 0; indice < datos.cantidad_preguntas; indice += 1) {
      let areaElegida = null
      let materialElegido = null

      // Si es quiz diario, usar EXCLUSIVAMENTE los materiales subidos para ese día exacto
      if (materialesGlobalesDelDia.length > 0) {
        const parDelDia =
          materialesGlobalesDelDia[indice % materialesGlobalesDelDia.length]
        areaElegida = parDelDia.area
        materialElegido = parDelDia.material
      } else {
        // En evaluación final oficial, seleccionar ponderadamente entre las áreas con material
        areaElegida = elegirAreaPonderada(areasConMaterial, pesosAreas)
        const materialesCandidatos = areaElegida.materiales || []
        materialElegido =
          materialesCandidatos[
            Math.floor(Math.random() * materialesCandidatos.length)
          ]
      }

      const diaDelMaterial = Number(
        materialElegido.dia_organigrama || diaObjetivo || 1,
      )

      const preguntaIa = await generarPreguntaConOllama({
        nombre_area: areaElegida.nombre_area,
        habilidades_clave:
          areaElegida.caracteristicas_principales || areaElegida.habilidades_clave,
        tema_especifico: materialElegido.tema_especifico,
        contenido_texto: materialElegido.contenido_texto,
        dia_organigrama: diaDelMaterial,
        numero_orden: indice + 1,
      })

      const guardada = await insertarPreguntaQuiz({
        sesion_id: nuevaSesion.id,
        aprendiz_id: datos.aprendiz_id,
        area_id: areaElegida.id,
        nombre_area: areaElegida.nombre_area,
        dia_organigrama: diaDelMaterial,
        es_evaluacion_final: datos.es_evaluacion_final,
        tipo_interaccion: preguntaIa.tipo_interaccion,
        contexto_interactivo_json: JSON.stringify(
          preguntaIa.contexto_interactivo || {},
        ),
        habilidad_evaluada: preguntaIa.habilidad_evaluada,
        enunciado_pregunta: preguntaIa.enunciado_pregunta,
        opciones_json: JSON.stringify(preguntaIa.opciones),
        indice_correcto: preguntaIa.indice_correcto,
        explicacion_refuerzo: preguntaIa.explicacion_refuerzo,
      })
      preguntasCreadas.push(formatearPreguntaParaFrontend(guardada))
    }

    return res.json(preguntasCreadas)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAprendiz.post('/responder', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const pregunta = await obtenerPreguntaPorIdYAprendiz(
      cuerpo.pregunta_id,
      cuerpo.aprendiz_id,
    )
    if (!pregunta) {
      return res.status(404).json({
        detail: 'No se encontró la pregunta solicitada para este practicante.',
      })
    }

    let preguntaResultado = pregunta
    if (!pregunta.respondida) {
      const indiceElegido = Number(cuerpo.indice_elegido)
      const esCorrecta = indiceElegido === Number(pregunta.indice_correcto)
      const tiempoSegundos = Number(Number(cuerpo.tiempo_segundos || 1).toFixed(2))
      preguntaResultado = await guardarRespuestaDePregunta(
        pregunta.id,
        indiceElegido,
        esCorrecta,
        tiempoSegundos,
      )
    }

    let ascendidoAColaborador = false
    let nuevoRol = null
    let porcentajeFinalSesion = null

    if (Boolean(preguntaResultado?.es_evaluacion_final)) {
      const preguntasSesion = await listarPreguntasDeSesion(preguntaResultado.sesion_id)
      const todasRespondidas =
        preguntasSesion.length > 0 && preguntasSesion.every((p) => Boolean(p.respondida))

      if (todasRespondidas) {
        await marcarSesionCompletada(preguntaResultado.sesion_id)
        const aciertos = preguntasSesion.filter((p) => Boolean(p.es_correcta)).length
        porcentajeFinalSesion = Number(((aciertos / preguntasSesion.length) * 100).toFixed(1))

        if (porcentajeFinalSesion >= 85) {
          const usuarioBd = await buscarUsuarioPorId(cuerpo.aprendiz_id)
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
    }

    return res.json({
      ...formatearPreguntaParaFrontend(preguntaResultado),
      ascendido_a_colaborador: ascendidoAColaborador,
      nuevo_rol: nuevoRol,
      porcentaje_evaluacion_final_sesion: porcentajeFinalSesion,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAprendiz.post('/alerta-camara', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const sesion = await registrarAlertaCamaraEnSesion(cuerpo.sesion_id)
    return res.json({
      registrado: true,
      alertas_acumuladas: sesion ? sesion.alertas_camara : 1,
      mensaje:
        'Cuestionario bloqueado preventivamente por detección de múltiples rostros frente a la pantalla.',
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

export default enrutadorAprendiz
