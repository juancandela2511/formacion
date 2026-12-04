// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/usuarios/esquema_usuario.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define los roles corporativos (`RolUsuario`), la matriz de permisos por
//   defecto, la sentencia SQL de creación/migración de la tabla `usuarios` y la
//   función normalizadora que parsea sus columnas JSON.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exportado por: `backend/aplicacion/modelos/usuario.js`.
//   - Consultado por: `backend/aplicacion/esquemas/autenticacion.js`.
// ==============================================================================

// [BLOQUE 1 - ROLES Y MATRIZ DE PERMISOS POR DEFECTO]:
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

// [BLOQUE 2 - SENTENCIAS SQL DE TABLA Y COLUMNAS]:
// Ampliamos `clave_acceso` a VARCHAR(255) para soportar hashes scrypt completos.
export const SQL_CREAR_TABLA_USUARIOS = `
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  identificador_acceso VARCHAR(80) UNIQUE NOT NULL,
  nombre_completo VARCHAR(120) NOT NULL,
  clave_acceso VARCHAR(255) NOT NULL,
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

ALTER TABLE usuarios
  ALTER COLUMN clave_acceso TYPE VARCHAR(255);
`

// [BLOQUE 3 - NORMALIZACIÓN DE FILAS DE USUARIO]:
export function normalizarUsuario(u) {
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
