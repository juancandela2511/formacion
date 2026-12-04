// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_creador_juegos_videos.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para las herramientas creativas del estudio IA:
//   - Generación y publicación de Cápsulas de Video / Diapositivas con
//     segmentación por roles (`audiencia_roles`).
//   - Generación de juegos clásicos multinivel (1 a 4 niveles progresivos) y
//     módulos interactivos automáticos.
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa servicios desde: `../../servicios/servicio_juegos_video_ia.js`.
// ==============================================================================

import { Router } from 'express'
import {
  eliminarPublicacionVideoPorId,
  insertarEventoNotificacion,
  insertarPublicacionVideo,
  listarAreasConMateriales,
  listarPublicacionesVideo,
} from '../../modelos/area_material.js'
import { extraerTextoDePdfBase64 } from '../../servicios/extractor_pdf.js'
import {
  generarJuegoClasicoIa,
  generarVideoExplicativoIa,
} from '../../servicios/servicio_juegos_video_ia.js'
import {
  extraerTextoDesdeUrlWeb,
  resolverMaterialesPorFuente,
} from './utilidades_coordinador.js'

export const enrutadorCreadorIa = Router()

// [BLOQUE 1 - DIVISIÓN EN NIVELES PARA MATERIALES EXTENSOS]:
function dividirTextoEnNiveles(textoCompleto, cantidadNiveles) {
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

// [BLOQUE 2 - GENERACIÓN Y PUBLICACIÓN DE VIDEOS CÁPSULA IA]:
enrutadorCreadorIa.post('/generar-video-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const areas = await listarAreasConMateriales()
    const fuente = resolverMaterialesPorFuente(areas, cuerpo)
    const promptLimpio = String(cuerpo.prompt_usuario || '').trim()

    if (fuente.modo === 'todos_temas_dia' && fuente.materiales.length === 0 && !promptLimpio) {
      return res.status(400).json({
        detail: `No hay documentos subidos para el Día ${Number(cuerpo.dia_organigrama || 1)}.`,
      })
    }

    const materialesEfectivos = [...fuente.materiales]
    const urlFuente = String(cuerpo.url_fuente || '').trim()
    if (urlFuente) {
      const extraidoUrl = await extraerTextoDesdeUrlWeb(urlFuente)
      if (extraidoUrl) materialesEfectivos.unshift(extraidoUrl)
    }

    const promptEfectivo =
      promptLimpio ||
      (materialesEfectivos[0]
        ? `Explica de forma sencilla el tema ${materialesEfectivos[0].tema_especifico} del documento ${materialesEfectivos[0].titulo_documento}`
        : String(cuerpo.titulo_personalizado || '').trim())

    const resultado = await generarVideoExplicativoIa({
      prompt_usuario: promptEfectivo,
      titulo_personalizado: String(cuerpo.titulo_personalizado || '').trim(),
      que_hacer_con_info: String(cuerpo.que_hacer_con_info || '').trim(),
      formato_salida: String(cuerpo.formato_salida || 'video').trim(),
      nombre_area: fuente.nombreArea,
      dia_organigrama: Number(cuerpo.dia_organigrama ?? 0),
      materiales_area: materialesEfectivos,
      modo_fuente: materialesEfectivos.length > 0 && urlFuente ? 'link_web' : fuente.modo,
    })
    return res.json(resultado)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCreadorIa.get('/publicaciones-video', async (_req, res) => {
  try {
    return res.json(await listarPublicacionesVideo())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCreadorIa.post('/publicaciones-video', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (String(cuerpo.titulo || '').trim().length < 3) {
      return res.status(400).json({ detail: 'Indica un título claro para la publicación de video.' })
    }
    const creada = await insertarPublicacionVideo(cuerpo)
    const rolesNotif = Array.isArray(cuerpo.audiencia_roles)
      ? cuerpo.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : []
    if (!rolesNotif.includes('ninguno')) {
      await insertarEventoNotificacion({
        categoria_notificacion: 'publicacion',
        titulo: creada.titulo,
        texto: creada.descripcion || 'Se publicó un nuevo recurso audiovisual en la plataforma.',
        tipo_origen: 'video',
        referencia_id: creada.id,
        audiencia_tipo: 'todos',
        audiencia_area: creada.nombre_area === 'General' ? '' : creada.nombre_area,
        audiencia_dia: creada.dia_organigrama > 0 ? creada.dia_organigrama : null,
        audiencia_roles: rolesNotif,
        creado_por: creada.creado_por || 'Formador',
      }).catch(() => {})
    }
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCreadorIa.delete('/publicaciones-video/:id', async (req, res) => {
  try {
    const ok = await eliminarPublicacionVideoPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'Publicación de video no encontrada.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 3 - GENERADORES DE JUEGOS OPERATIVOS Y MULTINIVEL]:
enrutadorCreadorIa.post('/generar-juego-clasico-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const areas = await listarAreasConMateriales()
    const fuente = resolverMaterialesPorFuente(areas, cuerpo)
    const promptLimpio = String(cuerpo.prompt_usuario || '').trim()

    if (fuente.modo === 'todos_temas_dia' && fuente.materiales.length === 0 && !promptLimpio) {
      return res.status(400).json({
        detail: `No hay documentos subidos para el Día ${Number(cuerpo.dia_organigrama || 1)}.`,
      })
    }

    const materialesEnriquecidos = fuente.materiales.map((m) => {
      let contenido = String(m.contenido_texto || '')
      if (m.tipo_recurso === 'pdf' && m.archivo_base64 && contenido.length < 220) {
        const extraido = extraerTextoDePdfBase64(m.archivo_base64)
        if (extraido.length > contenido.length) contenido = extraido
      }
      return { ...m, contenido_texto: contenido }
    })

    const textoTotal = materialesEnriquecidos.map((m) => String(m.contenido_texto || '')).join('\n\n').trim()
    const nivelesSolicitados = Number(cuerpo.cantidad_niveles || 0)
    const totalNiveles =
      nivelesSolicitados > 0
        ? Math.min(4, Math.max(1, nivelesSolicitados))
        : textoTotal.length >= 2600 ? 3 : textoTotal.length >= 1100 ? 2 : 1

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
      return res.json({ ...resultado, bloques: [resultado.bloque], total_niveles: 1 })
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

    return res.json({
      tema_sugerido: temaFinal,
      titulo_sugerido: `${tituloFinal} (${bloquesNiveles.length} Niveles)`,
      bloque: bloquesNiveles[0],
      bloques: bloquesNiveles,
      total_niveles: bloquesNiveles.length,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCreadorIa.post('/generar-juego-ia', async (req, res) => {
  try {
    const instruccion = String(req.body?.instruccion || '').trim()
    const nombreArea = String(req.body?.nombre_area || 'Operaciones Ontime').trim()
    const dia = Number(req.body?.dia_organigrama || 1)
    if (instruccion.length < 3) {
      return res.status(400).json({ detail: 'Describe sobre qué tema quieres que la IA cree el juego.' })
    }
    const base = await generarJuegoClasicoIa({
      tipo_juego: 'juego_culebrita',
      prompt_usuario: instruccion,
      nombre_area: nombreArea,
      dia_organigrama: dia,
      materiales_area: [],
    })
    return res.json({
      tema_sugerido: base.tema_sugerido,
      titulo_sugerido: base.titulo_sugerido,
      bloques: [base.bloque],
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})
