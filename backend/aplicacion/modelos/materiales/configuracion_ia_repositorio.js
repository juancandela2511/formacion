// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/configuracion_ia_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Lee y persiste la configuración dinámica del motor de IA híbrido (Ollama
//   local + IA externa como Gemini / Groq / OpenAI-compatible) en PostgreSQL 16
//   y memoria local, permitiendo editar URL, modelo, API Key y umbral híbrido
//   desde la interfaz de Configuración sin reiniciar el servidor.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../../configuracion/ajustes.js`.
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Consumido por: `../../servicios/proveedor_ia.js` y `../../rutas/coordinador/rutas_config_cierre.js`.
// ==============================================================================

import { ajustes } from '../../configuracion/ajustes.js'
import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'

const MODOS_IA_VALIDOS = new Set([
  'solo_ollama',
  'hibrido_ollama_respaldo',
  'externa_prioritaria',
])

const PROVEEDORES_EXTERNOS_VALIDOS = new Set(['gemini', 'openai_compatible'])

let cacheConfigIa = null

function construirPorDefectoDesdeEntorno() {
  const tieneGemini = Boolean(ajustes.GEMINI_API_KEY)
  const tieneOpenAi = Boolean(ajustes.IA_EXTERNA_API_KEY)
  const proveedor = tieneGemini
    ? 'gemini'
    : tieneOpenAi
      ? 'openai_compatible'
      : 'gemini'
  const apiKey = tieneGemini
    ? ajustes.GEMINI_API_KEY
    : tieneOpenAi
      ? ajustes.IA_EXTERNA_API_KEY
      : ''
  const urlExterna =
    proveedor === 'gemini'
      ? 'https://generativelanguage.googleapis.com/v1beta'
      : ajustes.IA_EXTERNA_URL || 'https://api.groq.com/openai/v1'
  const modeloExterna =
    proveedor === 'gemini'
      ? ajustes.GEMINI_MODELO || 'gemini-2.5-flash'
      : ajustes.IA_EXTERNA_MODELO || 'llama-3.3-70b-versatile'

  const modoInicial =
    ajustes.IA_PRIORIDAD === 'externa_luego_ollama'
      ? 'externa_prioritaria'
      : 'hibrido_ollama_respaldo'

  return {
    modo_ia: modoInicial,
    url_ollama: ajustes.URL_OLLAMA || 'http://localhost:11434',
    modelo_ollama: ajustes.MODELO_OLLAMA || 'qwen2.5:3b',
    umbral_caracteres_ollama: 3500,
    proveedor_externo: proveedor,
    url_ia_externa: urlExterna,
    modelo_ia_externa: modeloExterna,
    api_key_externa: apiKey,
  }
}

export function enmascararApiKey(clave = '') {
  const limpia = String(clave || '').trim()
  if (!limpia) return ''
  if (limpia.length <= 8) return '••••••••'
  return `${limpia.slice(0, 4)}••••••••${limpia.slice(-4)}`
}

export function formatearConfigIaParaFrontend(cfg) {
  return {
    modo_ia: cfg.modo_ia,
    url_ollama: cfg.url_ollama,
    modelo_ollama: cfg.modelo_ollama,
    umbral_caracteres_ollama: Number(cfg.umbral_caracteres_ollama || 3500),
    proveedor_externo: cfg.proveedor_externo,
    url_ia_externa: cfg.url_ia_externa,
    modelo_ia_externa: cfg.modelo_ia_externa,
    tiene_api_key_externa: Boolean(String(cfg.api_key_externa || '').trim()),
    api_key_enmascarada: enmascararApiKey(cfg.api_key_externa),
  }
}

/**
 * Obtiene la configuración vigente de IA (desde caché, PostgreSQL o `.env`).
 * @param {{ incluirSecreto?: boolean, forzarRecarga?: boolean }} [opciones]
 */
