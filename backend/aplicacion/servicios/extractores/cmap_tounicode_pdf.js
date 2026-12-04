// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractores/cmap_tounicode_pdf.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Resuelve tablas `ToUnicode` CMap de archivos PDF (incluyendo `beginbfchar`,
//   `beginbfrange` simple y `beginbfrange` con arreglos hexadecimales) y decodifica
//   cadenas literales `(...)` y hexadecimales `<...>` por fuente activa.
//
// ¿Con qué otros archivos se conecta?
//   - Es consumido por: `servicios/extractores/descompresor_flujos_pdf.js` y
//     `servicios/extractor_pdf.js`.
// ==============================================================================

// [BLOQUE 1 - DECODIFICACIÓN HEXADECIMAL A UNICODE]:
// Convierte secuencias hexadecimales de 2 o 4 dígitos a puntos de código legibles.
export function decodificarHexAUnicode(hexStr) {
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

// [BLOQUE 2 - PARSEO DE TABLAS CMAP TOUNICODE]:
// Procesa bloques `beginbfchar` y `beginbfrange` (lineales y matriciales `[...]`).
export function parsearMapaToUnicode(textoStream) {
  const mapa = new Map()
  if (!textoStream.includes('beginbfchar') && !textoStream.includes('beginbfrange')) {
    return mapa
  }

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

// [BLOQUE 3 - DECODIFICACIÓN DE CADENAS LITERALES Y HEXADECIMALES PDF]:
// Traduce cadenas de operadores `Tj` / `TJ` aplicando el CMap de la fuente activa.
export function decodificarCadenaLiteralPdf(raw, mapaUnicode) {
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

export function decodificarCadenaHexPdf(hexCrudo, mapaUnicode) {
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
