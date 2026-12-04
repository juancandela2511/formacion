// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractores/descompresor_flujos_pdf.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Descomprime streams `FlateDecode` en Node.js puro (`node:zlib`), desempaqueta
//   `Object Streams` (`/Type /ObjStm` de PDF 1.5+), indexa recursos de fuente por
//   página y extrae líneas de texto desde operadores gráficos `BT ... ET`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades CMap desde: `./cmap_tounicode_pdf.js`.
//   - Es consumido por: `servicios/extractor_pdf.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import zlib from 'node:zlib'
import {
  decodificarCadenaHexPdf,
  decodificarCadenaLiteralPdf,
  parsearMapaToUnicode,
} from './cmap_tounicode_pdf.js'

// [BLOQUE 2 - DESCOMPRESIÓN FLATEDECODE]:
// Intenta descomprimir streams PDF con `inflateSync` e `inflateRawSync`.
export function descomprimirStreamPdf(bufferCrudo) {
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
        // Siguiente candidato
      }
    }
  }
  return null
}

// [BLOQUE 3 - INTERPRETACIÓN DE OPERADORES DE TEXTO PDF (BT ... ET)]:
// Rastrea la fuente activa (`/F1 Tf`), desplazamientos `Td`/`Tm`/`T*` y cadenas `Tj`/`TJ`.
export function extraerTextoDeOperadoresPdf(contenidoStream, mapaCmapPorFuente, mapaFallback) {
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
        fuenteActiva = tok[1]
      } else if (tok[2] !== undefined) {
        const cmap = obtenerCmapActivo()
        const subRegex = /\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g
        let s
        while ((s = subRegex.exec(tok[2])) !== null) {
          if (s[1] !== undefined) {
            lineaActual += decodificarCadenaLiteralPdf(s[1], cmap)
          } else if (s[2] !== undefined) {
            lineaActual += decodificarCadenaHexPdf(s[2], cmap)
          } else if (s[3] !== undefined && Number(s[3]) <= -130 && !lineaActual.endsWith(' ')) {
            lineaActual += ' '
          }
        }
      } else if (tok[3] !== undefined) {
        lineaActual += decodificarCadenaLiteralPdf(tok[3], obtenerCmapActivo())
      } else if (tok[4] !== undefined) {
        lineaActual += decodificarCadenaHexPdf(tok[4], obtenerCmapActivo())
      } else if (tok[5] !== undefined && tok[6] !== undefined) {
        if (Math.abs(Number(tok[6])) > 2) {
          volcarLinea()
        } else if (Math.abs(Number(tok[5])) > 4 && !lineaActual.endsWith(' ')) {
          lineaActual += ' '
        }
      } else if (tok[7] !== undefined && tok[8] !== undefined) {
        const y = Number(tok[8])
        if (ultimoY !== null && Math.abs(y - ultimoY) > 3) volcarLinea()
        ultimoY = y
      } else if (tok[0] === 'T*') {
        volcarLinea()
      }
    }
    volcarLinea()
  }

  return lineas
}

