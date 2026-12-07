/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/normalizadorEscenas.ts
 * ----------------------------------------------------------------------------
 * Funciones puras para unificar escenas en un video corto continuo, resolver
 * embeds externos (YouTube, Vimeo, MP4/WebM) y calcular duraciones/tiempos.
 * ============================================================================ */

import type {
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  PreguntaJuegoClasico,
  TipoVisualTema,
} from '../../tipos/modelos'
import { limpiarAbreviaturasHora } from './utilidadesCanvas'

export interface EmbedExternoInfo {
  tipo: 'iframe' | 'video' | 'ninguno'
  src: string
}

/** En modo 'video', unifica múltiples escenas en un único video corto continuo. */
export function unificarEscenasVideo(
  base: EscenaVideoCapsula[],
  modoFormato: FormatoSalidaContenido,
  tituloBase: string,
): EscenaVideoCapsula[] {
  if (base.length === 0) return []
  if (modoFormato !== 'video' || base.length === 1) return base

  const oracionesVistas = new Set<string>()
  const narracionesUnidas: string[] = []
  const puntosUnicos: string[] = []
  let ejemploSimple = ''
  let visualDetectado: TipoVisualTema | undefined
  let etiquetaA = ''
  let etiquetaB = ''

  for (const esc of base) {
    const nar = limpiarAbreviaturasHora(esc.narracion || '')
    if (nar) {
      const clave = nar.toLowerCase()
      if (!oracionesVistas.has(clave)) {
        oracionesVistas.add(clave)
        narracionesUnidas.push(/[.!?]$/.test(nar) ? nar : `${nar}.`)
      }
    }
    for (const p of esc.puntos_clave || []) {
      const limpio = limpiarAbreviaturasHora(p)
      if (
        limpio &&
        !puntosUnicos.some((existente) => existente.toLowerCase() === limpio.toLowerCase()) &&
        puntosUnicos.length < 4
      ) {
        puntosUnicos.push(limpio)
      }
    }
    if (!ejemploSimple && esc.ejemplo_simple) {
      ejemploSimple = limpiarAbreviaturasHora(esc.ejemplo_simple)
    }
    if (!visualDetectado && esc.visual_tema && esc.visual_tema !== 'general') {
      visualDetectado = esc.visual_tema
      etiquetaA = esc.etiqueta_a || ''
      etiquetaB = esc.etiqueta_b || ''
    }
  }

  const narracionCompleta = narracionesUnidas.join(' ')
  const totalPalabras = narracionCompleta.split(/\s+/).filter(Boolean).length
  const duracionCalculada = Math.max(14, Math.min(38, Math.ceil(totalPalabras / 2.25) + 3))

  return [
    {
      numero: 1,
      titulo: limpiarAbreviaturasHora(tituloBase || base[0].titulo || 'Resumen Clave'),
      narracion: narracionCompleta,
      puntos_clave: puntosUnicos.slice(0, 3),
      ejemplo_simple: ejemploSimple || undefined,
      duracion_segundos: duracionCalculada,
      tipo_animacion: 'intro_personaje',
      visual_tema: visualDetectado || base[0].visual_tema || 'general',
      etiqueta_a: etiquetaA || base[0].etiqueta_a,
      etiqueta_b: etiquetaB || base[0].etiqueta_b,
    },
  ]
}

/** Valida si la pregunta de pausa al 50% tiene enunciado y al menos una opción válida. */
export function resolverPreguntaEfectiva(
  pregunta?: PreguntaJuegoClasico | null,
): PreguntaJuegoClasico | null {
  if (
    pregunta &&
    String(pregunta.pregunta || '').trim().length >= 3 &&
    Array.isArray(pregunta.opciones) &&
    pregunta.opciones.some((o) => String(o || '').trim().length > 0)
  ) {
    return pregunta
  }
  return null
}

/** Detecta si la URL de video corresponde a YouTube, Vimeo, archivo directo o iframe. */
export function resolverEmbedExterno(urlVideo?: string, tieneEscenas = false): EmbedExternoInfo {
  const url = String(urlVideo || '').trim()
  if (!url) return { tipo: 'ninguno', src: '' }
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return { tipo: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` }
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { tipo: 'video', src: url }
  if (tieneEscenas) return { tipo: 'ninguno', src: '' }
  return { tipo: 'iframe', src: url }
}

/** Calcula la duración total en segundos de una lista de escenas. */
export function calcularDuracionTotal(escenas: EscenaVideoCapsula[]): number {
  return escenas.reduce((acc, e) => acc + Math.max(8, Number(e.duracion_segundos || 16)), 0)
}

/** Calcula el segundo exacto en el que comienza la escena indicada por índice. */
export function calcularTiempoInicioEscena(escenas: EscenaVideoCapsula[], indice: number): number {
  let total = 0
  for (let i = 0; i < indice && i < escenas.length; i++) {
    total += Math.max(8, Number(escenas[i]?.duracion_segundos || 16))
  }
  return total
}
