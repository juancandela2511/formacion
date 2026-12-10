// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluaciones/banco_preguntas_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Persiste y consulta el banco de preguntas pre-generadas por material
//   (`banco_preguntas_material`) en PostgreSQL 16 y memoria local. Permite que
//   las evaluaciones carguen en < 1 segundo reutilizando preguntas de calidad
//   analizadas previamente sobre el texto completo.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `../evaluacion.js`.
// ==============================================================================

import crypto from 'node:crypto'
import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

export function calcularHashContenidoMaterial(contenidoTexto = '') {
  return crypto
    .createHash('sha256')
    .update(String(contenidoTexto || '').trim())
    .digest('hex')
    .slice(0, 32)
}

function mapearFilaBanco(fila) {
  let opciones = []
  let contexto = {}
  try {
    opciones = Array.isArray(fila.opciones)
      ? fila.opciones
      : JSON.parse(fila.opciones_json || '[]')
  } catch {
    opciones = []
  }
  try {
    contexto =
      fila.contexto_interactivo && typeof fila.contexto_interactivo === 'object'
        ? fila.contexto_interactivo
        : JSON.parse(fila.contexto_interactivo_json || '{}')
  } catch {
    contexto = {}
  }
  return {
    id: Number(fila.id),
    material_id: Number(fila.material_id),
    hash_contenido: String(fila.hash_contenido || ''),
    tipo_interaccion: fila.tipo_interaccion || 'seleccion_multiple',
    contexto_interactivo: contexto,
    habilidad_evaluada: String(fila.habilidad_evaluada || ''),
    enunciado_pregunta: String(fila.enunciado_pregunta || ''),
    opciones,
    indice_correcto: Number(fila.indice_correcto || 0),
    explicacion_refuerzo: String(fila.explicacion_refuerzo || ''),
    motor_generacion: String(fila.motor_generacion || ''),
  }
}

export async function listarBancoPreguntasPorMaterial(materialId, hashContenido = '') {
  const matId = Number(materialId)
  if (!matId) return []

  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = hashContenido
        ? await ejecutarConsulta(
            `SELECT * FROM banco_preguntas_material
             WHERE material_id = $1 AND hash_contenido = $2
             ORDER BY id ASC`,
            [matId, String(hashContenido)],
          )
        : await ejecutarConsulta(
            `SELECT * FROM banco_preguntas_material
             WHERE material_id = $1
             ORDER BY id ASC`,
            [matId],
          )
      return res.rows.map(mapearFilaBanco)
    } catch {
      return []
    }
  }

  const lista = estadoConexionBd.memoria.banco_preguntas_material || []
  return lista
    .filter(
      (p) =>
        Number(p.material_id) === matId &&
        (!hashContenido || p.hash_contenido === String(hashContenido)),
    )
    .map(mapearFilaBanco)
}

export async function guardarPreguntasEnBanco(materialId, hashContenido, preguntas = []) {
  const matId = Number(materialId)
  if (!matId || !Array.isArray(preguntas) || preguntas.length === 0) return []

  const existentes = await listarBancoPreguntasPorMaterial(matId, hashContenido)
  const enunciadosExistentes = new Set(
    existentes.map((e) => e.enunciado_pregunta.trim().toLowerCase()),
  )
  const nuevas = preguntas.filter((p) => {
    const clave = String(p.enunciado_pregunta || '').trim().toLowerCase()
    if (!clave || enunciadosExistentes.has(clave)) return false
    enunciadosExistentes.add(clave)
    return true
  })

  if (nuevas.length === 0) return []

  if (estadoConexionBd.usandoPostgres) {
    const guardadas = []
    for (const p of nuevas) {
      try {
        const res = await ejecutarConsulta(
          `INSERT INTO banco_preguntas_material
           (material_id, hash_contenido, tipo_interaccion, contexto_interactivo_json, habilidad_evaluada, enunciado_pregunta, opciones_json, indice_correcto, explicacion_refuerzo, motor_generacion)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
          [
            matId,
            String(hashContenido || ''),
            String(p.tipo_interaccion || 'seleccion_multiple'),
            JSON.stringify(p.contexto_interactivo || {}),
            String(p.habilidad_evaluada || 'Competencia Operativa').slice(0, 155),
            String(p.enunciado_pregunta || ''),
            JSON.stringify(p.opciones || []),
            Number(p.indice_correcto || 0),
            String(p.explicacion_refuerzo || ''),
            String(p.motor_generacion || 'IA').slice(0, 115),
          ],
        )
        guardadas.push(mapearFilaBanco(res.rows[0]))
      } catch {
        // Ignorar errores puntuales de inserción sin romper el flujo.
      }
    }
    return guardadas
  }

  if (!Array.isArray(estadoConexionBd.memoria.banco_preguntas_material)) {
    estadoConexionBd.memoria.banco_preguntas_material = []
  }
  const guardadas = nuevas.map((p) => {
    const fila = {
      id: siguienteIdMemoria(estadoConexionBd.memoria.banco_preguntas_material),
      material_id: matId,
      hash_contenido: String(hashContenido || ''),
      tipo_interaccion: String(p.tipo_interaccion || 'seleccion_multiple'),
      contexto_interactivo_json: JSON.stringify(p.contexto_interactivo || {}),
      habilidad_evaluada: String(p.habilidad_evaluada || 'Competencia Operativa'),
      enunciado_pregunta: String(p.enunciado_pregunta || ''),
      opciones_json: JSON.stringify(p.opciones || []),
      indice_correcto: Number(p.indice_correcto || 0),
      explicacion_refuerzo: String(p.explicacion_refuerzo || ''),
      motor_generacion: String(p.motor_generacion || 'IA'),
      fecha_creacion: new Date().toISOString(),
    }
    estadoConexionBd.memoria.banco_preguntas_material.push(fila)
    return mapearFilaBanco(fila)
  })
  return guardadas
}

export async function limpiarBancoPreguntasMaterial(materialId) {
  const matId = Number(materialId)
  if (!matId) return
  if (estadoConexionBd.usandoPostgres) {
    try {
      await ejecutarConsulta('DELETE FROM banco_preguntas_material WHERE material_id = $1', [
        matId,
      ])
    } catch {
      // Ignorar si no existe
    }
  }
  if (Array.isArray(estadoConexionBd.memoria.banco_preguntas_material)) {
    estadoConexionBd.memoria.banco_preguntas_material =
      estadoConexionBd.memoria.banco_preguntas_material.filter(
        (p) => Number(p.material_id) !== matId,
      )
  }
}
