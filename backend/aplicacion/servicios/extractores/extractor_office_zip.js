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

export const MAX_CARACTERES_TRANSCRIPCION = 500000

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

function construirMapaFormatosNumeracion(xmlNumbering = '') {
  const abstractFormats = new Map()
  for (const mAbs of xmlNumbering.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)) {
    const absId = mAbs[1]
    const niveles = new Map()
    for (const mLvl of mAbs[2].matchAll(/<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const ilvl = Number(mLvl[1])
      const fmt = mLvl[2].match(/<w:numFmt\b[^>]*w:val="([^"]+)"/)?.[1] || 'decimal'
      niveles.set(ilvl, fmt)
    }
    abstractFormats.set(absId, niveles)
  }

  const numIdAFormatos = new Map()
  for (const mNum of xmlNumbering.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g)) {
    const numId = mNum[1]
    const absId = mNum[2].match(/<w:abstractNumId\b[^>]*w:val="(\d+)"/)?.[1]
    if (absId && abstractFormats.has(absId)) {
      numIdAFormatos.set(numId, abstractFormats.get(absId))
    }
  }
  return numIdAFormatos
}

function formatearMarcadorLista(fmt, contador) {
  if (fmt === 'lowerLetter') {
    return `${String.fromCharCode(96 + ((contador - 1) % 26) + 1)}. `
  }
  if (fmt === 'upperLetter') {
    return `${String.fromCharCode(64 + ((contador - 1) % 26) + 1)}. `
  }
  if (fmt === 'bullet') return ''
  return `${contador}. `
}

function esLineaRuidoEncabezado(linea = '') {
  const l = String(linea || '').replace(/^\|+\s*/, '').trim()
  if (!l) return true
  if (/^[_.\-=]{4,}$/.test(l)) return true
  if (/^(fecha|nombre|apellidos|c[oó]d\.?|c[oó]digo|organizaci[oó]n|presencial|virtual|modalidad|n[oº°]\.?\s*\d*|versi[oó]n|p[aá]gina\s*\d+|firma|documento|c[eé]dula|dni|cargo|evaluador|formador)\s*:?\s*[_\s\d\-/.]*$/i.test(l)) {
    return true
  }
  if (/^cuestionario\b/i.test(l) && l.length < 90) return true
  return false
}

/**
 * Limpia ruido de encabezados/fechas y, si detecta un cuestionario o base de preguntas,
 * enumera ordenadamente cada pregunta (1., 2., 3...) y sus opciones (a., b., c., d.).
 */
const MARCADOR_INTERNO_CORRECTA = '<<RESPUESTA_MARCADA>>'

function detectarParrafoMarcadoDocx(bloqueP = '') {
  let charsTotales = 0
  let charsMarcados = 0

  // Revisar sombreado a nivel de párrafo (<w:pPr><w:shd .../>)
  const pPr = bloqueP.match(/<w:pPr\b[^>]*>([\s\S]*?)<\/w:pPr>/)?.[1] || ''
  const parrafoSombreado = /<w:shd\b[^>]*w:fill="(?!auto|FFFFFF|ffffff|000000)[0-9A-Fa-f]{6}"/i.test(pPr)

  for (const mr of bloqueP.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
    const cuerpoR = mr[1]
    const textoRun = decodificarEntidadesXml(
      cuerpoR.replace(/<w:tab\b[^>]*\/>/g, ' ').replace(/<[^>]+>/g, ''),
    ).trim()
    if (!textoRun) continue
    // Ignorar prefijos sueltos como "a.", "b)", "1." para no confundir viñetas en negrilla
    if (/^(?:[a-e]|\d{1,3})[\)\.\-:]?$/i.test(textoRun)) continue

    const rPr = cuerpoR.match(/<w:rPr\b[^>]*>([\s\S]*?)<\/w:rPr>/)?.[1] || ''
    const esNegrilla =
      /<w:b(?:\s+w:val="(?:true|1)")?\s*\/>/i.test(rPr) &&
      !/<w:b\s+w:val="(?:false|0)"\s*\/>/i.test(rPr)
    const esResaltado = /<w:highlight\b[^>]*w:val="(?!none)[^"]+"/i.test(rPr)
    const esSombreado = /<w:shd\b[^>]*w:fill="(?!auto|FFFFFF|ffffff|000000)[0-9A-Fa-f]{6}"/i.test(rPr)
    const esColor =
      /<w:color\b[^>]*w:val="(?!auto|000000|111111|222222|333333|444444|555555)[0-9A-Fa-f]{6}"/i.test(
        rPr,
      )
    const esSubrayado = /<w:u\b[^>]*w:val="(?!none)[^"]+"/i.test(rPr)

    const len = textoRun.length
    charsTotales += len
    if (parrafoSombreado || esNegrilla || esResaltado || esSombreado || esColor || esSubrayado) {
      charsMarcados += len
    }
  }

  return charsTotales >= 2 && charsMarcados / charsTotales >= 0.6
}

