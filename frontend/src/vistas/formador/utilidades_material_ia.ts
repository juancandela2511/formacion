// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/formador/utilidades_material_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza las utilidades puras y de transcripción universal para la base de
//   conocimiento interna de la IA del Formador: extracción de palabras clave,
//   autocompletado de campos desde cualquier archivo (PDF vía PDF.js, Office e
//   imágenes vía backend Ollama Visión, texto plano), análisis resumido de lo
//   indexado y conversión segura de PDF Base64 a Blob URL revocable.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `clienteApi` desde `../../servicios/cliente_api`.
//   - Importa `extraerTextoPdfCompletoConPdfJs` desde `../../servicios/extractor_pdf_web`.
//   - Consumido por `GestorMaterialCerebroIa.vue` y `ModalDetalleMaterialIa.vue`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
// Importamos los tipos de modelos y los motores de extracción documental.
import { clienteApi } from '../../servicios/cliente_api'
import { extraerTextoPdfCompletoConPdfJs } from '../../servicios/extractor_pdf_web'
import type { MaterialEstudio, TipoRecursoEstudio } from '../../tipos/modelos'

export type MaterialConArea = MaterialEstudio & {
  nombre_area?: string
  temas_vinculados?: string[]
}

export interface AnalisisIaMaterial {
  palabras: number
  puntosClave: string[]
  clavesDetectadas: string[]
}

export interface ResultadoProcesamientoArchivoIa {
  tituloSugerido: string
  temaSugerido: string
  subtemaSugerido: string
  palabrasClaveSugeridas: string
  contenidoExtraido: string
  tipoRecurso: TipoRecursoEstudio
  nombreArchivo: string
  archivoBase64: string
  mensajeExito: string
  mensajeError: string
}

// [BLOQUE 2 - CONSTANTES DE FILTRADO LÉXICO]:
// Lista de palabras vacías en español para detectar conceptos clave reales.
const STOPWORDS_ES = new Set([
  'para', 'como', 'esta', 'este', 'esto', 'estos', 'estas', 'sobre', 'entre', 'desde', 'hasta',
  'cuando', 'donde', 'quien', 'cual', 'todo', 'toda', 'todos', 'todas', 'pero', 'sino', 'porque',
  'tambien', 'puede', 'deben', 'debe', 'cada', 'solo', 'unos', 'unas', 'tiene', 'tienen', 'hace',
  'hacer', 'forma', 'parte', 'caso', 'casos', 'cualquier', 'archivo', 'documento', 'manual',
])

const LIMITE_BYTES_ARCHIVO = 15 * 1024 * 1024

