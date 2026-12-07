// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuarios/consultas_usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa las operaciones de lectura y alta de usuarios corporativos en
//   PostgreSQL 16 y respaldo en memoria local con cifrado scrypt.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa utilidades criptográficas de: `./criptografia_clave.js`.
//   - Importa esquema y normalizador de: `./esquema_usuario.js`.
//   - Re-exportado por: `../usuario.js` y usado por `./mutaciones_usuario.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { hashearClaveAcceso, siguienteIdMemoria } from './criptografia_clave.js'
import { PERMISOS_POR_DEFECTO, RolUsuario, normalizarUsuario } from './esquema_usuario.js'

/**
 * Busca un usuario por su identificador de acceso (cédula o usuario) sin distinguir mayúsculas.
 * @param {string} identificador - Identificador de inicio de sesión.
 * @returns {Promise<object|null>} Usuario normalizado o `null` si no existe.
 */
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

/**
 * Busca un usuario por su clave primaria numérica.
 * @param {number|string} id - ID del usuario.
 * @returns {Promise<object|null>} Usuario normalizado o `null` si no se encuentra.
 */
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

/**
 * Lista todos los usuarios registrados ordenados de forma ascendente por ID.
 * @returns {Promise<Array<object>>} Arreglo de usuarios normalizados.
 */
export async function listarTodosLosUsuarios() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM usuarios ORDER BY id ASC')
    return res.rows.map(normalizarUsuario)
  }
  return estadoConexionBd.memoria.usuarios.map(normalizarUsuario)
}

/**
 * Inserta un nuevo usuario cifrando su clave de acceso y asignando permisos por defecto.
 * @param {object} datos - Datos del usuario a crear.
 * @param {string} datos.identificador_acceso - Usuario o cédula única.
 * @param {string} datos.nombre_completo - Nombre visible del usuario.
 * @param {string} datos.clave_acceso - Contraseña en texto plano a cifrar.
 * @param {string} datos.rol - Rol corporativo del usuario.
 * @param {Array<string>} [datos.permisos] - Permisos específicos opcionales.
 * @param {Array<string>} [datos.areas_asignadas] - Áreas asignadas opcionales.
 * @param {boolean} [datos.tomar_en_cuenta_quiz_diario] - Inclusión en métricas de quiz diario.
 * @returns {Promise<object>} Usuario creado y normalizado.
 */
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
