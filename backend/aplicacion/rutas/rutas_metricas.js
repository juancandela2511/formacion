// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_metricas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Entrega en Node.js + Express los paneles analíticos para Velador (Supervisor),
//   Formador y Practicante (Aprendiz):
//   1. `GET /api/metricas/aprendiz/:aprendiz_id`: Reporte individual con cuántas
//      bien, cuántas mal, diagnósticos específicos por operación, progreso en
//      los 14 días, evaluación final y observaciones diarias del Formador.
//   2. `GET /api/metricas/aprendices`: Lista detallada de todos los practicantes.
//   3. `GET /api/metricas/alertas-formador`: Indica si todos están fallando en
//      un área específica (señal de que quien debe reforzar la explicación es
//      el Formador).
//   4. `GET /api/metricas/resumen-supervisor`: Métricas globales y de profundidad
//      para el Velador (Supervisor), incluyendo la demanda de personal creada
//      por los Coordinadores.
// ==============================================================================

import { Router } from 'express'
import { listarAreasConMateriales } from '../modelos/area_material.js'
import {
  RolUsuario,
  buscarUsuarioPorId,
  listarTodosLosUsuarios,
} from '../modelos/usuario.js'
import {
  analizarAlertasGlobalesFormador,
  construirReporteMetricasAprendiz,
} from '../servicios/motor_metricas.js'
import { construirAnaliticaSeniorCompleta } from '../servicios/motor_analitica.js'

export const enrutadorMetricas = Router()

enrutadorMetricas.get('/analitica-senior', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const analitica = await construirAnaliticaSeniorCompleta({ incluirDiarios })
    return res.json(analitica)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/aprendiz/:aprendiz_id', async (req, res) => {
  try {
    const aprendiz = await buscarUsuarioPorId(req.params.aprendiz_id)
    if (!aprendiz) {
      return res
        .status(404)
        .json({ detail: 'No se encontró el practicante solicitado.' })
    }
    const incluirDiarios =
      req.query.incluir_diarios !== undefined
        ? req.query.incluir_diarios !== 'false'
        : undefined
    const reporte = await construirReporteMetricasAprendiz(aprendiz, { incluirDiarios })
    return res.json(reporte)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/aprendices', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const usuarios = await listarTodosLosUsuarios()
    const aprendices = usuarios.filter((u) => u.rol === RolUsuario.APRENDIZ)
    const reportes = []
    for (const aprendiz of aprendices) {
      reportes.push(
        await construirReporteMetricasAprendiz(aprendiz, {
          incluirDiarios: incluirDiarios ? true : undefined,
        }),
      )
    }
    reportes.sort(
      (a, b) =>
        b.puntaje_actual - a.puntaje_actual ||
        b.mejor_racha_aciertos - a.mejor_racha_aciertos,
    )
    return res.json(reportes)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/alertas-formador', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const alertas = await analizarAlertasGlobalesFormador({ incluirDiarios })
    return res.json(alertas)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/resumen-supervisor', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const usuarios = await listarTodosLosUsuarios()
    const areas = await listarAreasConMateriales()
    const alertasColectivas = await analizarAlertasGlobalesFormador({ incluirDiarios })
    const areasAltaDemanda = areas
      .filter((a) => a.alta_demanda_operativa)
      .map((a) => a.nombre_area)

    const aprendices = usuarios.filter((u) => u.rol === RolUsuario.APRENDIZ)
    const reportes = []
    for (const ap of aprendices) {
      reportes.push(
        await construirReporteMetricasAprendiz(ap, {
          incluirDiarios: incluirDiarios ? true : undefined,
        }),
      )
    }
    reportes.sort(
      (a, b) =>
        b.puntaje_actual - a.puntaje_actual ||
        b.mejor_racha_aciertos - a.mejor_racha_aciertos,
    )

    const aprobados = reportes.filter((r) => r.aprobado_para_ingreso).length
    const porcentajeAvance =
      reportes.length > 0
        ? Number(
            (
              reportes.reduce(
                (acum, r) =>
                  acum +
                  Math.min(100, (r.puntaje_actual / Math.max(1, r.puntaje_meta)) * 100),
                0,
              ) / reportes.length
            ).toFixed(1),
          )
        : 0.0

    const tiemposActivos = reportes
      .filter((r) => r.total_preguntas_respondidas > 0)
      .map((r) => r.promedio_tiempo_segundos)

    const promedioTiempoGlobal =
      tiemposActivos.length > 0
        ? Number(
            (
              tiemposActivos.reduce((a, b) => a + b, 0) / tiemposActivos.length
            ).toFixed(1),
          )
        : 0.0

    return res.json({
      total_usuarios: usuarios.length,
      total_supervisores: usuarios.filter((u) => u.rol === RolUsuario.SUPERVISOR)
        .length,
      total_coordinadores: usuarios.filter((u) => u.rol === RolUsuario.COORDINADOR)
        .length,
      total_formadores: usuarios.filter((u) => u.rol === RolUsuario.FORMADOR).length,
      total_aprendices: aprendices.length,
      aprendices_aprobados: aprobados,
      porcentaje_avance_general: porcentajeAvance,
      promedio_tiempo_global_segundos: promedioTiempoGlobal,
      areas_alta_demanda: areasAltaDemanda,
      alertas_formador: alertasColectivas,
      ranking_aprendices: reportes,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

export default enrutadorMetricas
