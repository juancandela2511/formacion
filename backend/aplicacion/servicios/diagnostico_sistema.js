// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/diagnostico_sistema.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Ejecuta la verificación integral en vivo de los 4 pilares de la arquitectura:
//   1. **Backend**: Motor Node.js + Express, tiempo activo y consumo de RAM RSS.
//   2. **Frontend**: Servidor Vue 3 + Vite respondiendo en `URL_FRONTEND`.
//   3. **Base de Datos (DB)**: Conexión activa a PostgreSQL 16 o almacén en
//      memoria local de respaldo con conteo detallado de entidades.
//   4. **Inteligencia Artificial (IA)**: Estado del demonio Ollama, proveedor
//      externo configurado (`PROVEEDOR_IA` / Gemini / Groq) y generador local.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../configuracion/ajustes.js`.
//   - Importa `estadoConexionBd` y `poolBd` desde: `../configuracion/base_datos.js`.
//   - Es utilizado y reexportado por: `backend/aplicacion/principal.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y MARCA DE INICIO]:
import { ajustes } from '../configuracion/ajustes.js'
import { estadoConexionBd, poolBd } from '../configuracion/base_datos.js'

const fechaInicioServidor = new Date()

// [BLOQUE 2 - SONDEOS INDIVIDUALES DE SUBSISTEMAS]:
// Verifica disponibilidad y latencia de Frontend, PostgreSQL e IA (Ollama + API externa).
async function verificarEstadoFrontend() {
  const inicio = Date.now()
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), 2000)

  try {
    const respuesta = await fetch(ajustes.URL_FRONTEND, {
      method: 'GET',
      signal: controlador.signal,
    })
    return {
      activo: respuesta.ok || respuesta.status < 500,
      estado: 'ACTIVO',
      motor: 'Vue 3 + Vite',
      url: ajustes.URL_FRONTEND,
      puerto: ajustes.PUERTO_FRONTEND,
      codigo_http: respuesta.status,
      latencia_ms: Date.now() - inicio,
      detalle: `Frontend Vue 3 respondiendo en ${ajustes.URL_FRONTEND}`,
    }
  } catch (error) {
    return {
      activo: false,
      estado: 'INACTIVO',
      motor: 'Vue 3 + Vite',
      url: ajustes.URL_FRONTEND,
      puerto: ajustes.PUERTO_FRONTEND,
      codigo_http: null,
      latencia_ms: Date.now() - inicio,
      detalle: `No se detectó respuesta en ${ajustes.URL_FRONTEND} (${error.name === 'AbortError' ? 'tiempo agotado' : error.message})`,
    }
  } finally {
    clearTimeout(temporizador)
  }
}

async function verificarEstadoBaseDatos() {
  const inicio = Date.now()
  try {
    const cliente = await poolBd.connect()
    await cliente.query('SELECT 1')
    cliente.release()
    estadoConexionBd.usandoPostgres = true

    return {
      activo: true,
      estado: 'ACTIVO (POSTGRESQL 16)',
      modo: 'postgresql',
      usando_postgres: true,
      motor: 'PostgreSQL 16',
      latencia_ms: Date.now() - inicio,
      detalle: 'Conexión principal a PostgreSQL 16 establecida y operativa.',
    }
  } catch {
    estadoConexionBd.usandoPostgres = false
    const mem = estadoConexionBd.memoria
    return {
      activo: true,
      estado: 'ACTIVO (MEMORIA LOCAL DE RESPALDO)',
      modo: 'memoria_local',
      usando_postgres: false,
      motor: 'Motor en Memoria Node.js (Fallback)',
      latencia_ms: Date.now() - inicio,
      registros_en_memoria: {
        usuarios: mem.usuarios.length,
        areas_capacitacion: mem.areas_capacitacion.length,
        solicitudes_personal: mem.solicitudes_personal.length,
        materiales_estudio: mem.materiales_estudio.length,
        sesiones_quiz: mem.sesiones_quiz.length,
      },
      detalle:
        'PostgreSQL no detectado en local; operando con almacén en memoria de Node.js.',
    }
  }
}

