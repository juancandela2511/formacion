// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/tipos_y_fuentes_creador.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza las interfaces TypeScript, el catálogo de 7 plantillas clásicas y
//   las funciones utilitarias de extracción documental en navegador (usando el
//   motor PDF.js oficial `extraerTextoPdfCompletoConPdfJs`) para el estudio
//   creativo del Formador.
//
// ¿Con qué otros archivos se conecta?
//   - Importa tipos desde: `../../tipos/modelos`.
//   - Importa `extraerTextoPdfCompletoConPdfJs` desde: `../../servicios/extractor_pdf_web`.
//   - Importa `clienteApi` desde: `../../servicios/cliente_api`.
//   - Es consumido por `CreadorContenidoIa.vue` y los subcomponentes de `creador_ia/`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import { clienteApi } from '../../servicios/cliente_api'
import { extraerTextoPdfCompletoConPdfJs } from '../../servicios/extractor_pdf_web'
import type {
  AreaCapacitacion,
  BloqueContenidoInteractivo,
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  ModuloContenidoBloques,
  PlantillaJuegoClasico,
  PreguntaJuegoClasico,
} from '../../tipos/modelos'

// [BLOQUE 2 - TIPOS Y CATÁLOGO DE PLANTILLAS]:
export type HerramientaCreadorIa = 'video_ia' | 'juego_ia' | 'bloques_ia'

export type ModoFuenteContenido =
  | 'solo_prompt'
  | 'material_especifico'
  | 'link_web'
  | 'todos_temas_dia'
  | 'arrastrar_archivo'

export interface TarjetaContenidoDisponible {
  uid: string
  material_id: number
  area_id: number
  nombre_area: string
  dia_organigrama: number
  tema_especifico: string
  titulo_documento: string
  tipo_recurso: string
  origen_etiqueta: string
  contenido_texto: string
}

export interface BorradorVideoIa {
  titulo: string
  descripcion: string
  origen_video: 'capsula_ia' | 'api_externa' | 'url_formador'
  formato_salida?: FormatoSalidaContenido
  url_video: string
  escenas_video: EscenaVideoCapsula[]
  pregunta_pausa_mitad?: PreguntaJuegoClasico | null
  duracion_estimada_segundos: number
  motor_generacion: string
  fuente_aplicada?: string
}

export interface BorradorJuegoIa {
  tema: string
  titulo: string
  bloque: BloqueContenidoInteractivo
  bloques: BloqueContenidoInteractivo[]
}

export const PLANTILLAS_JUEGOS_CLASICOS: Array<{
  id: PlantillaJuegoClasico
  nombre: string
  mecanica: string
  color: string
}> = [
  { id: 'juego_mario', nombre: 'Tipo Mario', mecanica: 'Plataformas y salto a bloques A/B/C', color: 'border-rose-300 bg-rose-50 text-rose-900' },
  { id: 'juego_pacman', nombre: 'Pac-Man', mecanica: 'Laberinto, fantasmas y orbes 1/2/3', color: 'border-amber-300 bg-amber-50 text-amber-900' },
  { id: 'juego_culebrita', nombre: 'Culebrita (Snake)', mecanica: 'Tablero arcade capturando respuestas', color: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
  { id: 'juego_tetris', nombre: 'Tetris', mecanica: 'Piezas + retos bono que despejan filas', color: 'border-sky-300 bg-sky-50 text-sky-900' },
  { id: 'juego_sopa_letras', nombre: 'Sopa de Letras', mecanica: 'Matriz 10x10 con palabras clave', color: 'border-indigo-300 bg-indigo-50 text-[#26287A]' },
  { id: 'juego_crucigrama', nombre: 'Crucigrama', mecanica: 'Definiciones y casillas interactivas', color: 'border-violet-300 bg-violet-50 text-violet-900' },
  { id: 'juego_ahorcado', nombre: 'Ahorcado', mecanica: 'Descubrir concepto letra por letra', color: 'border-teal-300 bg-teal-50 text-teal-900' },
]

// [BLOQUE 3 - CONSTRUCCIÓN Y FILTRADO DE TARJETAS DE CONOCIMIENTO]:
export function construirTarjetasDisponibles(
  areas: AreaCapacitacion[],
  modulosBloques: ModuloContenidoBloques[],
): TarjetaContenidoDisponible[] {
  const lista: TarjetaContenidoDisponible[] = []
  const idsMaterialesVistos = new Set<number>()

  for (const area of areas) {
    for (const mat of area.materiales || []) {
      idsMaterialesVistos.add(Number(mat.id))
      lista.push({
        uid: `mat_${mat.id}`,
        material_id: Number(mat.id),
        area_id: area.id,
        nombre_area: mat.es_transversal ? 'General' : area.nombre_area,
        dia_organigrama: Number(mat.dia_organigrama || 0),
        tema_especifico: mat.tema_especifico,
        titulo_documento: mat.titulo_documento,
        tipo_recurso: mat.tipo_recurso || 'texto',
        origen_etiqueta: 'IA Ollama',
        contenido_texto: String(mat.contenido_texto || '').trim(),
      })
    }
  }

  for (const mod of modulosBloques) {
    if (mod.material_ia_id && idsMaterialesVistos.has(Number(mod.material_ia_id))) continue
    const bloquesEstudio = (mod.bloques || []).filter((b) =>
      ['texto', 'lectura', 'pdf', 'imagen', 'video', 'link_externo'].includes(b.tipo),
    )
    if (bloquesEstudio.length === 0) continue
    const textoSintetizado = bloquesEstudio
      .map((b) => `${b.subtitulo || mod.titulo}: ${b.contenido || b.nombre_archivo || b.url_recurso || ''}`.trim())
      .filter(Boolean)
      .join('\n')
    if (textoSintetizado.length < 10) continue

    const primerTipo = bloquesEstudio[0]?.tipo || 'texto'
    lista.push({
      uid: `mod_${mod.id}`,
      material_id: 0,
      area_id: Number(mod.area_id || 0),
      nombre_area: mod.nombre_area || 'General',
      dia_organigrama: Number(mod.dia_organigrama || 1),
      tema_especifico: mod.tema || mod.titulo,
      titulo_documento: mod.titulo,
      tipo_recurso: primerTipo === 'lectura' ? 'texto' : primerTipo,
      origen_etiqueta: 'Contenido Subido',
      contenido_texto: textoSintetizado,
    })
  }

  return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.material_id - a.material_id)
}

