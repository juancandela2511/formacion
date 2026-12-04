// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_metricas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Expone los endpoints analíticos para Velador (Supervisor), Formador y
//   Practicante/Colaborador sin cuellos de botella N+1 en PostgreSQL.
//
// ¿Con qué otros archivos se conecta?
//   - Importa motores desde: `servicios/motor_metricas.js` y `motor_analitica.js`.
//   - Importa repositorios desde: `modelos/area_material.js`, `evaluacion.js` y `usuario.js`.
// ==============================================================================

import { Router } from 'express'
import {
  listarAreasConMateriales,
  listarTodasLasObservaciones,
} from '../modelos/area_material.js'
import { listarTodasLasRespuestasRespondidas } from '../modelos/evaluacion.js'
import {
  RolUsuario,
  buscarUsuarioPorId,
  listarTodosLosUsuarios,
} from '../modelos/usuario.js'
import { construirAnaliticaSeniorCompleta } from '../servicios/motor_analitica.js'
import {
  analizarAlertasGlobalesFormador,
  construirReporteMetricasAprendiz,
} from '../servicios/motor_metricas.js'

export const enrutadorMetricas = Router()

// [BLOQUE 1 - HELPER DE CONSTRUCCIÓN DE REPORTES EN LOTE (SIN N+1)]:
async function construirReportesAprendicesEnLote(usuarios, areasPreCargadas, incluirDiarios) {
  const [todasRespuestas, todasObservaciones] = await Promise.all([
    listarTodasLasRespuestasRespondidas(),
    listarTodasLasObservaciones(),
  ])
  const aprendices = usuarios.filter(
    (u) => u.rol === RolUsuario.APRENDIZ || u.rol === RolUsuario.COLABORADOR,
  )
  const reportes = await Promise.all(
    aprendices.map((aprendiz) =>
      construirReporteMetricasAprendiz(aprendiz, {
        incluirDiarios: incluirDiarios ? true : undefined,
        areasPreCargadas,
        respuestasPreCargadas: todasRespuestas.filter(
          (r) => Number(r.aprendiz_id) === Number(aprendiz.id),
        ),
        observacionesPreCargadas: todasObservaciones.filter(
          (o) => Number(o.aprendiz_id) === Number(aprendiz.id),
        ),
      }),
    ),
  )
  reportes.sort(
    (a, b) =>
      b.puntaje_actual - a.puntaje_actual ||
      b.mejor_racha_aciertos - a.mejor_racha_aciertos,
  )
  return { aprendices, reportes, todasRespuestas }
}

// [BLOQUE 2 - ENDPOINTS HTTP DE MÉTRICAS Y ANALÍTICA SENIOR]:
enrutadorMetricas.get('/analitica-senior', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    return res.json(await construirAnaliticaSeniorCompleta({ incluirDiarios }))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/aprendiz/:aprendiz_id', async (req, res) => {
  try {
    const aprendiz = await buscarUsuarioPorId(req.params.aprendiz_id)
    if (!aprendiz) {
      return res.status(404).json({ detail: 'No se encontró el practicante solicitado.' })
    }
    const incluirDiarios =
      req.query.incluir_diarios !== undefined
        ? req.query.incluir_diarios !== 'false'
        : undefined
    return res.json(await construirReporteMetricasAprendiz(aprendiz, { incluirDiarios }))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/aprendices', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const [usuarios, areas] = await Promise.all([
      listarTodosLosUsuarios(),
      listarAreasConMateriales(),
    ])
    const { reportes } = await construirReportesAprendicesEnLote(
      usuarios,
      areas,
      incluirDiarios,
    )
    return res.json(reportes)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/alertas-formador', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    return res.json(await analizarAlertasGlobalesFormador({ incluirDiarios }))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorMetricas.get('/resumen-supervisor', async (req, res) => {
  try {
    const incluirDiarios = req.query.incluir_diarios !== 'false'
    const [usuarios, areas] = await Promise.all([
      listarTodosLosUsuarios(),
      listarAreasConMateriales(),
    ])
    const { aprendices, reportes, todasRespuestas } =
      await construirReportesAprendicesEnLote(usuarios, areas, incluirDiarios)

    const alertasColectivas = await analizarAlertasGlobalesFormador({
      incluirDiarios,
      areasPreCargadas: areas,
      respuestasPreCargadas: todasRespuestas,
      usuariosPreCargados: usuarios,
    })

    const aprobados = reportes.filter((r) => r.aprobado_para_ingreso).length
    const porcentajeAvance =
      reportes.length > 0
        ? Number(
            (
              reportes.reduce(
                (acum, r) =>
                  acum + Math.min(100, (r.puntaje_actual / Math.max(1, r.puntaje_meta)) * 100),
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
            (tiemposActivos.reduce((a, b) => a + b, 0) / tiemposActivos.length).toFixed(1),
          )
        : 0.0

    return res.json({
      total_usuarios: usuarios.length,
      total_supervisores: usuarios.filter((u) => u.rol === RolUsuario.SUPERVISOR).length,
      total_coordinadores: usuarios.filter((u) => u.rol === RolUsuario.COORDINADOR).length,
      total_formadores: usuarios.filter((u) => u.rol === RolUsuario.FORMADOR).length,
      total_aprendices: aprendices.length,
      aprendices_aprobados: aprobados,
      porcentaje_avance_general: porcentajeAvance,
      promedio_tiempo_global_segundos: promedioTiempoGlobal,
      areas_alta_demanda: areas.filter((a) => a.alta_demanda_operativa).map((a) => a.nombre_area),
      alertas_formador: alertasColectivas,
      ranking_aprendices: reportes,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

export default enrutadorMetricas
