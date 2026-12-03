// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractor_archivos.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Extractor y transcriptor UNIVERSAL de contenido completo para alimentar a la
//   IA (Chat y Creador de Juegos) sin depender de librerías externas:
//   - PDF (.pdf): Descompresión FlateDecode + mapas ToUnicode CMap (todas las páginas)
//   - Word (.docx): Lectura ZIP + XML de todos los párrafos, tablas y encabezados
//   - PowerPoint (.pptx): Lectura ZIP + XML de TODAS las diapositivas y notas
//   - Excel (.xlsx): Lectura ZIP + XML de TODAS las hojas, filas y celdas
//   - Imágenes (.png, .jpg, .webp, .gif, .bmp): Transcripción completa vía Ollama Visión
//   - Texto plano (.txt, .md, .csv, .json, .html): Lectura directa UTF-8
// ==============================================================================

import zlib from 'node:zlib'
import { ajustes } from '../configuracion/ajustes.js'
import { extraerTextoDePdfBuffer } from './extractor_pdf.js'

const MAX_CARACTERES_TRANSCRIPCION = 80000

function decodificarEntidadesXml(texto = '') {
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

// Lector ZIP nativo en Node.js usando el directorio central (EOCD) + node:zlib
function leerEntradasZip(bufferZip) {
  const entradas = new Map()
  if (!Buffer.isBuffer(bufferZip) || bufferZip.length < 22) return entradas

  // Buscar firma End of Central Directory (0x06054b50) desde el final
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

function extraerTextoDocx(bufferZip) {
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

function extraerTextoPptx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)
  const slides = Array.from(entradas.keys())
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort(ordenarPorNumeroArchivo)

  const notasMap = new Map()
  for (const k of entradas.keys()) {
    const m = k.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/i)
    if (m) {
      notasMap.set(Number(m[1]), entradas.get(k)?.toString('utf8') || '')
    }
  }

  const bloques = []
  for (let i = 0; i < slides.length; i += 1) {
    const ruta = slides[i]
    const numSlide = Number(ruta.match(/slide(\d+)\.xml$/i)?.[1] || i + 1)
    const xml = entradas.get(ruta)?.toString('utf8') || ''
    const parrafos = []

    const regexP = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g
    let mp
    while ((mp = regexP.exec(xml)) !== null) {
      const textos = []
      const regexT = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g
      let mt
      while ((mt = regexT.exec(mp[1])) !== null) {
        textos.push(decodificarEntidadesXml(mt[1]))
      }
      const linea = textos.join('').replace(/\s+/g, ' ').trim()
      if (linea) parrafos.push(linea)
    }

    const xmlNota = notasMap.get(numSlide) || ''
    const notasLineas = []
    if (xmlNota) {
      const regexT = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g
      let mt
      while ((mt = regexT.exec(xmlNota)) !== null) {
        const val = decodificarEntidadesXml(mt[1]).trim()
        if (val && !/^\d+$/.test(val)) notasLineas.push(val)
      }
    }

    if (parrafos.length > 0 || notasLineas.length > 0) {
      let bloque = `[Diapositiva ${numSlide}]\n${parrafos.join('\n')}`
      if (notasLineas.length > 0) {
        bloque += `\nNotas: ${notasLineas.join(' ')}`
      }
      bloques.push(bloque.trim())
    }
  }

  return bloques.join('\n\n').slice(0, MAX_CARACTERES_TRANSCRIPCION)
}

function extraerTextoXlsx(bufferZip) {
  const entradas = leerEntradasZip(bufferZip)

  // 1. Leer tabla de cadenas compartidas (sharedStrings.xml)
  const sharedStrings = []
  const xmlShared = entradas.get('xl/sharedStrings.xml')?.toString('utf8') || ''
  if (xmlShared) {
    const regexSi = /<si\b[^>]*>([\s\S]*?)<\/si>/g
    let msi
    while ((msi = regexSi.exec(xmlShared)) !== null) {
      const partes = []
      const regexT = /<t\b[^>]*>([\s\S]*?)<\/t>/g
      let mt
      while ((mt = regexT.exec(msi[1])) !== null) {
        partes.push(decodificarEntidadesXml(mt[1]))
      }
      sharedStrings.push(partes.join('').replace(/\s+/g, ' ').trim())
    }
  }

  // 2. Nombres de hojas desde workbook.xml si existen
  const nombresHojas = []
  const xmlWb = entradas.get('xl/workbook.xml')?.toString('utf8') || ''
  if (xmlWb) {
    const regexSheet = /<sheet\b[^>]*name="([^"]+)"/g
    let ms
    while ((ms = regexSheet.exec(xmlWb)) !== null) {
      nombresHojas.push(decodificarEntidadesXml(ms[1]))
    }
  }

  // 3. Leer todas las hojas (xl/worksheets/sheet*.xml)
  const hojas = Array.from(entradas.keys())
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort(ordenarPorNumeroArchivo)

  const salidaHojas = []
  for (let idx = 0; idx < hojas.length; idx += 1) {
    const xmlHoja = entradas.get(hojas[idx])?.toString('utf8') || ''
    const nombreHoja = nombresHojas[idx] || `Hoja ${idx + 1}`
    const filas = []

    const regexRow = /<row\b[^>]*>([\s\S]*?)<\/row>/g
    let mr
    while ((mr = regexRow.exec(xmlHoja)) !== null) {
      const celdas = []
      const regexC = /<c\b([^>]*)>([\s\S]*?)<\/c>/g
      let mc
      while ((mc = regexC.exec(mr[1])) !== null) {
        const attrs = mc[1] || ''
        const cuerpo = mc[2] || ''
        const tipoMatch = attrs.match(/\bt="([^"]+)"/)
        const tipoCelda = tipoMatch ? tipoMatch[1] : ''

        let valor = ''
        if (tipoCelda === 's') {
          const idxStr = Number(cuerpo.match(/<v>([\s\S]*?)<\/v>/)?.[1] || -1)
          if (idxStr >= 0 && idxStr < sharedStrings.length) {
            valor = sharedStrings[idxStr]
          }
        } else if (tipoCelda === 'inlineStr') {
          const partes = []
          const regexT = /<t\b[^>]*>([\s\S]*?)<\/t>/g
          let mt
          while ((mt = regexT.exec(cuerpo)) !== null) {
            partes.push(decodificarEntidadesXml(mt[1]))
          }
          valor = partes.join('').trim()
        } else {
          const vMatch = cuerpo.match(/<v>([\s\S]*?)<\/v>/)
          if (vMatch) valor = decodificarEntidadesXml(vMatch[1]).trim()
        }

        if (valor) celdas.push(valor)
      }

      if (celdas.length > 0) {
        filas.push(celdas.join(' | '))
      }
    }

    if (filas.length > 0) {
      salidaHojas.push(`[Hoja: ${nombreHoja}]\n${filas.join('\n')}`)
    }
  }

  return salidaHojas.join('\n\n').slice(0, MAX_CARACTERES_TRANSCRIPCION)
}