// [BLOQUE 3 - FUNCIONES DE ANÁLISIS TEXTUAL Y BLOB PDF]:
// Extraen conceptos frecuentes, resumen puntos clave y generan URLs temporales de PDF.
export function extraerPalabrasClaveTexto(texto: string, nombreBase = ''): string[] {
  const combinado = `${nombreBase} ${texto}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
  const conteo = new Map<string, number>()
  for (const token of combinado.split(/\s+/)) {
    if (token.length < 4 || /^\d+$/.test(token) || STOPWORDS_ES.has(token)) continue
    conteo.set(token, (conteo.get(token) || 0) + 1)
  }
  return Array.from(conteo.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([palabra]) => palabra)
}

export function analizarMaterialParaIa(mat: MaterialConArea | null): AnalisisIaMaterial | null {
  if (!mat) return null
  const texto = String(mat.contenido_texto || '').trim()
  const palabras = texto ? texto.split(/\s+/).filter(Boolean).length : 0
  const puntosClave = texto
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 22)
    .slice(0, 6)
  const clavesExplic = String(mat.palabras_clave || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
  const clavesDetectadas =
    clavesExplic.length > 0 ? clavesExplic : extraerPalabrasClaveTexto(texto, mat.titulo_documento)
  return { palabras, puntosClave, clavesDetectadas }
}

export function crearBlobUrlDesdeBase64Pdf(dataUrl: string): { url: string; esBlob: boolean } {
  try {
    const soloBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
    const binario = atob(soloBase64)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i)
    }
    const blob = new Blob([bytes], { type: 'application/pdf' })
    return { url: URL.createObjectURL(blob), esBlob: true }
  } catch {
    return { url: dataUrl, esBlob: false }
  }
}

// [BLOQUE 4 - TRANSCRIPCIÓN Y AUTOCOMPLETADO UNIVERSAL DE ARCHIVOS]:
// Lee PDF, Word, PowerPoint, Excel, Imagen o TXT y transcribe el 100% del contenido.
function esLineaRuidoCuestionario(linea = ''): boolean {
  const l = String(linea || '').replace(/^\|+\s*/, '').trim()
  if (!l) return true
  if (/^[_.\-=]{4,}$/.test(l)) return true
  if (
    /^(fecha|nombre|apellidos|c[oó]d\.?|c[oó]digo|organizaci[oó]n|presencial|virtual|modalidad|n[oº°]\.?\s*\d*|versi[oó]n|p[aá]gina\s*\d+|firma|documento|c[eé]dula|dni|cargo|evaluador|formador)\s*:?\s*[_\s\d\-/.]*$/i.test(
      l,
    )
  ) {
    return true
  }
  if (/^\[p[aá]gina\s*\d+\]$/i.test(l)) return true
  return false
}

export function organizarTextoCuestionarioWeb(textoCrudo: string): string {
  const lineasCrudas = String(textoCrudo || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0 && !esLineaRuidoCuestionario(l))

  if (lineasCrudas.length === 0) return ''

  const esOpcionExplicita = (l: string): boolean => /^[a-e][\)\.\-:]\s+\S/i.test(l)
  const esLineaRespuesta = (l: string): boolean =>
    /^(respuesta|correcta|clave|soluci[oó]n)\s*:/i.test(l)
  const esNumeroPregunta = (l: string): boolean =>
    /^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s+\S/i.test(l)
  const tieneInterrogacion = (l: string): boolean =>
    /[¿?]/.test(l) && l.length >= 12 && !esOpcionExplicita(l)
  const esEnunciadoDosPuntos = (l: string): boolean =>
    l.endsWith(':') && l.length >= 22 && !esOpcionExplicita(l) && !esLineaRespuesta(l)

  const esPreguntaExplicita = (l: string): boolean =>
    esNumeroPregunta(l) || tieneInterrogacion(l) || esEnunciadoDosPuntos(l)

  const totalPreguntas = lineasCrudas.filter(esPreguntaExplicita).length
  const totalOpciones = lineasCrudas.filter(esOpcionExplicita).length

  if (totalPreguntas < 2 && totalOpciones < 4) {
    return lineasCrudas.join('\n').trim()
  }

  const extraerMarcaWeb = (texto: string): { texto: string; marcada: boolean } => {
    let limpio = String(texto || '').trim()
    let marcada = false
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

  const bloques: string[] = []
  const encabezadoPrevio: string[] = []
  let numPregunta = 0
  let opcionesActuales: Array<{ texto: string; marcada: boolean }> = []
  let respuestaActual = ''
  let enunciadoActual = ''

  const cerrarBloque = (): void => {
    if (!enunciadoActual) return
    const lineasBloque = [`${numPregunta}. ${enunciadoActual}`]
    const totalMarcadas = opcionesActuales.filter((o) => o.marcada).length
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

  const iniciarNuevaPregunta = (linea: string): void => {
    cerrarBloque()
    numPregunta += 1
    enunciadoActual = linea
      .replace(/\s*\[CORRECTA\]\s*/gi, '')
      .replace(/^(?:pregunta\s*|p\s*)?\d{1,3}[\)\.\-:]\s*/i, '')
      .trim()
  }

  for (const linea of lineasCrudas) {
    if (/^cuestionario\b/i.test(linea) && linea.length < 90) continue

    if (esPreguntaExplicita(linea)) {
      iniciarNuevaPregunta(linea)
      continue
    }

    if (!enunciadoActual) {
      encabezadoPrevio.push(linea)
      continue
    }

    if (esLineaRespuesta(linea)) {
      respuestaActual = linea
      continue
    }

    if (esOpcionExplicita(linea)) {
      const { texto, marcada } = extraerMarcaWeb(linea)
      opcionesActuales.push({
        texto: texto.replace(/^[a-e][\)\.\-:]\s*/i, '').trim(),
        marcada,
      })
      continue
    }

    if (opcionesActuales.length >= 4) {
      iniciarNuevaPregunta(linea)
      continue
    }

    opcionesActuales.push(extraerMarcaWeb(linea))
  }
  cerrarBloque()

  if (bloques.length < 2) {
    return lineasCrudas.join('\n')
  }
  return [...encabezadoPrevio, ...bloques].join('\n\n')
}

export function contarPreguntasDetectadas(texto: string): number {
  const limpio = String(texto || '')
  if (!limpio.trim()) return 0
  const porSigno = (limpio.match(/¿[^?]{8,}\?/g) || []).length
  const porNumeracion = (limpio.match(/(?:^|\n)\s*(?:pregunta\s*)?\d{1,3}[\)\.\-:]\s+\S/gi) || []).length
  return Math.max(porSigno, porNumeracion)
}

export async function procesarArchivoUniversalIa(
  archivo: File,
  onProgreso?: (mensaje: string) => void,
): Promise<ResultadoProcesamientoArchivoIa> {
  const nombreLower = archivo.name.toLowerCase()
  const esPdf = archivo.type === 'application/pdf' || nombreLower.endsWith('.pdf')
  const esImagen =
    archivo.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(nombreLower)
  const esTextoPlano =
    archivo.type.startsWith('text/') || /\.(txt|md|csv|json|xml|html?)$/i.test(nombreLower)
  const esOfficeModerno = /\.(docx|pptx|xlsx)$/i.test(nombreLower)

  const tipoRecurso: TipoRecursoEstudio = esPdf ? 'pdf' : esImagen ? 'imagen' : 'texto'
  let base64Archivo = ''
  let mensajeError = ''

  if (archivo.size > LIMITE_BYTES_ARCHIVO) {
    mensajeError = `El archivo «${archivo.name}» pesa ${(archivo.size / (1024 * 1024)).toFixed(1)} MB (máximo 15 MB).`
  } else {
    base64Archivo = await new Promise<string>((resolver, rechazar) => {
      const lector = new FileReader()
      lector.onload = () => resolver(String(lector.result || ''))
      lector.onerror = () => rechazar(new Error('No se pudo leer el archivo seleccionado.'))
      lector.readAsDataURL(archivo)
    })
  }

  let textoDetectado = ''
  let avisoBackend = ''
  let totalPaginasPdf = 0
  let paginasOcrPdf = 0

  if (esPdf) {
    try {
      onProgreso?.('Escaneando páginas del PDF...')
      const bufferPdf = await archivo.arrayBuffer()
      const resPdfJs = await extraerTextoPdfCompletoConPdfJs(bufferPdf, {
        onProgreso: (pag, total, esOcr) => {
          onProgreso?.(
            esOcr
              ? `Escaneando imagen (OCR) página ${pag} de ${total}...`
              : `Escaneando página ${pag} de ${total}...`,
          )
        },
        transcribirPaginaOcr: async (imagenDataUrl, pag) => {
          const respOcr = await clienteApi.extraerTextoArchivo({
            archivo_base64: imagenDataUrl,
            nombre_archivo: `pagina_${pag}.jpg`,
            tipo_mime: 'image/jpeg',
          })
          return String(respOcr?.texto || '').trim()
        },
      })
      if (resPdfJs.texto.length >= 10) {
        textoDetectado = resPdfJs.texto
        totalPaginasPdf = resPdfJs.paginas
        paginasOcrPdf = resPdfJs.paginasOcr
      }
    } catch {
      // El backend toma el relevo si PDF.js no está disponible
    }
  }

  if (textoDetectado.length < 15 && base64Archivo) {
    try {
      onProgreso?.('Transcribiendo contenido completo del archivo...')
      const resp = await clienteApi.extraerTextoArchivo({
        archivo_base64: base64Archivo,
        nombre_archivo: archivo.name,
        tipo_mime: archivo.type || '',
      })
      if (resp?.texto) textoDetectado = resp.texto.trim()
      if (resp?.aviso) avisoBackend = resp.aviso
    } catch {
      // Respaldo local para archivos de texto plano
    }
  }

  if (textoDetectado.length < 15 && esTextoPlano) {
    textoDetectado = (await archivo.text()).replace(/\u0000/g, '').trim()
  }

  if (textoDetectado.length >= 15) {
    textoDetectado = organizarTextoCuestionarioWeb(textoDetectado)
  }

  const nombreLimpio = archivo.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const lineas = textoDetectado
    .split(/[\r\n]+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 4 && !/^[a-e][\)\.\-:]\s+/i.test(l))

  const primeraLinea = lineas[0] || ''
  const segundaLinea = lineas[1] || ''
  const esCuestionario = contarPreguntasDetectadas(textoDetectado) >= 2
  const tituloSugerido = (nombreLimpio || primeraLinea || 'Documento IA').slice(0, 120)
  const temaSugerido = (
    esCuestionario
      ? nombreLimpio || 'Base de Preguntas'
      : primeraLinea && primeraLinea.length <= 120
        ? primeraLinea
        : nombreLimpio || 'Conocimiento general IA'
  ).slice(0, 140)
  const subtemaSugerido = (
    esCuestionario
      ? `Cuestionario (${contarPreguntasDetectadas(textoDetectado)} preguntas)`
      : segundaLinea && segundaLinea.length <= 140
        ? segundaLinea
        : tipoRecurso === 'pdf'
          ? `Documento PDF: ${nombreLimpio}`
          : tipoRecurso === 'imagen'
            ? `Referencia visual: ${nombreLimpio}`
            : `Detalle operativo de ${nombreLimpio}`
  ).slice(0, 140)

  const claves = extraerPalabrasClaveTexto(textoDetectado, nombreLimpio)
  const contenidoExtraido =
    textoDetectado.trim().length >= 5
      ? textoDetectado.trim().slice(0, 500000)
      : tipoRecurso === 'imagen'
        ? `Recurso visual "${nombreLimpio}" cargado como referencia para la IA de chat y evaluaciones.`
        : `Documento "${nombreLimpio}" cargado como base de conocimiento para la IA de chat y evaluaciones.`

  const totalPreguntasDetectadas = contarPreguntasDetectadas(contenidoExtraido)

  let mensajeExito = ''
  if (textoDetectado.length >= 20) {
    const etiquetaFormato = esPdf
      ? `PDF (${totalPaginasPdf > 0 ? `${totalPaginasPdf} pág.` : 'completo'}${paginasOcrPdf > 0 ? `, ${paginasOcrPdf} por OCR` : ''})`
      : esOfficeModerno
        ? nombreLower.endsWith('.pptx')
          ? 'PowerPoint'
          : nombreLower.endsWith('.xlsx')
            ? 'Excel'
            : 'Word'
        : esImagen
          ? 'Imagen (transcrita por IA Visión)'
          : 'Archivo'
    const sufijoPreguntas =
      totalPreguntasDetectadas > 0
        ? ` · ${totalPreguntasDetectadas} preguntas detectadas`
        : ''
    mensajeExito = `${etiquetaFormato} escaneado por completo (${contenidoExtraido.length.toLocaleString('es-CO')} caracteres${sufijoPreguntas}): toda la información pasó a las casillas.`
  } else if (avisoBackend && !mensajeError) {
    mensajeError = avisoBackend
  } else if (!mensajeError) {
    mensajeExito = 'Archivo adjuntado y campos base completados. Puedes ajustar el texto si deseas.'
  }

  return {
    tituloSugerido,
    temaSugerido,
    subtemaSugerido,
    palabrasClaveSugeridas: claves.join(', '),
    contenidoExtraido,
    tipoRecurso,
    nombreArchivo: archivo.name,
    archivoBase64: esPdf || esImagen ? base64Archivo : '',
    mensajeExito,
    mensajeError,
  }
}