function obtenerMetadatosIaExterna() {
  const proveedorExterno =
    ajustes.PROVEEDOR_IA ||
    (ajustes.GEMINI_API_KEY
      ? 'gemini'
      : ajustes.IA_EXTERNA_API_KEY
        ? 'openai_compatible'
        : 'ninguno')

  const modeloExterno =
    ajustes.MODELO_IA_EXTERNO ||
    (ajustes.GEMINI_API_KEY
      ? ajustes.GEMINI_MODELO
      : ajustes.IA_EXTERNA_API_KEY
        ? ajustes.IA_EXTERNA_MODELO
        : null)

  return {
    proveedor_ia: proveedorExterno,
    modelo_ia_externo: modeloExterno,
    prioridad_ia: ajustes.IA_PRIORIDAD || 'ollama_luego_externa',
    api_externa_activa: Boolean(ajustes.GEMINI_API_KEY || ajustes.IA_EXTERNA_API_KEY),
  }
}

async function verificarEstadoIaOllama() {
  const inicio = Date.now()
  const infoExterna = obtenerMetadatosIaExterna()
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), 2500)

  try {
    const respuesta = await fetch(`${ajustes.URL_OLLAMA}/api/tags`, {
      method: 'GET',
      signal: controlador.signal,
    })
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)

    const datos = await respuesta.json()
    const modelosInstalados = Array.isArray(datos.models)
      ? datos.models.map((m) => m.name)
      : []
    const modeloConfiguradoDisponible = modelosInstalados.some(
      (nombre) =>
        nombre === ajustes.MODELO_OLLAMA ||
        nombre.startsWith(`${ajustes.MODELO_OLLAMA.split(':')[0]}`),
    )

    return {
      activo: true,
      ollama_en_linea: true,
      estado: modeloConfiguradoDisponible
        ? 'ACTIVO (OLLAMA + MODELO LISTO)'
        : 'ACTIVO (OLLAMA EN LÍNEA - MODELO POR DESCARGAR)',
      motor: 'Ollama LLM Server',
      url: ajustes.URL_OLLAMA,
      modelo_configurado: ajustes.MODELO_OLLAMA,
      modelo_disponible: modeloConfiguradoDisponible,
      modelos_detectados: modelosInstalados,
      ...infoExterna,
      latencia_ms: Date.now() - inicio,
      respaldo_adaptativo_activo: true,
      detalle: modeloConfiguradoDisponible
        ? `Servidor Ollama activo y modelo ${ajustes.MODELO_OLLAMA} disponible.`
        : `Servidor Ollama activo en ${ajustes.URL_OLLAMA}, usando respaldo si falta ${ajustes.MODELO_OLLAMA}.`,
    }
  } catch {
    return {
      activo: true,
      ollama_en_linea: false,
      estado: infoExterna.api_externa_activa
        ? `ACTIVO (IA EXTERNA: ${String(infoExterna.proveedor_ia).toUpperCase()})`
        : 'ACTIVO (MOTOR IA LOCAL DE RESPALDO)',
      motor: infoExterna.api_externa_activa
        ? `Proveedor IA Externo (${infoExterna.modelo_ia_externo})`
        : 'Generador Adaptativo Local Node.js (Fallback sin Ollama)',
      url: ajustes.URL_OLLAMA,
      modelo_configurado: ajustes.MODELO_OLLAMA,
      modelo_disponible: false,
      modelos_detectados: [],
      ...infoExterna,
      latencia_ms: Date.now() - inicio,
      respaldo_adaptativo_activo: true,
      detalle: infoExterna.api_externa_activa
        ? `Ollama sin conexión; operando con proveedor externo ${infoExterna.proveedor_ia} (${infoExterna.modelo_ia_externo}).`
        : `Demonio Ollama no detectado en ${ajustes.URL_OLLAMA}; motor adaptativo local activo.`,
    }
  } finally {
    clearTimeout(temporizador)
  }
}

// [BLOQUE 3 - REPORTE INTEGRAL Y SALIDA EN CONSOLA]:
// Ensambla el diagnóstico JSON unificado e imprime el resumen visual al iniciar.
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
