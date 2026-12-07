// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/diagnostico/sondeos_subsistemas.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Ejecuta los sondeos individuales de disponibilidad y latencia para:
//   - Frontend (Vue 3 + Vite).
//   - Base de datos (PostgreSQL 16 o almacén en memoria local de respaldo).
//   - Inteligencia Artificial (demonio Ollama, proveedor externo y fallback).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../../configuracion/ajustes.js`.
//   - Importa `estadoConexionBd` y `poolBd` desde: `../../configuracion/base_datos.js`.
//   - Consumido por: `../diagnostico_sistema.js`.
// ==============================================================================

import { ajustes } from '../../configuracion/ajustes.js'
import { estadoConexionBd, poolBd } from '../../configuracion/base_datos.js'

/**
 * Verifica si el servidor Frontend (Vue 3 + Vite) responde dentro de 2 segundos.
 * @returns {Promise<object>} Reporte de disponibilidad, código HTTP y latencia.
 */
export async function verificarEstadoFrontend() {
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

/**
 * Verifica conectividad con PostgreSQL 16 o reporta el almacén en memoria local.
 * @returns {Promise<object>} Estado de la base de datos y conteos en memoria si aplica.
 */
export async function verificarEstadoBaseDatos() {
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

/**
 * Extrae la configuración del proveedor de IA externo (Gemini u OpenAI-compatible).
 * @returns {object} Metadatos de proveedor, modelo y prioridad de IA.
 */
export function obtenerMetadatosIaExterna() {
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

/**
 * Sondea el servidor Ollama local y determina el motor de IA efectivo disponible.
 * @returns {Promise<object>} Diagnóstico completo del subsistema de IA.
 */
export async function verificarEstadoIaOllama() {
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
