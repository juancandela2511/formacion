/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/utilidadesBiblioteca.ts
 * ----------------------------------------------------------------------------
 * Funciones puras y utilidades de presentación de la Biblioteca de Contenido:
 *  - Clasificación y extracción de bloques de estudio y juego
 *  - Formateo de extractos, etiquetas de botones y categorías de juegos
 *  - Conversión de PDFs a Blob URL, normalización de URLs y embeds de video
 * ========================================================================= */

import type {
  BloqueContenidoInteractivo,
  ModuloContenidoBloques,
} from '../../tipos/modelos'
import {
  TIPOS_BLOQUE_ESTUDIO,
  TIPOS_JUEGOS_CLASICOS_MOTOR,
  type EtiquetaCategoriaJuego,
  type FiltroTipoActividad,
} from './tiposBiblioteca'

const cacheBlobPdf = new Map<string, string>()

/** Retorna los bloques de estudio (texto, lectura, PDF, imagen, video, enlace) de un módulo. */
export function obtenerBloquesEstudio(modulo: ModuloContenidoBloques): BloqueContenidoInteractivo[] {
  return (modulo.bloques || []).filter((b) => TIPOS_BLOQUE_ESTUDIO.has(b.tipo))
}

/** Indica si un tipo de juego corresponde al motor de 7 juegos clásicos. */
export function esJuegoMotorClasico(tipo: string): boolean {
  return TIPOS_JUEGOS_CLASICOS_MOTOR.has(tipo)
}

/** Devuelve el nombre legible corto para cada tipo de bloque de juego. */
export function nombreCortoJuego(tipo: string): string {
  const mapa: Record<string, string> = {
    juego_mario: 'Tipo Mario',
    juego_pacman: 'Pac-Man',
    juego_culebrita: 'Culebrita',
    juego_tetris: 'Tetris',
    juego_sopa_letras: 'Sopa de Letras',
    juego_crucigrama: 'Crucigrama',
    juego_ahorcado: 'Ahorcado',
    juego_cartas: 'Memoria de Cartas',
    juego_ordenar: 'Ordenar Pasos',
    juego_emparejar: 'Emparejar',
    juego_reto: 'Reto Operativo',
  }
  return mapa[tipo] || 'Actividad Interactiva'
}

/** Filtra los bloques de juego de un módulo según el filtro de actividad activo. */
export function obtenerBloquesJuego(
  modulo: ModuloContenidoBloques,
  filtro: FiltroTipoActividad,
): BloqueContenidoInteractivo[] {
  const juegos = (modulo.bloques || []).filter((b) => b.tipo.startsWith('juego_'))
  if (filtro === 'todas') return juegos
  if (filtro === 'otros') {
    return juegos.filter((b) => !TIPOS_JUEGOS_CLASICOS_MOTOR.has(b.tipo))
  }
  return juegos.filter((b) => b.tipo === filtro)
}

/** Construye un resumen textual corto para la tarjeta de documento de estudio. */
export function resumenExtractoDocumento(modulo: ModuloContenidoBloques): string {
  const bloqueTexto = obtenerBloquesEstudio(modulo).find((b) => (b.contenido || '').trim().length > 0)
  if (bloqueTexto?.contenido) {
    const limpio = bloqueTexto.contenido.replace(/\s+/g, ' ').trim()
    return limpio.length > 140 ? `${limpio.slice(0, 140)}...` : limpio
  }
  const bloquePdf = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'pdf')
  if (bloquePdf) return `Documento PDF oficial: ${bloquePdf.nombre_archivo || modulo.titulo}`
  const bloqueVideo = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'video')
  if (bloqueVideo) return `Recurso audiovisual de capacitación sobre ${modulo.tema}.`
  const bloqueLink = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'link_externo')
  if (bloqueLink) return `Enlace externo de consulta sobre ${modulo.tema}.`
  return `Material de estudio asignado al Día ${modulo.dia_organigrama} (${modulo.nombre_area}).`
}

/** Determina el texto del botón principal en una tarjeta de documento de estudio. */
export function etiquetaBotonAccionDocumento(modulo: ModuloContenidoBloques): string {
  const bloques = obtenerBloquesEstudio(modulo)
  if (bloques.some((b) => b.tipo === 'link_externo')) return 'Abrir enlace'
  if (bloques.some((b) => b.tipo === 'video')) return 'Ver video / material'
  return 'Ver material'
}

/** Obtiene las etiquetas de colores de los tipos de juego contenidos en un módulo. */
export function categoriaJuegoDeModulo(modulo: ModuloContenidoBloques): EtiquetaCategoriaJuego[] {
  const vistos = new Set<string>()
  const etiquetas: EtiquetaCategoriaJuego[] = []
  for (const b of modulo.bloques || []) {
    if (!b.tipo.startsWith('juego_') || vistos.has(b.tipo)) continue
    vistos.add(b.tipo)
    const clase =
      b.tipo === 'juego_mario'
        ? 'bg-rose-100 text-rose-900 border-rose-200'
        : b.tipo === 'juego_pacman'
          ? 'bg-amber-100 text-amber-900 border-amber-200'
          : b.tipo === 'juego_culebrita'
            ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
            : b.tipo === 'juego_tetris'
              ? 'bg-sky-100 text-sky-900 border-sky-200'
              : b.tipo === 'juego_sopa_letras'
                ? 'bg-indigo-100 text-[#26287A] border-indigo-200'
                : b.tipo === 'juego_crucigrama'
                  ? 'bg-violet-100 text-violet-900 border-violet-200'
                  : 'bg-teal-100 text-teal-900 border-teal-200'
    etiquetas.push({ id: b.tipo, etiqueta: nombreCortoJuego(b.tipo), clase })
  }
  return etiquetas
}

/** Convierte un data URL base64 de PDF en un Blob URL cacheado para renderizar en iframe. */
export function urlVisiblePdf(dataUrl?: string): string {
  if (!dataUrl) return ''
  if (!dataUrl.startsWith('data:')) return dataUrl
  const enCache = cacheBlobPdf.get(dataUrl)
  if (enCache) return enCache
  try {
    const [cabecera, datos] = dataUrl.split(',')
    const mime = /data:([^;]+)/.exec(cabecera)?.[1] || 'application/pdf'
    const binario = atob(datos)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i)
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
    cacheBlobPdf.set(dataUrl, url)
    return url
  } catch {
    return dataUrl
  }
}

/** Normaliza una URL externa garantizando esquema http/https. */
export function normalizarUrl(url?: string): string {
  const limpio = (url || '').trim()
  if (!limpio) return ''
  return /^https?:\/\//i.test(limpio) ? limpio : `https://${limpio}`
}

/** Detecta el tipo de reproductor embebido adecuado (YouTube, Vimeo, Drive o video directo). */
export function urlEmbebidaVideo(url?: string): { tipo: 'iframe' | 'video' | 'ninguno'; src: string } {
  const u = normalizarUrl(url)
  if (!u) return { tipo: 'ninguno', src: '' }
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i.exec(u)
  if (yt) return { tipo: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` }
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(u)
  if (vimeo) return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` }
  const drive = /drive\.google\.com\/file\/d\/([\w-]+)/i.exec(u)
  if (drive) return { tipo: 'iframe', src: `https://drive.google.com/file/d/${drive[1]}/preview` }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(u)) return { tipo: 'video', src: u }
  return { tipo: 'ninguno', src: u }
}

/** Extrae el dominio legible sin prefijo www de una URL. */
export function dominioDe(url?: string): string {
  try {
    return new URL(normalizarUrl(url)).hostname.replace(/^www\./, '')
  } catch {
    return url || ''
  }
}
