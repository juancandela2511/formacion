// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_coordinador.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define en Node.js + Express los endpoints para:
//   - Gestión de áreas y pedidos de personal de los Coordinadores de Ontime.
//   - Configuración de cuántas preguntas por quiz diario define el Formador.
//   - Carga de materiales para la IA, observaciones y cierre de ciclo para España.
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos desde: `area_material.js` y `usuario.js`.
//   - Importa `procesarCierreCicloEspana` desde: `servicios/servicio_cierre_espana.js`.
//   - Es registrado en: `backend/aplicacion/principal.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { Router } from 'express'`) importa el
// enrutador HTTP de Express en Node.js.
import { Router } from 'express'
import { estadoConexionBd } from '../configuracion/base_datos.js'
import { validarPeticionCargarMaterial } from '../esquemas/quiz.js'
import {
  buscarAreaPorNombre,
  eliminarMaterialEstudioPorId,
  eliminarSolicitudPersonal,
  insertarAreaCapacitacion,
  insertarMaterialEstudio,
  insertarObservacionFormador,
  insertarSolicitudPersonal,
  listarAreasConMateriales,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  listarTodasLasSolicitudesPersonal,
  modificarPrioridadArea,
} from '../modelos/area_material.js'
import {
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorIdentificador,
} from '../modelos/usuario.js'
import { procesarCierreCicloEspana } from '../servicios/servicio_cierre_espana.js'
import { conversarConTutorIaOllama } from '../servicios/servicio_ollama.js'
import {
  MATRIZ_EVALUACION_ELIMINATORIA,
  PLAN_FORMACION_12_DIAS,
} from '../configuracion/plan_formacion.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí inicializamos el enrutador de Express para Coordinadores y Formadores.
export const enrutadorCoordinador = Router()

// [BLOQUE 3 - LÓGICA Y FUNCIONES (ENDPOINTS HTTP)]:
// Aquí exponemos las rutas de áreas, solicitudes, materiales, observaciones y cierre España.
enrutadorCoordinador.get('/areas', async (_req, res) => {
  try {
    return res.json(await listarAreasConMateriales())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/areas', async (req, res) => {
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

enrutadorCoordinador.post('/solicitudes', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (!cuerpo.area_id || Number(cuerpo.cantidad_personal || 1) < 1 || String(cuerpo.caracteristicas_personal || '').trim().length < 3) {
      return res.status(400).json({ detail: 'Verifica el área, la cantidad de personal y las características.' })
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

enrutadorCoordinador.get('/solicitudes', async (_req, res) => {
  try {
    return res.json(await listarTodasLasSolicitudesPersonal())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/solicitudes/:id', async (req, res) => {
  try {
    const eliminada = await eliminarSolicitudPersonal(req.params.id)
    if (!eliminada) return res.status(404).json({ detail: 'La solicitud no existe.' })
    return res.json({ eliminada: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.put('/areas/:area_id/prioridad', async (req, res) => {
  try {
    const areaActualizada = await modificarPrioridadArea(req.params.area_id, req.body || {})
    if (!areaActualizada) return res.status(404).json({ detail: 'El área solicitada no existe.' })
    return res.json(areaActualizada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/plan-formacion', (_req, res) => {
  return res.json({
    total_dias: PLAN_FORMACION_12_DIAS.length,
    plan_12_dias: PLAN_FORMACION_12_DIAS,
    evaluacion_eliminatoria: MATRIZ_EVALUACION_ELIMINATORIA,
  })
})

enrutadorCoordinador.get('/configuracion-quiz', (_req, res) => {
  return res.json({
    preguntas_por_quiz_diario: Number(estadoConexionBd.memoria.configuracion_formacion?.preguntas_por_quiz_diario || 5),
  })
})

enrutadorCoordinador.put('/configuracion-quiz', (req, res) => {
  const cant = Math.min(25, Math.max(1, Number(req.body?.preguntas_por_quiz_diario || 5)))
  estadoConexionBd.memoria.configuracion_formacion.preguntas_por_quiz_diario = cant
  return res.json({ preguntas_por_quiz_diario: cant })
})

enrutadorCoordinador.post('/materiales', async (req, res) => {
  try {
    const datosValidos = validarPeticionCargarMaterial(req.body)
    return res.status(201).json(await insertarMaterialEstudio(datosValidos))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/materiales/:id', async (req, res) => {
  try {
    const eliminado = await eliminarMaterialEstudioPorId(req.params.id)
    if (!eliminado) {
      return res
        .status(404)
        .json({ detail: 'El documento o recurso solicitado no existe.' })
    }
    return res.json({
      eliminado: true,
      id: Number(req.params.id),
      mensaje:
        'Información eliminada correctamente. La IA ya no se retroalimentará de este recurso.',
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/chat-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const todasLasAreas = await listarAreasConMateriales()
    const materialesActivos = []
    for (const area of todasLasAreas) {
      for (const m of area.materiales || []) {
        materialesActivos.push({
          ...m,
          nombre_area: area.nombre_area,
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
    return res.json(respuestaChat)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/observaciones', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (!cuerpo.aprendiz_id) return res.status(400).json({ detail: 'Selecciona un practicante.' })
    const creada = await insertarObservacionFormador(cuerpo)
    if (cuerpo.area_sugerida) {
      await actualizarPermisosYRolUsuario(cuerpo.aprendiz_id, {
        area_sugerida_formador: String(cuerpo.area_sugerida).trim(),
      })
    }
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/observaciones', async (req, res) => {
  try {
    return res.json(
      req.query.aprendiz_id
        ? await listarObservacionesPorAprendiz(req.query.aprendiz_id)
        : await listarTodasLasObservaciones(),
    )
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/cerrar-ciclo', async (req, res) => {
  try {
    return res.status(201).json(await procesarCierreCicloEspana(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/informes-espana', async (_req, res) => {
  try {
    return res.json(await listarInformesCierreEspana())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `enrutadorCoordinador` para conectarlo en `principal.js`.
export default enrutadorCoordinador
