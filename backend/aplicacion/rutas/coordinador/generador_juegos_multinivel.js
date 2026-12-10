// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/generador_juegos_multinivel.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la preparación de materiales PDF, el particionado de documentos
//   extensos en niveles progresivos (1 a 4) y la generación de juegos clásicos
//   multinivel con IA para el estudio creativo del coordinador.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `extraerTextoDePdfBase64` desde: `../../servicios/extractor_pdf.js`.
//   - Importa `generarJuegoClasicoIa` desde: `../../servicios/servicio_juegos_video_ia.js`.
//   - Consumido por: `./rutas_creador_juegos_videos.js`.
// ==============================================================================

import { extraerTextoDePdfBase64 } from '../../servicios/extractor_pdf.js'
import { generarJuegoClasicoIa } from '../../servicios/servicio_juegos_video_ia.js'

/**
 * Divide un texto extenso en `cantidadNiveles` bloques equilibrados por líneas o caracteres.
 * @param {string} textoCompleto - Texto consolidado del material.
 * @param {number} cantidadNiveles - Cantidad deseada de niveles (1 a 4).
 * @returns {Array<string>} Arreglo de fragmentos de texto por nivel.
 */
export function dividirTextoEnNiveles(textoCompleto, cantidadNiveles) {
  const limpio = String(textoCompleto || '').trim()
  if (cantidadNiveles <= 1 || limpio.length < 300) return [limpio]
  const lineas = limpio.split(/\r?\n+/).filter((l) => l.trim().length > 0)
  if (lineas.length >= cantidadNiveles * 2) {
    const tamanoBloque = Math.ceil(lineas.length / cantidadNiveles)
    const partes = []
    for (let i = 0; i < cantidadNiveles; i += 1) {
      const slice = lineas.slice(i * tamanoBloque, (i + 1) * tamanoBloque).join('\n').trim()
      if (slice) partes.push(slice)
    }
    if (partes.length > 0) return partes
  }
  const paso = Math.ceil(limpio.length / cantidadNiveles)
  const partes = []
  for (let i = 0; i < cantidadNiveles; i += 1) {
    const slice = limpio.slice(i * paso, (i + 1) * paso).trim()
    if (slice) partes.push(slice)
  }
  return partes.length > 0 ? partes : [limpio]
}

/**
 * Enriquece materiales PDF cuyo texto plano sea corto extrayendo texto desde su base64.
 * @param {Array<object>} materiales - Lista de materiales fuente.
 * @returns {Array<object>} Materiales con `contenido_texto` enriquecido.
 */
export function enriquecerMaterialesPdf(materiales) {
  return materiales.map((m) => {
    let contenido = String(m.contenido_texto || '')
    if (m.tipo_recurso === 'pdf' && m.archivo_base64 && contenido.length < 220) {
      const extraido = extraerTextoDePdfBase64(m.archivo_base64)
      if (extraido.length > contenido.length) contenido = extraido
    }
    return { ...m, contenido_texto: contenido }
  })
}

/**
 * Genera un juego clásico de uno o varios niveles progresivos según extensión del material.
 * @param {object} params - Cuerpo de la petición, fuente resuelta y prompt limpio.
 * @returns {Promise<object>} Estructura con `bloque`, `bloques`, `total_niveles` y títulos.
 */
export async function generarJuegoMultinivel({ cuerpo, fuente, promptLimpio }) {
  const materialesEnriquecidos = enriquecerMaterialesPdf(fuente.materiales)
  const textoTotal = materialesEnriquecidos
    .map((m) => String(m.contenido_texto || ''))
    .join('\n\n')
    .trim()

  const nivelesSolicitados = Number(cuerpo.cantidad_niveles || 0)
  const totalNiveles =
    nivelesSolicitados > 0
      ? Math.min(4, Math.max(1, nivelesSolicitados))
      : textoTotal.length >= 4200
        ? 4
        : textoTotal.length >= 2000
          ? 3
          : textoTotal.length >= 850
            ? 2
            : 1

  const promptEfectivo =
    promptLimpio ||
    (materialesEnriquecidos[0]
      ? `Evalúa ${materialesEnriquecidos[0].tema_especifico} (${materialesEnriquecidos[0].titulo_documento})`
      : '')

  if (totalNiveles === 1 || textoTotal.length < 300) {
    const resultado = await generarJuegoClasicoIa({
      tipo_juego: cuerpo.tipo_juego,
      prompt_usuario: promptEfectivo,
      nombre_area: fuente.nombreArea,
      dia_organigrama: Number(cuerpo.dia_organigrama || 1),
      materiales_area: materialesEnriquecidos,
    })
    return { ...resultado, bloques: [resultado.bloque], total_niveles: 1 }
  }

  const trozos = dividirTextoEnNiveles(textoTotal, totalNiveles)
  const baseMat = materialesEnriquecidos[0] || {
    id: 0,
    dia_organigrama: Number(cuerpo.dia_organigrama || 1),
    titulo_documento: promptEfectivo || 'Contenido de Formación',
    tema_especifico: promptEfectivo || 'Práctica Operativa',
  }

  const bloquesNiveles = []
  let temaFinal = baseMat.tema_especifico || promptEfectivo
  let tituloFinal = baseMat.titulo_documento || promptEfectivo

  for (let idx = 0; idx < trozos.length; idx += 1) {
    const numNivel = idx + 1
    const resNivel = await generarJuegoClasicoIa({
      tipo_juego: cuerpo.tipo_juego,
      prompt_usuario: `${promptEfectivo} — Nivel ${numNivel} de ${trozos.length}`,
      nombre_area: fuente.nombreArea,
      dia_organigrama: Number(cuerpo.dia_organigrama || 1),
      materiales_area: [{ ...baseMat, contenido_texto: trozos[idx] }],
    })
    if (idx === 0) {
      temaFinal = resNivel.tema_sugerido || temaFinal
      tituloFinal = resNivel.titulo_sugerido || tituloFinal
    }
    bloquesNiveles.push({
      ...resNivel.bloque,
      id: `${resNivel.bloque.id || 'juego'}_nivel_${numNivel}`,
      subtitulo: `Nivel ${numNivel} de ${trozos.length} · ${resNivel.bloque.subtitulo || tituloFinal}`,
    })
  }

  return {
    tema_sugerido: temaFinal,
    titulo_sugerido: `${tituloFinal} (${bloquesNiveles.length} Niveles)`,
    bloque: bloquesNiveles[0],
    bloques: bloquesNiveles,
    total_niveles: bloquesNiveles.length,
  }
}
