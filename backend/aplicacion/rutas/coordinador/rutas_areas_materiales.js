// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_areas_materiales.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Sub-enrutador Express para gestión de áreas operativas, prioridades,
//   solicitudes de personal de Coordinadores, extracción universal de documentos
//   y carga/eliminación de materiales internos para retroalimentar a la IA.
//
// ¿Con qué otros archivos se conecta?
//   - Montado por: `backend/aplicacion/rutas/rutas_coordinador.js`.
//   - Importa modelos de `../../modelos/area_material.js` y `../../modelos/usuario.js`.
// ==============================================================================

import { Router } from 'express'
import { validarPeticionCargarMaterial } from '../../esquemas/quiz.js'
import {
  buscarAreaPorNombre,
  crearTemaConocimiento,
  editarNombreAreaCapacitacion,
  eliminarMaterialEstudioPorId,
  eliminarSolicitudPersonal,
  eliminarTemaConocimientoPorId,
  insertarAreaCapacitacion,
  insertarMaterialEstudio,
  insertarSolicitudPersonal,
  listarAreasConMateriales,
  listarTemasConocimiento,
  listarTodasLasSolicitudesPersonal,
  modificarPrioridadArea,
} from '../../modelos/area_material.js'
import {
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorIdentificador,
  listarTodosLosUsuarios,
} from '../../modelos/usuario.js'
import { extraerTextoCompletoArchivo } from '../../servicios/extractor_archivos.js'
import { extraerTextoDePdfBase64 } from '../../servicios/extractor_pdf.js'
import { pregenerarBancoMaterialEnSegundoPlano } from '../aprendiz/generador_quiz_aprendiz.js'
import { sanearTextoMaterialPdf } from './utilidades_coordinador.js'

export const enrutadorAreasMateriales = Router()

