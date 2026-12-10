// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/configuracion/base_datos.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Administra la conexión del Backend Node.js con PostgreSQL 16 y el almacén
//   en memoria local para usuarios reales, áreas de Ontime, solicitudes de
//   personal por área, documentos, quices, observaciones e informes de cierre
//   de ciclo para España.
// ==============================================================================

import pg from 'pg'
import { ajustes } from './ajustes.js'

const { Pool } = pg

export const poolBd = new Pool({
  connectionString: ajustes.URL_BASE_DATOS,
  connectionTimeoutMillis: 5000,
})

export const estadoConexionBd = {
  usandoPostgres: false,
  memoria: {
    usuarios: [],
    areas_capacitacion: [],
    solicitudes_personal: [],
    materiales_estudio: [],
    sesiones_quiz: [],
    preguntas_respondidas: [],
    observaciones_formador: [],
    ciclos_cerrados_espana: [],
    modulos_contenido_bloques: [],
    consultas_frecuentes_ia: [],
    configuracion_formacion: {
      preguntas_por_quiz_diario: 5,
      evaluaciones_diarias_activas: true,
      dias_habilitados: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      evaluacion_final_disponible: true,
      modo_quiz_diario: 'todos_temas_dia',
      material_diario_id: null,
    },
    publicaciones_video: [],
    publicaciones_muro: [],
    eventos_notificacion: [],
    confirmaciones_lectura_publicacion: [],
    configuracion_ia: null,
    banco_preguntas_material: [],
    temas_conocimiento: [],
    plan_accion_formacion: null,
    quices_publicados: [],
    oportunidades_quiz_aprendiz: [],
  },
}

export async function verificarConexionBaseDatos() {
  try {
    const cliente = await poolBd.connect()
    await cliente.query('SELECT 1')
    cliente.release()
    estadoConexionBd.usandoPostgres = true
    console.log('✅ [Base de Datos]: Conectado exitosamente a PostgreSQL 16.')
    return true
  } catch {
    estadoConexionBd.usandoPostgres = false
    console.warn(
      '⚠️ [Base de Datos]: PostgreSQL no detectado en local. Activando motor en memoria de Node.js.',
    )
    return false
  }
}

export async function ejecutarConsulta(textoSql, parametros = []) {
  return poolBd.query(textoSql, parametros)
}

export default {
  poolBd,
  estadoConexionBd,
  verificarConexionBaseDatos,
  ejecutarConsulta,
}
