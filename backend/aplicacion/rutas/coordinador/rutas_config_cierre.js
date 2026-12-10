// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_config_cierre.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para:
//   - Plan oficial de 12 días y matriz eliminatoria (`/plan-formacion`).
//   - Configuración de evaluaciones diarias/finales sincronizada con PostgreSQL.
//   - Observaciones cualitativas del Formador e Informes de Cierre para España.
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa `procesarCierreCicloEspana` desde: `../../servicios/servicio_cierre_espana.js`.
// ==============================================================================

import { Router } from 'express'
import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  PLAN_FORMACION_12_DIAS,
} from '../../configuracion/plan_formacion.js'
import {
  eliminarInformeCierreEspana,
  guardarConfiguracionEvaluaciones,
  guardarConfiguracionIa,
  guardarPlanAccionFormacion,
  insertarObservacionFormador,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  obtenerConfiguracionEvaluaciones,
  obtenerConfiguracionIa,
  obtenerPlanAccionFormacion,
  restaurarPlanAccionDefecto,
} from '../../modelos/area_material.js'
import {
  crearQuizPublicado,
  eliminarQuizPublicado,
  habilitarOportunidadQuiz,
  listarQuicesPublicados,
  obtenerResultadosQuizPublicado,
} from '../../modelos/evaluacion.js'
import { actualizarPermisosYRolUsuario, listarTodosLosUsuarios } from '../../modelos/usuario.js'
import { probarConexionMotoresIa } from '../../servicios/proveedor_ia.js'
import { procesarCierreCicloEspana } from '../../servicios/servicio_cierre_espana.js'

export const enrutadorConfigCierre = Router()

// [BLOQUE 1 - PLAN OFICIAL Y CONFIGURACIÓN DE EVALUACIONES]:
enrutadorConfigCierre.get('/plan-formacion', (_req, res) => {
  return res.json({
    total_dias: PLAN_FORMACION_12_DIAS.length,
    plan_12_dias: PLAN_FORMACION_12_DIAS,
    evaluacion_eliminatoria: MATRIZ_EVALUACION_ELIMINATORIA,
  })
})

enrutadorConfigCierre.get('/configuracion-quiz', async (_req, res) => {
  try {
    const cfg = await obtenerConfiguracionEvaluaciones()
    return res.json({ preguntas_por_quiz_diario: cfg.preguntas_por_quiz_diario })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.put('/configuracion-quiz', async (req, res) => {
  try {
    const cfg = await guardarConfiguracionEvaluaciones({
      preguntas_por_quiz_diario: Math.min(20, Math.max(1, Number(req.body?.preguntas_por_quiz_diario || 5))),
    })
    return res.json({ preguntas_por_quiz_diario: cfg.preguntas_por_quiz_diario })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/configuracion-evaluaciones', async (_req, res) => {
  try {
    return res.json(await obtenerConfiguracionEvaluaciones())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.put('/configuracion-evaluaciones', async (req, res) => {
  try {
    return res.json(await guardarConfiguracionEvaluaciones(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/configuracion-ia', async (_req, res) => {
  try {
    return res.json(await obtenerConfiguracionIa({ incluirSecreto: false, forzarRecarga: true }))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.put('/configuracion-ia', async (req, res) => {
  try {
    return res.json(await guardarConfiguracionIa(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.post('/configuracion-ia/probar', async (req, res) => {
  try {
    return res.json(await probarConexionMotoresIa(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/plan-accion', async (_req, res) => {
  try {
    return res.json(await obtenerPlanAccionFormacion())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.put('/plan-accion', async (req, res) => {
  try {
    return res.json(await guardarPlanAccionFormacion(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.post('/plan-accion/restaurar', async (_req, res) => {
  try {
    return res.json(await restaurarPlanAccionDefecto())
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 1.5 - QUICES PUBLICADOS, RESULTADOS Y CONTROL DE OPORTUNIDADES (1ª, 2ª Y 3ª)]:
enrutadorConfigCierre.get('/quices-publicados', async (_req, res) => {
  try {
    return res.json(await listarQuicesPublicados())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.post('/quices-publicados', async (req, res) => {
  try {
    return res.status(201).json(await crearQuizPublicado(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.delete('/quices-publicados/:id', async (req, res) => {
  try {
    const ok = await eliminarQuizPublicado(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'El quiz no existe.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/quices-publicados/:id/resultados', async (req, res) => {
  try {
    const usuarios = await listarTodosLosUsuarios()
    return res.json(await obtenerResultadosQuizPublicado(req.params.id, usuarios))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.post('/quices-publicados/:id/habilitar-oportunidad', async (req, res) => {
  try {
    const rol = String(req.usuarioAutenticado?.rol || '').toLowerCase()
    if (rol && !['formador', 'supervisor'].includes(rol)) {
      return res.status(403).json({
        detail: 'Solo el Formador puede habilitar una 2.ª o 3.ª oportunidad.',
      })
    }
    const aprendizId = Number(req.body?.aprendiz_id)
    return res.json(await habilitarOportunidadQuiz(req.params.id, aprendizId))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 2 - OBSERVACIONES DEL FORMADOR Y CIERRE DE CICLO ESPAÑA]:
enrutadorConfigCierre.post('/observaciones', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (!cuerpo.aprendiz_id) return res.status(400).json({ detail: 'Selecciona un practicante.' })
    const creada = await insertarObservacionFormador(cuerpo)
    if (cuerpo.area_sugerida) {
      await actualizarPermisosYRolUsuario(cuerpo.aprendiz_id, {
        area_sugerida_formador: String(cuerpo.area_sugerida).trim(),
      })
    }
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/observaciones', async (req, res) => {
  try {
    return res.json(
      req.query.aprendiz_id
        ? await listarObservacionesPorAprendiz(req.query.aprendiz_id)
        : await listarTodasLasObservaciones(),
    )
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.post('/cerrar-ciclo', async (req, res) => {
  try {
    return res.status(201).json(await procesarCierreCicloEspana(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorConfigCierre.get('/informes-espana', async (_req, res) => {
  try {
    return res.json(await listarInformesCierreEspana())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorConfigCierre.delete('/informes-espana/:id', async (req, res) => {
  try {
    const ok = await eliminarInformeCierreEspana(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'El informe solicitado no existe.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})
