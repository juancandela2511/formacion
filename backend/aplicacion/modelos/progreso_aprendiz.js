// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/progreso_aprendiz.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia del progreso real de aprendizaje por usuario
//   (documentos leídos, videos vistos, bloques y niveles de juegos completados)
//   en PostgreSQL 16 con respaldo automático en memoria local.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `poolBd` y `estadoConexionBd` desde: `../configuracion/base_datos.js`.
//   - Consumido por: `../rutas/rutas_progreso.js`.
// ==============================================================================

import { estadoConexionBd, poolBd } from '../configuracion/base_datos.js'

let tablaInicializada = false

/** Asegura que exista la tabla `progreso_modulos_aprendiz` en PostgreSQL. */
export async function asegurarTablaProgreso() {
  if (!estadoConexionBd.usandoPostgres || tablaInicializada) return
  await poolBd.query(`
    CREATE TABLE IF NOT EXISTS progreso_modulos_aprendiz (
      id SERIAL PRIMARY KEY,
      usuario_id INTEGER NOT NULL,
      recurso_tipo VARCHAR(40) NOT NULL,
      recurso_id VARCHAR(120) NOT NULL,
      titulo VARCHAR(220) DEFAULT '',
      dia_organigrama INTEGER DEFAULT 1,
      puntaje_obtenido INTEGER DEFAULT 0,
      fecha_completado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (usuario_id, recurso_tipo, recurso_id)
    )
  `)
  tablaInicializada = true
}

function obtenerListaMemoria() {
  if (!Array.isArray(estadoConexionBd.memoria.progreso_modulos)) {
    estadoConexionBd.memoria.progreso_modulos = []
  }
  return estadoConexionBd.memoria.progreso_modulos
}

/** Registra o actualiza un recurso/lección completado por el aprendiz. */
export async function registrarProgresoModulo({
  usuario_id,
  recurso_tipo,
  recurso_id,
  titulo = '',
  dia_organigrama = 1,
  puntaje_obtenido = 0,
}) {
  const uid = Number(usuario_id)
  const tipo = String(recurso_tipo || 'modulo').trim().toLowerCase()
  const rid = String(recurso_id || '').trim()
  if (!uid || !rid) throw new Error('Faltan usuario_id y recurso_id para registrar progreso.')

  if (estadoConexionBd.usandoPostgres) {
    await asegurarTablaProgreso()
    const res = await poolBd.query(
      `INSERT INTO progreso_modulos_aprendiz
        (usuario_id, recurso_tipo, recurso_id, titulo, dia_organigrama, puntaje_obtenido, fecha_completado)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
       ON CONFLICT (usuario_id, recurso_tipo, recurso_id)
       DO UPDATE SET puntaje_obtenido = GREATEST(progreso_modulos_aprendiz.puntaje_obtenido, EXCLUDED.puntaje_obtenido),
                     titulo = COALESCE(NULLIF(EXCLUDED.titulo, ''), progreso_modulos_aprendiz.titulo),
                     fecha_completado = CURRENT_TIMESTAMP
       RETURNING *`,
      [uid, tipo, rid, String(titulo || '').slice(0, 220), Number(dia_organigrama || 1), Number(puntaje_obtenido || 0)],
    )
    return res.rows[0]
  }

  const lista = obtenerListaMemoria()
  const existente = lista.find((x) => x.usuario_id === uid && x.recurso_tipo === tipo && x.recurso_id === rid)
  if (existente) {
    existente.puntaje_obtenido = Math.max(existente.puntaje_obtenido, Number(puntaje_obtenido || 0))
    existente.fecha_completado = new Date().toISOString()
    return existente
  }
  const nuevo = {
    id: lista.length + 1,
    usuario_id: uid,
    recurso_tipo: tipo,
    recurso_id: rid,
    titulo: String(titulo || '').slice(0, 220),
    dia_organigrama: Number(dia_organigrama || 1),
    puntaje_obtenido: Number(puntaje_obtenido || 0),
    fecha_completado: new Date().toISOString(),
  }
  lista.push(nuevo)
  return nuevo
}

/** Lista todos los módulos/recursos completados por un usuario específico. */
export async function listarProgresoPorUsuario(usuarioId) {
  const uid = Number(usuarioId)
  if (!uid) return []
  if (estadoConexionBd.usandoPostgres) {
    await asegurarTablaProgreso()
    const res = await poolBd.query(
      'SELECT * FROM progreso_modulos_aprendiz WHERE usuario_id = $1 ORDER BY fecha_completado DESC',
      [uid],
    )
    return res.rows
  }
  return obtenerListaMemoria()
    .filter((x) => Number(x.usuario_id) === uid)
    .sort((a, b) => new Date(b.fecha_completado).getTime() - new Date(a.fecha_completado).getTime())
}

export default {
  asegurarTablaProgreso,
  registrarProgresoModulo,
  listarProgresoPorUsuario,
}
