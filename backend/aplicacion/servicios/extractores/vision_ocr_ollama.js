// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractores/vision_ocr_ollama.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Transcribe imágenes adjuntas y páginas de PDF escaneadas usando modelos con
//   visión instalados en Ollama local (`llama3.2-vision`, `llava`, `qwen2.5vl`,
//   `gemma3`, etc.) y, si el modo híbrido tiene Gemini configurado y Ollama no
//   cuenta con modelo de visión, usa Gemini Visión automáticamente.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `obtenerConfiguracionIa` desde: `../../modelos/materiales/configuracion_ia_repositorio.js`.
//   - Es consumido por: `servicios/extractor_archivos.js`.
// ==============================================================================

import { obtenerConfiguracionIa } from '../../modelos/materiales/configuracion_ia_repositorio.js'

const PROMPT_OCR_COMPLETO =
  'Actúa como un escáner OCR de alta precisión. Transcribe ÍNTEGRAMENTE y palabra por palabra TODO el texto visible en esta imagen en español: títulos, numeraciones, preguntas completas, opciones (A, B, C, D), respuestas correctas, notas y tablas. No resumas ni omitas absolutamente nada.'

async function transcribirConGeminiVision(cfg, base64Puro, mimeType = 'image/jpeg') {
  const apiKey = String(cfg.api_key_externa || '').trim()
  if (!apiKey || cfg.proveedor_externo !== 'gemini') return null

  const modelo = String(cfg.modelo_ia_externa || 'gemini-2.5-flash').trim()
  const baseUrl = String(
    cfg.url_ia_externa || 'https://generativelanguage.googleapis.com/v1beta',
  )
    .trim()
    .replace(/\/+$/, '')

  const endpoint = baseUrl.includes(':generateContent')
    ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey)}`
    : `${baseUrl}/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(apiKey)}`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000)
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: PROMPT_OCR_COMPLETO },
              {
                inlineData: {
                  mimeType: mimeType || 'image/jpeg',
                  data: base64Puro,
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.05 },
      }),
    })
    if (!resp.ok) return null
    const json = await resp.json()
    const texto = String(
      json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '',
    ).trim()
    if (texto.length >= 10) {
      return { texto, modelo_usado: `Gemini Visión (${modelo})` }
    }
    return null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// Descubre modelos con visión disponibles en Ollama y extrae el texto íntegro.
export async function transcribirImagenConOllamaVision(base64Puro, mimeType = 'image/jpeg') {
  const cfg = await obtenerConfiguracionIa({ incluirSecreto: true })
  const urlOllama = String(cfg.url_ollama || 'http://localhost:11434').replace(/\/+$/, '')

  // Si el usuario eligió IA externa prioritaria y tiene Gemini, ir directo a Gemini Visión
  if (cfg.modo_ia === 'externa_prioritaria') {
    const resGemini = await transcribirConGeminiVision(cfg, base64Puro, mimeType)
    if (resGemini) return resGemini
  }

  const modelosCandidatos = []

  try {
    const ctrlTags = new AbortController()
    const tTags = setTimeout(() => ctrlTags.abort(), 3000)
    const respTags = await fetch(`${urlOllama}/api/tags`, { signal: ctrlTags.signal })
    clearTimeout(tTags)
    if (respTags.ok) {
      const jsonTags = await respTags.json()
      const modelos = Array.isArray(jsonTags.models) ? jsonTags.models : []
      for (const m of modelos) {
        const nombre = String(m.name || '').trim()
        if (/vision|llava|vl|gemma3|minicpm|moondream|bakllava|pixtral/i.test(nombre)) {
          modelosCandidatos.push(nombre)
        }
      }
    }
  } catch {
    // Continuar con respaldo si /api/tags no responde
  }

  for (const modelo of modelosCandidatos) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 60000)
    try {
      const resp = await fetch(`${urlOllama}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: modelo,
          prompt: PROMPT_OCR_COMPLETO,
          images: [base64Puro],
          stream: false,
          options: { temperature: 0.1 },
        }),
      })
      clearTimeout(timer)
      if (!resp.ok) continue
      const json = await resp.json()
      const texto = String(json.response || '').trim()
      if (texto.length >= 10) {
        return { texto, modelo_usado: `Ollama Visión (${modelo})` }
      }
    } catch {
      clearTimeout(timer)
    }
  }

  // En modo híbrido, si Ollama no tiene modelo de visión, usar Gemini Visión si está configurado
  if (cfg.modo_ia !== 'solo_ollama') {
    const resGemini = await transcribirConGeminiVision(cfg, base64Puro, mimeType)
    if (resGemini) return resGemini
  }

  return { texto: '', modelo_usado: '' }
}
