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
import { listarAreasConMateriales } from '../modelos/area_material.js'
import {
  crearSesionQuiz,
  guardarRespuestaDePregunta,
  insertarPreguntaQuiz,
  listarRespuestasDeAprendiz,
  obtenerPreguntaPorIdYAprendiz,
  registrarAlertaCamaraEnSesion,
} from '../modelos/evaluacion.js'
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
    const nuevaSesion = await crearSesionQuiz(
      datos.aprendiz_id,
      datos.cantidad_preguntas,
      diaObjetivo,
      datos.es_evaluacion_final,
    )

    // Recolectamos todos los materiales disponibles del día solicitado (en todas las áreas)
    const materialesGlobalesDelDia = []
    if (!datos.es_evaluacion_final && datos.dia_organigrama) {
      for (const area of areasConMaterial) {
        for (const m of area.materiales || []) {
          if (Number(m.dia_organigrama || 1) === Number(datos.dia_organigrama)) {
            materialesGlobalesDelDia.push({ area, material: m })
          }
        }
      }
    }

    const preguntasCreadas = []
    for (let indice = 0; indice < datos.cantidad_preguntas; indice += 1) {
      let areaElegida = elegirAreaPonderada(areasConMaterial, pesosAreas)
      let materialElegido = null

      // Si se pidió un día específico del Plan de 12 Días y existe material en ese día, lo usamos prioritariamente
      if (materialesGlobalesDelDia.length > 0) {
        const parDelDia =
          materialesGlobalesDelDia[indice % materialesGlobalesDelDia.length]
        areaElegida = parDelDia.area
        materialElegido = parDelDia.material
      } else {
        let materialesCandidatos = areaElegida.materiales
        if (!datos.es_evaluacion_final && datos.dia_organigrama) {
          const delDia = areaElegida.materiales.filter(
            (m) => Number(m.dia_organigrama || 1) === Number(datos.dia_organigrama),
          )
          if (delDia.length > 0) {
            materialesCandidatos = delDia
          }
        }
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

    if (!pregunta.respondida) {
      const indiceElegido = Number(cuerpo.indice_elegido)
      const esCorrecta = indiceElegido === Number(pregunta.indice_correcto)
      const tiempoSegundos = Number(Number(cuerpo.tiempo_segundos || 1).toFixed(2))
      const actualizada = await guardarRespuestaDePregunta(
        pregunta.id,
        indiceElegido,
        esCorrecta,
        tiempoSegundos,
      )
      return res.json(formatearPreguntaParaFrontend(actualizada))
    }

    return res.json(formatearPreguntaParaFrontend(pregunta))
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
