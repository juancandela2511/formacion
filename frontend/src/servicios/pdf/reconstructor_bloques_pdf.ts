// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/pdf/reconstructor_bloques_pdf.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa la segmentación espacial 2D sobre los elementos textuales crudos
//   extraídos por PDF.js para reconstruir columnas, tarjetas y párrafos en orden
//   natural de lectura sin mezclar columnas vecinas.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../extractor_pdf_web.ts`.
// ==============================================================================

export interface PdfJsTextItem {
  str?: string
  width?: number
  height?: number
  hasEOL?: boolean
  transform?: number[]
}

interface ItemNormalizado {
  x: number
  xFin: number
  y: number
  alto: number
  texto: string
}

interface SegmentoTexto {
  y: number
  xInicio: number
  xFin: number
  alto: number
  texto: string
}

interface BloqueColumna {
  xInicio: number
  xFin: number
  ySuperior: number
  yInferior: number
  lineas: string[]
}

// Convierte items crudos de PDF.js en coordenadas y dimensiones normalizadas.
function normalizarItemsTexto(itemsCrudos: PdfJsTextItem[]): ItemNormalizado[] {
  return itemsCrudos
    .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
    .map((it) => {
      const x = Array.isArray(it.transform) ? Number(it.transform[4] || 0) : 0
      const y = Array.isArray(it.transform) ? Number(it.transform[5] || 0) : 0
      const alto = Math.max(
        8,
        Number(it.height || (Array.isArray(it.transform) ? Math.abs(it.transform[0] || 12) : 12)),
      )
      const ancho = Math.max(0, Number(it.width || String(it.str || '').length * (alto * 0.45)))
      return { x, xFin: x + ancho, y, alto, texto: String(it.str || '').trim() }
    })
}

// Agrupa los items por renglón Y y divide huecos horizontales grandes en segmentos de columna.
function construirSegmentosHorizontales(
  items: ItemNormalizado[],
  anchoPagina: number,
): SegmentoTexto[] {
  const renglones: Array<{ y: number; items: ItemNormalizado[] }> = []
  for (const it of items) {
    let r = renglones.find((row) => Math.abs(row.y - it.y) <= Math.max(4, it.alto * 0.45))
    if (!r) {
      r = { y: it.y, items: [] }
      renglones.push(r)
    }
    r.items.push(it)
  }

  const umbralBrechaColumna = Math.max(42, anchoPagina * 0.065)
  const segmentos: SegmentoTexto[] = []
  renglones.sort((a, b) => b.y - a.y)

  for (const row of renglones) {
    row.items.sort((a, b) => a.x - b.x)
    let actual: SegmentoTexto | null = null

    for (const it of row.items) {
      if (!actual) {
        actual = { y: row.y, xInicio: it.x, xFin: it.xFin, alto: it.alto, texto: it.texto }
        continue
      }
      if (it.x - actual.xFin > umbralBrechaColumna) {
        segmentos.push(actual)
        actual = { y: row.y, xInicio: it.x, xFin: it.xFin, alto: it.alto, texto: it.texto }
      } else {
        actual.texto = `${actual.texto} ${it.texto}`.replace(/\s+/g, ' ').trim()
        actual.xFin = Math.max(actual.xFin, it.xFin)
        actual.alto = Math.max(actual.alto, it.alto)
      }
    }
    if (actual) segmentos.push(actual)
  }

  return segmentos
}

// Reconstruye bloques espaciales coherentes (columnas/tarjetas) y los ordena en lectura natural.
export function reconstruirBloquesEspaciales(
  itemsCrudos: PdfJsTextItem[],
  anchoPagina: number,
): string[] {
  const items = normalizarItemsTexto(itemsCrudos)
  if (items.length === 0) return []

  const segmentos = construirSegmentosHorizontales(items, anchoPagina)
  const bloques: BloqueColumna[] = []

  for (const seg of segmentos) {
    let candidato: BloqueColumna | null = null
    let menorDistanciaY = Infinity

    for (const b of bloques) {
      const distY = b.yInferior - seg.y
      if (distY < -2 || distY > Math.max(36, seg.alto * 3.1)) continue

      const solapaX = Math.min(b.xFin, seg.xFin) - Math.max(b.xInicio, seg.xInicio)
      const mismoMargenIzq = Math.abs(b.xInicio - seg.xInicio) <= 38
      const anchoSeg = Math.max(1, seg.xFin - seg.xInicio)

      if ((solapaX > anchoSeg * 0.25 || mismoMargenIzq) && distY < menorDistanciaY) {
        const centroB = (b.xInicio + b.xFin) / 2
        const centroSeg = (seg.xInicio + seg.xFin) / 2
        if (Math.abs(centroB - centroSeg) <= Math.max(180, anchoPagina * 0.35)) {
          menorDistanciaY = distY
          candidato = b
        }
      }
    }

    if (candidato) {
      candidato.lineas.push(seg.texto)
      candidato.yInferior = Math.min(candidato.yInferior, seg.y)
      candidato.xInicio = Math.min(candidato.xInicio, seg.xInicio)
      candidato.xFin = Math.max(candidato.xFin, seg.xFin)
    } else {
      bloques.push({
        xInicio: seg.xInicio,
        xFin: seg.xFin,
        ySuperior: seg.y,
        yInferior: seg.y,
        lineas: [seg.texto],
      })
    }
  }

  bloques.sort((a, b) => {
    const mismaBanda = Math.abs(a.ySuperior - b.ySuperior) <= 28
    return mismaBanda ? a.xInicio - b.xInicio : b.ySuperior - a.ySuperior
  })

  return bloques.map((b) => b.lineas.join('\n').trim()).filter(Boolean)
}
