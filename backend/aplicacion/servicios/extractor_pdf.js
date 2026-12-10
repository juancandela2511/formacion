// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractor_pdf.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Orquesta la extracción de texto de archivos PDF en Node.js puro resolviendo
//   tablas `ToUnicode` CMap por fuente, streams comprimidos `FlateDecode` y
//   `Object Streams` (`/ObjStm`), además de detectar cadenas binarias corruptas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `extraerTextoDeOperadoresPdf` e `indexarObjetosYFuentesPdf` desde:
//     `./extractores/descompresor_flujos_pdf.js`.
//   - Es utilizado por: `extractor_archivos.js` y rutas del coordinador.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import {
  extraerTextoDeOperadoresPdf,
  indexarObjetosYFuentesPdf,
} from './extractores/descompresor_flujos_pdf.js'

// [BLOQUE 2 - FILTRADO DE LÍNEAS LEGIBLES Y DETECCIÓN DE BASURA BINARIA]:
function esLineaLegible(linea) {
  const limpia = String(linea || '').trim()
  if (limpia.length < 2) return false
  if (/^(\/[A-Za-z0-9]+|obj|endobj|xref|trailer|startxref|\d+\s+\d+\s+R)$/.test(limpia)) {
    return false
  }
  const letras = (limpia.match(/[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9]/g) || []).length
  return letras / limpia.length >= 0.45
}

export function pareceBasuraBinaria(texto = '') {
  const limpio = String(texto || '').trim()
  if (limpio.length < 12) return false
  const simbolosRaros = (limpio.match(/[\^~{}\[\]|\\<>`@#$%&*=_]/g) || []).length
  if (simbolosRaros / limpio.length > 0.08) return true
  const tokens = limpio.split(/\s+/).filter(Boolean)
  if (tokens.length >= 10) {
    const cortos = tokens.filter((t) => t.length <= 2).length
    if (cortos / tokens.length > 0.55) return true
  }
  return false
}

// [BLOQUE 3 - EXTRACCIÓN PRINCIPAL DESDE BUFFER O BASE64]:
export function extraerTextoDePdfBuffer(bufferPdf) {
  if (!bufferPdf || !Buffer.isBuffer(bufferPdf) || bufferPdf.length === 0) {
    return ''
  }

  const {
    streamsOrdenados,
    mapaFuentesPorStreamObj,
    mapaCmapPorFuenteGlobal,
    mapaFallback,
  } = indexarObjetosYFuentesPdf(bufferPdf)

  const lineasTotales = []
  for (const { numObj, textoStream } of streamsOrdenados) {
    const mapaFuentes = mapaFuentesPorStreamObj.get(numObj) || mapaCmapPorFuenteGlobal
    const extraidas = extraerTextoDeOperadoresPdf(textoStream, mapaFuentes, mapaFallback)
    for (const l of extraidas) {
      if (esLineaLegible(l)) {
        lineasTotales.push(l)
      }
    }
  }

  const unicas = []
  for (const l of lineasTotales) {
    if (unicas[unicas.length - 1] !== l) {
      unicas.push(l)
    }
  }

  return unicas.join('\n').trim().slice(0, 500000)
}

export function extraerTextoDePdfBase64(base64ODataUrl = '') {
  const limpio = String(base64ODataUrl || '').trim()
  if (!limpio) return ''
  const soloBase64 = limpio.includes(',') ? limpio.split(',')[1] : limpio
  try {
    const buf = Buffer.from(soloBase64, 'base64')
    return extraerTextoDePdfBuffer(buf)
  } catch {
    return ''
  }
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
export default {
  extraerTextoDePdfBuffer,
  extraerTextoDePdfBase64,
  pareceBasuraBinaria,
}
