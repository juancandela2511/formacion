// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_bloques_chat.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para:
//   - CRUD de módulos estructurados por bloques (`contenido-bloques`) con
//     retroalimentación opcional de la IA y notificación segmentada por rol.
//   - Asistente conversacional "Chat con Simon" (`POST /chat-ia`).
//   - Registro en memoria de consultas realizadas (`GET /mayores-consultas-ia`).
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa `conversarConTutorIaOllama` desde: `../../servicios/servicio_ollama.js`.
// ==============================================================================

import { Router } from 'express'
import { estadoConexionBd } from '../../configuracion/base_datos.js'
import {
  eliminarMaterialEstudioPorId,
  eliminarModuloContenidoBloquesPorId,
  insertarEventoNotificacion,
  insertarMaterialEstudio,
  insertarModuloContenidoBloques,
  listarAreasConMateriales,
  listarModulosContenidoBloques,
} from '../../modelos/area_material.js'
import { conversarConTutorIaOllama } from '../../servicios/servicio_ollama.js'
import {
  sanearTextoMaterialPdf,
  sintetizarTextoDeBloquesParaIa,
} from './utilidades_coordinador.js'

export const enrutadorBloquesChat = Router()

// [BLOQUE 1 - ESTADÍSTICA INTERNA DE CONSULTAS AL CHAT]:
function obtenerRankingMayoresConsultas() {
  const lista = estadoConexionBd.memoria.consultas_frecuentes_ia || []
  return [...lista]
    .sort((a, b) => b.total_consultas - a.total_consultas)
    .slice(0, 6)
    .map((item) => ({ pregunta: item.pregunta, total_consultas: item.total_consultas }))
}

function registrarConsultaFrecuenteIa(textoPregunta) {
  const limpio = String(textoPregunta || '').trim().replace(/\s+/g, ' ')
  if (limpio.length < 4) return obtenerRankingMayoresConsultas()
  if (!Array.isArray(estadoConexionBd.memoria.consultas_frecuentes_ia)) {
    estadoConexionBd.memoria.consultas_frecuentes_ia = []
  }
  const clave = limpio.toLowerCase()
  const existente = estadoConexionBd.memoria.consultas_frecuentes_ia.find((c) => c.clave === clave)
  if (existente) existente.total_consultas += 1
  else estadoConexionBd.memoria.consultas_frecuentes_ia.push({ clave, pregunta: limpio, total_consultas: 1 })
  return obtenerRankingMayoresConsultas()
}

function normalizarListaBloques(bloques = []) {
  return bloques.map((b, idx) => ({
    id: String(b.id || `bloque_${Date.now()}_${idx}`),
    tipo: b.tipo || 'texto',
    subtitulo: String(b.subtitulo || '').trim(),
    contenido: String(b.contenido || '').trim(),
    url_recurso: String(b.url_recurso || '').trim(),
    nombre_archivo: String(b.nombre_archivo || '').trim(),
    archivo_base64: String(b.archivo_base64 || ''),
    pasos_orden_correcto: Array.isArray(b.pasos_orden_correcto)
      ? b.pasos_orden_correcto.map((p) => String(p).trim()).filter(Boolean)
      : [],
    pares: Array.isArray(b.pares)
      ? b.pares.map((p) => ({ concepto: String(p.concepto || '').trim(), definicion: String(p.definicion || '').trim() })).filter((p) => p.concepto && p.definicion)
      : [],
    opciones: Array.isArray(b.opciones) ? b.opciones.map((o) => String(o).trim()).filter(Boolean) : [],
    indice_correcto: Number(b.indice_correcto || 0),
    explicacion: String(b.explicacion || '').trim(),
    palabras_sopa: Array.isArray(b.palabras_sopa)
      ? b.palabras_sopa.map((w) => String(w).trim().toUpperCase()).filter(Boolean)
      : [],
    pistas_crucigrama: Array.isArray(b.pistas_crucigrama)
      ? b.pistas_crucigrama.map((p) => ({ palabra: String(p?.palabra || '').trim().toUpperCase(), pista: String(p?.pista || '').trim() })).filter((p) => p.palabra && p.pista)
      : [],
    palabra_ahorcado: String(b.palabra_ahorcado || '').trim().toUpperCase(),
    pista_ahorcado: String(b.pista_ahorcado || '').trim(),
    formato_salida: ['video', 'diapositiva', 'foto'].includes(b.formato_salida) ? b.formato_salida : undefined,
    escenas_video: Array.isArray(b.escenas_video) ? b.escenas_video : undefined,
    pregunta_pausa_mitad: b.pregunta_pausa_mitad && typeof b.pregunta_pausa_mitad === 'object' ? b.pregunta_pausa_mitad : null,
    preguntas_juego: Array.isArray(b.preguntas_juego)
      ? b.preguntas_juego
          .filter((q) => q && q.pregunta && Array.isArray(q.opciones))
          .map((q) => ({
            pregunta: String(q.pregunta).trim(),
            opciones: q.opciones.map((o) => String(o).trim()).filter(Boolean),
            indice_correcto: Number(q.indice_correcto || 0),
            explicacion: String(q.explicacion || '').trim(),
          }))
      : [],
  }))
}

// [BLOQUE 2 - ENDPOINTS DE BLOQUES INTERACTIVOS Y CHAT CON SIMON]:
enrutadorBloquesChat.get('/mayores-consultas-ia', (_req, res) => {
  return res.json(obtenerRankingMayoresConsultas())
})

