// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractor_pdf.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Extractor completo de texto de archivos PDF en Node.js puro (`node:zlib`),
//   con resolución de tablas `ToUnicode` **POR FUENTE** (`/F1`, `/F2`, `/C2_0`...)
//   para decodificar con exactitud PDFs modernos de Canva, Chrome, Google Slides,
//   Word y PowerPoint sin mezclar ni sobrescribir mapas de glifos entre fuentes.
// ==============================================================================

import zlib from 'node:zlib'

function descomprimirStreamPdf(bufferCrudo) {
  const intentos = [bufferCrudo]
  if (bufferCrudo.length > 2 && (bufferCrudo[0] === 0x0a || bufferCrudo[0] === 0x0d)) {
    let inicio = 0
    while (inicio < bufferCrudo.length && (bufferCrudo[inicio] === 0x0a || bufferCrudo[inicio] === 0x0d)) {
      inicio += 1
    }
    intentos.push(bufferCrudo.subarray(inicio))
  }

  for (const candidato of intentos) {
    try {
      return zlib.inflateSync(candidato)
    } catch {
      try {
        return zlib.inflateRawSync(candidato)
      } catch {
        // Siguiente intento
      }
    }
  }
  return null
}

function decodificarHexAUnicode(hexStr) {
  const limpio = String(hexStr || '').replace(/\s+/g, '')
  if (!limpio || limpio.length % 2 !== 0) return ''
  let salida = ''
  if (limpio.length === 4) {
    const code = parseInt(limpio, 16)
    if (!Number.isNaN(code) && code >= 32) return String.fromCharCode(code)
  }
  if (limpio.length >= 4 && limpio.length % 4 === 0) {
    for (let i = 0; i < limpio.length; i += 4) {
      const code = parseInt(limpio.slice(i, i + 4), 16)
      if (!Number.isNaN(code) && code >= 32) {
        salida += String.fromCharCode(code)
      }
    }
    return salida
  }
  for (let i = 0; i < limpio.length; i += 2) {
    const code = parseInt(limpio.slice(i, i + 2), 16)
    if (!Number.isNaN(code) && code >= 32) {
      salida += String.fromCharCode(code)
    }
  }
  return salida
}

function parsearMapaToUnicode(textoStream) {
  const mapa = new Map()
  if (!textoStream.includes('beginbfchar') && !textoStream.includes('beginbfrange')) {
    return mapa
  }

  // 1. beginbfchar ... endbfchar
  const regexBfChar = /beginbfchar([\s\S]*?)endbfchar/g
  let m
  while ((m = regexBfChar.exec(textoStream)) !== null) {
    const bloque = m[1]
    const parRegex = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let p
    while ((p = parRegex.exec(bloque)) !== null) {
      const clave = p[1].toUpperCase()
      const valor = decodificarHexAUnicode(p[2])
      if (valor) mapa.set(clave, valor)
    }
  }

  // 2. beginbfrange ... endbfrange (rango simple y rango con arreglo)
  const regexBfRange = /beginbfrange([\s\S]*?)endbfrange/g
  while ((m = regexBfRange.exec(textoStream)) !== null) {
    const bloque = m[1]

    const rangoSimple = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    let r
    while ((r = rangoSimple.exec(bloque)) !== null) {
      const inicio = parseInt(r[1], 16)
      const fin = parseInt(r[2], 16)
      const baseDest = parseInt(r[3], 16)
      const ancho = r[1].length
      if (Number.isNaN(inicio) || Number.isNaN(fin) || Number.isNaN(baseDest)) continue
      const limite = Math.min(fin, inicio + 512)
      for (let codigo = inicio; codigo <= limite; codigo += 1) {
        const clave = codigo.toString(16).toUpperCase().padStart(ancho, '0')
        const charCode = baseDest + (codigo - inicio)
        if (charCode >= 32 && charCode <= 0xffff) {
          mapa.set(clave, String.fromCharCode(charCode))
        }
      }
    }

    const rangoArray = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([\s\S]*?)\]/g
    let ra
    while ((ra = rangoArray.exec(bloque)) !== null) {
      const inicio = parseInt(ra[1], 16)
      const ancho = ra[1].length
      const itemsHex = Array.from(ra[3].matchAll(/<([0-9A-Fa-f]+)>/g)).map((x) => x[1])
      if (Number.isNaN(inicio) || itemsHex.length === 0) continue
      for (let i = 0; i < itemsHex.length; i += 1) {
        const clave = (inicio + i).toString(16).toUpperCase().padStart(ancho, '0')
        const valor = decodificarHexAUnicode(itemsHex[i])
        if (valor) mapa.set(clave, valor)
      }
    }
  }

  return mapa
}

