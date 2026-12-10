// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_aprendiz.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el flujo evaluativo del Practicante / Colaborador:
//   1. `POST /api/aprendiz/generar-quiz`: Selecciona el material del día (1–12)
//      o tema específico y genera preguntas interactivas en lotes paralelos.
//   2. `POST /api/aprendiz/responder`: Registra respuestas y promueve
//      automáticamente `aprendiz` → `colaborador` al aprobar Evaluación Final (>=85%).
//   3. `POST /api/aprendiz/alerta-camara`: Registra bloqueos de proctoring.
//
// ¿Con qué otros archivos se conecta?
//   - Importa lógica de generación y promoción desde: `./aprendiz/generador_quiz_aprendiz.js`.
//   - Importa modelos de áreas y evaluación desde: `../modelos/area_material.js` y `../modelos/evaluacion.js`.
//   - Montado por: `backend/aplicacion/principal.js` bajo `/api/aprendiz`.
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
  listarQuicesParaAprendiz,
  listarRespuestasDeAprendiz,
  obtenerPreguntaPorIdYAprendiz,
  registrarAlertaCamaraEnSesion,
} from '../modelos/evaluacion.js'
import {
  calcularPesosAreas,
  evaluarPromocionAColaborador,
  generarYGuardarPreguntasQuiz,
  seleccionarMaterialesQuiz,
} from './aprendiz/generador_quiz_aprendiz.js'

export const enrutadorAprendiz = Router()

/**
 * `POST /generar-quiz`: Crea una sesión de evaluación y genera reactivos con IA.
 * @param {import('express').Request} req - Petición HTTP con configuración del quiz.
 * @param {import('express').Response} res - Respuesta JSON con preguntas formateadas.
 */
async function manejarGenerarQuiz(req, res) {
  try {
    const datos = validarPeticionGenerarQuiz(req.body)
    let numeroIntentoQuiz = 1

    // Si es un Quiz Publicado específico, validar bloqueo y oportunidades autorizadas
    if (datos.quiz_publicado_id) {
      const lista = await listarQuicesParaAprendiz(datos.aprendiz_id)
      const quizObj = lista.find((q) => Number(q.id) === Number(datos.quiz_publicado_id))
      if (!quizObj) {
        return res.status(404).json({ detail: 'El quiz seleccionado no existe o fue retirado.' })
      }
      if (!quizObj.puede_presentar) {
        return res.status(403).json({
          detail: quizObj.aprobado
            ? 'Ya aprobaste este quiz.'
            : 'Este quiz ya fue realizado y está bloqueado. Solo el Formador puede habilitarte una 2.ª o 3.ª oportunidad.',
        })
      }
      datos.cantidad_preguntas = quizObj.cantidad_preguntas
      datos.es_evaluacion_final = Boolean(quizObj.es_evaluacion_final)
      if (quizObj.material_id) datos.material_id = quizObj.material_id
      numeroIntentoQuiz = quizObj.numero_proximo_intento || 1
    }

    const todasLasAreas = await listarAreasConMateriales({ incluirBase64: false })
    const areasConMaterial = todasLasAreas.filter(
      (a) => Array.isArray(a.materiales) && a.materiales.length > 0,
    )

    if (areasConMaterial.length === 0) {
      return res.status(400).json({
        detail:
          'No hay áreas con información cargada aún. El Formador debe subir material al plan de 12 días.',
      })
    }

    const historial = await listarRespuestasDeAprendiz(datos.aprendiz_id)
    const pesosAreas = calcularPesosAreas(areasConMaterial, historial)
    const diaObjetivo = datos.dia_organigrama || 1
    const configEval = await obtenerConfiguracionEvaluaciones()

    const { materiales: materialesGlobalesDelDia, error } = seleccionarMaterialesQuiz(
      areasConMaterial,
      datos,
      configEval,
    )
    if (error) return res.status(400).json({ detail: error })

    const nuevaSesion = await crearSesionQuiz(
      datos.aprendiz_id,
      datos.cantidad_preguntas,
      diaObjetivo,
      datos.es_evaluacion_final,
      datos.quiz_publicado_id,
      numeroIntentoQuiz,
    )

    const preguntasCreadas = await generarYGuardarPreguntasQuiz({
      nuevaSesion,
      datos,
      diaObjetivo,
      areasConMaterial,
      pesosAreas,
      materialesGlobalesDelDia,
      historial,
    })

    return res.json(preguntasCreadas)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
}

/**
 * `POST /responder`: Persiste la respuesta elegida y verifica promoción automática.
 * @param {import('express').Request} req - Petición HTTP con `pregunta_id`, `aprendiz_id` e `indice_elegido`.
 * @param {import('express').Response} res - Respuesta JSON con retroalimentación y estado de promoción.
 */
async function manejarResponderPregunta(req, res) {
  try {
    const cuerpo = req.body || {}
    const pregunta = await obtenerPreguntaPorIdYAprendiz(cuerpo.pregunta_id, cuerpo.aprendiz_id)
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

    const { ascendidoAColaborador, nuevoRol, porcentajeFinalSesion } =
      await evaluarPromocionAColaborador(preguntaResultado, cuerpo.aprendiz_id)

    return res.json({
      ...formatearPreguntaParaFrontend(preguntaResultado),
      ascendido_a_colaborador: ascendidoAColaborador,
      nuevo_rol: nuevoRol,
      porcentaje_evaluacion_final_sesion: porcentajeFinalSesion,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
}

/**
 * `POST /alerta-camara`: Registra una incidencia de supervisión visual en la sesión activa.
 * @param {import('express').Request} req - Petición HTTP con `sesion_id`.
 * @param {import('express').Response} res - Respuesta JSON con alertas acumuladas.
 */
async function manejarAlertaCamara(req, res) {
  try {
    const sesion = await registrarAlertaCamaraEnSesion(req.body?.sesion_id)
    return res.json({
      registrado: true,
      alertas_acumuladas: sesion ? sesion.alertas_camara : 1,
      mensaje:
        'Cuestionario bloqueado preventivamente por anomalía de supervisión o múltiples rostros en pantalla.',
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
}

enrutadorAprendiz.get('/quices-disponibles/:aprendiz_id', async (req, res) => {
  try {
    return res.json(await listarQuicesParaAprendiz(req.params.aprendiz_id))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorAprendiz.post('/generar-quiz', manejarGenerarQuiz)
enrutadorAprendiz.post('/responder', manejarResponderPregunta)
enrutadorAprendiz.post('/alerta-camara', manejarAlertaCamara)

export default enrutadorAprendiz
