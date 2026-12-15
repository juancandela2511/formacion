// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_progreso.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Enrutador `/api/progreso` para seguimiento real de avance por lección/módulo
//   del aprendiz y emisión del certificado corporativo descargable.
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos desde: `../modelos/progreso_aprendiz.js`,
//     `../modelos/evaluacion.js`, `../modelos/area_material.js` y `../modelos/usuario.js`.
//   - Importa `generarCertificadoHtml` desde: `../servicios/generador_certificado.js`.
//   - Montado en: `../principal.js`.
// ==============================================================================

import { Router } from 'express'
import {
  listarAreasConMateriales,
  obtenerConfiguracionEvaluaciones,
} from '../modelos/area_material.js'
import {
  listarRespuestasDeAprendiz,
  listarTodasLasSesionesQuiz,
} from '../modelos/evaluacion.js'
import { listarProgresoPorUsuario, registrarProgresoModulo } from '../modelos/progreso_aprendiz.js'
import { buscarUsuarioPorId } from '../modelos/usuario.js'
import { generarCertificadoHtml } from '../servicios/generador_certificado.js'

export const enrutadorProgreso = Router()

/** Calcula el resumen consolidado de avance y elegibilidad de constancia (netamente por Prueba Final). */
async function calcularResumenProgreso(usuarioId) {
  const uid = Number(usuarioId)
  const [completados, todasSesiones, areas, respuestasUsuario, cfgEval] =
    await Promise.all([
      listarProgresoPorUsuario(uid),
      listarTodasLasSesionesQuiz().catch(() => []),
      listarAreasConMateriales({ incluirBase64: false }).catch(() => []),
      listarRespuestasDeAprendiz(uid).catch(() => []),
      obtenerConfiguracionEvaluaciones().catch(() => ({ puntaje_minimo_aprobacion_final: 85 })),
    ])
  const totalMateriales = areas.reduce(
    (acc, a) => acc + (Array.isArray(a.materiales) ? a.materiales.length : 0),
    0,
  )
  const totalRecursosDisponibles = Math.max(1, totalMateriales)
  const sesionesUsuario = todasSesiones.filter((s) => Number(s.aprendiz_id || s.usuario_id) === uid)
  const sesionesFinalizadas = sesionesUsuario.filter((s) => Boolean(s.completado) || s.estado === 'finalizada')

  // Calcular mejor puntaje sobre 100 en Evaluaciones Finales (100 / N puntos por pregunta)
  const respuestasFinal = respuestasUsuario.filter((r) => Boolean(r.es_evaluacion_final))
  const porSesionFinal = new Map()
  for (const r of respuestasFinal) {
    const sid = Number(r.sesion_id)
    if (!porSesionFinal.has(sid)) porSesionFinal.set(sid, { aciertos: 0, total: 0 })
    const item = porSesionFinal.get(sid)
    item.total += 1
    if (r.es_correcta) item.aciertos += 1
  }
  let mejorPuntajeFinal = 0
  for (const s of porSesionFinal.values()) {
    if (s.total > 0) {
      const pts = Number(((s.aciertos / s.total) * 100).toFixed(1))
      if (pts > mejorPuntajeFinal) mejorPuntajeFinal = pts
    }
  }

  const puntajeMinimoFinal = Math.min(
    100,
    Math.max(1, Number(cfgEval?.puntaje_minimo_aprobacion_final || 85)),
  )
  const porcentajeAvance = Math.min(100, Math.round((completados.length / totalRecursosDisponibles) * 100))
  // Aprobación y constancia basadas NETAMENTE en aprobar la Prueba Final con el puntaje elegido sobre 100
  const elegibleCertificado = porSesionFinal.size > 0 && mejorPuntajeFinal >= puntajeMinimoFinal

  return {
    usuario_id: uid,
    total_completados: completados.length,
    total_recursos: totalRecursosDisponibles,
    porcentaje_avance: porcentajeAvance,
    sesiones_evaluacion: sesionesFinalizadas.length,
    promedio_evaluaciones: Math.round(mejorPuntajeFinal),
    mejor_puntaje_final: mejorPuntajeFinal,
    puntaje_minimo_aprobacion_final: puntajeMinimoFinal,
    elegible_certificado: elegibleCertificado,
    items: completados,
  }
}

enrutadorProgreso.post('/completar', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const registro = await registrarProgresoModulo(cuerpo)
    const resumen = await calcularResumenProgreso(registro.usuario_id)
    return res.status(201).json({ registrado: true, registro, resumen })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorProgreso.get('/usuario/:usuarioId', async (req, res) => {
  try {
    return res.json(await calcularResumenProgreso(req.params.usuarioId))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorProgreso.get('/certificado/:usuarioId', async (req, res) => {
  try {
    const usuario = await buscarUsuarioPorId(Number(req.params.usuarioId))
    if (!usuario) return res.status(404).send('Usuario no encontrado.')
    const [resumen, respuestas, cfgEval] = await Promise.all([
      calcularResumenProgreso(usuario.id),
      listarRespuestasDeAprendiz(usuario.id).catch(() => []),
      obtenerConfiguracionEvaluaciones().catch(() => ({})),
    ])
    if (!resumen.elegible_certificado) {
      return res.status(403).send('El usuario aún no cumple el puntaje mínimo en la Evaluación Final.')
    }
    const temasSet = new Set()
    for (const r of respuestas) {
      const t = String(r.habilidad_evaluada || '').trim()
      if (t) temasSet.add(t)
    }
    for (const it of resumen.items || []) {
      const t = String(it.titulo || it.recurso_id || '').trim()
      if (t && !/^\d+$/.test(t)) temasSet.add(t)
    }
    const html = generarCertificadoHtml({
      usuario,
      resumen,
      temasCursados: Array.from(temasSet),
      firmaFormadorBase64: cfgEval.firma_formador_base64 || '',
      nombreFormadorFirma: cfgEval.nombre_formador_firma || 'Formador de Capacitación',
    })
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    return res.send(html)
  } catch (error) {
    return res.status(500).send(error.message)
  }
})

export default enrutadorProgreso