function extraerYLimpiarMarcaCorrecta(texto = '') {
  let limpio = String(texto || '').trim()
  let marcada = false

  if (limpio.includes(MARCADOR_INTERNO_CORRECTA)) {
    marcada = true
    limpio = limpio.replace(new RegExp(MARCADOR_INTERNO_CORRECTA, 'g'), '').trim()
  }
  if (/\[CORRECTA\]/i.test(limpio)) {
    marcada = true
    limpio = limpio.replace(/\s*\[CORRECTA\]\s*/gi, ' ').trim()
  }
  if (/(?:^\s*[\*✓✔✅]\s*|\s*[\*✓✔✅]\s*$|\(\s*correcta\s*\)|\[\s*x\s*\])/i.test(limpio)) {
    marcada = true
    limpio = limpio
      .replace(/^\s*[\*✓✔✅]\s*/g, '')
      .replace(/\s*[\*✓✔✅]\s*$/g, '')
      .replace(/\s*\(\s*correcta\s*\)\s*/gi, ' ')
      .replace(/\s*\[\s*x\s*\]\s*/gi, ' ')
      .trim()
  }

  return { texto: limpio.replace(/\s+/g, ' ').trim(), marcada }
}

export function limpiarYOrganizarTextoExtraido(textoCrudo = '') {
  const lineasCrudas = String(textoCrudo || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => {
      const sinMarca = l.replace(new RegExp(MARCADOR_INTERNO_CORRECTA, 'g'), '').trim()
      return sinMarca.length > 0 && !esLineaRuidoEncabezado(sinMarca)
    })

  if (lineasCrudas.length === 0) return ''

  const limpiarParaDeteccion = (l) =>
    l.replace(new RegExp(MARCADOR_INTERNO_CORRECTA, 'g'), '').replace(/\s*\[CORRECTA\]\s*/gi, '').trim()

  const esOpcionExplicita = (l) => /^[a-e][\)\.\-:]\s+\S/i.test(limpiarParaDeteccion(l))
  const esLineaRespuesta = (l) =>
    /^(respuesta|correcta|clave|soluci[oó]n)\s*:/i.test(limpiarParaDeteccion(l))
  const esNumeroPregunta = (l) =>
    /^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s+\S/i.test(limpiarParaDeteccion(l))
  const tieneInterrogacion = (l) => {
    const c = limpiarParaDeteccion(l)
    return /[¿?]/.test(c) && c.length >= 12 && !esOpcionExplicita(l)
  }
  const esEnunciadoDosPuntos = (l) => {
    const c = limpiarParaDeteccion(l)
    return c.endsWith(':') && c.length >= 22 && !esOpcionExplicita(l) && !esLineaRespuesta(l)
  }

  const esPreguntaExplicita = (l) =>
    esNumeroPregunta(l) || tieneInterrogacion(l) || esEnunciadoDosPuntos(l)

  const totalPreguntasDetectadas = lineasCrudas.filter(esPreguntaExplicita).length
  const totalOpcionesExplicitas = lineasCrudas.filter(esOpcionExplicita).length

  if (totalPreguntasDetectadas < 2 && totalOpcionesExplicitas < 4) {
    return lineasCrudas.map(limpiarParaDeteccion).join('\n').trim()
  }

  const bloques = []
  const encabezadoPrevio = []
  let numPregunta = 0
  let opcionesActuales = []
  let respuestaActual = ''
  let enunciadoActual = ''

  const cerrarBloque = () => {
    if (!enunciadoActual) return
    const lineasBloque = [`${numPregunta}. ${enunciadoActual}`]
    const totalMarcadas = opcionesActuales.filter((o) => o.marcada).length
    // Solo etiquetar [CORRECTA] si al menos 1 opción está marcada y NO todas (evita falsos positivos si todo el doc es negrilla)
    const usarMarca = totalMarcadas > 0 && totalMarcadas < opcionesActuales.length

    opcionesActuales.forEach((opt, idx) => {
      const letra = String.fromCharCode(97 + (idx % 26))
      const sufijo = usarMarca && opt.marcada ? ' [CORRECTA]' : ''
      lineasBloque.push(`${letra}. ${opt.texto}${sufijo}`)
    })
    if (respuestaActual) lineasBloque.push(respuestaActual)
    bloques.push(lineasBloque.join('\n'))
    enunciadoActual = ''
    opcionesActuales = []
    respuestaActual = ''
  }

  const iniciarNuevaPregunta = (linea) => {
    cerrarBloque()
    numPregunta += 1
    enunciadoActual = limpiarParaDeteccion(linea)
      .replace(/^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s*/i, '')
      .trim()
  }

  for (const linea of lineasCrudas) {
    if (esPreguntaExplicita(linea)) {
      iniciarNuevaPregunta(linea)
      continue
    }

    if (!enunciadoActual) {
      encabezadoPrevio.push(limpiarParaDeteccion(linea))
      continue
    }

    if (esLineaRespuesta(linea)) {
      respuestaActual = limpiarParaDeteccion(linea)
      continue
    }

    if (esOpcionExplicita(linea)) {
      const { texto, marcada } = extraerYLimpiarMarcaCorrecta(linea)
      const textoSinLetra = texto.replace(/^[a-e][\)\.\-:]\s*/i, '').trim()
      opcionesActuales.push({ texto: textoSinLetra, marcada })
      continue
    }

    if (opcionesActuales.length >= 4) {
      iniciarNuevaPregunta(linea)
      continue
    }

    const { texto, marcada } = extraerYLimpiarMarcaCorrecta(linea)
    opcionesActuales.push({ texto, marcada })
  }
  cerrarBloque()

  if (bloques.length < 2) {
    return lineasCrudas.map(limpiarParaDeteccion).join('\n')
  }
  return [...encabezadoPrevio, ...bloques].join('\n\n')
}

