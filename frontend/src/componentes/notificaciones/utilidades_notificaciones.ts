// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/notificaciones/utilidades_notificaciones.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza estilos por categoría (`publicacion`, `contenido_actualizado`,
//   `incidencia`), formateo legible de fechas y estilos de alertas de escritorio.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `CampanaNotificacionesBarra.vue`,
//     `PanelNotificacionesEscritorio.vue`, `ModuloVisualizacionPublicaciones.vue`
//     y `ModalEstadisticaNotificacion.vue`.
// ==============================================================================

import type { CategoriaNotificacionPc } from '../../tipos/modelos'

export function obtenerEstilosCategoriaNotificacion(cat?: CategoriaNotificacionPc) {
  if (cat === 'incidencia') {
    return {
      etiqueta: 'Incidencia',
      etiquetaLarga: 'INCIDENCIA OPERATIVA',
      badge: 'bg-rose-100 text-rose-800 border-rose-200',
      borde: 'border-rose-200',
      bordeFuerte: 'border-rose-600',
      cabecera: 'bg-rose-700',
      barra: 'bg-rose-500',
      boton: 'bg-rose-600 hover:bg-rose-700',
    }
  }
  if (cat === 'contenido_actualizado') {
    return {
      etiqueta: 'Nuevo Contenido / Actualizado',
      etiquetaLarga: 'NUEVO CONTENIDO / ACTUALIZADO',
      badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      borde: 'border-emerald-200',
      bordeFuerte: 'border-emerald-600',
      cabecera: 'bg-emerald-700',
      barra: 'bg-emerald-500',
      boton: 'bg-emerald-600 hover:bg-emerald-700',
    }
  }
  return {
    etiqueta: 'Publicación',
    etiquetaLarga: 'NUEVA PUBLICACIÓN',
    badge: 'bg-indigo-100 text-[#26287A] border-indigo-200',
    borde: 'border-indigo-200',
    bordeFuerte: 'border-[#282D8C]',
    cabecera: 'bg-[#282D8C]',
    barra: 'bg-[#26287A]',
    boton: 'bg-[#26287A] hover:bg-[#1d2063]',
  }
}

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
