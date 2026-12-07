/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/filtrosBiblioteca.ts
 * ----------------------------------------------------------------------------
 * Funciones puras de filtrado y agrupación de datos de la Biblioteca:
 *  - Filtrado unificado de módulos por área, día y búsqueda textual
 *  - Filtrado de videos publicados y juegos por mecánica de actividad
 *  - Agrupación cronológica por día para Contenido Estructurado
 *  - Construcción de tarjetas resumidas de materiales para Quiz Diario
 * ========================================================================= */

import type {
  AreaCapacitacion,
  ModuloContenidoBloques,
  PublicacionVideo,
} from '../../tipos/modelos'
import {
  TIPOS_JUEGOS_CLASICOS_MOTOR,
  type FiltroTipoActividad,
  type GrupoDiaEstructurado,
  type MaterialTarjetaItem,
} from './tiposBiblioteca'

/** Filtra los módulos por bloques según área, día del organigrama y texto buscado. */
export function filtrarModulosPorCriterios(
  modulos: ModuloContenidoBloques[],
  areaFiltro: string,
  diaFiltro: number,
  busquedaTema: string,
): ModuloContenidoBloques[] {
  const q = busquedaTema.trim().toLowerCase()
  return modulos.filter((m) => {
    if (areaFiltro && m.nombre_area !== areaFiltro && !m.es_transversal) return false
    if (diaFiltro > 0 && Number(m.dia_organigrama || 1) !== diaFiltro) return false
    if (
      q &&
      !m.tema.toLowerCase().includes(q) &&
      !m.titulo.toLowerCase().includes(q) &&
      !m.nombre_area.toLowerCase().includes(q) &&
      !(m.subtema || '').toLowerCase().includes(q) &&
      !(m.palabras_clave || '').toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
}

/** Filtra publicaciones de video por área, día y texto buscado. */
export function filtrarVideosPorCriterios(
  videos: PublicacionVideo[],
  areaFiltro: string,
  diaFiltro: number,
  busquedaTema: string,
): PublicacionVideo[] {
  const q = busquedaTema.trim().toLowerCase()
  return videos.filter((p) => {
    if (areaFiltro && p.nombre_area !== areaFiltro) return false
    if (diaFiltro > 0 && Number(p.dia_organigrama || 1) !== diaFiltro) return false
    if (
      q &&
      !p.titulo.toLowerCase().includes(q) &&
      !p.descripcion.toLowerCase().includes(q) &&
      !p.nombre_area.toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
}

/** Filtra módulos de juegos según la mecánica seleccionada en el catálogo. */
export function filtrarJuegosPorTipo(
  juegos: ModuloContenidoBloques[],
  filtro: FiltroTipoActividad,
): ModuloContenidoBloques[] {
  if (filtro === 'todas') return juegos
  if (filtro === 'otros') {
    return juegos.filter((m) =>
      m.bloques.some((b) => b.tipo.startsWith('juego_') && !TIPOS_JUEGOS_CLASICOS_MOTOR.has(b.tipo)),
    )
  }
  return juegos.filter((m) => m.bloques.some((b) => b.tipo === filtro))
}

/** Agrupa documentos, videos y juegos ordenados por día (D1..D12 y General al final). */
export function agruparContenidoPorDia(
  documentos: ModuloContenidoBloques[],
  videos: PublicacionVideo[],
  juegos: ModuloContenidoBloques[],
): GrupoDiaEstructurado[] {
  const mapa = new Map<number, GrupoDiaEstructurado>()
  const obtenerGrupo = (diaRaw: number) => {
    const dia = Number(diaRaw || 0)
    if (!mapa.has(dia)) {
      mapa.set(dia, {
        dia,
        etiqueta: dia > 0 ? `Día ${dia}` : 'Contenido General (Sin día)',
        documentos: [],
        videos: [],
        juegos: [],
        total: 0,
      })
    }
    return mapa.get(dia)!
  }

  for (const doc of documentos) {
    const g = obtenerGrupo(Number(doc.dia_organigrama || 0))
    g.documentos.push(doc)
    g.total += 1
  }
  for (const vid of videos) {
    const g = obtenerGrupo(Number(vid.dia_organigrama || 0))
    g.videos.push(vid)
    g.total += 1
  }
  for (const j of juegos) {
    const g = obtenerGrupo(Number(j.dia_organigrama || 0))
    g.juegos.push(j)
    g.total += 1
  }

  return Array.from(mapa.values()).sort((a, b) => {
    if (a.dia === 0) return 1
    if (b.dia === 0) return -1
    return a.dia - b.dia
  })
}

/** Aplana y ordena las tarjetas de materiales disponibles en las áreas para Evaluaciones. */
export function construirTarjetasMateriales(areas: AreaCapacitacion[]): MaterialTarjetaItem[] {
  const lista: MaterialTarjetaItem[] = []
  for (const a of areas) {
    for (const m of a.materiales || []) {
      lista.push({
        id: m.id,
        dia_organigrama: Number(m.dia_organigrama || 1),
        nombre_area: a.nombre_area,
        tema_especifico: m.tema_especifico,
        titulo_documento: m.titulo_documento,
      })
    }
  }
  return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.id - a.id)
}