export async function obtenerConfiguracionIa({
  incluirSecreto = false,
  forzarRecarga = false,
} = {}) {
  if (cacheConfigIa && !forzarRecarga) {
    return incluirSecreto ? { ...cacheConfigIa } : formatearConfigIaParaFrontend(cacheConfigIa)
  }

  const porDefecto = construirPorDefectoDesdeEntorno()
  let resultado = estadoConexionBd.memoria.configuracion_ia
    ? { ...porDefecto, ...estadoConexionBd.memoria.configuracion_ia }
    : porDefecto

  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = await ejecutarConsulta(
        'SELECT * FROM configuracion_ia WHERE id = 1 LIMIT 1',
      )
      const fila = res.rows[0]
      if (fila) {
        resultado = {
          modo_ia: MODOS_IA_VALIDOS.has(fila.modo_ia) ? fila.modo_ia : porDefecto.modo_ia,
          url_ollama: String(fila.url_ollama || porDefecto.url_ollama).trim(),
          modelo_ollama: String(fila.modelo_ollama || porDefecto.modelo_ollama).trim(),
          umbral_caracteres_ollama: Math.max(
            500,
            Math.min(50000, Number(fila.umbral_caracteres_ollama || 3500)),
          ),
          proveedor_externo: PROVEEDORES_EXTERNOS_VALIDOS.has(fila.proveedor_externo)
            ? fila.proveedor_externo
            : porDefecto.proveedor_externo,
          url_ia_externa: String(fila.url_ia_externa || porDefecto.url_ia_externa).trim(),
          modelo_ia_externa: String(fila.modelo_ia_externa || porDefecto.modelo_ia_externa).trim(),
          api_key_externa: String(fila.api_key_externa || '').trim() || porDefecto.api_key_externa,
        }
      }
    } catch {
      // Si la tabla aún no existe durante arranque temprano, usar respaldo seguro.
    }
  }

  cacheConfigIa = { ...resultado }
  estadoConexionBd.memoria.configuracion_ia = { ...resultado }
  return incluirSecreto ? { ...resultado } : formatearConfigIaParaFrontend(resultado)
}

/**
 * Guarda la configuración de IA en PostgreSQL y memoria local.
 */
export async function guardarConfiguracionIa(datos = {}) {
  const actual = await obtenerConfiguracionIa({ incluirSecreto: true, forzarRecarga: true })

  const modoIa = MODOS_IA_VALIDOS.has(datos.modo_ia) ? datos.modo_ia : actual.modo_ia
  const urlOllama =
    datos.url_ollama !== undefined && String(datos.url_ollama).trim()
      ? String(datos.url_ollama).trim().replace(/\/+$/, '')
      : actual.url_ollama
  const modeloOllama =
    datos.modelo_ollama !== undefined && String(datos.modelo_ollama).trim()
      ? String(datos.modelo_ollama).trim()
      : actual.modelo_ollama
  const umbral =
    datos.umbral_caracteres_ollama !== undefined && !Number.isNaN(Number(datos.umbral_caracteres_ollama))
      ? Math.max(500, Math.min(50000, Number(datos.umbral_caracteres_ollama)))
      : actual.umbral_caracteres_ollama
  const proveedorExterno = PROVEEDORES_EXTERNOS_VALIDOS.has(datos.proveedor_externo)
    ? datos.proveedor_externo
    : actual.proveedor_externo
  const urlIaExterna =
    datos.url_ia_externa !== undefined
      ? String(datos.url_ia_externa).trim().replace(/\/+$/, '')
      : actual.url_ia_externa
  const modeloIaExterna =
    datos.modelo_ia_externa !== undefined && String(datos.modelo_ia_externa).trim()
      ? String(datos.modelo_ia_externa).trim()
      : actual.modelo_ia_externa

  let apiKeyExterna = actual.api_key_externa
  if (datos.limpiar_api_key === true) {
    apiKeyExterna = ''
  } else if (
    datos.api_key_externa !== undefined &&
    String(datos.api_key_externa).trim().length > 0
  ) {
    apiKeyExterna = String(datos.api_key_externa).trim()
  }

  const resultado = {
    modo_ia: modoIa,
    url_ollama: urlOllama,
    modelo_ollama: modeloOllama,
    umbral_caracteres_ollama: umbral,
    proveedor_externo: proveedorExterno,
    url_ia_externa: urlIaExterna,
    modelo_ia_externa: modeloIaExterna,
    api_key_externa: apiKeyExterna,
  }

  cacheConfigIa = { ...resultado }
  estadoConexionBd.memoria.configuracion_ia = { ...resultado }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO configuracion_ia
       (id, modo_ia, url_ollama, modelo_ollama, umbral_caracteres_ollama, proveedor_externo, url_ia_externa, modelo_ia_externa, api_key_externa, fecha_actualizacion)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         modo_ia = EXCLUDED.modo_ia,
         url_ollama = EXCLUDED.url_ollama,
         modelo_ollama = EXCLUDED.modelo_ollama,
         umbral_caracteres_ollama = EXCLUDED.umbral_caracteres_ollama,
         proveedor_externo = EXCLUDED.proveedor_externo,
         url_ia_externa = EXCLUDED.url_ia_externa,
         modelo_ia_externa = EXCLUDED.modelo_ia_externa,
         api_key_externa = EXCLUDED.api_key_externa,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [
        resultado.modo_ia,
        resultado.url_ollama,
        resultado.modelo_ollama,
        resultado.umbral_caracteres_ollama,
        resultado.proveedor_externo,
        resultado.url_ia_externa,
        resultado.modelo_ia_externa,
        resultado.api_key_externa,
      ],
    )
  }

  return formatearConfigIaParaFrontend(resultado)
}
