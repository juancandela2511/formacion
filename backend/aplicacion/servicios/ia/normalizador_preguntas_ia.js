// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/normalizador_preguntas_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Equilibra longitudes y orden aleatorio de preguntas interactivas para video
//   y juegos, filtra alucinaciones verificando coherencia con las palabras clave
//   del material real y resume oraciones completas sin cortar frases.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades de texto desde: `./procesador_texto_ia.js`.
//   - Importa `generarJsonIaUnificado` desde: `../proveedor_ia.js`.
//   - Consumido por: `./generador_video_ia.js`, `./generador_juegos_ia.js` y
//     `servicio_juegos_video_ia.js`.
// ==============================================================================

import { generarJsonIaUnificado } from '../proveedor_ia.js'
import {
  capitalizar,
  extraerPalabrasClaveDesdeTexto,
  limpiarPrefijoComando,
  normalizarComparacion,
  recortarEnPalabra,
} from './procesador_texto_ia.js'

// [BLOQUE 1 - EQUILIBRADO Y COHERENCIA DE PREGUNTAS]:
function mezclarOpciones(opciones = [], indiceCorrecto = 0) {
  const pares = opciones.map((texto, idx) => ({
    texto,
    esCorrecta: idx === indiceCorrecto,
  }))
  for (let i = pares.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pares[i], pares[j]] = [pares[j], pares[i]]
  }
  return {
    opciones: pares.map((p) => p.texto),
    indice_correcto: Math.max(0, pares.findIndex((p) => p.esCorrecta)),
  }
}

export function normalizarPreguntaCortaYEquilibrada(preguntaObj, cantidadOpciones = 3) {
  if (!preguntaObj || !preguntaObj.pregunta || !Array.isArray(preguntaObj.opciones)) {
    return null
  }

  let preguntaLimpia = String(preguntaObj.pregunta)
    .replace(
      /^(verificaci[oó]n r[aá]pida|pausa de verificaci[oó]n|pregunta r[aá]pida|seg[uú]n lo visto en la primera mitad)[^:¿]*[:\-]?\s*/i,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim()

  if (preguntaLimpia.length > 96) {
    const tieneCierre = preguntaLimpia.endsWith('?')
    preguntaLimpia = recortarEnPalabra(preguntaLimpia.replace(/\?$/, ''), 92, false)
    if (tieneCierre || preguntaLimpia.startsWith('¿')) preguntaLimpia = `${preguntaLimpia}?`
  }
  if (preguntaLimpia.startsWith('¿') && !preguntaLimpia.endsWith('?')) {
    preguntaLimpia = `${preguntaLimpia}?`
  }

  const rawOpciones = preguntaObj.opciones
    .slice(0, cantidadOpciones)
    .map((o) =>
      String(o || '')
        .replace(/^[A-D1-4][\)\.\-:]\s*/i, '')
        .replace(/\s+/g, ' ')
        .replace(/\.+$/, '')
        .trim(),
    )
    .filter(Boolean)

  if (rawOpciones.length < cantidadOpciones) return null

  const indiceOriginal = Math.min(
    rawOpciones.length - 1,
    Math.max(0, Number(preguntaObj.indice_correcto || 0)),
  )
  let opcionesEquilibradas = rawOpciones.map((op) => capitalizar(recortarEnPalabra(op, 62, false)))
  const minLen = Math.min(...opcionesEquilibradas.map((o) => o.length))
  const maxPermitido = Math.max(36, Math.min(62, minLen + 18))

  opcionesEquilibradas = opcionesEquilibradas.map((op) =>
    op.length > maxPermitido ? capitalizar(recortarEnPalabra(op, maxPermitido, false)) : op,
  )

  const mezclada = mezclarOpciones(opcionesEquilibradas, indiceOriginal)
  return {
    pregunta: preguntaLimpia,
    opciones: mezclada.opciones,
    indice_correcto: mezclada.indice_correcto,
    explicacion: recortarEnPalabra(
      String(preguntaObj.explicacion || 'Correcto, esa es la idea principal vista en el material.').trim(),
      115,
      false,
    ),
  }
}

export function esCoherenteConTema(textoCandidato = '', palabrasClaveTema = [], textoEscenas = '') {
  const normCandidato = normalizarComparacion(textoCandidato)
  if (!normCandidato || normCandidato.length < 10) return false
  const tokensEscenas = extraerPalabrasClaveDesdeTexto(textoEscenas, 4, 16)
  const universo = Array.from(new Set([...palabrasClaveTema, ...tokensEscenas])).map((w) =>
    w.toLowerCase(),
  )
  if (universo.length === 0) return true

  for (const token of universo) {
    const raiz = token.length >= 6 ? token.slice(0, token.length - 1) : token
    if (normCandidato.includes(raiz)) return true
  }
  return false
}

// [BLOQUE 2 - SÍNTESIS DE ORACIONES Y LLAMADO JSON UNIFICADO]:
export async function consultarOllamaJson(prompt, timeoutMs = 40000) {
  const { datos } = await generarJsonIaUnificado({ prompt, temperature: 0.2, timeoutMs })
  return datos || {}
}

export function limpiarOracionCompleta(oracion = '') {
  let s = limpiarPrefijoComando(oracion)
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\s+/g, ' ')
    .replace(/^[,;:\-–—\s]+/, '')
    .trim()
  if (!s) return ''
  s = capitalizar(s)
  return /[.!?]$/.test(s) ? s : `${s}.`
}

export function resumirIdeaCompleta(oracion = '') {
  const s = limpiarOracionCompleta(oracion).replace(/\.$/, '')
  if (!s) return ''
  if (s.length <= 92) return s

  const sinParentesisLargos = s.replace(/\s*\([^)]{18,}\)/g, '').replace(/\s+/g, ' ').trim()
  if (sinParentesisLargos.length >= 18 && sinParentesisLargos.length <= 95) {
    return capitalizar(sinParentesisLargos)
  }

  const partes = sinParentesisLargos.split(/\s*[;:]\s*/).map((p) => p.trim()).filter((p) => p.length >= 16)
  if (partes.length >= 2) {
    const conDatos = partes.find((p) => /\d/.test(p) && p.length <= 95) || partes[0]
    if (conDatos.length <= 95) return capitalizar(conDatos)
  }

  const comaIdx = sinParentesisLargos.lastIndexOf(',', 95)
  if (comaIdx >= 35) return capitalizar(sinParentesisLargos.slice(0, comaIdx).trim())
  return capitalizar(recortarEnPalabra(sinParentesisLargos, 92, false))
}
