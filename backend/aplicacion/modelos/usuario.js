// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fachada principal del repositorio CRUD de usuarios corporativos
//   (PostgreSQL 16 + respaldo en memoria local): re-exporta esquema, consultas
//   de lectura/alta y mutaciones de perfil/permisos/eliminación en cascada.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exporta esquema desde: `./usuarios/esquema_usuario.js`.
//   - Re-exporta lecturas/altas desde: `./usuarios/consultas_usuario.js`.
//   - Re-exporta mutaciones desde: `./usuarios/mutaciones_usuario.js`.
//   - Es consumido por: `rutas_autenticacion.js`, `rutas_metricas.js` y `semilla_inicial.js`.
// ==============================================================================

import {
  buscarUsuarioPorId,
  buscarUsuarioPorIdentificador,
  insertarNuevoUsuario,
  listarTodosLosUsuarios,
} from './usuarios/consultas_usuario.js'
import {
  PERMISOS_POR_DEFECTO,
  RolUsuario,
  SQL_CREAR_TABLA_USUARIOS,
} from './usuarios/esquema_usuario.js'
import {
  actualizarDatosCompletosUsuario,
  actualizarPermisosYRolUsuario,
  eliminarUsuarioPorId,
} from './usuarios/mutaciones_usuario.js'

export {
  PERMISOS_POR_DEFECTO,
  RolUsuario,
  SQL_CREAR_TABLA_USUARIOS,
  actualizarDatosCompletosUsuario,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorId,
  buscarUsuarioPorIdentificador,
  eliminarUsuarioPorId,
  insertarNuevoUsuario,
  listarTodosLosUsuarios,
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
  actualizarDatosCompletosUsuario,
  eliminarUsuarioPorId,
}
