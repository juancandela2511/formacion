// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/extractor_archivos.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Orquesta la extracción universal de texto y datos para retroalimentar a la IA
//   desde archivos PDF (`.pdf`), Word (`.docx`), PowerPoint (`.pptx`), Excel
//   (`.xlsx`), Imágenes vía Ollama Visión y documentos de texto plano/HTML/CSV.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `extraerTextoDePdfBuffer` desde: `./extractor_pdf.js`.
//   - Importa extractores Office ZIP desde: `./extractores/extractor_office_zip.js`.
//   - Importa OCR Visión desde: `./extractores/vision_ocr_ollama.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import { extraerTextoDePdfBuffer } from './extractor_pdf.js'
import {
  MAX_CARACTERES_TRANSCRIPCION,
  decodificarEntidadesXml,
  extraerTextoDocx,
  extraerTextoPptx,
  extraerTextoXlsx,
  limpiarYOrganizarTextoExtraido,
} from './extractores/extractor_office_zip.js'
import { transcribirImagenConOllamaVision } from './extractores/vision_ocr_ollama.js'

// [BLOQUE 2 - EXTRACTOR UNIVERSAL DE ARCHIVOS]:
// Identifica formato por extensión o MIME y delega al motor especializado.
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

  if (nombreLower.endsWith('.pdf') || mimeLower.includes('pdf')) {
    const texto = limpiarYOrganizarTextoExtraido(extraerTextoDePdfBuffer(buffer)).slice(
      0,
      MAX_CARACTERES_TRANSCRIPCION,
    )
    return {
      texto,
      tipo_detectado: 'pdf',
      aviso:
        texto.length >= 15
          ? ''
          : 'El PDF no tiene capa de texto seleccionable (parece escaneado como imagen). Puedes subir las capturas como imagen si tienes modelo de visión en Ollama o pegar el texto.',
    }
  }

  if (nombreLower.endsWith('.docx') || mimeLower.includes('wordprocessingml')) {
    const texto = extraerTextoDocx(buffer)
    return {
      texto,
      tipo_detectado: 'word',
      aviso: texto.length >= 10 ? '' : 'No se pudo extraer texto del archivo Word (.docx).',
    }
  }

  if (nombreLower.endsWith('.pptx') || mimeLower.includes('presentationml')) {
    const texto = extraerTextoPptx(buffer)
    return {
      texto,
      tipo_detectado: 'powerpoint',
      aviso: texto.length >= 10 ? '' : 'No se pudo extraer texto de la presentación (.pptx).',
    }
  }

  if (nombreLower.endsWith('.xlsx') || mimeLower.includes('spreadsheetml')) {
    const texto = extraerTextoXlsx(buffer)
    return {
      texto,
      tipo_detectado: 'excel',
      aviso: texto.length >= 5 ? '' : 'No se encontraron datos de texto/celdas en el Excel (.xlsx).',
    }
  }

  if (mimeLower.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(nombreLower)) {
    const { texto, modelo_usado } = await transcribirImagenConOllamaVision(
      soloBase64,
      tipo_mime || 'image/jpeg',
    )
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

  if (mimeLower.startsWith('text/') || /\.(txt|md|csv|json|xml|html?)$/i.test(nombreLower)) {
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

export const extraerTextoUniversalArchivo = extraerTextoCompletoArchivo

// [BLOQUE 3 - EXPORTACIÓN / INTERFAZ]:
export default {
  extraerTextoCompletoArchivo,
  extraerTextoUniversalArchivo,
}
