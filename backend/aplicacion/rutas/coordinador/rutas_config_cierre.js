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
  guardarConfiguracionEvaluaciones,
  insertarObservacionFormador,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  obtenerConfiguracionEvaluaciones,
} from '../../modelos/area_material.js'
import { actualizarPermisosYRolUsuario } from '../../modelos/usuario.js'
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
