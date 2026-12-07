// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/notificaciones/utilidades_notificaciones.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza estilos visuales por categoría (`publicacion`,
//   `contenido_actualizado`, `incidencia`), degradados corporativos y formateo
//   legible de fechas para los anuncios y alertas de escritorio.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `CampanaNotificacionesBarra.vue`,
//     `PanelNotificacionesEscritorio.vue`, `ModuloVisualizacionPublicaciones.vue`
//     y `ModalEstadisticaNotificacion.vue`.
// ==============================================================================

import type { CategoriaNotificacionPc } from '../../tipos/modelos'

/**
 * Devuelve el conjunto de clases Tailwind y etiquetas corporativas asociadas
 * a la categoría de una notificación o anuncio.
 */
export function obtenerEstilosCategoriaNotificacion(cat?: CategoriaNotificacionPc) {
  if (cat === 'incidencia') {
    return {
      etiqueta: 'Incidencia',
      etiquetaLarga: 'INCIDENCIA OPERATIVA',
      badge: 'bg-rose-100 text-rose-800 border-rose-200',
      borde: 'border-rose-200',
      bordeFuerte: 'border-rose-600',
      cabecera: 'bg-gradient-to-br from-rose-800 to-rose-600',
      barra: 'bg-rose-500',
      boton: 'bg-gradient-to-r from-rose-700 to-rose-600 hover:opacity-95',
    }
  }
  if (cat === 'contenido_actualizado') {
    return {
      etiqueta: 'Nuevo Contenido / Actualizado',
      etiquetaLarga: 'NUEVO CONTENIDO / ACTUALIZADO',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      borde: 'border-emerald-200',
      bordeFuerte: 'border-emerald-600',
      cabecera: 'bg-gradient-to-br from-emerald-800 to-teal-600',
      barra: 'bg-emerald-500',
      boton: 'bg-gradient-to-r from-emerald-700 to-teal-600 hover:opacity-95',
    }
  }
  return {
    etiqueta: 'Publicación',
    etiquetaLarga: 'NUEVA PUBLICACIÓN',
    badge: 'bg-indigo-100 text-[#26287A] border-indigo-200',
    borde: 'border-indigo-200',
    bordeFuerte: 'border-[#282D8C]',
    cabecera: 'bg-gradient-to-br from-[#1e2478] to-[#3138a8]',
    barra: 'bg-[#26287A]',
    boton: 'bg-gradient-to-r from-[#282D8C] to-[#3b42b8] hover:opacity-95',
  }
}

/**
 * Formatea una fecha ISO a formato corto legible en español (es-CO).
 */
export function formatearFechaNotificacion(iso?: string | null): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    return d.toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}
