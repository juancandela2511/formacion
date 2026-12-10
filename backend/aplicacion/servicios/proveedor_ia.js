// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/proveedor_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Unifica la generación con Inteligencia Artificial leyendo la configuración
//   dinámica (BD + `.env`) y soportando 3 modos:
//   - `solo_ollama`: 100% local y privado en Ollama.
//   - `hibrido_ollama_respaldo` (recomendado): usa Ollama para documentos
//     estándar y escala automáticamente a la IA externa (Gemini / Groq /
//     OpenRouter / OpenAI-compatible) si el texto supera el umbral de
//     capacidad configurado o si Ollama falla / tarda demasiado.
//   - `externa_prioritaria`: usa primero la IA externa y deja Ollama de respaldo.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `obtenerConfiguracionIa` desde: `../modelos/materiales/configuracion_ia_repositorio.js`.
// ==============================================================================

import { obtenerConfiguracionIa } from '../modelos/materiales/configuracion_ia_repositorio.js'

async function consultarOllamaTexto({
  cfg,
  prompt,
  temperature = 0.2,
  timeoutMs = 35000,
  formatoJson = false,
  numCtx = 4096,
  numPredict = 1600,
}) {
  const urlBase = String(cfg.url_ollama || 'http://localhost:11434').replace(/\/+$/, '')
  const modelo = String(cfg.modelo_ollama || 'qwen2.5:3b').trim()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const cuerpo = {
      model: modelo,
      prompt,
      stream: false,
      keep_alive: '30m',
      options: {
        temperature,
        num_ctx: numCtx,
        num_predict: numPredict,
      },
    }
    if (formatoJson) cuerpo.format = 'json'

    const resp = await fetch(`${urlBase}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify(cuerpo),
    })
    if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}`)
    const json = await resp.json()
    const texto = String(json.response || '').trim()
    if (!texto) throw new Error('Ollama devolvió respuesta vacía.')
    return { texto, motor: `Ollama (${modelo})` }
  } finally {
    clearTimeout(timer)
  }
}