// [BLOQUE 3 - EXTRACTORES WORD (.DOCX), POWERPOINT (.PPTX) Y EXCEL (.XLSX)]:
export function extraerTextoDocx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)
  const xmlNumbering = entradas.get('word/numbering.xml')?.toString('utf8') || ''
  const mapaFormatos = construirMapaFormatosNumeracion(xmlNumbering)

  // Leer solo el cuerpo principal del documento (excluyendo encabezados/pies con códigos y fechas repetitivas)
  const archivosXml = Array.from(entradas.keys())
    .filter((k) => /^word\/(document|footnotes|endnotes)\.xml$/i.test(k))
    .sort((a, b) => {
      if (a === 'word/document.xml') return -1
      if (b === 'word/document.xml') return 1
      return ordenarPorNumeroArchivo(a, b)
    })

  const contadores = new Map()
  const lineas = []

  for (const ruta of archivosXml) {
    const xml = entradas.get(ruta)?.toString('utf8') || ''
    if (!xml) continue

    for (const mp of xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
      const bloqueP = mp[1]
      const textoCrudo = decodificarEntidadesXml(
        bloqueP
          .replace(/<w:tab\b[^>]*\/>/g, ' ')
          .replace(/<w:br\b[^>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, ''),
      )
        .replace(/\s+/g, ' ')
        .trim()

      if (!textoCrudo) continue

      const numId = bloqueP.match(/<w:numId\b[^>]*w:val="(\d+)"/)?.[1]
      const ilvlRaw = bloqueP.match(/<w:ilvl\b[^>]*w:val="(\d+)"/)?.[1]
      let prefijo = ''

      if (numId && numId !== '0') {
        const ilvl = Number(ilvlRaw || 0)
        const claveNivel = `${numId}:${ilvl}`
        const siguiente = (contadores.get(claveNivel) || 0) + 1
        contadores.set(claveNivel, siguiente)
        // Reiniciar subniveles (ej. a, b, c, d) cuando avanza el nivel superior (ej. 1, 2, 3)
        for (const k of Array.from(contadores.keys())) {
          const [idK, lvlK] = k.split(':')
          if (idK === numId && Number(lvlK) > ilvl) {
            contadores.delete(k)
          }
        }
        const fmt =
          mapaFormatos.get(numId)?.get(ilvl) || (ilvl > 0 ? 'lowerLetter' : 'decimal')
        // No duplicar prefijo si el usuario ya lo escribió a mano
        if (!/^(\d{1,3}[\)\.\-:]|[a-e][\)\.\-:])\s+/i.test(textoCrudo)) {
          prefijo = formatearMarcadorLista(fmt, siguiente)
        }
      }

      const estaMarcado = detectarParrafoMarcadoDocx(bloqueP)
      const sufijoMarca = estaMarcado ? ` ${MARCADOR_INTERNO_CORRECTA}` : ''
      lineas.push(`${prefijo}${textoCrudo}${sufijoMarca}`.trim())
    }
  }

  return limpiarYOrganizarTextoExtraido(lineas.join('\n')).slice(0, MAX_CARACTERES_TRANSCRIPCION)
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
