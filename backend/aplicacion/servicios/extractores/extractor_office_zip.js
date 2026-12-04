// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractores/extractor_office_zip.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Lee contenedores ZIP de Office en Node.js puro (mediante directorio central
//   EOCD + `node:zlib`) y extrae el texto estructurado completo de documentos
//   Word (`.docx`), presentaciones PowerPoint (`.pptx`) y libros Excel (`.xlsx`).
//
// ¿Con qué otros archivos se conecta?
//   - Es consumido por: `servicios/extractor_archivos.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y CONSTANTES]:
import zlib from 'node:zlib'

export const MAX_CARACTERES_TRANSCRIPCION = 80000

// [BLOQUE 2 - DECODIFICACIÓN XML Y LECTOR ZIP NATIVO (EOCD)]:
export function decodificarEntidadesXml(texto = '') {
  return String(texto || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9A-Fa-f]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16)
      return Number.isNaN(code) ? '' : String.fromCodePoint(code)
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10)
      return Number.isNaN(code) ? '' : String.fromCodePoint(code)
    })
}

export function leerEntradasZip(bufferZip) {
  const entradas = new Map()
  if (!Buffer.isBuffer(bufferZip) || bufferZip.length < 22) return entradas

  const limiteBusqueda = Math.max(0, bufferZip.length - 65557)
  let posEocd = -1
  for (let i = bufferZip.length - 22; i >= limiteBusqueda; i -= 1) {
    if (bufferZip.readUInt32LE(i) === 0x06054b50) {
      posEocd = i
      break
    }
  }
  if (posEocd === -1) return entradas

  const totalEntradas = bufferZip.readUInt16LE(posEocd + 10)
  let cursor = bufferZip.readUInt32LE(posEocd + 16)

  for (let idx = 0; idx < totalEntradas && cursor + 46 <= bufferZip.length; idx += 1) {
    if (bufferZip.readUInt32LE(cursor) !== 0x02014b50) break
    const metodoCompresion = bufferZip.readUInt16LE(cursor + 10)
    const tamComprimido = bufferZip.readUInt32LE(cursor + 20)
    const lenNombre = bufferZip.readUInt16LE(cursor + 28)
    const lenExtra = bufferZip.readUInt16LE(cursor + 30)
    const lenComentario = bufferZip.readUInt16LE(cursor + 32)
    const offsetLocal = bufferZip.readUInt32LE(cursor + 42)

    const nombre = bufferZip.toString('utf8', cursor + 46, cursor + 46 + lenNombre)
    cursor += 46 + lenNombre + lenExtra + lenComentario

    if (offsetLocal + 30 > bufferZip.length) continue
    if (bufferZip.readUInt32LE(offsetLocal) !== 0x04034b50) continue

    const localLenNombre = bufferZip.readUInt16LE(offsetLocal + 26)
    const localLenExtra = bufferZip.readUInt16LE(offsetLocal + 28)
    const inicioDatos = offsetLocal + 30 + localLenNombre + localLenExtra
    if (inicioDatos + tamComprimido > bufferZip.length) continue

    const datosComprimidos = bufferZip.subarray(inicioDatos, inicioDatos + tamComprimido)
    try {
      if (metodoCompresion === 0) {
        entradas.set(nombre, datosComprimidos)
      } else if (metodoCompresion === 8) {
        entradas.set(nombre, zlib.inflateRawSync(datosComprimidos))
      }
    } catch {
      // Ignorar entrada dañada y continuar con el resto
    }
  }

  return entradas
}

function ordenarPorNumeroArchivo(a, b) {
  const numA = Number(a.match(/(\d+)/)?.[1] || 0)
  const numB = Number(b.match(/(\d+)/)?.[1] || 0)
  return numA - numB || a.localeCompare(b)
}

// [BLOQUE 3 - EXTRACTORES WORD (.DOCX), POWERPOINT (.PPTX) Y EXCEL (.XLSX)]:
export function extraerTextoDocx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)
  const archivosXml = Array.from(entradas.keys())
    .filter((k) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(k))
    .sort((a, b) => {
      if (a === 'word/document.xml') return -1
      if (b === 'word/document.xml') return 1
      return ordenarPorNumeroArchivo(a, b)
    })

  const secciones = []
  for (const ruta of archivosXml) {
    const xml = entradas.get(ruta)?.toString('utf8') || ''
    if (!xml) continue
    const texto = decodificarEntidadesXml(
      xml
        .replace(/<w:tab\b[^>]*\/>/g, ' ')
        .replace(/<w:br\b[^>]*\/>/g, '\n')
        .replace(/<\/w:tc>/g, ' | ')
        .replace(/<\/w:tr>/g, '\n')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<[^>]+>/g, ''),
    )
      .split(/\r?\n/)
      .map((l) => l.replace(/\s*\|\s*$/, '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n')

    if (texto) secciones.push(texto)
  }

  return secciones.join('\n\n').slice(0, MAX_CARACTERES_TRANSCRIPCION)
}

