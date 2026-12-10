// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/temas_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona los temas personalizados creados por el Formador (`temas_conocimiento`)
//   en PostgreSQL 16 y memoria local para organizar la Base de Conocimiento IA
//   por temas en lugar de días o áreas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `../area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

export async function listarTemasConocimiento() {
  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = await ejecutarConsulta(
        'SELECT * FROM temas_conocimiento ORDER BY nombre ASC',
      )
      return res.rows.map((r) => ({
        id: Number(r.id),
        nombre: String(r.nombre || '').trim(),
        descripcion: String(r.descripcion || '').trim(),
        fecha_creacion: r.fecha_creacion,
      }))
    } catch {
      return []
    }
  }
  const lista = estadoConexionBd.memoria.temas_conocimiento || []
  return [...lista].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)))
}

export async function crearTemaConocimiento({ nombre = '', descripcion = '' }) {
  const nombreLimpio = String(nombre || '').replace(/\s+/g, ' ').trim().slice(0, 140)
  const descLimpia = String(descripcion || '').trim().slice(0, 250)
  if (nombreLimpio.length < 2) {
    throw new Error('Escribe un nombre de tema de al menos 2 caracteres.')
  }

  if (estadoConexionBd.usandoPostgres) {
    const existente = await ejecutarConsulta(
      'SELECT * FROM temas_conocimiento WHERE LOWER(nombre) = LOWER($1) LIMIT 1',
      [nombreLimpio],
    )
    if (existente.rows[0]) {
      return {
        id: Number(existente.rows[0].id),
        nombre: existente.rows[0].nombre,
        descripcion: existente.rows[0].descripcion || '',
        fecha_creacion: existente.rows[0].fecha_creacion,
      }
    }
    const res = await ejecutarConsulta(
      `INSERT INTO temas_conocimiento (nombre, descripcion)
       VALUES ($1, $2) RETURNING *`,
      [nombreLimpio, descLimpia],
    )
    return {
      id: Number(res.rows[0].id),
      nombre: res.rows[0].nombre,
      descripcion: res.rows[0].descripcion || '',
      fecha_creacion: res.rows[0].fecha_creacion,
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.temas_conocimiento)) {
    estadoConexionBd.memoria.temas_conocimiento = []
  }
  const yaExiste = estadoConexionBd.memoria.temas_conocimiento.find(
    (t) => String(t.nombre).toLowerCase() === nombreLimpio.toLowerCase(),
  )
  if (yaExiste) return yaExiste

  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.temas_conocimiento),
    nombre: nombreLimpio,
    descripcion: descLimpia,
    fecha_creacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.temas_conocimiento.push(nuevo)
  return nuevo
}

export async function eliminarTemaConocimientoPorId(id) {
  const idNum = Number(id)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM temas_conocimiento WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rows.length > 0
  }
  const lista = estadoConexionBd.memoria.temas_conocimiento || []
  const idx = lista.findIndex((t) => Number(t.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}
