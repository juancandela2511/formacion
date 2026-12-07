// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/extractor_pdf_web.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Carga dinámicamente PDF.js de Mozilla en el navegador y extrae el contenido
//   textual de todas las páginas de cualquier PDF preservando columnas y tarjetas.
//
// ¿Con qué otros archivos se conecta?
//   - Delega la segmentación espacial 2D a: `./pdf/reconstructor_bloques_pdf.ts`.
//   - Consumido por: `../vistas/formador/GestorMaterialCerebroIa.vue`.
// ==============================================================================

import {
  reconstruirBloquesEspaciales,
  type PdfJsTextItem,
} from './pdf/reconstructor_bloques_pdf'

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

let promesaPdfJs: Promise<PdfJsLib | null> | null = null

// Inyecta un script externo en el documento si no existe previamente.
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

// Carga y cachea la librería PDF.js desde CDNs oficiales con respaldo automático.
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

// Extrae y reconstruye el texto completo de todas las páginas de un buffer PDF.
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
