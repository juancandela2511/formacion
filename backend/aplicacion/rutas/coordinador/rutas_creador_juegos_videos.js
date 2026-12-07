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
//   - Importa lógica multinivel desde: `./generador_juegos_multinivel.js`.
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
import {
  generarJuegoClasicoIa,
  generarVideoExplicativoIa,
} from '../../servicios/servicio_juegos_video_ia.js'
import { generarJuegoMultinivel } from './generador_juegos_multinivel.js'
import {
  extraerTextoDesdeUrlWeb,
  resolverMaterialesPorFuente,
} from './utilidades_coordinador.js'

export const enrutadorCreadorIa = Router()

// [BLOQUE 1 - GENERACIÓN Y PUBLICACIÓN DE VIDEOS CÁPSULA IA]:

/**
 * `POST /generar-video-ia`: Genera guion y escenas de video/diapositiva con IA.
 * @param {import('express').Request} req - Petición HTTP con fuente y prompt.
 * @param {import('express').Response} res - Respuesta JSON con escenas generadas.
 */
async function manejarGenerarVideoIa(req, res) {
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
}

/**
 * `GET /publicaciones-video`: Lista las publicaciones audiovisuales registradas.
 * @param {import('express').Request} _req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta JSON con la lista de videos.
 */
async function manejarListarPublicacionesVideo(_req, res) {
  try {
    return res.json(await listarPublicacionesVideo())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
}

/**
 * `POST /publicaciones-video`: Publica una cápsula de video y emite su notificación.
 * @param {import('express').Request} req - Petición HTTP con datos de la publicación.
 * @param {import('express').Response} res - Respuesta HTTP 201 con el registro creado.
 */
async function manejarCrearPublicacionVideo(req, res) {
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
}

/**
 * `DELETE /publicaciones-video/:id`: Elimina una publicación audiovisual por ID.
 * @param {import('express').Request} req - Petición HTTP con parámetro `id`.
 * @param {import('express').Response} res - Confirmación de borrado o HTTP 404.
 */
async function manejarEliminarPublicacionVideo(req, res) {
  try {
    const ok = await eliminarPublicacionVideoPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'Publicación de video no encontrada.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
}

// [BLOQUE 2 - GENERADORES DE JUEGOS OPERATIVOS Y MULTINIVEL]:

/**
 * `POST /generar-juego-clasico-ia`: Genera un juego clásico de 1 a 4 niveles con IA.
 * @param {import('express').Request} req - Petición HTTP con tipo de juego y fuente.
 * @param {import('express').Response} res - Respuesta JSON con bloques generados.
 */
async function manejarGenerarJuegoClasicoIa(req, res) {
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

    const resultado = await generarJuegoMultinivel({ cuerpo, fuente, promptLimpio })
    return res.json(resultado)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
}

/**
 * `POST /generar-juego-ia`: Crea un juego interactivo rápido a partir de una instrucción libre.
 * @param {import('express').Request} req - Petición HTTP con `instruccion`, `nombre_area` y `dia_organigrama`.
 * @param {import('express').Response} res - Respuesta JSON con el bloque de juego creado.
 */
async function manejarGenerarJuegoIa(req, res) {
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
}

enrutadorCreadorIa.post('/generar-video-ia', manejarGenerarVideoIa)
enrutadorCreadorIa.get('/publicaciones-video', manejarListarPublicacionesVideo)
enrutadorCreadorIa.post('/publicaciones-video', manejarCrearPublicacionVideo)
enrutadorCreadorIa.delete('/publicaciones-video/:id', manejarEliminarPublicacionVideo)
enrutadorCreadorIa.post('/generar-juego-clasico-ia', manejarGenerarJuegoClasicoIa)
enrutadorCreadorIa.post('/generar-juego-ia', manejarGenerarJuegoIa)
