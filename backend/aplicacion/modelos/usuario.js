// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define la tabla `usuarios` incluyendo `areas_asignadas_json` (para que cada
//   Coordinador de Ontime tenga acceso a sus áreas asignadas y además pueda
//   crear nuevas áreas si lo requiere).
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'

export const RolUsuario = {
  SUPERVISOR: 'supervisor',
  COORDINADOR: 'coordinador',
  FORMADOR: 'formador',
  APRENDIZ: 'aprendiz',
  COLABORADOR: 'colaborador',
}

export const PERMISOS_POR_DEFECTO = {
  supervisor: [
    'ver_metricas_globales',
    'profundizar_metricas',
    'ver_demanda_coordinadores',
    'crear_usuarios_todos',
    'asignar_permisos',
    'examinar_resultados',
  ],
  coordinador: ['crear_demanda_personal', 'ver_demanda_propia'],
  formador: [
    'gestionar_plan_formacion',
    'subir_informacion_ia',
    'configurar_preguntas_quiz',
    'ver_calificaciones_a_fondo',
    'cerrar_ciclo_informe_espana',
    'registrar_observaciones_diarias',
    'sugerir_area_practicante',
    'crear_usuarios_todos',
    'asignar_permisos',
  ],
  aprendiz: [
    'realizar_quices_diarios',
    'ver_areas_reforzar',
    'realizar_evaluacion_final',
    'proctoring_camara_obligatorio',
  ],
  colaborador: [
    'capacitacion_aprobada',
    'realizar_quices_diarios',
    'ver_areas_reforzar',
    'realizar_evaluacion_final',
  ],
}

export const SQL_CREAR_TABLA_USUARIOS = `
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  identificador_acceso VARCHAR(80) UNIQUE NOT NULL,
  nombre_completo VARCHAR(120) NOT NULL,
  clave_acceso VARCHAR(120) NOT NULL,
  rol VARCHAR(30) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  permisos_json TEXT NOT NULL DEFAULT '[]',
  areas_asignadas_json TEXT NOT NULL DEFAULT '[]',
  area_sugerida_formador VARCHAR(120) DEFAULT '',
  tomar_en_cuenta_quiz_diario BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS permisos_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS areas_asignadas_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS area_sugerida_formador VARCHAR(120) DEFAULT '';

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS tomar_en_cuenta_quiz_diario BOOLEAN NOT NULL DEFAULT FALSE;
`