async function consultarGeminiTexto({
  cfg,
  prompt,
  temperature = 0.2,
  timeoutMs = 45000,
  formatoJson = false,
}) {
  const apiKey = String(cfg.api_key_externa || '').trim()
  if (!apiKey) {
    throw new Error('API Key de Gemini no configurada.')
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const modelo = String(cfg.modelo_ia_externa || 'gemini-2.5-flash').trim()
    const baseUrl = String(
      cfg.url_ia_externa || 'https://generativelanguage.googleapis.com/v1beta',
    )
      .trim()
      .replace(/\/+$/, '')

    const endpoint = baseUrl.includes(':generateContent')
      ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`
      : `${baseUrl}/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(apiKey)}`

    const generationConfig = { temperature }
    if (formatoJson) generationConfig.responseMimeType = 'application/json'

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      }),
    })
    if (!resp.ok) {
      const detalle = await resp.text().catch(() => '')
      throw new Error(`Gemini HTTP ${resp.status}${detalle ? `: ${detalle.slice(0, 140)}` : ''}`)
    }
    const json = await resp.json()
    const texto = String(
      json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '',
    ).trim()
    if (!texto) throw new Error('Gemini devolvió respuesta vacía.')
    return { texto, motor: `Gemini (${modelo})` }
  } finally {
    clearTimeout(timer)
  }
}

async function consultarOpenAiCompatibleTexto({
  cfg,
  prompt,
  temperature = 0.2,
  timeoutMs = 45000,
  formatoJson = false,
}) {
  const apiKey = String(cfg.api_key_externa || '').trim()
  const urlBase = String(cfg.url_ia_externa || '').trim().replace(/\/+$/, '')
  if (!apiKey || !urlBase) {
    throw new Error('URL o API Key de IA externa no configurada.')
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const endpoint = urlBase.endsWith('/chat/completions')
      ? urlBase
      : `${urlBase}/chat/completions`

    const modelo = String(cfg.modelo_ia_externa || 'llama-3.3-70b-versatile').trim()
    const cuerpo = {
      model: modelo,
      temperature,
      messages: [{ role: 'user', content: prompt }],
    }
    if (formatoJson) {
      cuerpo.response_format = { type: 'json_object' }
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: ctrl.signal,
      body: JSON.stringify(cuerpo),
    })
    if (!resp.ok) {
      const detalle = await resp.text().catch(() => '')
      throw new Error(`IA Externa HTTP ${resp.status}${detalle ? `: ${detalle.slice(0, 140)}` : ''}`)
    }
    const json = await resp.json()
    const texto = String(json?.choices?.[0]?.message?.content || '').trim()
    if (!texto) throw new Error('IA externa devolvió respuesta vacía.')
    return { texto, motor: `IA Externa (${modelo})` }
  } finally {
    clearTimeout(timer)
  }
}

function resolverFuncionExterna(cfg) {
  if (!String(cfg.api_key_externa || '').trim()) return null
  return cfg.proveedor_externo === 'openai_compatible'
    ? consultarOpenAiCompatibleTexto
    : consultarGeminiTexto
}

export async function generarTextoIaUnificado({
  prompt,
  temperature = 0.2,
  timeoutMs = 35000,
  formatoJson = false,
  longitudDocumento = 0,
  numCtx = 4096,
  numPredict = 1600,
}) {
  const cfg = await obtenerConfiguracionIa({ incluirSecreto: true })
  const fnExterna = resolverFuncionExterna(cfg)

  const superaCapacidadOllama =
    cfg.modo_ia === 'hibrido_ollama_respaldo' &&
    Boolean(fnExterna) &&
    Number(longitudDocumento || 0) > Number(cfg.umbral_caracteres_ollama || 3500)

  let orden = [consultarOllamaTexto]
  if (cfg.modo_ia === 'solo_ollama') {
    orden = [consultarOllamaTexto]
  } else if (cfg.modo_ia === 'externa_prioritaria') {
    orden = fnExterna ? [fnExterna, consultarOllamaTexto] : [consultarOllamaTexto]
  } else {
    // Modo híbrido: Ollama local por defecto; si el texto supera el umbral o Ollama falla, usa IA externa.
    orden = superaCapacidadOllama
      ? [fnExterna, consultarOllamaTexto]
      : fnExterna
        ? [consultarOllamaTexto, fnExterna]
        : [consultarOllamaTexto]
  }

  if (superaCapacidadOllama) {
    console.info(
      `[IA Híbrida]: Documento extenso (${longitudDocumento} chars > umbral ${cfg.umbral_caracteres_ollama}). Escalando a ${cfg.proveedor_externo} (${cfg.modelo_ia_externa}).`,
    )
  }

  let ultimoError = new Error('Ningún motor de IA respondió.')
  for (const fn of orden) {
    try {
      return await fn({
        cfg,
        prompt,
        temperature,
        timeoutMs,
        formatoJson,
        numCtx,
        numPredict,
      })
    } catch (err) {
      ultimoError = err instanceof Error ? err : new Error(String(err))
      console.warn(`[IA]: Fallo en proveedor (${fn.name}): ${ultimoError.message}`)
    }
  }
  throw ultimoError
}

/** Limpia bloques markdown y comas sobrantes antes de parsear JSON generado por LLM. */
function parsearJsonTolerante(textoCrudo) {
  const sinFence = String(textoCrudo || '')
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim()
  const inicioObj = sinFence.indexOf('{')
  const inicioArr = sinFence.indexOf('[')
  const esArrPrimero =
    inicioArr !== -1 && (inicioObj === -1 || inicioArr < inicioObj)

  const inicio = esArrPrimero ? inicioArr : inicioObj
  const fin = esArrPrimero ? sinFence.lastIndexOf(']') : sinFence.lastIndexOf('}')
  if (inicio === -1 || fin === -1 || fin <= inicio) {
    throw new Error('La IA no devolvió un bloque JSON válido.')
  }
  const bloque = sinFence.slice(inicio, fin + 1).replace(/,\s*([}\]])/g, '$1')
  return JSON.parse(bloque)
}

export async function generarJsonIaUnificado({
  prompt,
  temperature = 0.2,
  timeoutMs = 45000,
  longitudDocumento = 0,
  numCtx = 4096,
  numPredict = 1800,
}) {
  const { texto, motor } = await generarTextoIaUnificado({
    prompt,
    temperature,
    timeoutMs,
    formatoJson: true,
    longitudDocumento,
    numCtx,
    numPredict,
  })
  const datos = parsearJsonTolerante(texto)
  return { datos, motor }
}

/**
 * Prueba en vivo la conectividad y latencia de Ollama local y de la IA externa configurada.
 */
export async function probarConexionMotoresIa(overrides = {}) {
  const actual = await obtenerConfiguracionIa({ incluirSecreto: true, forzarRecarga: true })
  const cfg = {
    ...actual,
    ...(overrides.url_ollama ? { url_ollama: String(overrides.url_ollama).trim() } : {}),
    ...(overrides.modelo_ollama ? { modelo_ollama: String(overrides.modelo_ollama).trim() } : {}),
    ...(overrides.proveedor_externo ? { proveedor_externo: overrides.proveedor_externo } : {}),
    ...(overrides.url_ia_externa !== undefined
      ? { url_ia_externa: String(overrides.url_ia_externa).trim() }
      : {}),
    ...(overrides.modelo_ia_externa
      ? { modelo_ia_externa: String(overrides.modelo_ia_externa).trim() }
      : {}),
    ...(overrides.api_key_externa && String(overrides.api_key_externa).trim()
      ? { api_key_externa: String(overrides.api_key_externa).trim() }
      : {}),
  }

  const promptPrueba = 'Responde únicamente con el JSON {"ok": true}'

  const resultadoOllama = { activo: false, ms: 0, mensaje: '' }
  const t0 = Date.now()
  try {
    const r = await consultarOllamaTexto({
      cfg,
      prompt: promptPrueba,
      temperature: 0,
      timeoutMs: 12000,
      formatoJson: true,
      numCtx: 1024,
      numPredict: 40,
    })
    resultadoOllama.activo = true
    resultadoOllama.ms = Date.now() - t0
    resultadoOllama.mensaje = `Conectado (${r.motor})`
  } catch (err) {
    resultadoOllama.ms = Date.now() - t0
    resultadoOllama.mensaje = err instanceof Error ? err.message : 'Ollama no disponible'
  }

  const resultadoExterna = {
    configurada: Boolean(String(cfg.api_key_externa || '').trim()),
    activo: false,
    ms: 0,
    mensaje: 'Sin API Key configurada',
  }
  const fnExterna = resolverFuncionExterna(cfg)
  if (fnExterna) {
    const t1 = Date.now()
    try {
      const r = await fnExterna({
        cfg,
        prompt: promptPrueba,
        temperature: 0,
        timeoutMs: 15000,
        formatoJson: true,
      })
      resultadoExterna.activo = true
      resultadoExterna.ms = Date.now() - t1
      resultadoExterna.mensaje = `Conectado (${r.motor})`
    } catch (err) {
      resultadoExterna.ms = Date.now() - t1
      resultadoExterna.mensaje = err instanceof Error ? err.message : 'Error de conexión externa'
    }
  }

  return {
    ollama: resultadoOllama,
    externa: resultadoExterna,
  }
}

export default {
  generarTextoIaUnificado,
  generarJsonIaUnificado,
  probarConexionMotoresIa,
}
