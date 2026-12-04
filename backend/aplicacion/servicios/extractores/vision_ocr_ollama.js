// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractores/vision_ocr_ollama.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Transcribe imágenes adjuntas (`.png`, `.jpg`, `.webp`, `.gif`, `.bmp`) usando
//   modelos multimodales con capacidad de visión instalados en Ollama (`llava`,
//   `llama3.2-vision`, `qwen2.5vl`, `gemma3`, `minicpm`, `pixtral`, etc.).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `configuracion/ajustes.js`.
//   - Es consumido por: `servicios/extractor_archivos.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import { ajustes } from '../../configuracion/ajustes.js'

// [BLOQUE 2 - TRANSCRIPCIÓN OCR MULTIMODAL CON OLLAMA VISIÓN]:
// Descubre modelos con visión disponibles en `/api/tags` y extrae el texto íntegro.
export async function transcribirImagenConOllamaVision(base64Puro) {
  const modelosCandidatos = []

  try {
    const ctrlTags = new AbortController()
    const tTags = setTimeout(() => ctrlTags.abort(), 3000)
    const respTags = await fetch(`${ajustes.URL_OLLAMA}/api/tags`, { signal: ctrlTags.signal })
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
    // Continuar con el modelo principal configurado si /api/tags no responde
  }

  if (ajustes.MODELO_OLLAMA && !modelosCandidatos.includes(ajustes.MODELO_OLLAMA)) {
    modelosCandidatos.push(ajustes.MODELO_OLLAMA)
  }

  for (const modelo of modelosCandidatos) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 60000)
    try {
      const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: modelo,
          prompt:
            'Transcribe por completo y con exactitud TODO el texto, títulos, subtítulos, estados, definiciones, viñetas y tablas visibles en esta imagen en español. No resumas ni omitas ningún dato.',
          images: [base64Puro],
          stream: false,
          options: { temperature: 0.1 },
        }),
      })
      clearTimeout(timer)
      if (!resp.ok) continue
      const json = await resp.json()
      const texto = String(json.response || '').trim()
      if (texto.length >= 15) {
        return { texto, modelo_usado: modelo }
      }
    } catch {
      clearTimeout(timer)
    }
  }

  return { texto: '', modelo_usado: '' }
}