function normalizarUsuario(u) {
  if (!u) return null
  let permisos = []
  try {
    permisos = u.permisos_json ? JSON.parse(u.permisos_json) : []
  } catch {
    permisos = PERMISOS_POR_DEFECTO[u.rol] || []
  }
  if (!Array.isArray(permisos) || permisos.length === 0) {
    permisos = PERMISOS_POR_DEFECTO[u.rol] || []
  }

  let areasAsignadas = []
  try {
    areasAsignadas = u.areas_asignadas_json ? JSON.parse(u.areas_asignadas_json) : []
  } catch {
    areasAsignadas = []
  }
  if (!Array.isArray(areasAsignadas)) areasAsignadas = []

  return {
    ...u,
    permisos,
    areas_asignadas: areasAsignadas,
    area_sugerida_formador: u.area_sugerida_formador || '',
    tomar_en_cuenta_quiz_diario: Boolean(u.tomar_en_cuenta_quiz_diario),
  }
}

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
    estadoConexionBd.memoria.usuarios.find((u) => u.id === idNum) || null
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
  const listaAreas = Array.isArray(areas_asignadas) ? areas_asignadas : []
  const areasJson = JSON.stringify(listaAreas)
  const tomarQuizDiario =
    tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(tomar_en_cuenta_quiz_diario)
      : rol === RolUsuario.APRENDIZ

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO usuarios (identificador_acceso, nombre_completo, clave_acceso, rol, activo, permisos_json, areas_asignadas_json, area_sugerida_formador, tomar_en_cuenta_quiz_diario)
       VALUES ($1, $2, $3, $4, TRUE, $5, $6, '', $7)
       RETURNING *`,
      [identificador_acceso, nombre_completo, clave_acceso, rol, permisosJson, areasJson, tomarQuizDiario],
    )
    return normalizarUsuario(res.rows[0])
  }
  const nuevo = {
    id: estadoConexionBd.memoria.usuarios.length + 1,
    identificador_acceso,
    nombre_completo,
    clave_acceso,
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

export async function actualizarPermisosYRolUsuario(
  usuarioId,
  { rol, activo, permisos, areas_asignadas, area_sugerida_formador, tomar_en_cuenta_quiz_diario },
) {
  const idNum = Number(usuarioId)
  const existente = await buscarUsuarioPorId(idNum)
  if (!existente) return null

  const nuevoRol = rol || existente.rol
  const nuevoActivo = activo !== undefined ? Boolean(activo) : existente.activo
  const nuevosPermisos = Array.isArray(permisos) ? permisos : existente.permisos
  const nuevasAreas = Array.isArray(areas_asignadas)
    ? areas_asignadas
    : existente.areas_asignadas || []
  const nuevaAreaSugerida =
    area_sugerida_formador !== undefined
      ? String(area_sugerida_formador)
      : existente.area_sugerida_formador || ''
  const nuevoTomarQuizDiario =
    tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(tomar_en_cuenta_quiz_diario)
      : Boolean(existente.tomar_en_cuenta_quiz_diario)

  const permisosJson = JSON.stringify(nuevosPermisos)
  const areasJson = JSON.stringify(nuevasAreas)

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE usuarios
       SET rol = $1, activo = $2, permisos_json = $3, areas_asignadas_json = $4, area_sugerida_formador = $5, tomar_en_cuenta_quiz_diario = $6
       WHERE id = $7 RETURNING *`,
      [nuevoRol, nuevoActivo, permisosJson, areasJson, nuevaAreaSugerida, nuevoTomarQuizDiario, idNum],
    )
    return normalizarUsuario(res.rows[0])
  }

  const u = estadoConexionBd.memoria.usuarios.find((item) => item.id === idNum)
  if (!u) return null
  u.rol = nuevoRol
  u.activo = nuevoActivo
  u.permisos_json = permisosJson
  u.areas_asignadas_json = areasJson
  u.area_sugerida_formador = nuevaAreaSugerida
  u.tomar_en_cuenta_quiz_diario = nuevoTomarQuizDiario
  return normalizarUsuario(u)
}

