// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/utilidades_coordinador.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Agrupa utilidades compartidas por los sub-enrutadores de Coordinador y
//   Formador:
//   - Saneamiento PDF con caché en memoria (evita descompresión síncrona repetida).
//   - Síntesis textual de módulos por bloques para retroalimentar la IA.
//   - Selector de fuente documental (`solo_prompt`, `arrastrar_archivo`,
//     `material_especifico`, `todos_temas_dia`).
//   - Descargador web seguro con protección SSRF (bloquea IPs privadas/locales).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `extractor_pdf.js`.
//   - Es consumido por los enrutadores en `backend/aplicacion/rutas/coordinador/`.
// ==============================================================================

import {
  extraerTextoDePdfBase64,
  pareceBasuraBinaria,
} from '../../servicios/extractor_pdf.js'

// [BLOQUE 1 - CACHÉ EN MEMORIA PARA SANEAMIENTO DE PDF]:
const CACHE_PDF_SANEADO = new Map()
const MAX_ENTRADAS_CACHE_PDF = 500

export function sanearTextoMaterialPdf(material) {
  if (!material || material.tipo_recurso !== 'pdf' || !material.archivo_base64) {
    return material
  }
  const actual = String(material.contenido_texto || '').trim()
  if (actual.length >= 220 && !pareceBasuraBinaria(actual)) {
    return material
  }

  const claveCache = `${material.id || 'tmp'}:${actual.length}:${String(material.archivo_base64).length}`
  if (CACHE_PDF_SANEADO.has(claveCache)) {
    return { ...material, contenido_texto: CACHE_PDF_SANEADO.get(claveCache) }
  }

  const extraido = extraerTextoDePdfBase64(material.archivo_base64)
  let textoFinal = actual
  if (extraido.length >= 15 && !pareceBasuraBinaria(extraido)) {
    textoFinal = extraido
  } else if (pareceBasuraBinaria(actual)) {
    textoFinal = `Documento PDF "${material.titulo_documento}" adjunto (sin capa de texto seleccionable).`
  }

  if (CACHE_PDF_SANEADO.size >= MAX_ENTRADAS_CACHE_PDF) {
    const primeraClave = CACHE_PDF_SANEADO.keys().next().value
    if (primeraClave !== undefined) CACHE_PDF_SANEADO.delete(primeraClave)
  }
  CACHE_PDF_SANEADO.set(claveCache, textoFinal)
  return { ...material, contenido_texto: textoFinal }
}