// [BLOQUE 1 - GESTIÓN DE ÁREAS Y PRIORIDADES]:
enrutadorAreasMateriales.get('/areas', async (_req, res) => {
  try {
    const areas = await listarAreasConMateriales()
    return res.json(
      areas.map((a) => ({
        ...a,
        materiales: (a.materiales || []).map(sanearTextoMaterialPdf),
      })),
    )
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.post('/areas', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const nombreLimpio = String(cuerpo.nombre_area || '').trim()
    if (nombreLimpio.length < 2) {
      return res.status(400).json({ detail: 'El nombre del área debe tener al menos 2 caracteres.' })
    }
    let area = await buscarAreaPorNombre(nombreLimpio)
    if (!area) {
      area = await insertarAreaCapacitacion({
        nombre_area: nombreLimpio,
        perfil_especifico: String(cuerpo.perfil_especifico || nombreLimpio).trim(),
        descripcion: String(cuerpo.descripcion || `Operación ${nombreLimpio}`).trim(),
        habilidades_clave: String(cuerpo.habilidades_clave || cuerpo.caracteristicas_principales || '').trim(),
        caracteristicas_principales: String(cuerpo.caracteristicas_principales || '').trim(),
        cupos_requeridos: Number(cuerpo.cupos_requeridos ?? 0),
        creado_por: String(cuerpo.creado_por || 'coordinador'),
      })
    }
    if (cuerpo.coordinador_correo) {
      const coord = await buscarUsuarioPorIdentificador(cuerpo.coordinador_correo)
      if (coord && !(coord.areas_asignadas || []).includes(area.nombre_area)) {
        await actualizarPermisosYRolUsuario(coord.id, {
          areas_asignadas: [...(coord.areas_asignadas || []), area.nombre_area],
        })
      }
    }
    return res.status(201).json(area)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.put('/areas/:area_id', async (req, res) => {
  try {
    const nuevoNombre = String(req.body?.nombre_area || '').trim()
    if (nuevoNombre.length < 2) {
      return res.status(400).json({ detail: 'El nombre del área debe tener al menos 2 caracteres.' })
    }
    const resultado = await editarNombreAreaCapacitacion(req.params.area_id, nuevoNombre)
    if (!resultado) return res.status(404).json({ detail: 'El área solicitada no existe.' })

    const usuarios = await listarTodosLosUsuarios()
    for (const u of usuarios) {
      if (
        Array.isArray(u.areas_asignadas) &&
        u.areas_asignadas.some((a) => a.toLowerCase() === String(resultado.nombre_anterior).toLowerCase())
      ) {
        const actualizadas = u.areas_asignadas.map((a) =>
          a.toLowerCase() === String(resultado.nombre_anterior).toLowerCase()
            ? resultado.area.nombre_area
            : a,
        )
        await actualizarPermisosYRolUsuario(u.id, { areas_asignadas: actualizadas })
      }
    }
    return res.json(resultado.area)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.put('/areas/:area_id/prioridad', async (req, res) => {
  try {
    const areaActualizada = await modificarPrioridadArea(req.params.area_id, req.body || {})
    if (!areaActualizada) return res.status(404).json({ detail: 'El área solicitada no existe.' })
    return res.json(areaActualizada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 2 - SOLICITUDES DE PERSONAL DE COORDINADORES]:
enrutadorAreasMateriales.post('/solicitudes', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (
      !cuerpo.area_id ||
      Number(cuerpo.cantidad_personal || 1) < 1 ||
      String(cuerpo.caracteristicas_personal || '').trim().length < 3
    ) {
      return res.status(400).json({
        detail: 'Verifica el área, la cantidad de personal y las características.',
      })
    }
    const creada = await insertarSolicitudPersonal({
      area_id: Number(cuerpo.area_id),
      coordinador_correo: cuerpo.coordinador_correo || 'coordinador@ontime.es',
      coordinador_nombre: cuerpo.coordinador_nombre || 'Coordinador Ontime',
      cantidad_personal: Number(cuerpo.cantidad_personal || 1),
      caracteristicas_personal: String(cuerpo.caracteristicas_personal).trim(),
    })
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.get('/solicitudes', async (_req, res) => {
  try {
    return res.json(await listarTodasLasSolicitudesPersonal())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.delete('/solicitudes/:id', async (req, res) => {
  try {
    const eliminada = await eliminarSolicitudPersonal(req.params.id)
    if (!eliminada) return res.status(404).json({ detail: 'La solicitud no existe.' })
    return res.json({ eliminada: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// [BLOQUE 3 - TEMAS PERSONALIZADOS Y CARGA INTERNA DE MATERIALES IA]:
enrutadorAreasMateriales.get('/temas', async (_req, res) => {
  try {
    return res.json(await listarTemasConocimiento())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.post('/temas', async (req, res) => {
  try {
    const creado = await crearTemaConocimiento({
      nombre: req.body?.nombre,
      descripcion: req.body?.descripcion || '',
    })
    return res.status(201).json(creado)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.delete('/temas/:id', async (req, res) => {
  try {
    const eliminado = await eliminarTemaConocimientoPorId(req.params.id)
    if (!eliminado) return res.status(404).json({ detail: 'El tema solicitado no existe.' })
    return res.json({ eliminada: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.post('/extraer-texto-pdf', (req, res) => {
  try {
    const base64 = String(req.body?.archivo_base64 || '').trim()
    if (!base64) return res.status(400).json({ detail: 'No se recibió el archivo PDF en base64.' })
    const texto = extraerTextoDePdfBase64(base64)
    return res.json({ texto, longitud: texto.length })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.post('/extraer-texto-archivo', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const resultado = await extraerTextoCompletoArchivo({
      archivo_base64: cuerpo.archivo_base64,
      nombre_archivo: cuerpo.nombre_archivo,
      tipo_mime: cuerpo.tipo_mime,
    })
    return res.json({ ...resultado, longitud: resultado.texto.length })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.post('/materiales', async (req, res) => {
  try {
    const cuerpo = { ...(req.body || {}) }
    if (
      cuerpo.tipo_recurso === 'pdf' &&
      cuerpo.archivo_base64 &&
      String(cuerpo.contenido_texto || '').trim().length < 220
    ) {
      const extraido = extraerTextoDePdfBase64(cuerpo.archivo_base64)
      if (extraido.length > String(cuerpo.contenido_texto || '').trim().length) {
        cuerpo.contenido_texto = extraido
      }
    }
    const datosValidos = validarPeticionCargarMaterial(cuerpo)
    let areaAsociada = null
    const areas = await listarAreasConMateriales({ incluirBase64: false })
    if (!datosValidos.area_id || datosValidos.area_id <= 0) {
      if (areas.length > 0) {
        datosValidos.area_id = Number(areas[0].id)
        areaAsociada = areas[0]
      }
      datosValidos.es_transversal = true
    } else {
      areaAsociada = areas.find((a) => Number(a.id) === Number(datosValidos.area_id)) || null
    }
    // Material exclusivo de uso interno IA (sin publicaciones ni notificaciones a aprendices)
    const creado = await insertarMaterialEstudio(datosValidos)
    // Pre-genera preguntas de calidad en segundo plano para evaluaciones instantáneas
    pregenerarBancoMaterialEnSegundoPlano(creado, areaAsociada)
    return res.status(201).json(creado)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorAreasMateriales.delete('/materiales/:id', async (req, res) => {
  try {
    const eliminado = await eliminarMaterialEstudioPorId(req.params.id)
    if (!eliminado) return res.status(404).json({ detail: 'El documento o recurso solicitado no existe.' })
    return res.json({
      eliminado: true,
      id: Number(req.params.id),
      mensaje: 'Información eliminada correctamente. La IA ya no se retroalimentará de este recurso.',
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})