export function filtrarTarjetasContenido(
  tarjetas: TarjetaContenidoDisponible[],
  consulta: string,
): TarjetaContenidoDisponible[] {
  const q = consulta.trim().toLowerCase()
  if (!q) return tarjetas
  return tarjetas.filter(
    (t) =>
      t.titulo_documento.toLowerCase().includes(q) ||
      t.tema_especifico.toLowerCase().includes(q) ||
      t.nombre_area.toLowerCase().includes(q) ||
      `d${t.dia_organigrama}`.includes(q) ||
      `dia ${t.dia_organigrama}`.includes(q),
  )
}

export function esUrlVideoDirecto(url: string): boolean {
  const u = String(url || '').trim()
  if (!u) return false
  return (
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i.test(u) ||
    /vimeo\.com\/(\d+)/i.test(u) ||
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(u)
  )
}

// [BLOQUE 4 - EXTRACCIÓN DE ARCHIVOS LOCALES CON PDF.JS Y RESPALDO BACKEND]:
function convertirBufferABase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binario = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binario += String.fromCharCode(bytes[i])
  }
  return `data:application/pdf;base64,${btoa(binario)}`
}

export async function extraerTextoArchivoLocal(
  archivo: File,
): Promise<{ texto: string; advertencia: string }> {
  const nombreMin = archivo.name.toLowerCase()
  const esPdf = archivo.type === 'application/pdf' || nombreMin.endsWith('.pdf')
  const esTexto = archivo.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(nombreMin)

  if (esPdf) {
    const buffer = await archivo.arrayBuffer()
    const resultadoWeb = await extraerTextoPdfCompletoConPdfJs(buffer).catch(() => ({
      texto: '',
      paginas: 0,
    }))
    let textoExtraido = resultadoWeb.texto.trim()

    if (textoExtraido.length < 20 && buffer.byteLength <= 8_000_000) {
      const respaldo = await clienteApi
        .extraerTextoPdf(convertirBufferABase64(buffer))
        .catch(() => ({ texto: '', longitud: 0 }))
      textoExtraido = String(respaldo.texto || '').trim()
    }

    if (textoExtraido.length < 20) {
      return {
        texto: '',
        advertencia: 'El PDF parece escaneado sin capa textual. Pega el contenido clave en el cuadro.',
      }
    }
    return { texto: textoExtraido.slice(0, 20000), advertencia: '' }
  }

  if (esTexto) {
    const crudo = await archivo.slice(0, 180_000).text()
    return {
      texto: crudo.replace(/\u0000/g, '').trim().slice(0, 16000),
      advertencia: '',
    }
  }

  return {
    texto: '',
    advertencia: `El archivo «${archivo.name}» no es PDF ni texto plano (.txt, .md, .csv).`,
  }
}
