// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuarios/mutaciones_usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa las operaciones de actualización de rol/permisos, edición
//   integral de perfil y eliminación en cascada de usuarios en PostgreSQL 16
//   y memoria local.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `hashearClaveAcceso` de: `./criptografia_clave.js`.
//   - Importa `normalizarUsuario` de: `./esquema_usuario.js`.
//   - Importa consultas de lectura desde: `./consultas_usuario.js`.
//   - Re-exportado por: `../usuario.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { buscarUsuarioPorId, buscarUsuarioPorIdentificador } from './consultas_usuario.js'
import { hashearClaveAcceso } from './criptografia_clave.js'
import { normalizarUsuario } from './esquema_usuario.js'

/**
 * Actualiza rol, estado activo, permisos, áreas asignadas y preferencia de quiz diario.
 * @param {number|string} usuarioId - ID del usuario a modificar.
 * @param {object} cambios - Campos de rol y permisos a actualizar.
 * @returns {Promise<object|null>} Usuario actualizado o `null` si no existe.
 */
export async function actualizarPermisosYRolUsuario(
  usuarioId,
  { rol, activo, permisos, areas_asignadas, area_sugerida_formador, tomar_en_cuenta_quiz_diario },
) {
  const idNum = Number(usuarioId)
  const existente = await buscarUsuarioPorId(idNum)
  if (!existente) return null

  const nuevoRol = rol || existente.rol
  const nuevoActivo = activo !== undefined ? Boolean(activo) : existente.activo
  const permisosJson = JSON.stringify(
    Array.isArray(permisos) ? permisos : existente.permisos,
  )
  const areasJson = JSON.stringify(
    Array.isArray(areas_asignadas) ? areas_asignadas : existente.areas_asignadas || [],
  )
  const nuevaAreaSugerida =
    area_sugerida_formador !== undefined
      ? String(area_sugerida_formador)
      : existente.area_sugerida_formador || ''
  const nuevoTomarQuizDiario =
    tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(tomar_en_cuenta_quiz_diario)
      : Boolean(existente.tomar_en_cuenta_quiz_diario)

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE usuarios
       SET rol = $1, activo = $2, permisos_json = $3, areas_asignadas_json = $4, area_sugerida_formador = $5, tomar_en_cuenta_quiz_diario = $6
       WHERE id = $7 RETURNING *`,
      [
        nuevoRol,
        nuevoActivo,
        permisosJson,
        areasJson,
        nuevaAreaSugerida,
        nuevoTomarQuizDiario,
        idNum,
      ],
    )
    return normalizarUsuario(res.rows[0])
  }

  const u = estadoConexionBd.memoria.usuarios.find((item) => Number(item.id) === idNum)
  if (!u) return null
  Object.assign(u, {
    rol: nuevoRol,
    activo: nuevoActivo,
    permisos_json: permisosJson,
    areas_asignadas_json: areasJson,
    area_sugerida_formador: nuevaAreaSugerida,
    tomar_en_cuenta_quiz_diario: nuevoTomarQuizDiario,
  })
  return normalizarUsuario(u)
}

/**
 * Actualiza todos los datos del perfil de un usuario validando unicidad del identificador.
 * @param {number|string} usuarioId - ID del usuario a editar.
 * @param {object} [datos={}] - Nuevos valores de identidad, clave y permisos.
 * @returns {Promise<object|null>} Usuario actualizado o `null` si no existe.
 */
export async function actualizarDatosCompletosUsuario(usuarioId, datos = {}) {
  const idNum = Number(usuarioId)
  const existente = await buscarUsuarioPorId(idNum)
  if (!existente) return null

  const nuevoIdentificador =
    datos.identificador_acceso !== undefined &&
    String(datos.identificador_acceso).trim().length >= 2
      ? String(datos.identificador_acceso).trim()
      : existente.identificador_acceso
  const nuevoNombre =
    datos.nombre_completo !== undefined && String(datos.nombre_completo).trim().length >= 2
      ? String(datos.nombre_completo).trim()
      : existente.nombre_completo

  const claveIngresada = String(datos.clave_acceso || '').trim()
  const nuevaClave =
    claveIngresada && claveIngresada !== '••••••••'
      ? hashearClaveAcceso(claveIngresada)
      : existente.clave_acceso

  if (
    nuevoIdentificador.toLowerCase() !==
    String(existente.identificador_acceso).toLowerCase()
  ) {
    const otro = await buscarUsuarioPorIdentificador(nuevoIdentificador)
    if (otro && Number(otro.id) !== idNum) {
      throw new Error(
        `El usuario o cédula '${nuevoIdentificador}' ya pertenece a otra cuenta.`,
      )
    }
  }

  const nuevoRol = datos.rol || existente.rol
  const nuevoActivo =
    datos.activo !== undefined ? Boolean(datos.activo) : existente.activo
  const permisosJson = JSON.stringify(
    Array.isArray(datos.permisos) ? datos.permisos : existente.permisos,
  )
  const areasJson = JSON.stringify(
    Array.isArray(datos.areas_asignadas)
      ? datos.areas_asignadas
      : existente.areas_asignadas || [],
  )
  const nuevaAreaSugerida =
    datos.area_sugerida_formador !== undefined
      ? String(datos.area_sugerida_formador)
      : existente.area_sugerida_formador || ''
  const nuevoTomarQuizDiario =
    datos.tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(datos.tomar_en_cuenta_quiz_diario)
      : Boolean(existente.tomar_en_cuenta_quiz_diario)

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE usuarios
       SET identificador_acceso = $1, nombre_completo = $2, clave_acceso = $3,
           rol = $4, activo = $5, permisos_json = $6, areas_asignadas_json = $7,
           area_sugerida_formador = $8, tomar_en_cuenta_quiz_diario = $9
       WHERE id = $10 RETURNING *`,
      [
        nuevoIdentificador,
        nuevoNombre,
        nuevaClave,
        nuevoRol,
        nuevoActivo,
        permisosJson,
        areasJson,
        nuevaAreaSugerida,
        nuevoTomarQuizDiario,
        idNum,
      ],
    )
    return normalizarUsuario(res.rows[0])
  }

  const u = estadoConexionBd.memoria.usuarios.find((item) => Number(item.id) === idNum)
  if (!u) return null
  Object.assign(u, {
    identificador_acceso: nuevoIdentificador,
    nombre_completo: nuevoNombre,
    clave_acceso: nuevaClave,
    rol: nuevoRol,
    activo: nuevoActivo,
    permisos_json: permisosJson,
    areas_asignadas_json: areasJson,
    area_sugerida_formador: nuevaAreaSugerida,
    tomar_en_cuenta_quiz_diario: nuevoTomarQuizDiario,
  })
  return normalizarUsuario(u)
}

