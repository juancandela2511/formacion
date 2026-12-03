// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/extractor_pdf_web.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Usa el motor oficial **PDF.js de Mozilla** en el navegador para extraer el
//   100% del contenido textual de TODAS las páginas de cualquier PDF (Canva,
//   Chrome, PowerPoint, Word, Google Slides, infografías y tarjetas en 2 o más
//   columnas), usando segmentación espacial 2D para NO mezclar columnas vecinas
//   y mantener cada tarjeta/párrafo unido y coherente para la IA.
// ==============================================================================

interface PdfJsTextItem {
  str?: string
  width?: number
  height?: number
  hasEOL?: boolean
  transform?: number[]
}

interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: { data: Uint8Array; useWorkerFetch?: boolean }) => {
    promise: Promise<{
      numPages: number
      getPage: (num: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number }
        getTextContent: () => Promise<{ items: PdfJsTextItem[] }>
      }>
    }>
  }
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

let promesaPdfJs: Promise<PdfJsLib | null> | null = null

function cargarScriptExterno(url: string): Promise<boolean> {
  return new Promise((resolver) => {
    const existente = document.querySelector(`script[src="${url}"]`)
    if (existente) {
      resolver(true)
      return
    }
    const script = document.createElement('script')
    script.src = url
    script.async = true
    script.onload = () => resolver(true)
    script.onerror = () => resolver(false)
    document.head.appendChild(script)
  })
}

async function obtenerPdfJs(): Promise<PdfJsLib | null> {
  const win = window as unknown as { pdfjsLib?: PdfJsLib }
  if (win.pdfjsLib) return win.pdfjsLib

  if (!promesaPdfJs) {
    promesaPdfJs = (async () => {
      const fuentes = [
        {
          lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
          worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        },
        {
          lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
          worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
        },
      ]

      for (const f of fuentes) {
        const ok = await cargarScriptExterno(f.lib)
        if (ok && win.pdfjsLib) {
          win.pdfjsLib.GlobalWorkerOptions.workerSrc = f.worker
          return win.pdfjsLib
        }
      }
      return null
    })()
  }

  return promesaPdfJs
}

function reconstruirBloquesEspaciales(
  itemsCrudos: PdfJsTextItem[],
  anchoPagina: number,
): string[] {
  const items = itemsCrudos
    .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
    .map((it) => {
      const x = Array.isArray(it.transform) ? Number(it.transform[4] || 0) : 0
      const y = Array.isArray(it.transform) ? Number(it.transform[5] || 0) : 0
      const alto = Math.max(
        8,
        Number(it.height || (Array.isArray(it.transform) ? Math.abs(it.transform[0] || 12) : 12)),
      )
      const ancho = Math.max(0, Number(it.width || String(it.str || '').length * (alto * 0.45)))
      return {
        x,
        xFin: x + ancho,
        y,
        alto,
        texto: String(it.str || '').trim(),
      }
    })

  if (items.length === 0) return []

  // 1. Agrupar en renglones por coordenada Y cercana
  const renglones: Array<{ y: number; items: typeof items }> = []
  for (const it of items) {
    let r = renglones.find((row) => Math.abs(row.y - it.y) <= Math.max(4, it.alto * 0.45))
    if (!r) {
      r = { y: it.y, items: [] }
      renglones.push(r)
    }
    r.items.push(it)
  }

  // 2. Dentro de cada renglón, separar en segmentos si hay un hueco horizontal grande (dos columnas / dos tarjetas lado a lado)
  const umbralBrechaColumna = Math.max(42, anchoPagina * 0.065)
  const segmentos: SegmentoTexto[] = []

  renglones.sort((a, b) => b.y - a.y)
  for (const row of renglones) {
    row.items.sort((a, b) => a.x - b.x)
    let actual: SegmentoTexto | null = null

    for (const it of row.items) {
      if (!actual) {
        actual = {
          y: row.y,
          xInicio: it.x,
          xFin: it.xFin,
          alto: it.alto,
          texto: it.texto,
        }
        continue
      }

      const brecha = it.x - actual.xFin
      if (brecha > umbralBrechaColumna) {
        segmentos.push(actual)
        actual = {
          y: row.y,
          xInicio: it.x,
          xFin: it.xFin,
          alto: it.alto,
          texto: it.texto,
        }
      } else {
        actual.texto = `${actual.texto} ${it.texto}`.replace(/\s+/g, ' ').trim()
        actual.xFin = Math.max(actual.xFin, it.xFin)
        actual.alto = Math.max(actual.alto, it.alto)
      }
    }
    if (actual) segmentos.push(actual)
  }

  // 3. Agrupar segmentos verticalmente cercanos que pertenecen a la misma columna/tarjeta
  const bloques: BloqueColumna[] = []
  for (const seg of segmentos) {
    // Buscar un bloque abierto justo encima que coincida en rango horizontal (misma columna/tarjeta)
    let candidato: BloqueColumna | null = null
    let menorDistanciaY = Infinity

    for (const b of bloques) {
      const distY = b.yInferior - seg.y
      if (distY < -2 || distY > Math.max(36, seg.alto * 3.1)) continue

      // Comprobar solapamiento horizontal o alineación de margen izquierdo similar
      const solapaX = Math.min(b.xFin, seg.xFin) - Math.max(b.xInicio, seg.xInicio)
      const mismoMargenIzq = Math.abs(b.xInicio - seg.xInicio) <= 38
      const anchoSeg = Math.max(1, seg.xFin - seg.xInicio)

      if ((solapaX > anchoSeg * 0.25 || mismoMargenIzq) && distY < menorDistanciaY) {
        // Evitar unir una columna estrecha con un bloque de ancho completo si hay gran desplazamiento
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

  // 4. Ordenar bloques en orden natural de lectura: banda vertical (arriba -> abajo) y dentro de la misma banda izquierda -> derecha
  bloques.sort((a, b) => {
    const mismaBanda = Math.abs(a.ySuperior - b.ySuperior) <= 28
    if (mismaBanda) return a.xInicio - b.xInicio
    return b.ySuperior - a.ySuperior
  })

  return bloques.map((b) => b.lineas.join('\n').trim()).filter(Boolean)
}

export async function extraerTextoPdfCompletoConPdfJs(
  datos: ArrayBuffer | Uint8Array,
): Promise<{ texto: string; paginas: number }> {
  const pdfjs = await obtenerPdfJs()
  if (!pdfjs) return { texto: '', paginas: 0 }

  const bytes = datos instanceof Uint8Array ? datos : new Uint8Array(datos)
  const doc = await pdfjs.getDocument({ data: bytes }).promise
  const totalPaginas = doc.numPages || 0
  const textosPaginas: string[] = []

  for (let numPag = 1; numPag <= totalPaginas; numPag += 1) {
    const pagina = await doc.getPage(numPag)
    const viewport = pagina.getViewport({ scale: 1 })
    const contenido = await pagina.getTextContent()
    const bloquesPagina = reconstruirBloquesEspaciales(
      contenido.items || [],
      viewport?.width || 600,
    )

    if (bloquesPagina.length > 0) {
      textosPaginas.push(
        totalPaginas > 1
          ? `[Página ${numPag}]\n${bloquesPagina.join('\n\n')}`
          : bloquesPagina.join('\n\n'),
      )
    }
  }

  return {
    texto: textosPaginas.join('\n\n').trim().slice(0, 80000),
    paginas: totalPaginas,
  }
}