enrutadorBloquesChat.get('/contenido-bloques', async (_req, res) => {
  try {
    return res.json(await listarModulosContenidoBloques())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorBloquesChat.post('/contenido-bloques', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const titulo = String(cuerpo.titulo || '').trim()
    const tema = String(cuerpo.tema || '').trim()
    const nombreArea = String(cuerpo.nombre_area || 'General').trim()
    const areaId = Number(cuerpo.area_id || 1)
    const dia = Math.min(12, Math.max(1, Number(cuerpo.dia_organigrama || 1)))
    const bloques = Array.isArray(cuerpo.bloques) ? cuerpo.bloques : []
    const retroalimentarIa = cuerpo.retroalimentar_ia !== false

    if (titulo.length < 2 || tema.length < 2) {
      return res.status(400).json({ detail: 'Debes indicar el tema y el título del contenido por bloques.' })
    }
    if (bloques.length === 0) {
      return res.status(400).json({ detail: 'Agrega al menos un bloque (Texto, PDF, Imagen o Juego).' })
    }

    const bloquesNormalizados = normalizarListaBloques(bloques)
    let materialIaId = null
    if (retroalimentarIa) {
      const bloqueArchivo = bloquesNormalizados.find((b) => (b.tipo === 'pdf' || b.tipo === 'imagen') && b.archivo_base64)
      const matCreado = await insertarMaterialEstudio({
        area_id: areaId,
        dia_organigrama: dia,
        titulo_documento: titulo,
        tema_especifico: tema,
        contenido_texto: sintetizarTextoDeBloquesParaIa(titulo, tema, bloquesNormalizados),
        tipo_recurso: bloqueArchivo ? bloqueArchivo.tipo : 'texto',
        nombre_archivo: bloqueArchivo ? bloqueArchivo.nombre_archivo : '',
        archivo_base64: bloqueArchivo ? bloqueArchivo.archivo_base64 : '',
      })
      materialIaId = matCreado?.id || null
    }

    const nuevoModulo = await insertarModuloContenidoBloques({
      area_id: areaId,
      nombre_area: nombreArea,
      dia_organigrama: dia,
      tema,
      titulo,
      creado_por: String(cuerpo.creado_por || 'Formador').trim(),
      retroalimenta_ia: retroalimentarIa,
      material_ia_id: materialIaId,
      bloques: bloquesNormalizados,
    })

    const rolesNotif = Array.isArray(cuerpo.audiencia_roles)
      ? cuerpo.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : []
    if (!rolesNotif.includes('ninguno')) {
      await insertarEventoNotificacion({
        categoria_notificacion: 'contenido_actualizado',
        titulo: `Contenido actualizado: ${titulo}`,
        texto: `Nuevo módulo interactivo disponible en "${tema}"${dia > 0 ? ` (Día ${dia})` : ''}.`,
        tipo_origen: 'juego',
        referencia_id: nuevoModulo.id,
        audiencia_tipo: 'todos',
        audiencia_area: nombreArea === 'General' ? '' : nombreArea,
        audiencia_dia: dia > 0 ? dia : null,
        audiencia_roles: rolesNotif,
        creado_por: String(cuerpo.creado_por || 'Formador').trim(),
      }).catch(() => {})
    }

    return res.status(201).json(nuevoModulo)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorBloquesChat.delete('/contenido-bloques/:id', async (req, res) => {
  const idNum = Number(req.params.id)
  const eliminado = await eliminarModuloContenidoBloquesPorId(idNum)
  if (!eliminado) return res.status(404).json({ detail: 'El módulo de bloques no existe.' })
  if (eliminado?.material_ia_id) {
    await eliminarMaterialEstudioPorId(eliminado.material_ia_id).catch(() => {})
  }
  return res.json({ eliminado: true, id: idNum })
})

enrutadorBloquesChat.post('/chat-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const mayoresConsultas = registrarConsultaFrecuenteIa(cuerpo.mensaje)
    const [todasLasAreas, modulosBloquesActivos] = await Promise.all([
      listarAreasConMateriales(),
      listarModulosContenidoBloques(),
    ])
    const materialesActivos = []
    for (const area of todasLasAreas) {
      for (const m of area.materiales || []) {
        materialesActivos.push({ ...sanearTextoMaterialPdf(m), nombre_area: area.nombre_area })
      }
    }
    for (const mod of modulosBloquesActivos) {
      if (!mod.material_ia_id && mod.retroalimenta_ia !== false) {
        materialesActivos.push({
          id: 9000 + Number(mod.id),
          area_id: mod.area_id,
          nombre_area: mod.nombre_area,
          dia_organigrama: mod.dia_organigrama,
          titulo_documento: mod.titulo,
          tema_especifico: mod.tema,
          contenido_texto: sintetizarTextoDeBloquesParaIa(mod.titulo, mod.tema, mod.bloques),
          tipo_recurso: 'texto',
        })
      }
    }

    const respuestaChat = await conversarConTutorIaOllama({
      mensaje_usuario: cuerpo.mensaje,
      rol_usuario: cuerpo.rol_usuario || 'aprendiz',
      nombre_usuario: cuerpo.nombre_usuario || 'Usuario',
      area_filtro: cuerpo.area_filtro || '',
      dia_filtro: Number(cuerpo.dia_filtro || 0),
      materiales_activos: materialesActivos,
      historial_mensajes: Array.isArray(cuerpo.historial) ? cuerpo.historial : [],
    })
    return res.json({ ...respuestaChat, mayores_consultas: mayoresConsultas })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})
