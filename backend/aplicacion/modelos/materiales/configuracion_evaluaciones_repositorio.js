// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/configuracion_evaluaciones_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Lee y persiste la configuración global de evaluaciones diarias y finales
//   (`configuracion_evaluaciones`) en PostgreSQL 16 y memoria local de respaldo.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Re-exportado por: `./bloques_videos_repositorio.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'

/**
 * Obtiene la configuración vigente de quizzes diarios y evaluación final.
 * @returns {Promise<object>} Parámetros de configuración normalizados.
 */
export async function obtenerConfiguracionEvaluaciones() {
  const cfgMem = estadoConexionBd.memoria.configuracion_formacion || {}
  const porDefecto = {
    preguntas_por_quiz_diario: Number(cfgMem.preguntas_por_quiz_diario || 5),
    evaluaciones_diarias_activas: cfgMem.evaluaciones_diarias_activas !== false,
    dias_habilitados: Array.isArray(cfgMem.dias_habilitados)
      ? cfgMem.dias_habilitados
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    evaluacion_final_disponible: true,
    modo_quiz_diario: cfgMem.modo_quiz_diario || 'todos_temas_dia',
    material_diario_id: cfgMem.material_diario_id || null,
    firma_formador_base64: String(cfgMem.firma_formador_base64 || ''),
    nombre_formador_firma: String(cfgMem.nombre_formador_firma || 'Formador de Capacitación'),
    puntaje_minimo_aprobacion_final: Math.min(
      100,
      Math.max(1, Number(cfgMem.puntaje_minimo_aprobacion_final || 85)),
    ),
  }
  if (!estadoConexionBd.usandoPostgres) return porDefecto

  const res = await ejecutarConsulta(
    'SELECT * FROM configuracion_evaluaciones WHERE id = 1 LIMIT 1',
  )
  const fila = res.rows[0]
  if (!fila) return porDefecto
  let dias = porDefecto.dias_habilitados
  try {
    const parsed = JSON.parse(fila.dias_habilitados_json || '[]')
    if (Array.isArray(parsed)) {
      dias = parsed.map(Number).filter((d) => d >= 1 && d <= 12)
    }
  } catch {
    dias = porDefecto.dias_habilitados
  }
  return {
    preguntas_por_quiz_diario: Number(fila.preguntas_por_quiz_diario || 5),
    evaluaciones_diarias_activas: Boolean(fila.evaluaciones_diarias_activas),
    dias_habilitados: dias,
    evaluacion_final_disponible: true,
    modo_quiz_diario: fila.modo_quiz_diario || 'todos_temas_dia',
    material_diario_id: fila.material_diario_id ? Number(fila.material_diario_id) : null,
    firma_formador_base64: String(fila.firma_formador_base64 || ''),
    nombre_formador_firma: String(fila.nombre_formador_firma || 'Formador de Capacitación'),
    puntaje_minimo_aprobacion_final: Math.min(
      100,
      Math.max(1, Number(fila.puntaje_minimo_aprobacion_final || 85)),
    ),
  }
}

/**
 * Guarda o actualiza la configuración global de evaluaciones (fila única `id = 1`).
 * @param {object} [datos={}] - Campos de configuración a actualizar.
 * @returns {Promise<object>} Configuración resultante tras la persistencia.
 */
export async function guardarConfiguracionEvaluaciones(datos = {}) {
  const actual = await obtenerConfiguracionEvaluaciones()
  const preguntas =
    datos.preguntas_por_quiz_diario !== undefined
      ? Math.min(20, Math.max(3, Number(datos.preguntas_por_quiz_diario)))
      : actual.preguntas_por_quiz_diario
  const diariasActivas =
    datos.evaluaciones_diarias_activas !== undefined
      ? Boolean(datos.evaluaciones_diarias_activas)
      : actual.evaluaciones_diarias_activas
  const diasHabilitados = Array.isArray(datos.dias_habilitados)
    ? Array.from(
        new Set(
          datos.dias_habilitados
            .map(Number)
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 12),
        ),
      ).sort((a, b) => a - b)
    : actual.dias_habilitados
  const modoQuizDiario =
    datos.modo_quiz_diario === 'tema_especifico' ? 'tema_especifico' : 'todos_temas_dia'
  const materialDiarioId =
    modoQuizDiario === 'tema_especifico' && datos.material_diario_id
      ? Number(datos.material_diario_id)
      : null
  const firmaFormadorBase64 =
    datos.firma_formador_base64 !== undefined
      ? String(datos.firma_formador_base64 || '')
      : actual.firma_formador_base64
  const nombreFormadorFirma =
    datos.nombre_formador_firma !== undefined && String(datos.nombre_formador_firma).trim()
      ? String(datos.nombre_formador_firma).trim().slice(0, 140)
      : actual.nombre_formador_firma
  const puntajeMinimoFinal =
    datos.puntaje_minimo_aprobacion_final !== undefined
      ? Math.min(100, Math.max(1, Number(datos.puntaje_minimo_aprobacion_final || 85)))
      : actual.puntaje_minimo_aprobacion_final

  const resultado = {
    preguntas_por_quiz_diario: preguntas,
    evaluaciones_diarias_activas: diariasActivas,
    dias_habilitados: diasHabilitados,
    evaluacion_final_disponible: true,
    modo_quiz_diario: modoQuizDiario,
    material_diario_id: materialDiarioId,
    firma_formador_base64: firmaFormadorBase64,
    nombre_formador_firma: nombreFormadorFirma,
    puntaje_minimo_aprobacion_final: puntajeMinimoFinal,
  }
  estadoConexionBd.memoria.configuracion_formacion = { ...resultado }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO configuracion_evaluaciones
       (id, preguntas_por_quiz_diario, evaluaciones_diarias_activas, dias_habilitados_json, evaluacion_final_disponible, modo_quiz_diario, material_diario_id, firma_formador_base64, nombre_formador_firma, puntaje_minimo_aprobacion_final, fecha_actualizacion)
       VALUES (1, $1, $2, $3, TRUE, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         preguntas_por_quiz_diario = EXCLUDED.preguntas_por_quiz_diario,
         evaluaciones_diarias_activas = EXCLUDED.evaluaciones_diarias_activas,
         dias_habilitados_json = EXCLUDED.dias_habilitados_json,
         evaluacion_final_disponible = TRUE,
         modo_quiz_diario = EXCLUDED.modo_quiz_diario,
         material_diario_id = EXCLUDED.material_diario_id,
         firma_formador_base64 = EXCLUDED.firma_formador_base64,
         nombre_formador_firma = EXCLUDED.nombre_formador_firma,
         puntaje_minimo_aprobacion_final = EXCLUDED.puntaje_minimo_aprobacion_final,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [
        preguntas,
        diariasActivas,
        JSON.stringify(diasHabilitados),
        modoQuizDiario,
        materialDiarioId,
        firmaFormadorBase64,
        nombreFormadorFirma,
        puntajeMinimoFinal,
      ],
    )
  }
  return resultado
}