export async function actualizarDatosCompletosUsuario(
  usuarioId,
  {
    identificador_acceso,
    nombre_completo,
    clave_acceso,
    rol,
    activo,
    permisos,
    areas_asignadas,
    area_sugerida_formador,
    tomar_en_cuenta_quiz_diario,
  },
) {
  const idNum = Number(usuarioId)
  const existente = await buscarUsuarioPorId(idNum)
  if (!existente) return null

  const nuevoIdentificador =
    identificador_acceso !== undefined && String(identificador_acceso).trim().length >= 2
      ? String(identificador_acceso).trim()
      : existente.identificador_acceso
  const nuevoNombre =
    nombre_completo !== undefined && String(nombre_completo).trim().length >= 2
      ? String(nombre_completo).trim()
      : existente.nombre_completo
  const nuevaClave =
    clave_acceso !== undefined && String(clave_acceso).length > 0
      ? String(clave_acceso)
      : existente.clave_acceso
  const nuevoRol = rol || existente.rol
  const nuevoActivo = activo !== undefined ? Boolean(activo) : existente.activo
  const nuevosPermisos = Array.isArray(permisos) ? permisos : existente.permisos
  const nuevasAreas = Array.isArray(areas_asignadas)
    ? areas_asignadas
    : existente.areas_asignadas || []
  const nuevaAreaSugerida =
    area_sugerida_formador !== undefined
      ? String(area_sugerida_formador)
      : existente.area_sugerida_formador || ''
  const nuevoTomarQuizDiario =
    tomar_en_cuenta_quiz_diario !== undefined
      ? Boolean(tomar_en_cuenta_quiz_diario)
      : Boolean(existente.tomar_en_cuenta_quiz_diario)

  // Verificar que el identificador no pertenezca a otro usuario
  if (nuevoIdentificador.toLowerCase() !== String(existente.identificador_acceso).toLowerCase()) {
    const otro = await buscarUsuarioPorIdentificador(nuevoIdentificador)
    if (otro && Number(otro.id) !== idNum) {
      throw new Error(`El usuario o cédula '${nuevoIdentificador}' ya pertenece a otra cuenta.`)
    }
  }

  const permisosJson = JSON.stringify(nuevosPermisos)
  const areasJson = JSON.stringify(nuevasAreas)

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `UPDATE usuarios
       SET identificador_acceso = $1,
           nombre_completo = $2,
           clave_acceso = $3,
           rol = $4,
           activo = $5,
           permisos_json = $6,
           areas_asignadas_json = $7,
           area_sugerida_formador = $8,
           tomar_en_cuenta_quiz_diario = $9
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

  const u = estadoConexionBd.memoria.usuarios.find((item) => item.id === idNum)
  if (!u) return null
  u.identificador_acceso = nuevoIdentificador
  u.nombre_completo = nuevoNombre
  u.clave_acceso = nuevaClave
  u.rol = nuevoRol
  u.activo = nuevoActivo
  u.permisos_json = permisosJson
  u.areas_asignadas_json = areasJson
  u.area_sugerida_formador = nuevaAreaSugerida
  u.tomar_en_cuenta_quiz_diario = nuevoTomarQuizDiario
  return normalizarUsuario(u)
}

export async function eliminarUsuarioPorId(usuarioId) {
  const idNum = Number(usuarioId)
  if (!idNum) return false

  if (estadoConexionBd.usandoPostgres) {
    // Limpiar referencias secundarias sin fallar si alguna tabla no tiene FK/cascada
    const limpiezas = [
      'DELETE FROM confirmaciones_lectura_publicacion WHERE usuario_id = $1',
      'DELETE FROM observaciones_formador WHERE aprendiz_id = $1',
      'DELETE FROM respuestas_quiz WHERE sesion_id IN (SELECT id FROM sesiones_quiz WHERE aprendiz_id = $1)',
      'DELETE FROM sesiones_quiz WHERE aprendiz_id = $1',
    ]
    for (const sql of limpiezas) {
      try {
        await ejecutarConsulta(sql, [idNum])
      } catch {
        // Ignorar si la tabla aún no existe o usa otro esquema
      }
    }
    const res = await ejecutarConsulta('DELETE FROM usuarios WHERE id = $1 RETURNING id', [idNum])
    return res.rowCount > 0
  }

  const lista = estadoConexionBd.memoria.usuarios || []
  const idx = lista.findIndex((item) => Number(item.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  if (Array.isArray(estadoConexionBd.memoria.confirmaciones_lectura_publicacion)) {
    estadoConexionBd.memoria.confirmaciones_lectura_publicacion =
      estadoConexionBd.memoria.confirmaciones_lectura_publicacion.filter(
        (c) => Number(c.usuario_id) !== idNum,
      )
  }
  return true
}

export default {
  RolUsuario,
  PERMISOS_POR_DEFECTO,
  SQL_CREAR_TABLA_USUARIOS,
  buscarUsuarioPorIdentificador,
  buscarUsuarioPorId,
  listarTodosLosUsuarios,
  insertarNuevoUsuario,
  actualizarPermisosYRolUsuario,
  eliminarUsuarioPorId,
}