async function transcribirImagenConOllamaVision(base64Puro) {
  const modelosCandidatos = []

  // Consultar modelos instalados en Ollama para priorizar modelos con visión (llava, llama3.2-vision, qwen2.5vl, gemma3, minicpm-v, etc.)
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
    // Continuar con el modelo configurado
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

export async function extraerTextoCompletoArchivo({
  archivo_base64 = '',
  nombre_archivo = '',
  tipo_mime = '',
}) {
  const limpio = String(archivo_base64 || '').trim()
  const nombre = String(nombre_archivo || '').trim()
  const nombreLower = nombre.toLowerCase()
  const mimeLower = String(tipo_mime || '').toLowerCase()

  if (!limpio) {
    return { texto: '', tipo_detectado: 'desconocido', aviso: 'No se recibió contenido del archivo.' }
  }

  const soloBase64 = limpio.includes(',') ? limpio.split(',')[1] : limpio
  const buffer = Buffer.from(soloBase64, 'base64')

  // 1. PDF
  if (nombreLower.endsWith('.pdf') || mimeLower.includes('pdf')) {
    const texto = extraerTextoDePdfBuffer(buffer).slice(0, MAX_CARACTERES_TRANSCRIPCION)
    return {
      texto,
      tipo_detectado: 'pdf',
      aviso:
        texto.length >= 15
          ? ''
          : 'El PDF no tiene capa de texto seleccionable (parece escaneado como imagen). Puedes subir las capturas como imagen si tienes modelo de visión en Ollama o pegar el texto.',
    }
  }

  // 2. Word (.docx)
  if (nombreLower.endsWith('.docx') || mimeLower.includes('wordprocessingml')) {
    const texto = extraerTextoDocx(buffer)
    return {
      texto,
      tipo_detectado: 'word',
      aviso: texto.length >= 10 ? '' : 'No se pudo extraer texto del archivo Word (.docx).',
    }
  }

  // 3. PowerPoint (.pptx)
  if (nombreLower.endsWith('.pptx') || mimeLower.includes('presentationml')) {
    const texto = extraerTextoPptx(buffer)
    return {
      texto,
      tipo_detectado: 'powerpoint',
      aviso: texto.length >= 10 ? '' : 'No se pudo extraer texto de la presentación (.pptx).',
    }
  }

  // 4. Excel (.xlsx)
  if (nombreLower.endsWith('.xlsx') || mimeLower.includes('spreadsheetml')) {
    const texto = extraerTextoXlsx(buffer)
    return {
      texto,
      tipo_detectado: 'excel',
      aviso: texto.length >= 5 ? '' : 'No se encontraron datos de texto/celdas en el Excel (.xlsx).',
    }
  }

  // 5. Imágenes (PNG, JPG, WEBP, GIF, BMP) -> Transcripción vía Ollama Visión
  if (
    mimeLower.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(nombreLower)
  ) {
    const { texto, modelo_usado } = await transcribirImagenConOllamaVision(soloBase64)
    return {
      texto: texto.slice(0, MAX_CARACTERES_TRANSCRIPCION),
      tipo_detectado: 'imagen',
      modelo_vision: modelo_usado,
      aviso:
        texto.length >= 15
          ? ''
          : 'Imagen adjuntada. Para transcribir imágenes automáticamente instala un modelo con visión en Ollama (ej: "ollama pull llama3.2-vision" o "ollama pull llava"), o pega el texto abajo.',
    }
  }

  // 6. Texto plano / CSV / Markdown / JSON / HTML / XML
  if (
    mimeLower.startsWith('text/') ||
    /\.(txt|md|csv|json|xml|html?)$/i.test(nombreLower)
  ) {
    let texto = buffer.toString('utf8').replace(/\u0000/g, '').trim()
    if (/\.(html?|xml)$/i.test(nombreLower)) {
      texto = decodificarEntidadesXml(texto.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim()
    }
    return {
      texto: texto.slice(0, MAX_CARACTERES_TRANSCRIPCION),
      tipo_detectado: 'texto',
      aviso: '',
    }
  }

  return {
    texto: '',
    tipo_detectado: 'desconocido',
    aviso: `Formato «${nombre}» no reconocido. Usa PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), Imagen o TXT/CSV.`,
  }
}

export default {
  extraerTextoCompletoArchivo,
}
