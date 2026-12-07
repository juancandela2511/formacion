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

  const resultado = {
    preguntas_por_quiz_diario: preguntas,
    evaluaciones_diarias_activas: diariasActivas,
    dias_habilitados: diasHabilitados,
    evaluacion_final_disponible: true,
    modo_quiz_diario: modoQuizDiario,
    material_diario_id: materialDiarioId,
  }
  estadoConexionBd.memoria.configuracion_formacion = { ...resultado }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO configuracion_evaluaciones
       (id, preguntas_por_quiz_diario, evaluaciones_diarias_activas, dias_habilitados_json, evaluacion_final_disponible, modo_quiz_diario, material_diario_id, fecha_actualizacion)
       VALUES (1, $1, $2, $3, TRUE, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         preguntas_por_quiz_diario = EXCLUDED.preguntas_por_quiz_diario,
         evaluaciones_diarias_activas = EXCLUDED.evaluaciones_diarias_activas,
         dias_habilitados_json = EXCLUDED.dias_habilitados_json,
         evaluacion_final_disponible = TRUE,
         modo_quiz_diario = EXCLUDED.modo_quiz_diario,
         material_diario_id = EXCLUDED.material_diario_id,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [preguntas, diariasActivas, JSON.stringify(diasHabilitados), modoQuizDiario, materialDiarioId],
    )
  }
  return resultado
}
