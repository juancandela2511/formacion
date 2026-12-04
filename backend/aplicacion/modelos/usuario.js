// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Repositorio CRUD de usuarios corporativos (PostgreSQL 16 + respaldo en
//   memoria local): creación con cifrado scrypt, búsqueda por identificador/ID,
//   actualización de rol/permisos/áreas asignadas y eliminación limpia en cascada.
//
// ¿Con qué otros archivos se conecta?
//   - Importa esquema desde: `./usuarios/esquema_usuario.js`.
//   - Importa utilidades de hash e ID desde: `./usuarios/criptografia_clave.js`.
//   - Es consumido por: `rutas_autenticacion.js`, `rutas_metricas.js` y `semilla_inicial.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import { hashearClaveAcceso, siguienteIdMemoria } from './usuarios/criptografia_clave.js'
import {
  PERMISOS_POR_DEFECTO,
  RolUsuario,
  SQL_CREAR_TABLA_USUARIOS,
  normalizarUsuario,
} from './usuarios/esquema_usuario.js'

export { PERMISOS_POR_DEFECTO, RolUsuario, SQL_CREAR_TABLA_USUARIOS }

// [BLOQUE 2 - CONSULTAS DE LECTURA Y ALTA DE USUARIOS]:
export async function buscarUsuarioPorIdentificador(identificador) {
  const limpio = String(identificador || '').trim().toLowerCase()
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM usuarios WHERE LOWER(identificador_acceso) = $1 LIMIT 1',
      [limpio],
    )
    return normalizarUsuario(res.rows[0] || null)
  }
  const encontrado =
    estadoConexionBd.memoria.usuarios.find(
      (u) => String(u.identificador_acceso).toLowerCase() === limpio,
    ) || null
  return normalizarUsuario(encontrado)
}

export async function buscarUsuarioPorId(id) {
  const idNum = Number(id)
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM usuarios WHERE id = $1 LIMIT 1', [
      idNum,
    ])
    return normalizarUsuario(res.rows[0] || null)
  }
  const encontrado =
    estadoConexionBd.memoria.usuarios.find((u) => Number(u.id) === idNum) || null
  return normalizarUsuario(encontrado)
}

export async function listarTodosLosUsuarios() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM usuarios ORDER BY id ASC')
    return res.rows.map(normalizarUsuario)
  }
  return estadoConexionBd.memoria.usuarios.map(normalizarUsuario)
}

export async function insertarNuevoUsuario({
  identificador_acceso,
  nombre_completo,
  clave_acceso,
  rol,
  permisos,
  areas_asignadas,
  tomar_en_cuenta_quiz_diario,
}) {
  const listaPermisos =
    Array.isArray(permisos) && permisos.length > 0
      ? permisos
      : PERMISOS_POR_DEFECTO[rol] || []
  const permisosJson = JSON.stringify(listaPermisos)
  const areasJson = JSON.stringify(Array.isArray(areas_asignadas) ? areas_asignadas : [])
  const claveCifrada = hashearClaveAcceso(clave_acceso)
  const tomarQuizDiario =
    tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(tomar_en_cuenta_quiz_diario)
      : rol === RolUsuario.APRENDIZ

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO usuarios (identificador_acceso, nombre_completo, clave_acceso, rol, activo, permisos_json, areas_asignadas_json, area_sugerida_formador, tomar_en_cuenta_quiz_diario)
       VALUES ($1, $2, $3, $4, TRUE, $5, $6, '', $7)
       RETURNING *`,
      [
        identificador_acceso,
        nombre_completo,
        claveCifrada,
        rol,
        permisosJson,
        areasJson,
        tomarQuizDiario,
      ],
    )
    return normalizarUsuario(res.rows[0])
  }

  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.usuarios),
    identificador_acceso,
    nombre_completo,
    clave_acceso: claveCifrada,
    rol,
    activo: true,
    permisos_json: permisosJson,
    areas_asignadas_json: areasJson,
    area_sugerida_formador: '',
    tomar_en_cuenta_quiz_diario: tomarQuizDiario,
    fecha_registro: new Date().toISOString(),
  }
  estadoConexionBd.memoria.usuarios.push(nuevo)
  return normalizarUsuario(nuevo)
}

// [BLOQUE 3 - ACTUALIZACIÓN DE PERMISOS, PERFIL Y ELIMINACIÓN EN CASCADA]:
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

// [BLOQUE 4 - EXPORTACIÓN POR DEFECTO]:
export default {
  RolUsuario,
  PERMISOS_POR_DEFECTO,
  SQL_CREAR_TABLA_USUARIOS,
  buscarUsuarioPorIdentificador,
  buscarUsuarioPorId,
  listarTodosLosUsuarios,
  insertarNuevoUsuario,
  actualizarPermisosYRolUsuario,
  actualizarDatosCompletosUsuario,
  eliminarUsuarioPorId,
}