export function extraerTextoPptx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)
  const slides = Array.from(entradas.keys())
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort(ordenarPorNumeroArchivo)

  const notasMap = new Map()
  for (const k of entradas.keys()) {
    const m = k.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/i)
    if (m) notasMap.set(Number(m[1]), entradas.get(k)?.toString('utf8') || '')
  }

  const bloques = []
  for (let i = 0; i < slides.length; i += 1) {
    const ruta = slides[i]
    const numSlide = Number(ruta.match(/slide(\d+)\.xml$/i)?.[1] || i + 1)
    const xml = entradas.get(ruta)?.toString('utf8') || ''
    const parrafos = []

    for (const mp of xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)) {
      const textos = Array.from(mp[1].matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)).map((mt) =>
        decodificarEntidadesXml(mt[1]),
      )
      const linea = textos.join('').replace(/\s+/g, ' ').trim()
      if (linea) parrafos.push(linea)
    }

    const xmlNota = notasMap.get(numSlide) || ''
    const notasLineas = []
    if (xmlNota) {
      for (const mt of xmlNota.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)) {
        const val = decodificarEntidadesXml(mt[1]).trim()
        if (val && !/^\d+$/.test(val)) notasLineas.push(val)
      }
    }

    if (parrafos.length > 0 || notasLineas.length > 0) {
      let bloque = `[Diapositiva ${numSlide}]\n${parrafos.join('\n')}`
      if (notasLineas.length > 0) bloque += `\nNotas: ${notasLineas.join(' ')}`
      bloques.push(bloque.trim())
    }
  }

  return bloques.join('\n\n').slice(0, MAX_CARACTERES_TRANSCRIPCION)
}

export function extraerTextoXlsx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)
  const sharedStrings = []
  const xmlShared = entradas.get('xl/sharedStrings.xml')?.toString('utf8') || ''
  if (xmlShared) {
    for (const msi of xmlShared.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const partes = Array.from(msi[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)).map((mt) =>
        decodificarEntidadesXml(mt[1]),
      )
      sharedStrings.push(partes.join('').replace(/\s+/g, ' ').trim())
    }
  }

  const nombresHojas = []
  const xmlWb = entradas.get('xl/workbook.xml')?.toString('utf8') || ''
  if (xmlWb) {
    for (const ms of xmlWb.matchAll(/<sheet\b[^>]*name="([^"]+)"/g)) {
      nombresHojas.push(decodificarEntidadesXml(ms[1]))
    }
  }

  const hojas = Array.from(entradas.keys())
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort(ordenarPorNumeroArchivo)

  const salidaHojas = []
  for (let idx = 0; idx < hojas.length; idx += 1) {
    const xmlHoja = entradas.get(hojas[idx])?.toString('utf8') || ''
    const nombreHoja = nombresHojas[idx] || `Hoja ${idx + 1}`
    const filas = []

    for (const mr of xmlHoja.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const celdas = []
      for (const mc of mr[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const tipoCelda = mc[1]?.match(/\bt="([^"]+)"/)?.[1] || ''
        const cuerpo = mc[2] || ''
        let valor = ''
        if (tipoCelda === 's') {
          const idxStr = Number(cuerpo.match(/<v>([\s\S]*?)<\/v>/)?.[1] || -1)
          if (idxStr >= 0 && idxStr < sharedStrings.length) valor = sharedStrings[idxStr]
        } else if (tipoCelda === 'inlineStr') {
          valor = Array.from(cuerpo.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g))
            .map((mt) => decodificarEntidadesXml(mt[1]))
            .join('')
            .trim()
        } else {
          const vMatch = cuerpo.match(/<v>([\s\S]*?)<\/v>/)
          if (vMatch) valor = decodificarEntidadesXml(vMatch[1]).trim()
        }
        if (valor) celdas.push(valor)
      }
      if (celdas.length > 0) filas.push(celdas.join(' | '))
    }

    if (filas.length > 0) salidaHojas.push(`[Hoja: ${nombreHoja}]\n${filas.join('\n')}`)
  }

  return salidaHojas.join('\n\n').slice(0, MAX_CARACTERES_TRANSCRIPCION)
}