function decodificarCadenaLiteralPdf(raw, mapaUnicode) {
  const bytes = []
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (ch === '\\' && i + 1 < raw.length) {
      const sig = raw[i + 1]
      if (sig === 'n') {
        bytes.push(10)
        i += 1
      } else if (sig === 'r') {
        bytes.push(13)
        i += 1
      } else if (sig === 't') {
        bytes.push(9)
        i += 1
      } else if (sig === '(' || sig === ')' || sig === '\\') {
        bytes.push(sig.charCodeAt(0))
        i += 1
      } else if (/[0-7]/.test(sig)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] || sig
        const code = parseInt(oct, 8)
        if (!Number.isNaN(code)) bytes.push(code)
        i += oct.length
      } else {
        i += 1
      }
    } else {
      bytes.push(ch.charCodeAt(0) & 0xff)
    }
  }

  // Si la fuente activa tiene CMap ToUnicode, probar mapear cada byte (2 dígitos) o par de bytes (4 dígitos)
  if (mapaUnicode && mapaUnicode.size > 0 && bytes.length > 0) {
    if (bytes.length % 2 === 0) {
      let res2 = ''
      let hits2 = 0
      for (let i = 0; i < bytes.length; i += 2) {
        const k = ((bytes[i] << 8) | bytes[i + 1]).toString(16).toUpperCase().padStart(4, '0')
        if (mapaUnicode.has(k)) {
          res2 += mapaUnicode.get(k)
          hits2 += 1
        }
      }
      if (hits2 >= Math.max(1, Math.floor((bytes.length / 2) * 0.6))) {
        return res2
      }
    }
    let res1 = ''
    let hits1 = 0
    for (const b of bytes) {
      const k = b.toString(16).toUpperCase().padStart(2, '0')
      if (mapaUnicode.has(k)) {
        res1 += mapaUnicode.get(k)
        hits1 += 1
      } else if (b >= 32 && b <= 126) {
        res1 += String.fromCharCode(b)
      }
    }
    if (hits1 >= Math.max(1, Math.floor(bytes.length * 0.5))) {
      return res1
    }
  }

  return bytes
    .map((b) => (b === 10 || b === 13 ? '\n' : b === 9 ? ' ' : b >= 32 ? String.fromCharCode(b) : ''))
    .join('')
}

function decodificarCadenaHexPdf(hexCrudo, mapaUnicode) {
  const limpio = String(hexCrudo || '').replace(/\s+/g, '').toUpperCase()
  if (!limpio) return ''

  if (mapaUnicode && mapaUnicode.size > 0) {
    if (limpio.length % 4 === 0) {
      let resultado4 = ''
      let aciertos4 = 0
      const total4 = limpio.length / 4
      for (let i = 0; i < limpio.length; i += 4) {
        const tok = limpio.slice(i, i + 4)
        if (mapaUnicode.has(tok)) {
          resultado4 += mapaUnicode.get(tok)
          aciertos4 += 1
        }
      }
      if (aciertos4 >= Math.max(1, Math.floor(total4 * 0.45))) {
        return resultado4
      }
    }

    if (limpio.length % 2 === 0) {
      let resultado2 = ''
      let aciertos2 = 0
      const total2 = limpio.length / 2
      for (let i = 0; i < limpio.length; i += 2) {
        const tok = limpio.slice(i, i + 2)
        if (mapaUnicode.has(tok)) {
          resultado2 += mapaUnicode.get(tok)
          aciertos2 += 1
        }
      }
      if (aciertos2 >= Math.max(1, Math.floor(total2 * 0.45))) {
        return resultado2
      }
    }
  }

  if (limpio.startsWith('FEFF') && limpio.length > 4) {
    return decodificarHexAUnicode(limpio.slice(4))
  }

  let texto = ''
  for (let i = 0; i < limpio.length; i += 2) {
    const code = parseInt(limpio.slice(i, i + 2), 16)
    if (!Number.isNaN(code) && ((code >= 32 && code <= 126) || (code >= 160 && code <= 255))) {
      texto += String.fromCharCode(code)
    }
  }
  return texto
}

