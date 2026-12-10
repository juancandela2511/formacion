// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/extractor_pdf_web.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Carga dinámicamente PDF.js de Mozilla en el navegador y escanea TODAS las
//   páginas de cualquier PDF (hasta 500.000 caracteres): extrae la capa de texto
//   preservando columnas y, si alguna página es imagen escaneada sin texto, la
//   renderiza a canvas y la transcribe automáticamente vía OCR con IA Visión.
//
// ¿Con qué otros archivos se conecta?
//   - Delega la segmentación espacial 2D a: `./pdf/reconstructor_bloques_pdf.ts`.
//   - Consumido por: `../vistas/formador/utilidades_material_ia.ts`.
// ==============================================================================

import {
  reconstruirBloquesEspaciales,
  type PdfJsTextItem,
} from './pdf/reconstructor_bloques_pdf'

interface PdfJsPage {
  getViewport: (opts: { scale: number }) => { width: number; height: number }
  getTextContent: () => Promise<{ items: PdfJsTextItem[] }>
  render?: (opts: {
    canvasContext: CanvasRenderingContext2D
    viewport: { width: number; height: number }
  }) => { promise: Promise<void> }
}

interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: { data: Uint8Array; useWorkerFetch?: boolean }) => {
    promise: Promise<{
      numPages: number
      getPage: (num: number) => Promise<PdfJsPage>
    }>
  }
}

export interface OpcionesEscaneoPdf {
  onProgreso?: (paginaActual: number, totalPaginas: number, modoOcr: boolean) => void
  transcribirPaginaOcr?: (
    imagenDataUrl: string,
    paginaActual: number,
    totalPaginas: number,
  ) => Promise<string>
}

const MAX_CARACTERES_PDF_WEB = 500000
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

async function renderizarPaginaComoJpeg(pagina: PdfJsPage): Promise<string> {
  if (typeof pagina.render !== 'function') return ''
  const viewport = pagina.getViewport({ scale: 1.75 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  await pagina.render({ canvasContext: ctx, viewport }).promise
  return canvas.toDataURL('image/jpeg', 0.85)
}

/**
 * Escanea TODAS las páginas de un PDF. Si una página no tiene texto seleccionable
 * (escaneada como imagen), la renderiza y la transcribe vía OCR automáticamente.
 */
export async function extraerTextoPdfCompletoConPdfJs(
  datos: ArrayBuffer | Uint8Array,
  opciones?: OpcionesEscaneoPdf,
): Promise<{ texto: string; paginas: number; paginasOcr: number }> {
  const pdfjs = await obtenerPdfJs()
  if (!pdfjs) return { texto: '', paginas: 0, paginasOcr: 0 }

  const bytes = datos instanceof Uint8Array ? datos : new Uint8Array(datos)
  const doc = await pdfjs.getDocument({ data: bytes }).promise
  const totalPaginas = doc.numPages || 0
  const textosPaginas: string[] = []
  let paginasOcr = 0

  for (let numPag = 1; numPag <= totalPaginas; numPag += 1) {
    opciones?.onProgreso?.(numPag, totalPaginas, false)
    const pagina = await doc.getPage(numPag)
    const viewport = pagina.getViewport({ scale: 1 })
    const contenido = await pagina.getTextContent()
    const bloquesPagina = reconstruirBloquesEspaciales(
      contenido.items || [],
      viewport?.width || 600,
    )
    let textoPagina = bloquesPagina.join('\n\n').trim()

    // Si la página parece escaneada (sin texto seleccionable), ejecutar OCR con IA Visión
    if (textoPagina.length < 30 && opciones?.transcribirPaginaOcr) {
      opciones.onProgreso?.(numPag, totalPaginas, true)
      try {
        const imagenDataUrl = await renderizarPaginaComoJpeg(pagina)
        if (imagenDataUrl) {
          const ocrTexto = await opciones.transcribirPaginaOcr(imagenDataUrl, numPag, totalPaginas)
          if (ocrTexto && ocrTexto.trim().length > textoPagina.length) {
            textoPagina = ocrTexto.trim()
            paginasOcr += 1
          }
        }
      } catch {
        // Si OCR falla en esta página, continuar con las siguientes
      }
    }

    if (textoPagina.length > 0) {
      textosPaginas.push(
        totalPaginas > 1 ? `[Página ${numPag}]\n${textoPagina}` : textoPagina,
      )
    }
  }

  return {
    texto: textosPaginas.join('\n\n').trim().slice(0, MAX_CARACTERES_PDF_WEB),
    paginas: totalPaginas,
    paginasOcr,
  }
}