// [BLOQUE 4 - INDEXACIÓN DE OBJETOS INDIRECTOS, OBJSTM Y FUENTES POR PÁGINA]:
export function indexarObjetosYFuentesPdf(bufferPdf) {
  const crudoLatin = bufferPdf.toString('latin1')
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
        const offsetInicio = objMatch.index + objMatch[0].indexOf(cuerpoObj) + idxSalto + 1
        let lenDatos = idxEndStream - (idxSalto + 1)
        if (lenDatos > 0 && bufferPdf[offsetInicio + lenDatos - 1] === 0x0a) lenDatos -= 1
        if (lenDatos > 0 && bufferPdf[offsetInicio + lenDatos - 1] === 0x0d) lenDatos -= 1
        if (lenDatos > 0) {
          const sliceBuf = bufferPdf.subarray(offsetInicio, offsetInicio + lenDatos)
          const descomprimido = descomprimirStreamPdf(sliceBuf)
          textoStream = descomprimido ? descomprimido.toString('latin1') : sliceBuf.toString('latin1')
        }
      }
    }

    objetos.set(numObj, { numObj, dict, textoStream })

    if (textoStream && /\/Type\s*\/ObjStm\b/.test(dict)) {
      const firstOffset = Number(dict.match(/\/First\s+(\d+)/)?.[1] || 0)
      const cantidad = Number(dict.match(/\/N\s+(\d+)/)?.[1] || 0)
      if (firstOffset > 0 && cantidad > 0) {
        const cabecera = textoStream.slice(0, firstOffset).trim().split(/\s+/).map(Number)
        const cuerpoObjs = textoStream.slice(firstOffset)
        for (let k = 0; k < cantidad; k += 1) {
          const subObjNum = cabecera[k * 2]
          const subStart = cabecera[k * 2 + 1]
          const subEnd = k + 1 < cantidad ? cabecera[(k + 1) * 2 + 1] : cuerpoObjs.length
          if (!Number.isNaN(subObjNum) && !Number.isNaN(subStart) && !objetos.has(subObjNum)) {
            objetos.set(subObjNum, { numObj: subObjNum, dict: cuerpoObjs.slice(subStart, subEnd), textoStream: '' })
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

  const cmapPorFontObj = new Map()
  for (const [numObj, info] of objetos.entries()) {
    const matchToUnicode = info.dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/)
    if (matchToUnicode) {
      const cmap = cmapsPorObj.get(Number(matchToUnicode[1]))
      if (cmap && cmap.size > 0) cmapPorFontObj.set(numObj, cmap)
    }
  }

  const extraerAliasDeDict = (dictStr, destinoMap) => {
    const bloquesFont = dictStr.match(/\/Font\s*<<([\s\S]*?)>>/g) || []
    for (const bloque of bloquesFont) {
      for (const ma of bloque.matchAll(/\/([A-Za-z0-9_+-]+)\s+(\d+)\s+\d+\s+R/g)) {
        const cmap = cmapPorFontObj.get(Number(ma[2]))
        if (cmap) destinoMap.set(ma[1], cmap)
      }
    }
    const matchFontRef = dictStr.match(/\/Font\s+(\d+)\s+\d+\s+R/)
    const objFontDict = matchFontRef ? objetos.get(Number(matchFontRef[1])) : null
    if (objFontDict) {
      for (const ma of objFontDict.dict.matchAll(/\/([A-Za-z0-9_+-]+)\s+(\d+)\s+\d+\s+R/g)) {
        const cmap = cmapPorFontObj.get(Number(ma[2]))
        if (cmap) destinoMap.set(ma[1], cmap)
      }
    }
  }

  const mapaCmapPorFuenteGlobal = new Map()
  const mapaFuentesPorStreamObj = new Map()
  for (const [, info] of objetos.entries()) {
    extraerAliasDeDict(info.dict, mapaCmapPorFuenteGlobal)
    if (/\/Type\s*\/Page\b/.test(info.dict) || /\/Subtype\s*\/Form\b/.test(info.dict)) {
      const fuentesLocales = new Map()
      extraerAliasDeDict(info.dict, fuentesLocales)
      const refRes = info.dict.match(/\/Resources\s+(\d+)\s+\d+\s+R/)
      const objRes = refRes ? objetos.get(Number(refRes[1])) : null
      if (objRes) extraerAliasDeDict(objRes.dict, fuentesLocales)

      if (fuentesLocales.size > 0) {
        if (/\/Subtype\s*\/Form\b/.test(info.dict)) mapaFuentesPorStreamObj.set(info.numObj, fuentesLocales)
        const contentsSingle = info.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R/)
        if (contentsSingle) mapaFuentesPorStreamObj.set(Number(contentsSingle[1]), fuentesLocales)
        const contentsArr = info.dict.match(/\/Contents\s*\[([\s\S]*?)\]/)
        if (contentsArr) {
          for (const r of contentsArr[1].matchAll(/(\d+)\s+\d+\s+R/g)) {
            mapaFuentesPorStreamObj.set(Number(r[1]), fuentesLocales)
          }
        }
      }
    }
  }

  return { streamsOrdenados, mapaFuentesPorStreamObj, mapaCmapPorFuenteGlobal, mapaFallback }
}
