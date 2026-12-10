// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/plan_accion_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Persiste y recupera el Plan de Formación y Evaluación editable
//   (`plan_accion_formacion`) en PostgreSQL 16 y memoria local, permitiendo
//   modificar procesos (Antes / Durante / Después), categorías, temas, subtemas,
//   duraciones, horas por día y vinculación con Temas IA.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import {
  HORAS_POR_DIA_DEFECTO,
  ITEMS_PLAN_ACCION_DEFECTO,
} from '../../configuracion/plan_accion_defecto.js'

const PROCESOS_VALIDOS = new Set(['Antes', 'Durante', 'Después'])

function normalizarItemsPlan(itemsRaw = []) {
  if (!Array.isArray(itemsRaw)) return []
  return itemsRaw
    .map((it, idx) => ({
      id: String(it?.id || `item-${Date.now()}-${idx}`),
      proceso: PROCESOS_VALIDOS.has(it?.proceso) ? it.proceso : 'Durante',
      categoria: String(it?.categoria || 'Entrenamiento').trim(),
      tema_curso: String(it?.tema_curso || '').trim(),
      subtemas: String(it?.subtemas || '').trim(),
      duracion_valor: Math.max(0, Number(it?.duracion_valor || 0)),
      duracion_unidad: it?.duracion_unidad === 'dias' ? 'dias' : 'horas',
      es_evaluacion: Boolean(it?.es_evaluacion),
      tema_ia_vinculado: String(it?.tema_ia_vinculado || '').trim(),
      material_pendiente: String(it?.material_pendiente || '').trim(),
    }))
    .filter((it) => it.tema_curso.length > 0 || it.subtemas.length > 0)
}

function calcularResumenPlan(horasPorDia, items) {
  const horasEntrenamiento = items
    .filter((i) => i.duracion_unidad === 'horas')
    .reduce((acc, i) => acc + Number(i.duracion_valor || 0), 0)
  const diasSeguimiento = items
    .filter((i) => i.duracion_unidad === 'dias')
    .reduce((acc, i) => acc + Number(i.duracion_valor || 0), 0)
  const hDia = Math.max(1, Number(horasPorDia || HORAS_POR_DIA_DEFECTO))
  const totalDiasEntrenamiento = Math.ceil(horasEntrenamiento / hDia)
  return {
    horas_por_dia: hDia,
    total_horas_entrenamiento: Number(horasEntrenamiento.toFixed(2)),
    total_dias_entrenamiento: totalDiasEntrenamiento,
    total_dias_seguimiento: Number(diasSeguimiento.toFixed(1)),
    items,
  }
}

export async function obtenerPlanAccionFormacion() {
  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = await ejecutarConsulta(
        'SELECT * FROM plan_accion_formacion WHERE id = 1 LIMIT 1',
      )
      const fila = res.rows[0]
      if (fila) {
        const parsed = JSON.parse(fila.items_json || '[]')
        const items = normalizarItemsPlan(parsed)
        if (items.length > 0) {
          return calcularResumenPlan(fila.horas_por_dia, items)
        }
      }
    } catch {
      // Usar respaldo por defecto si la tabla aún no existe
    }
  }

  const enMemoria = estadoConexionBd.memoria.plan_accion_formacion
  if (enMemoria && Array.isArray(enMemoria.items) && enMemoria.items.length > 0) {
    return calcularResumenPlan(enMemoria.horas_por_dia, enMemoria.items)
  }

  return calcularResumenPlan(HORAS_POR_DIA_DEFECTO, ITEMS_PLAN_ACCION_DEFECTO)
}

export async function guardarPlanAccionFormacion({ horas_por_dia, items } = {}) {
  const hDia = Math.max(1, Math.min(24, Number(horas_por_dia || HORAS_POR_DIA_DEFECTO)))
  const itemsLimpios = normalizarItemsPlan(items)
  if (itemsLimpios.length === 0) {
    throw new Error('El plan debe tener al menos una fila válida.')
  }

  estadoConexionBd.memoria.plan_accion_formacion = {
    horas_por_dia: hDia,
    items: itemsLimpios,
  }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO plan_accion_formacion (id, horas_por_dia, items_json, fecha_actualizacion)
       VALUES (1, $1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         horas_por_dia = EXCLUDED.horas_por_dia,
         items_json = EXCLUDED.items_json,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [hDia, JSON.stringify(itemsLimpios)],
    )
  }

  return calcularResumenPlan(hDia, itemsLimpios)
}

export async function restaurarPlanAccionDefecto() {
  return guardarPlanAccionFormacion({
    horas_por_dia: HORAS_POR_DIA_DEFECTO,
    items: ITEMS_PLAN_ACCION_DEFECTO,
  })
}