/**
 * Elimina un usuario y limpia en cascada sus confirmaciones, observaciones y evaluaciones.
 * @param {number|string} usuarioId - ID del usuario a eliminar.
 * @returns {Promise<boolean>} `true` si el usuario fue eliminado.
 */
export async function eliminarUsuarioPorId(usuarioId) {
  const idNum = Number(usuarioId)
  if (!idNum) return false

  if (estadoConexionBd.usandoPostgres) {
    const limpiezas = [
      'DELETE FROM confirmaciones_lectura_publicacion WHERE usuario_id = $1',
      'DELETE FROM observaciones_formador WHERE aprendiz_id = $1',
      'DELETE FROM preguntas_respondidas WHERE aprendiz_id = $1 OR sesion_id IN (SELECT id FROM sesiones_quiz WHERE aprendiz_id = $1)',
      'DELETE FROM sesiones_quiz WHERE aprendiz_id = $1',
    ]
    for (const sql of limpiezas) {
      try {
        await ejecutarConsulta(sql, [idNum])
      } catch {
        // Ignorar si alguna tabla aún no fue inicializada
      }
    }
    const res = await ejecutarConsulta('DELETE FROM usuarios WHERE id = $1 RETURNING id', [
      idNum,
    ])
    return res.rowCount > 0
  }

  const lista = estadoConexionBd.memoria.usuarios || []
  const idx = lista.findIndex((item) => Number(item.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)

  const mem = estadoConexionBd.memoria
  for (const [tabla, campo] of [
    ['confirmaciones_lectura_publicacion', 'usuario_id'],
    ['observaciones_formador', 'aprendiz_id'],
    ['preguntas_respondidas', 'aprendiz_id'],
    ['sesiones_quiz', 'aprendiz_id'],
  ]) {
    if (Array.isArray(mem[tabla])) {
      mem[tabla] = mem[tabla].filter((item) => Number(item[campo]) !== idNum)
    }
  }
  return true
}
