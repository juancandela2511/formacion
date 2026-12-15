// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_bloques_chat.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para:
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
  eliminarEnlaceContenidoPorId,
  insertarEnlaceContenido,
  listarAreasConMateriales,
  listarEnlacesContenido,
} from '../../modelos/area_material.js'
import { conversarConTutorIaOllama } from '../../servicios/servicio_ollama.js'
import { sanearTextoMaterialPdf } from './utilidades_coordinador.js'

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
  else {
    estadoConexionBd.memoria.consultas_frecuentes_ia.push({ clave, pregunta: limpio, total_consultas: 1 })
    if (estadoConexionBd.memoria.consultas_frecuentes_ia.length > 200) {
      estadoConexionBd.memoria.consultas_frecuentes_ia.shift()
    }
  }
  return obtenerRankingMayoresConsultas()
}

// [BLOQUE 2 - ENDPOINTS DE ENLACES DE CONTENIDO Y CHAT CON SIMON]:
enrutadorBloquesChat.get('/enlaces-contenido', async (_req, res) => {
  try {
    return res.json(await listarEnlacesContenido())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorBloquesChat.post('/enlaces-contenido', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const titulo = String(cuerpo.titulo || '').trim()
    const descripcion = String(cuerpo.descripcion || '').trim()
    const textoBoton = String(cuerpo.texto_boton || '').trim()
    const urlDestino = String(cuerpo.url_destino || '').trim()

    if (titulo.length < 2) {
      return res.status(400).json({ detail: 'Escribe un título para la tarjeta.' })
    }
    if (textoBoton.length < 2) {
      return res.status(400).json({ detail: 'Escribe el título del botón.' })
    }
    let urlValida
    try {
      urlValida = new URL(urlDestino)
    } catch {
      return res.status(400).json({ detail: 'Ingresa un link válido (ej. https://...).' })
    }
    if (urlValida.protocol !== 'http:' && urlValida.protocol !== 'https:') {
      return res.status(400).json({ detail: 'El link debe iniciar con http:// o https://.' })
    }

    const creado = await insertarEnlaceContenido({
      titulo,
      descripcion,
      texto_boton: textoBoton,
      url_destino: urlValida.toString(),
      creado_por: cuerpo.creado_por || 'Formador',
    })
    return res.status(201).json(creado)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorBloquesChat.delete('/enlaces-contenido/:id', async (req, res) => {
  try {
    const ok = await eliminarEnlaceContenidoPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'El enlace no existe.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorBloquesChat.get('/mayores-consultas-ia', (_req, res) => {
  return res.json(obtenerRankingMayoresConsultas())
})

enrutadorBloquesChat.post('/chat-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const mayoresConsultas = registrarConsultaFrecuenteIa(cuerpo.mensaje)
    const todasLasAreas = await listarAreasConMateriales()
    const materialesActivos = []
    for (const area of todasLasAreas) {
      for (const m of area.materiales || []) {
        materialesActivos.push({ ...sanearTextoMaterialPdf(m), nombre_area: area.nombre_area })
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
