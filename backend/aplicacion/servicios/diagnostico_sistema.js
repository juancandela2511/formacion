// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/diagnostico_sistema.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Orquesta la verificación integral en vivo de los 4 pilares de la arquitectura
//   (Backend, Frontend, Base de Datos e Inteligencia Artificial) e imprime el
//   resumen visual de arranque en consola.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../configuracion/ajustes.js`.
//   - Importa los sondeos individuales desde: `./diagnostico/sondeos_subsistemas.js`.
//   - Es utilizado y reexportado por: `backend/aplicacion/principal.js`.
// ==============================================================================

import { ajustes } from '../configuracion/ajustes.js'
import {
  verificarEstadoBaseDatos,
  verificarEstadoFrontend,
  verificarEstadoIaOllama,
} from './diagnostico/sondeos_subsistemas.js'

const fechaInicioServidor = new Date()

/**
 * Ejecuta en paralelo los sondeos de subsistemas y ensambla el diagnóstico JSON unificado.
 * @returns {Promise<object>} Reporte integral con estado general y detalle de los 4 pilares.
 */
export async function obtenerDiagnosticoCompletoSistema() {
  const [frontend, db, ia] = await Promise.all([
    verificarEstadoFrontend(),
    verificarEstadoBaseDatos(),
    verificarEstadoIaOllama(),
  ])

  const memoriaRssMb = Math.round(process.memoryUsage().rss / 1024 / 1024)
  const backend = {
    activo: true,
    estado: 'ACTIVO',
    motor: 'Node.js + Express',
    version_node: process.version,
    memoria_rss_mb: memoriaRssMb,
    url: `http://localhost:${ajustes.PUERTO_BACKEND}`,
    puerto: ajustes.PUERTO_BACKEND,
    tiempo_activo_segundos: Math.floor(process.uptime()),
    iniciado_en: fechaInicioServidor.toISOString(),
    rutas_registradas: [
      '/api/salud',
      '/api/sistema/estado',
      '/api/autenticacion',
      '/api/coordinador',
      '/api/aprendiz',
      '/api/metricas',
    ],
  }

  const todosOperativos = backend.activo && frontend.activo && db.activo && ia.activo
  return {
    estado_general: todosOperativos
      ? 'SISTEMA_COMPLETO_ACTIVO'
      : 'SISTEMA_PARCIALMENTE_ACTIVO',
    sistema_activo: todosOperativos,
    fecha_verificacion: new Date().toISOString(),
    resumen_componentes: {
      backend: backend.activo ? 'ACTIVO' : 'INACTIVO',
      frontend: frontend.activo ? 'ACTIVO' : 'INACTIVO',
      db: db.estado,
      ia: ia.estado,
    },
    componentes: { backend, frontend, db, ia },
    estado: 'operativo',
    motor_backend: backend.motor,
    memoria_rss_mb: memoriaRssMb,
    base_datos: db.estado,
    modelo_ia_ollama: ajustes.MODELO_OLLAMA,
    proveedor_ia: ia.proveedor_ia,
    modelo_ia_externo: ia.modelo_ia_externo,
  }
}

/**
 * Imprime en consola un resumen legible del estado de Backend, Frontend, DB e IA.
 * @param {object} diagnostico - Resultado devuelto por `obtenerDiagnosticoCompletoSistema`.
 * @param {number} [intentoFrontend=1] - Número de intento de verificación de Vite.
 */
export function imprimirReporteConsolaSistema(diagnostico, intentoFrontend = 1) {
  const { backend, frontend, db, ia } = diagnostico.componentes
  console.log('======================================================================')
  console.log('📊 ESTADO INTEGRAL DEL SISTEMA (BACKEND · FRONTEND · DB · IA)')
  console.log('----------------------------------------------------------------------')
  console.log(
    `✅ [1/4 BACKEND]  : ${backend.estado} -> ${backend.motor} (${backend.url} · ${backend.memoria_rss_mb} MB RAM)`,
  )
  console.log(
    `${frontend.activo ? '✅' : '⏳'} [2/4 FRONTEND] : ${frontend.estado} -> ${frontend.motor} (${frontend.url})${!frontend.activo && intentoFrontend === 1 ? ' [Verificando arranque de Vite...]' : ''}`,
  )
  console.log(`✅ [3/4 DB]       : ${db.estado} -> ${db.detalle}`)
  console.log(
    `${ia.ollama_en_linea ? '✅' : '🤖'} [4/4 IA]       : ${ia.estado} -> ${ia.detalle}`,
  )
  console.log('----------------------------------------------------------------------')
  console.log(
    `🌐 Diagnóstico JSON en vivo: http://localhost:${ajustes.PUERTO_BACKEND}/api/salud`,
  )
  console.log('======================================================================')
}

export default {
  obtenerDiagnosticoCompletoSistema,
  imprimirReporteConsolaSistema,
}
