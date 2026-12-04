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

// [BLOQUE 2 - SÍNTESIS DE MÓDULOS POR BLOQUES Y SELECTOR DE FUENTE]:
export function sintetizarTextoDeBloquesParaIa(titulo, tema, bloques = []) {
  const partes = [`[Módulo por Bloques "${titulo}" — Tema: ${tema}]`]
  bloques.forEach((b, idx) => {
    const num = idx + 1
    if (['texto', 'lectura', 'pdf', 'imagen'].includes(b.tipo)) {
      partes.push(`Bloque ${num} (${b.tipo.toUpperCase()} - ${b.subtitulo || titulo}): ${b.contenido || `Recurso ${b.nombre_archivo || b.subtitulo}`}`)
    } else if (b.tipo === 'video' || b.tipo === 'link_externo') {
      partes.push(`Bloque ${num} (${b.tipo === 'video' ? 'VIDEO' : 'LINK EXTERNO'} - ${b.subtitulo}): URL: ${b.url_recurso || ''}. ${b.contenido || ''}`)
    } else if (b.tipo === 'juego_ordenar' && Array.isArray(b.pasos_orden_correcto)) {
      partes.push(`Bloque ${num} (Secuencia Operativa - ${b.subtitulo}): ${b.pasos_orden_correcto.map((p, i) => `Paso ${i + 1}: ${p}`).join(' -> ')}`)
    } else if ((b.tipo === 'juego_emparejar' || b.tipo === 'juego_cartas') && Array.isArray(b.pares)) {
      partes.push(`Bloque ${num} (Parejas Clave - ${b.subtitulo}): ${b.pares.map((p) => `${p.concepto}: ${p.definicion}`).join(' | ')}`)
    } else if (['juego_culebrita', 'juego_reto', 'juego_simulacion'].includes(b.tipo)) {
      const respCorrecta = Array.isArray(b.opciones) ? b.opciones[Number(b.indice_correcto || 0)] || '' : ''
      partes.push(`Bloque ${num} (Actividad - ${b.subtitulo}): ${b.contenido || ''}. Respuesta correcta: ${respCorrecta}. ${b.explicacion || ''}`)
    }
  })
  return partes.join('\n')
}

export function resolverMaterialesPorFuente(areas, cuerpo = {}) {
  const modoFuente = String(cuerpo.modo_fuente || 'solo_prompt')
  const diaNum = Number(cuerpo.dia_organigrama || 1)
  const materialId = Number(cuerpo.material_id || 0)
  const textoAdjunto = String(cuerpo.texto_adjunto_directo || '').trim()
  const nombreArchivoAdjunto = String(cuerpo.nombre_archivo_adjunto || 'Documento adjunto').trim()
  const areaObj = areas.find(
    (a) =>
      Number(a.id) === Number(cuerpo.area_id) ||
      String(a.nombre_area || '').toLowerCase() === String(cuerpo.nombre_area || '').toLowerCase(),
  )
  const nombreArea = areaObj?.nombre_area || cuerpo.nombre_area || 'General'

  if (modoFuente === 'solo_prompt') {
    return { modo: 'solo_prompt', nombreArea, materiales: [] }
  }
  if (modoFuente === 'arrastrar_archivo') {
    if (textoAdjunto.length < 10) return { modo: 'arrastrar_archivo', nombreArea, materiales: [] }
    return {
      modo: 'arrastrar_archivo',
      nombreArea,
      materiales: [{
        id: 0,
        dia_organigrama: diaNum,
        titulo_documento: nombreArchivoAdjunto,
        tema_especifico: String(cuerpo.prompt_usuario || nombreArchivoAdjunto).slice(0, 90),
        contenido_texto: textoAdjunto,
      }],
    }
  }
  if (modoFuente === 'material_especifico') {
    if (materialId > 0) {
      for (const a of areas) {
        const encontrado = (a.materiales || []).find((m) => Number(m.id) === materialId)
        if (encontrado) return { modo: 'material_especifico', nombreArea: a.nombre_area, materiales: [encontrado] }
      }
    }
    if (textoAdjunto.length >= 10) {
      return {
        modo: 'material_especifico',
        nombreArea,
        materiales: [{
          id: 0,
          dia_organigrama: diaNum || 1,
          titulo_documento: nombreArchivoAdjunto,
          tema_especifico: String(cuerpo.titulo_personalizado || nombreArchivoAdjunto).slice(0, 90),
          contenido_texto: textoAdjunto,
        }],
      }
    }
    return { modo: 'solo_prompt', nombreArea, materiales: [] }
  }

  const delDia = []
  for (const a of areas) {
    for (const m of a.materiales || []) {
      if (Number(m.dia_organigrama || 1) === diaNum) delDia.push(m)
    }
  }
  return { modo: 'todos_temas_dia', nombreArea, materiales: delDia }
}

// [BLOQUE 3 - LECTURA WEB SEGURA CON PROTECCIÓN ANTI-SSRF]:
function esHostPrivadoOLocal(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!h) return true
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true
  if (/^(fc|fd|fe80):/i.test(h)) return true
  return false
}

export async function extraerTextoDesdeUrlWeb(urlRaw = '') {
  let urlObj
  try {
    urlObj = new URL(String(urlRaw || '').trim())
  } catch {
    return null
  }
  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return null
  if (esHostPrivadoOLocal(urlObj.hostname)) return null
  const urlLimpia = urlObj.toString()
  if (/(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(urlLimpia) || /\.(mp4|webm|ogg)(\?.*)?$/i.test(urlLimpia)) {
    return null
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const resp = await fetch(urlLimpia, {
      signal: ctrl.signal,
      redirect: 'error',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Safari/537.36',
        Accept: 'text/html, text/plain',
      },
    })
    if (!resp.ok) return null
    const contentType = String(resp.headers.get('content-type') || '').toLowerCase()
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) return null

    const html = await resp.text()
    const matchTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    const tituloPagina = matchTitle ? matchTitle[1].replace(/\s+/g, ' ').trim().slice(0, 120) : urlLimpia
    const textoLimpio = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|br)>/gi, '. ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3400)

    if (textoLimpio.length < 40) return null
    return { id: 0, dia_organigrama: 1, titulo_documento: tituloPagina, tema_especifico: tituloPagina, contenido_texto: textoLimpio }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
