// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/proveedor_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Unifica la generación con Inteligencia Artificial soportando:
//   1. **Ollama local / Docker** (`URL_OLLAMA`, `MODELO_OLLAMA`)
//   2. **API externa Google Gemini** (`GEMINI_API_KEY`, `GEMINI_MODELO`)
//   3. **API externa compatible con OpenAI** (Groq, OpenAI, DeepSeek, OpenRouter:
//      `IA_EXTERNA_API_KEY`, `IA_EXTERNA_URL`, `IA_EXTERNA_MODELO`)
//
//   Según `IA_PRIORIDAD`:
//   - `ollama_luego_externa` (por defecto): intenta Ollama y, si le falta
//     potencia, se demora o no está disponible, salta automáticamente a la API externa.
//   - `externa_luego_ollama`: usa primero la API externa (más rápida/potente) y
//     deja Ollama como respaldo local.
// ==============================================================================

import { ajustes } from '../configuracion/ajustes.js'

async function consultarOllamaTexto({ prompt, temperature = 0.2, timeoutMs = 45000, formatoJson = false }) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const cuerpo = {
      model: ajustes.MODELO_OLLAMA,
      prompt,
      stream: false,
      options: {
        temperature,
        num_ctx: 16384,
        num_predict: 2048,
      },
    }
    if (formatoJson) cuerpo.format = 'json'

    const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify(cuerpo),
    })
    if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}`)
    const json = await resp.json()
    const texto = String(json.response || '').trim()
    if (!texto) throw new Error('Ollama devolvió respuesta vacía.')
    return { texto, motor: `Ollama (${ajustes.MODELO_OLLAMA})` }
  } finally {
    clearTimeout(timer)
  }
}

async function consultarGeminiTexto({ prompt, temperature = 0.2, timeoutMs = 45000, formatoJson = false }) {
  if (!ajustes.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY no configurada.')
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const modelo = ajustes.GEMINI_MODELO || 'gemini-2.0-flash'
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(ajustes.GEMINI_API_KEY)}`
    const generationConfig = { temperature }
    if (formatoJson) generationConfig.responseMimeType = 'application/json'

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      }),
    })
    if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`)
    const json = await resp.json()
    const texto = String(
      json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '',
    ).trim()
    if (!texto) throw new Error('Gemini devolvió respuesta vacía.')
    return { texto, motor: `Gemini API (${modelo})` }
  } finally {
    clearTimeout(timer)
  }
}

async function consultarOpenAiCompatibleTexto({
  prompt,
  temperature = 0.2,
  timeoutMs = 45000,
  formatoJson = false,
}) {
  if (!ajustes.IA_EXTERNA_API_KEY || !ajustes.IA_EXTERNA_URL) {
    throw new Error('API externa compatible con OpenAI no configurada.')
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const urlBase = ajustes.IA_EXTERNA_URL.replace(/\/+$/, '')
    const endpoint = urlBase.endsWith('/chat/completions')
      ? urlBase
      : `${urlBase}/chat/completions`

    const cuerpo = {
      model: ajustes.IA_EXTERNA_MODELO || 'llama-3.3-70b-versatile',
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
        Authorization: `Bearer ${ajustes.IA_EXTERNA_API_KEY}`,
      },
      signal: ctrl.signal,
      body: JSON.stringify(cuerpo),
    })
    if (!resp.ok) throw new Error(`API Externa HTTP ${resp.status}`)
    const json = await resp.json()
    const texto = String(json?.choices?.[0]?.message?.content || '').trim()
    if (!texto) throw new Error('API externa devolvió respuesta vacía.')
    return { texto, motor: `IA Externa (${cuerpo.model})` }
  } finally {
    clearTimeout(timer)
  }
}

export async function generarTextoIaUnificado({
  prompt,
  temperature = 0.2,
  timeoutMs = 45000,
  formatoJson = false,
}) {
  const tieneGemini = Boolean(ajustes.GEMINI_API_KEY)
  const tieneOpenAiCompat = Boolean(ajustes.IA_EXTERNA_API_KEY && ajustes.IA_EXTERNA_URL)

  const proveedoresExternos = []
  if (tieneGemini) proveedoresExternos.push(consultarGeminiTexto)
  if (tieneOpenAiCompat) proveedoresExternos.push(consultarOpenAiCompatibleTexto)

  const orden =
    ajustes.IA_PRIORIDAD === 'externa_luego_ollama'
      ? [...proveedoresExternos, consultarOllamaTexto]
      : [consultarOllamaTexto, ...proveedoresExternos]

  let ultimoError = new Error('Ningún motor de IA respondió.')
  for (const fn of orden) {
    try {
      return await fn({ prompt, temperature, timeoutMs, formatoJson })
    } catch (err) {
      ultimoError = err instanceof Error ? err : new Error(String(err))
    }
  }
  throw ultimoError
}

export async function generarJsonIaUnificado({ prompt, temperature = 0.2, timeoutMs = 45000 }) {
  const { texto, motor } = await generarTextoIaUnificado({
    prompt,
    temperature,
    timeoutMs,
    formatoJson: true,
  })
  const inicio = texto.indexOf('{')
  const fin = texto.lastIndexOf('}')
  if (inicio === -1 || fin === -1 || fin <= inicio) {
    throw new Error('La IA no devolvió un bloque JSON válido.')
  }
  const datos = JSON.parse(texto.slice(inicio, fin + 1))
  return { datos, motor }
}

export default {
  generarTextoIaUnificado,
  generarJsonIaUnificado,
}