function extraerTextoDeOperadoresPdf(contenidoStream, mapaCmapPorFuente, mapaFallback) {
  const lineas = []
  let lineaActual = ''
  let fuenteActiva = ''

  const volcarLinea = () => {
    const limpia = lineaActual.replace(/\s+/g, ' ').trim()
    if (limpia.length >= 2) {
      lineas.push(limpia)
    }
    lineaActual = ''
  }

  const obtenerCmapActivo = () =>
    (fuenteActiva && mapaCmapPorFuente.get(fuenteActiva)) || mapaFallback

  const regexBloqueTexto = /BT([\s\S]*?)ET/g
  let bloqueMatch
  while ((bloqueMatch = regexBloqueTexto.exec(contenidoStream)) !== null) {
    const bloque = bloqueMatch[1]
    const regexToken =
      /\/([A-Za-z0-9_+-]+)\s+-?\d+(?:\.\d+)?\s+Tf|\[([\s\S]*?)\]\s*TJ|\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(?:Tj|'|")|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+T[dD]|T\*|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm/g

    let ultimoY = null
    let tok
    while ((tok = regexToken.exec(bloque)) !== null) {
      if (tok[1] !== undefined) {
        // Cambio de fuente activa: /F1 12 Tf
        fuenteActiva = tok[1]
      } else if (tok[2] !== undefined) {
        const cmap = obtenerCmapActivo()
        const interior = tok[2]
        const subRegex = /\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g
        let s
        while ((s = subRegex.exec(interior)) !== null) {
          if (s[1] !== undefined) {
            lineaActual += decodificarCadenaLiteralPdf(s[1], cmap)
          } else if (s[2] !== undefined) {
            lineaActual += decodificarCadenaHexPdf(s[2], cmap)
          } else if (s[3] !== undefined) {
            const kerning = Number(s[3])
            if (kerning <= -130 && !lineaActual.endsWith(' ')) {
              lineaActual += ' '
            }
          }
        }
      } else if (tok[3] !== undefined) {
        lineaActual += decodificarCadenaLiteralPdf(tok[3], obtenerCmapActivo())
      } else if (tok[4] !== undefined) {
        lineaActual += decodificarCadenaHexPdf(tok[4], obtenerCmapActivo())
      } else if (tok[5] !== undefined && tok[6] !== undefined) {
        const dy = Math.abs(Number(tok[6]))
        if (dy > 2) {
          volcarLinea()
        } else if (Math.abs(Number(tok[5])) > 4 && !lineaActual.endsWith(' ')) {
          lineaActual += ' '
        }
      } else if (tok[7] !== undefined && tok[8] !== undefined) {
        const y = Number(tok[8])
        if (ultimoY !== null && Math.abs(y - ultimoY) > 3) {
          volcarLinea()
        }
        ultimoY = y
      } else if (tok[0] === 'T*') {
        volcarLinea()
      }
    }
    volcarLinea()
  }

  return lineas
}

function esLineaLegible(linea) {
  const limpia = String(linea || '').trim()
  if (limpia.length < 2) return false
  if (/^(\/[A-Za-z0-9]+|obj|endobj|xref|trailer|startxref|\d+\s+\d+\s+R)$/.test(limpia)) {
    return false
  }
  const letras = (limpia.match(/[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9]/g) || []).length
  return letras / limpia.length >= 0.45
}

export function extraerTextoDePdfBuffer(bufferPdf) {
  if (!bufferPdf || !Buffer.isBuffer(bufferPdf) || bufferPdf.length === 0) {
    return ''
  }

  const crudoLatin = bufferPdf.toString('latin1')

  // 1. Indexar todos los objetos indirectos del PDF (`N 0 obj ... endobj`) con su diccionario y stream descomprimido
  const objetos = new Map()
  const cmapsPorObj = new Map()
  const mapaFallback = new Map()
  const streamsOrdenados = []

  const regexObj = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g
  let objMatch
  while ((objMatch = regexObj.exec(crudoLatin)) !== null) {
    const numObj = Number(objMatch[1])
    const cuerpoObj = objMatch[2]
    const idxStream = cuerpoObj.indexOf('stream')
    let dict = cuerpoObj
    let textoStream = ''

    if (idxStream >= 0) {
      dict = cuerpoObj.slice(0, idxStream)
      const idxSalto = cuerpoObj.indexOf('\n', idxStream)
      const idxEndStream = cuerpoObj.lastIndexOf('endstream')
      if (idxSalto >= 0 && idxEndStream > idxSalto) {
        const offsetAbsolutoInicio =
          objMatch.index + objMatch[0].indexOf(cuerpoObj) + idxSalto + 1
        let longitudDatos = idxEndStream - (idxSalto + 1)
        if (longitudDatos > 0 && bufferPdf[offsetAbsolutoInicio + longitudDatos - 1] === 0x0a) {
          longitudDatos -= 1
        }
        if (longitudDatos > 0 && bufferPdf[offsetAbsolutoInicio + longitudDatos - 1] === 0x0d) {
          longitudDatos -= 1
        }
        if (longitudDatos > 0) {
          const sliceBuf = bufferPdf.subarray(
            offsetAbsolutoInicio,
            offsetAbsolutoInicio + longitudDatos,
          )
          const descomprimido = descomprimirStreamPdf(sliceBuf)
          textoStream = descomprimido
            ? descomprimido.toString('latin1')
            : sliceBuf.toString('latin1')
        }
      }
    }

    objetos.set(numObj, { numObj, dict, textoStream })

    // Desempaquetar objetos comprimidos dentro de PDF 1.5+ Object Streams (/Type /ObjStm)
    if (textoStream && /\/Type\s*\/ObjStm\b/.test(dict)) {
      const firstMatch = dict.match(/\/First\s+(\d+)/)
      const nMatch = dict.match(/\/N\s+(\d+)/)
      const firstOffset = firstMatch ? Number(firstMatch[1]) : 0
      const cantidad = nMatch ? Number(nMatch[1]) : 0
      if (firstOffset > 0 && cantidad > 0) {
        const cabecera = textoStream.slice(0, firstOffset).trim().split(/\s+/).map(Number)
        const cuerpoObjs = textoStream.slice(firstOffset)
        for (let k = 0; k < cantidad; k += 1) {
          const subObjNum = cabecera[k * 2]
          const subStart = cabecera[k * 2 + 1]
          const subEnd = k + 1 < cantidad ? cabecera[(k + 1) * 2 + 1] : cuerpoObjs.length
          if (!Number.isNaN(subObjNum) && !Number.isNaN(subStart)) {
            const subDict = cuerpoObjs.slice(subStart, subEnd)
            if (!objetos.has(subObjNum)) {
              objetos.set(subObjNum, { numObj: subObjNum, dict: subDict, textoStream: '' })
            }
          }
        }
      }
    }

    if (textoStream) {
      if (textoStream.includes('beginbfchar') || textoStream.includes('beginbfrange')) {
        const cmapObj = parsearMapaToUnicode(textoStream)
        if (cmapObj.size > 0) {
          cmapsPorObj.set(numObj, cmapObj)
          for (const [k, v] of cmapObj.entries()) {
            if (!mapaFallback.has(k)) mapaFallback.set(k, v)
          }
        }
      } else if (textoStream.includes('BT') && textoStream.includes('ET')) {
        streamsOrdenados.push({ numObj, textoStream })
      }
    }
  }

  // 2. Mapear cada objeto Fuente -> su propio CMap ToUnicode
  const cmapPorFontObj = new Map()
  for (const [numObj, info] of objetos.entries()) {
    const matchToUnicode = info.dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/)
    if (matchToUnicode) {
      const refCmap = Number(matchToUnicode[1])
      const cmap = cmapsPorObj.get(refCmap)
      if (cmap && cmap.size > 0) {
        cmapPorFontObj.set(numObj, cmap)
      }
    }
  }

  // 3. Mapear alias de fuente (/F1, /F2, /C2_0, /TT0...) -> su CMap específico desde diccionarios /Font << ... >>
  const mapaCmapPorFuenteGlobal = new Map()
  const extraerAliasDeDict = (dictStr, destinoMap) => {
    const matchFontBlock = dictStr.match(/\/Font\s*<<([\s\S]*?)>>/g)
    if (matchFontBlock) {
      for (const bloque of matchFontBlock) {
        const regexAlias = /\/([A-Za-z0-9_+-]+)\s+(\d+)\s+\d+\s+R/g
        let ma
        while ((ma = regexAlias.exec(bloque)) !== null) {
          const alias = ma[1]
          const refFont = Number(ma[2])
          const cmap = cmapPorFontObj.get(refFont)
          if (cmap) destinoMap.set(alias, cmap)
        }
      }
    }
    const matchFontRef = dictStr.match(/\/Font\s+(\d+)\s+\d+\s+R/)
    if (matchFontRef) {
      const objFontDict = objetos.get(Number(matchFontRef[1]))
      if (objFontDict) {
        const regexAlias = /\/([A-Za-z0-9_+-]+)\s+(\d+)\s+\d+\s+R/g
        let ma
        while ((ma = regexAlias.exec(objFontDict.dict)) !== null) {
          const alias = ma[1]
          const refFont = Number(ma[2])
          const cmap = cmapPorFontObj.get(refFont)
          if (cmap) destinoMap.set(alias, cmap)
        }
      }
    }
  }

  // Asociar cada stream de contenido de página con los alias de fuente de SU PROPIA página
  const mapaFuentesPorStreamObj = new Map()
  for (const [, info] of objetos.entries()) {
    extraerAliasDeDict(info.dict, mapaCmapPorFuenteGlobal)

    // Si es un objeto Página (/Type /Page) o Form XObject, resolver sus propios recursos y sus /Contents
    const esPaginaOXObj =
      /\/Type\s*\/Page\b/.test(info.dict) || /\/Subtype\s*\/Form\b/.test(info.dict)
    if (esPaginaOXObj) {
      const fuentesLocales = new Map()
      extraerAliasDeDict(info.dict, fuentesLocales)
      const refRes = info.dict.match(/\/Resources\s+(\d+)\s+\d+\s+R/)
      if (refRes) {
        const objRes = objetos.get(Number(refRes[1]))
        if (objRes) extraerAliasDeDict(objRes.dict, fuentesLocales)
      }

      if (fuentesLocales.size > 0) {
        if (/\/Subtype\s*\/Form\b/.test(info.dict)) {
          mapaFuentesPorStreamObj.set(info.numObj, fuentesLocales)
        }
        const contentsSingle = info.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R/)
        if (contentsSingle) {
          mapaFuentesPorStreamObj.set(Number(contentsSingle[1]), fuentesLocales)
        }
        const contentsArr = info.dict.match(/\/Contents\s*\[([\s\S]*?)\]/)
        if (contentsArr) {
          const refs = Array.from(contentsArr[1].matchAll(/(\d+)\s+\d+\s+R/g))
          for (const r of refs) {
            mapaFuentesPorStreamObj.set(Number(r[1]), fuentesLocales)
          }
        }
      }
    }
  }

  // 4. Extraer texto de cada stream usando los CMaps exactos de su página/fuente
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

  return unicas.join('\n').trim().slice(0, 80000)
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

export default {
  extraerTextoDePdfBuffer,
  extraerTextoDePdfBase64,
  pareceBasuraBinaria,
}
