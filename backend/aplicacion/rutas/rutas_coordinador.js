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
// La primera línea ejecutiva (`import fs from 'node:fs'`) importa el
// sistema de archivos y el enrutador HTTP de Express en Node.js.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Router } from 'express'
import { estadoConexionBd } from '../configuracion/base_datos.js'
import { validarPeticionCargarMaterial } from '../esquemas/quiz.js'
import { extraerTextoCompletoArchivo } from '../servicios/extractor_archivos.js'
import { extraerTextoDePdfBase64, pareceBasuraBinaria } from '../servicios/extractor_pdf.js'
import {
  buscarAreaPorNombre,
  editarNombreAreaCapacitacion,
  eliminarMaterialEstudioPorId,
  eliminarModuloContenidoBloquesPorId,
  eliminarNotificacionPorClave,
  eliminarPublicacionMuroPorId,
  eliminarPublicacionVideoPorId,
  eliminarSolicitudPersonal,
  guardarConfiguracionEvaluaciones,
  insertarAreaCapacitacion,
  insertarEventoNotificacion,
  insertarMaterialEstudio,
  insertarModuloContenidoBloques,
  insertarObservacionFormador,
  insertarPublicacionMuro,
  insertarPublicacionVideo,
  insertarSolicitudPersonal,
  listarAreasConMateriales,
  listarConfirmacionesLectura,
  listarInformesCierreEspana,
  listarModulosContenidoBloques,
  listarNotificacionesUnificadas,
  listarObservacionesPorAprendiz,
  listarPublicacionesMuro,
  listarPublicacionesVideo,
  listarTodasLasObservaciones,
  listarTodasLasSolicitudesPersonal,
  modificarPrioridadArea,
  obtenerConfiguracionEvaluaciones,
  registrarConfirmacionLectura,
} from '../modelos/area_material.js'
import {
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorId,
  buscarUsuarioPorIdentificador,
  listarTodosLosUsuarios,
} from '../modelos/usuario.js'
import { generarAppPcHta } from '../servicios/generador_app_pc.js'
import { procesarCierreCicloEspana } from '../servicios/servicio_cierre_espana.js'
import {
  generarJuegoClasicoIa,
  generarVideoExplicativoIa,
} from '../servicios/servicio_juegos_video_ia.js'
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
function sanearTextoMaterialPdf(material) {
  if (!material || material.tipo_recurso !== 'pdf' || !material.archivo_base64) {
    return material
  }
  const actual = String(material.contenido_texto || '').trim()
  if (actual.length < 220 || pareceBasuraBinaria(actual)) {
    const extraido = extraerTextoDePdfBase64(material.archivo_base64)
    if (extraido.length >= 15 && !pareceBasuraBinaria(extraido)) {
      return { ...material, contenido_texto: extraido }
    }
    if (pareceBasuraBinaria(actual)) {
      return {
        ...material,
        contenido_texto: `Documento PDF "${material.titulo_documento}" adjunto (sin capa de texto seleccionable).`,
      }
    }
  }
  return material
}

enrutadorCoordinador.get('/areas', async (_req, res) => {
  try {
    const areas = await listarAreasConMateriales()
    const saneadas = areas.map((a) => ({
      ...a,
      materiales: (a.materiales || []).map(sanearTextoMaterialPdf),
    }))
    return res.json(saneadas)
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

enrutadorCoordinador.put('/areas/:area_id', async (req, res) => {
  try {
    const nuevoNombre = String(req.body?.nombre_area || '').trim()
    if (nuevoNombre.length < 2) {
      return res.status(400).json({ detail: 'El nombre del área debe tener al menos 2 caracteres.' })
    }
    const resultado = await editarNombreAreaCapacitacion(req.params.area_id, nuevoNombre)
    if (!resultado) {
      return res.status(404).json({ detail: 'El área solicitada no existe.' })
    }

    // Actualizamos el nombre del área en todos los coordinadores que la tenían asignada
    const usuarios = await listarTodosLosUsuarios()
    for (const u of usuarios) {
      if (Array.isArray(u.areas_asignadas) && u.areas_asignadas.some((a) => a.toLowerCase() === String(resultado.nombre_anterior).toLowerCase())) {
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

enrutadorCoordinador.post('/extraer-texto-pdf', (req, res) => {
  try {
    const base64 = String(req.body?.archivo_base64 || '').trim()
    if (!base64) {
      return res.status(400).json({ detail: 'No se recibió el archivo PDF en base64.' })
    }
    const texto = extraerTextoDePdfBase64(base64)
    return res.json({ texto, longitud: texto.length })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/extraer-texto-archivo', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const resultado = await extraerTextoCompletoArchivo({
      archivo_base64: cuerpo.archivo_base64,
      nombre_archivo: cuerpo.nombre_archivo,
      tipo_mime: cuerpo.tipo_mime,
    })
    return res.json({
      ...resultado,
      longitud: resultado.texto.length,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/materiales', async (req, res) => {
  try {
    const cuerpo = { ...(req.body || {}) }
    if (
      cuerpo.tipo_recurso === 'pdf' &&
      cuerpo.archivo_base64 &&
      String(cuerpo.contenido_texto || '').trim().length < 220
    ) {
      const extraidoReal = extraerTextoDePdfBase64(cuerpo.archivo_base64)
      if (extraidoReal.length > String(cuerpo.contenido_texto || '').trim().length) {
        cuerpo.contenido_texto = extraidoReal
      }
    }
    const datosValidos = validarPeticionCargarMaterial(cuerpo)
    // Si el formador dejó el área principal como opcional (0), asociamos al primer área existente como transversal para la IA
    if (!datosValidos.area_id || datosValidos.area_id <= 0) {
      const areas = await listarAreasConMateriales()
      if (areas.length > 0) {
        datosValidos.area_id = Number(areas[0].id)
      }
      datosValidos.es_transversal = true
    }
    const creado = await insertarMaterialEstudio(datosValidos)
    // Los materiales IA son exclusivos para retroalimentar el Chat IA y el Creador de Juegos (no se notifican ni publican a practicantes)
    return res.status(201).json(creado)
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

function obtenerRankingMayoresConsultas() {
  const lista = estadoConexionBd.memoria.consultas_frecuentes_ia || []
  return [...lista]
    .sort((a, b) => b.total_consultas - a.total_consultas)
    .slice(0, 6)
    .map((item) => ({
      pregunta: item.pregunta,
      total_consultas: item.total_consultas,
    }))
}

function registrarConsultaFrecuenteIa(textoPregunta) {
  const limpio = String(textoPregunta || '').trim().replace(/\s+/g, ' ')
  if (limpio.length < 4) return obtenerRankingMayoresConsultas()
  if (!Array.isArray(estadoConexionBd.memoria.consultas_frecuentes_ia)) {
    estadoConexionBd.memoria.consultas_frecuentes_ia = []
  }
  const clave = limpio.toLowerCase()
  const existente = estadoConexionBd.memoria.consultas_frecuentes_ia.find(
    (c) => c.clave === clave,
  )
  if (existente) {
    existente.total_consultas += 1
  } else {
    estadoConexionBd.memoria.consultas_frecuentes_ia.push({
      clave,
      pregunta: limpio,
      total_consultas: 1,
    })
  }
  return obtenerRankingMayoresConsultas()
}

enrutadorCoordinador.get('/mayores-consultas-ia', (_req, res) => {
  return res.json(obtenerRankingMayoresConsultas())
})

// ============================================================================
// ENDPOINTS DE CONTENIDO POR BLOQUES (TEXTO, PDF, IMAGEN Y JUEGOS INTERACTIVOS)
// ============================================================================
function sintetizarTextoDeBloquesParaIa(titulo, tema, bloques = []) {
  const partes = [`[Módulo por Bloques "${titulo}" — Tema: ${tema}]`]
  bloques.forEach((b, idx) => {
    const num = idx + 1
    if (b.tipo === 'texto' || b.tipo === 'lectura' || b.tipo === 'pdf' || b.tipo === 'imagen') {
      partes.push(
        `Bloque ${num} (${b.tipo.toUpperCase()} - ${b.subtitulo || titulo}): ${b.contenido || `Recurso ${b.nombre_archivo || b.subtitulo}`}`,
      )
    } else if (b.tipo === 'video' || b.tipo === 'link_externo') {
      partes.push(
        `Bloque ${num} (${b.tipo === 'video' ? 'VIDEO' : 'LINK EXTERNO'} - ${b.subtitulo}): URL: ${b.url_recurso || ''}. ${b.contenido || ''}`,
      )
    } else if (b.tipo === 'juego_ordenar' && Array.isArray(b.pasos_orden_correcto)) {
      partes.push(
        `Bloque ${num} (Secuencia Operativa - ${b.subtitulo}): ${b.pasos_orden_correcto.map((p, i) => `Paso ${i + 1}: ${p}`).join(' -> ')}`,
      )
    } else if (b.tipo === 'juego_emparejar' && Array.isArray(b.pares)) {
      partes.push(
        `Bloque ${num} (Conceptos Clave - ${b.subtitulo}): ${b.pares.map((p) => `${p.concepto}: ${p.definicion}`).join(' | ')}`,
      )
    } else if (b.tipo === 'juego_cartas' && Array.isArray(b.pares)) {
      partes.push(
        `Bloque ${num} (Juego Memoria de Cartas - ${b.subtitulo}): Parejas a emparejar: ${b.pares.map((p) => `[${p.concepto} <-> ${p.definicion}]`).join(' | ')}`,
      )
    } else if (b.tipo === 'juego_culebrita') {
      const respCorrecta = Array.isArray(b.opciones) ? b.opciones[Number(b.indice_correcto || 0)] || '' : ''
      partes.push(
        `Bloque ${num} (Juego Culebrita Operativa - ${b.subtitulo}): Reto: ${b.contenido || ''}. Respuesta objetivo: ${respCorrecta}. Explicación: ${b.explicacion || ''}`,
      )
    } else if (b.tipo === 'juego_reto' || b.tipo === 'juego_simulacion') {
      const respCorrecta = Array.isArray(b.opciones) ? b.opciones[Number(b.indice_correcto || 0)] || '' : ''
      partes.push(
        `Bloque ${num} (Simulación de Gestión - ${b.subtitulo}): Caso: ${b.contenido || ''}. Decisión correcta: ${respCorrecta}. Explicación: ${b.explicacion || ''}`,
      )
    }
  })
  return partes.join('\n')
}

// Generador inteligente de Juegos Operativos a partir de la instrucción del Formador ("Créame un juego para enseñar este tema...")
enrutadorCoordinador.post('/generar-juego-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const instruccion = String(cuerpo.instruccion || '').trim()
    const nombreArea = String(cuerpo.nombre_area || 'Operaciones Ontime').trim()
    const dia = Number(cuerpo.dia_organigrama || 1)

    if (instruccion.length < 3) {
      return res.status(400).json({
        detail: 'Describe sobre qué tema o gestión quieres que la IA cree el juego.',
      })
    }

    // Limpiamos frases como "créame un juego para enseñar..." para extraer el núcleo del tema
    const temaExtraido = instruccion
      .replace(/^(cr[eé]ame|hazme|genera|diseña)\s+(un\s+)?(juego|ejercicio|simulaci[oó]n|actividad)\s*(para\s+enseñar|sobre|de|acerca\s+de)?\s*/i, '')
      .trim() || instruccion
    const temaCapitalizado =
      temaExtraido.charAt(0).toUpperCase() + temaExtraido.slice(1)

    const ahora = Date.now()
    const esPadua = /padua|xp|xl|recogida|camion|palet/i.test(instruccion)
    const esCorreo = /correo|genesys|cliente|llamada|atenci[oó]n|sla/i.test(instruccion)
    const aplicativoClave = esPadua ? 'Padua XP/XL' : esCorreo ? 'Genesys & Correo Corporativo' : 'Alina XS'

    const bloquesGenerados = [
      {
        id: `ia_lectura_${ahora}_1`,
        tipo: 'texto',
        subtitulo: `Lectura Operativa: Protocolo de Gestión — ${temaCapitalizado}`,
        contenido: `Guía práctica para ${nombreArea} (Día ${dia}):\n• Objetivo de gestión: Dominar la operativa de «${temaCapitalizado}» en ${aplicativoClave} asegurando trazabilidad completa y cumplimiento de SLA.\n• Regla de oro: Antes de confirmar o escalar cualquier solicitud sobre ${temaCapitalizado}, verifica los datos en el sistema, registra tu comentario de actuación con fecha/hora y comunica solo hechos verificados.`,
      },
      {
        id: `ia_sim_${ahora}_2`,
        tipo: 'juego_reto',
        subtitulo: `Simulador de Toma de Decisiones: Caso Real de ${temaCapitalizado}`,
        contenido: `Escenario en vivo (${nombreArea}): Ingresa una gestión prioritaria relacionada con «${temaCapitalizado}». El cliente o delegación solicita respuesta inmediata pero notas una discrepancia en el estado de trazabilidad en ${aplicativoClave}. ¿Cuál es la actuación operativa correcta?`,
        opciones: [
          `Consultar el histórico completo en ${aplicativoClave}, documentar la incidencia/actuación con trazabilidad y gestionar con la delegación o área responsable dentro del SLA`,
          `Dar una respuesta improvisada sin validar el estado real en ${aplicativoClave} ni dejar registro escrito`,
          `Cerrar la gestión inmediatamente sin verificar evidencias ni confirmar con la delegación`,
          `Dejar el caso pendiente para el día siguiente sin registrar comentario operativo`,
        ],
        indice_correcto: 0,
        explicacion: `En la gestión de «${temaCapitalizado}» (${nombreArea}), es obligatorio verificar primero en ${aplicativoClave}, dejar trazabilidad escrita de la actuación y cumplir el SLA operativo.`,
      },
      {
        id: `ia_orden_${ahora}_3`,
        tipo: 'juego_ordenar',
        subtitulo: `Juego de Flujo Operativo: Ordena los pasos para gestionar «${temaCapitalizado}»`,
        pasos_orden_correcto: [
          `Identificar la solicitud o envío en ${aplicativoClave} y validar los datos clave de «${temaCapitalizado}»`,
          `Revisar el histórico de estados, eventos y comentarios de delegaciones en el sistema`,
          `Ejecutar la actuación correspondiente en ${aplicativoClave} dejando registro trazable de la gestión`,
          `Confirmar la resolución o escalamiento cumpliendo los tiempos de respuesta (SLA) de ${nombreArea}`,
        ],
      },
      {
        id: `ia_pares_${ahora}_4`,
        tipo: 'juego_cartas',
        subtitulo: `Juego de Memoria de Cartas: ${temaCapitalizado}`,
        pares: [
          {
            concepto: `Validación en ${aplicativoClave}`,
            definicion: `Verificar código, estado actual e historial antes de ejecutar «${temaCapitalizado}»`,
          },
          {
            concepto: 'Trazabilidad Obligatoria',
            definicion: 'Registrar comentario claro y auditable de cada actuación realizada en el sistema',
          },
          {
            concepto: 'Cumplimiento de SLA',
            definicion: `Priorizar y responder dentro de la ventana operativa establecida para ${nombreArea}`,
          },
          {
            concepto: 'Escalamiento con Evidencia',
            definicion: 'Aportar datos verificados y capturas/referencias al reportar a delegación o KAM',
          },
        ],
      },
      {
        id: `ia_culebrita_${ahora}_5`,
        tipo: 'juego_culebrita',
        subtitulo: `Culebrita Operativa: Conduce y Captura la Respuesta de «${temaCapitalizado}»`,
        contenido: `¿Cuál es el primer paso obligatorio al gestionar «${temaCapitalizado}» en ${nombreArea}?`,
        opciones: [
          `Consultar el histórico y registrar trazabilidad en ${aplicativoClave}`,
          'Responder de memoria sin verificar el aplicativo',
          'Eliminar el registro de auditoría',
        ],
        indice_correcto: 0,
        explicacion: `¡Excelente maniobra! Para «${temaCapitalizado}» es indispensable consultar primero ${aplicativoClave} y registrar la trazabilidad.`,
      },
    ]

    return res.json({
      tema_sugerido: temaCapitalizado,
      titulo_sugerido: `Entrenamiento Interactivo: ${temaCapitalizado}`,
      bloques: bloquesGenerados,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/contenido-bloques', async (_req, res) => {
  try {
    const lista = await listarModulosContenidoBloques()
    return res.json(lista)
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/contenido-bloques', async (req, res) => {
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
      return res.status(400).json({
        detail: 'Debes indicar el tema y el título del contenido por bloques.',
      })
    }
    if (bloques.length === 0) {
      return res.status(400).json({
        detail: 'Agrega al menos un bloque (Texto, PDF, Imagen o Juego).',
      })
    }

    const bloquesNormalizados = bloques.map((b, idx) => ({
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
        ? b.pares
            .map((p) => ({
              concepto: String(p.concepto || '').trim(),
              definicion: String(p.definicion || '').trim(),
            }))
            .filter((p) => p.concepto && p.definicion)
        : [],
      opciones: Array.isArray(b.opciones)
        ? b.opciones.map((o) => String(o).trim()).filter(Boolean)
        : [],
      indice_correcto: Number(b.indice_correcto || 0),
      explicacion: String(b.explicacion || '').trim(),
      palabras_sopa: Array.isArray(b.palabras_sopa)
        ? b.palabras_sopa.map((w) => String(w).trim().toUpperCase()).filter(Boolean)
        : [],
      pistas_crucigrama: Array.isArray(b.pistas_crucigrama)
        ? b.pistas_crucigrama
            .map((p) => ({
              palabra: String(p?.palabra || '').trim().toUpperCase(),
              pista: String(p?.pista || '').trim(),
            }))
            .filter((p) => p.palabra && p.pista)
        : [],
      palabra_ahorcado: String(b.palabra_ahorcado || '').trim().toUpperCase(),
      pista_ahorcado: String(b.pista_ahorcado || '').trim(),
      formato_salida: ['video', 'diapositiva', 'foto'].includes(b.formato_salida)
        ? b.formato_salida
        : undefined,
      escenas_video: Array.isArray(b.escenas_video) ? b.escenas_video : undefined,
      pregunta_pausa_mitad:
        b.pregunta_pausa_mitad && typeof b.pregunta_pausa_mitad === 'object'
          ? b.pregunta_pausa_mitad
          : null,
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

    // Si retroalimentar_ia está activo, guardamos también el contenido sintetizado en materiales_estudio para que la IA aprenda de estos bloques
    let materialIaId = null
    if (retroalimentarIa) {
      const bloqueConArchivo = bloquesNormalizados.find(
        (b) => (b.tipo === 'pdf' || b.tipo === 'imagen') && b.archivo_base64,
      )
      const textoParaIa = sintetizarTextoDeBloquesParaIa(
        titulo,
        tema,
        bloquesNormalizados,
      )
      const materialCreado = await insertarMaterialEstudio({
        area_id: areaId,
        dia_organigrama: dia,
        titulo_documento: titulo,
        tema_especifico: tema,
        contenido_texto: textoParaIa,
        tipo_recurso: bloqueConArchivo ? bloqueConArchivo.tipo : 'texto',
        nombre_archivo: bloqueConArchivo ? bloqueConArchivo.nombre_archivo : '',
        archivo_base64: bloqueConArchivo ? bloqueConArchivo.archivo_base64 : '',
      })
      materialIaId = materialCreado?.id || null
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

    const rolesNotifBloques = Array.isArray(cuerpo.audiencia_roles)
      ? cuerpo.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : []
    if (!rolesNotifBloques.includes('ninguno')) {
      try {
        await insertarEventoNotificacion({
          categoria_notificacion: 'contenido_actualizado',
          titulo: `Contenido actualizado: ${titulo}`,
          texto: `Nuevo módulo interactivo disponible en "${tema}"${dia > 0 ? ` (Día ${dia})` : ''}.`,
          tipo_origen: 'juego',
          referencia_id: nuevoModulo.id,
          audiencia_tipo: !nombreArea || nombreArea === 'General' ? 'todos' : 'area',
          audiencia_area: nombreArea === 'General' ? '' : nombreArea,
          audiencia_dia: dia > 0 ? dia : null,
          audiencia_roles: rolesNotifBloques,
          creado_por: String(cuerpo.creado_por || 'Formador').trim(),
        })
      } catch {
        // Continuar sin bloquear
      }
    }

    return res.status(201).json(nuevoModulo)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/contenido-bloques/:id', async (req, res) => {
  const idNum = Number(req.params.id)
  const eliminado = await eliminarModuloContenidoBloquesPorId(idNum)
  if (!eliminado) {
    return res.status(404).json({ detail: 'El módulo de bloques no existe.' })
  }
  if (eliminado?.material_ia_id) {
    await eliminarMaterialEstudioPorId(eliminado.material_ia_id).catch(() => {})
  }
  return res.json({ eliminado: true, id: idNum })
})

enrutadorCoordinador.post('/chat-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const mayoresConsultas = registrarConsultaFrecuenteIa(cuerpo.mensaje)
    const todasLasAreas = await listarAreasConMateriales()
    const materialesActivos = []
    for (const area of todasLasAreas) {
      for (const m of area.materiales || []) {
        const saneado = sanearTextoMaterialPdf(m)
        materialesActivos.push({
          ...saneado,
          nombre_area: area.nombre_area,
        })
      }
    }
    const modulosBloquesActivos = await listarModulosContenidoBloques()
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
    return res.json({
      ...respuestaChat,
      mayores_consultas: mayoresConsultas,
    })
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

// ============================================================================
// NUEVO MÓDULO: CONFIGURACIÓN DE EVALUACIONES (DIARIAS OPCIONALES + FINAL)
// Y CREACIÓN ASISTIDA POR IA (VIDEOS EXPLICATIVOS + 7 JUEGOS CLÁSICOS)
// ============================================================================
enrutadorCoordinador.get('/configuracion-evaluaciones', async (_req, res) => {
  try {
    return res.json(await obtenerConfiguracionEvaluaciones())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.put('/configuracion-evaluaciones', async (req, res) => {
  try {
    return res.json(await guardarConfiguracionEvaluaciones(req.body || {}))
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

function resolverMaterialesPorFuente(areas, cuerpo = {}) {
  const modoFuente = String(cuerpo.modo_fuente || 'solo_prompt')
  const diaNum = Number(cuerpo.dia_organigrama || 1)
  const materialId = Number(cuerpo.material_id || 0)
  const textoAdjunto = String(cuerpo.texto_adjunto_directo || '').trim()
  const nombreArchivoAdjunto = String(cuerpo.nombre_archivo_adjunto || 'Documento adjunto').trim()
  const areaObj = areas.find(
    (a) =>
      Number(a.id) === Number(cuerpo.area_id) ||
      String(a.nombre_area || '').toLowerCase() === String(cuerpo.nombre_area || '').toLowerCase(),
  )
  const nombreArea = areaObj?.nombre_area || cuerpo.nombre_area || 'General'

  // MODO 1: Solo el tema / información escrita directamente por el usuario (CERO mezcla con otros documentos)
  if (modoFuente === 'solo_prompt') {
    return {
      modo: 'solo_prompt',
      nombreArea,
      materiales: [],
    }
  }

  // MODO 2: Archivo arrastrado o texto pegado directamente (SOLO ese contenido)
  if (modoFuente === 'arrastrar_archivo') {
    if (textoAdjunto.length < 10) {
      return {
        modo: 'arrastrar_archivo',
        nombreArea,
        materiales: [],
      }
    }
    return {
      modo: 'arrastrar_archivo',
      nombreArea,
      materiales: [
        {
          id: 0,
          dia_organigrama: diaNum,
          titulo_documento: nombreArchivoAdjunto,
          tema_especifico: String(cuerpo.prompt_usuario || nombreArchivoAdjunto).slice(0, 90),
          contenido_texto: textoAdjunto,
        },
      ],
    }
  }

  // MODO 3: Un tema/material específico subido (SOLO ese documento, NUNCA caer a otros del día)
  if (modoFuente === 'material_especifico') {
    if (materialId > 0) {
      for (const a of areas) {
        const encontrado = (a.materiales || []).find((m) => Number(m.id) === materialId)
        if (encontrado) {
          return {
            modo: 'material_especifico',
            nombreArea: a.nombre_area,
            materiales: [encontrado],
          }
        }
      }
    }
    // Si seleccionó una tarjeta creada en "Contenido por Bloques" (sin material_ia_id separado)
    if (textoAdjunto.length >= 10) {
      return {
        modo: 'material_especifico',
        nombreArea,
        materiales: [
          {
            id: 0,
            dia_organigrama: diaNum || 1,
            titulo_documento: nombreArchivoAdjunto,
            tema_especifico: String(cuerpo.titulo_personalizado || nombreArchivoAdjunto).slice(0, 90),
            contenido_texto: textoAdjunto,
          },
        ],
      }
    }
    // Si no eligió un material específico pero escribió prompt, guiarse SOLO por el prompt (sin mezclar otros temas)
    return {
      modo: 'solo_prompt',
      nombreArea,
      materiales: [],
    }
  }

  // MODO 4: Explícitamente "todos_temas_dia": solo los materiales subidos en el día seleccionado
  const delDia = []
  for (const a of areas) {
    for (const m of a.materiales || []) {
      if (Number(m.dia_organigrama || 1) === diaNum) {
        delDia.push(m)
      }
    }
  }
  return {
    modo: 'todos_temas_dia',
    nombreArea,
    materiales: delDia,
  }
}

async function extraerTextoDesdeUrlWeb(urlRaw = '') {
  const urlLimpia = String(urlRaw || '').trim()
  if (!/^https?:\/\//i.test(urlLimpia)) return null
  if (
    /(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(urlLimpia) ||
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(urlLimpia)
  ) {
    return null
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const resp = await fetch(urlLimpia, {
      signal: ctrl.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Accept: 'text/html, text/plain, */*',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    })
    if (!resp.ok) return null
    const contentType = String(resp.headers.get('content-type') || '').toLowerCase()
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return null
    }

    const html = await resp.text()
    const matchTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    const tituloPagina = matchTitle
      ? matchTitle[1].replace(/\s+/g, ' ').trim().slice(0, 120)
      : urlLimpia

    const textoLimpio = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|br)>/gi, '. ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3400)

    if (textoLimpio.length < 40) return null

    return {
      id: 0,
      dia_organigrama: 1,
      titulo_documento: tituloPagina,
      tema_especifico: tituloPagina,
      contenido_texto: textoLimpio,
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

enrutadorCoordinador.post('/generar-video-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const areas = await listarAreasConMateriales()
    const fuente = resolverMaterialesPorFuente(areas, cuerpo)
    const promptUsuarioLimpio = String(cuerpo.prompt_usuario || '').trim()

    if (fuente.modo === 'todos_temas_dia' && fuente.materiales.length === 0 && !promptUsuarioLimpio) {
      return res.status(400).json({
        detail: `No hay documentos subidos para el Día ${Number(cuerpo.dia_organigrama || 1)}. Sube material o escribe el tema directamente.`,
      })
    }

    const materialesEfectivos = [...fuente.materiales]
    const urlFuente = String(cuerpo.url_fuente || '').trim()
    if (urlFuente) {
      const extraidoUrl = await extraerTextoDesdeUrlWeb(urlFuente)
      if (extraidoUrl) {
        materialesEfectivos.unshift(extraidoUrl)
      }
    }

    const promptEfectivo =
      promptUsuarioLimpio ||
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

enrutadorCoordinador.get('/publicaciones-video', async (_req, res) => {
  try {
    return res.json(await listarPublicacionesVideo())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/publicaciones-video', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    if (String(cuerpo.titulo || '').trim().length < 3) {
      return res.status(400).json({ detail: 'Indica un título claro para la publicación de video.' })
    }
    const creada = await insertarPublicacionVideo(cuerpo)
    const rolesNotifVideo = Array.isArray(cuerpo.audiencia_roles)
      ? cuerpo.audiencia_roles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
      : []
    if (!rolesNotifVideo.includes('ninguno')) {
      try {
        await insertarEventoNotificacion({
          categoria_notificacion: 'publicacion',
          titulo: creada.titulo,
          texto: creada.descripcion || 'Se publicó un nuevo recurso audiovisual en la plataforma.',
          tipo_origen: 'video',
          referencia_id: creada.id,
          audiencia_tipo:
            !creada.nombre_area || creada.nombre_area === 'General' ? 'todos' : 'area',
          audiencia_area: creada.nombre_area === 'General' ? '' : creada.nombre_area,
          audiencia_dia: creada.dia_organigrama > 0 ? creada.dia_organigrama : null,
          audiencia_roles: rolesNotifVideo,
          creado_por: creada.creado_por || 'Formador',
        })
      } catch {
        // Si luego se publica en el muro con referencia_id, listarNotificacionesUnificadas deduplica automáticamente
      }
    }
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/publicaciones-video/:id', async (req, res) => {
  try {
    const ok = await eliminarPublicacionVideoPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'Publicación de video no encontrada.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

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

enrutadorCoordinador.post('/generar-juego-clasico-ia', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const areas = await listarAreasConMateriales()
    const fuente = resolverMaterialesPorFuente(areas, cuerpo)
    const promptUsuarioLimpio = String(cuerpo.prompt_usuario || '').trim()

    if (fuente.modo === 'todos_temas_dia' && fuente.materiales.length === 0 && !promptUsuarioLimpio) {
      return res.status(400).json({
        detail: `No hay documentos subidos para el Día ${Number(cuerpo.dia_organigrama || 1)}. Sube material o escribe el tema directamente.`,
      })
    }

    // Asegurar que si el material es un PDF ya subido con texto corto, se extraiga completo en vivo
    const materialesEnriquecidos = fuente.materiales.map((m) => {
      let contenido = String(m.contenido_texto || '')
      if (m.tipo_recurso === 'pdf' && m.archivo_base64 && contenido.length < 220) {
        const extraido = extraerTextoDePdfBase64(m.archivo_base64)
        if (extraido.length > contenido.length) contenido = extraido
      }
      return { ...m, contenido_texto: contenido }
    })

    const textoTotalMaterial = materialesEnriquecidos
      .map((m) => String(m.contenido_texto || ''))
      .join('\n\n')
      .trim()

    const nivelesSolicitados = Number(cuerpo.cantidad_niveles || 0)
    const totalNiveles =
      nivelesSolicitados > 0
        ? Math.min(4, Math.max(1, nivelesSolicitados))
        : textoTotalMaterial.length >= 2600
          ? 3
          : textoTotalMaterial.length >= 1100
            ? 2
            : 1

    const promptEfectivo =
      promptUsuarioLimpio ||
      (materialesEnriquecidos[0]
        ? `Evalúa ${materialesEnriquecidos[0].tema_especifico} (${materialesEnriquecidos[0].titulo_documento})`
        : '')

    if (totalNiveles === 1 || textoTotalMaterial.length < 300) {
      const resultado = await generarJuegoClasicoIa({
        tipo_juego: cuerpo.tipo_juego,
        prompt_usuario: promptEfectivo,
        nombre_area: fuente.nombreArea,
        dia_organigrama: Number(cuerpo.dia_organigrama || 1),
        materiales_area: materialesEnriquecidos,
        modo_fuente: fuente.modo,
      })
      return res.json({
        ...resultado,
        bloques: [resultado.bloque],
        total_niveles: 1,
      })
    }

    // Información extensa -> dividir automáticamente en niveles progresivos
    const trozos = dividirTextoEnNiveles(textoTotalMaterial, totalNiveles)
    const baseMat = materialesEnriquecidos[0] || {
      id: 0,
      dia_organigrama: Number(cuerpo.dia_organigrama || 1),
      titulo_documento: promptEfectivo || 'Contenido de Formación',
      tema_especifico: promptEfectivo || 'Práctica Operativa',
    }

    const bloquesNiveles = []
    let temaSugeridoFinal = baseMat.tema_especifico || promptEfectivo
    let tituloSugeridoFinal = baseMat.titulo_documento || promptEfectivo

    for (let idx = 0; idx < trozos.length; idx += 1) {
      const numNivel = idx + 1
      const matNivel = {
        ...baseMat,
        contenido_texto: trozos[idx],
      }
      const resNivel = await generarJuegoClasicoIa({
        tipo_juego: cuerpo.tipo_juego,
        prompt_usuario: `${promptEfectivo} — Nivel ${numNivel} de ${trozos.length}`,
        nombre_area: fuente.nombreArea,
        dia_organigrama: Number(cuerpo.dia_organigrama || 1),
        materiales_area: [matNivel],
        modo_fuente: fuente.modo,
      })
      if (idx === 0) {
        temaSugeridoFinal = resNivel.tema_sugerido || temaSugeridoFinal
        tituloSugeridoFinal = resNivel.titulo_sugerido || tituloSugeridoFinal
      }
      bloquesNiveles.push({
        ...resNivel.bloque,
        id: `${resNivel.bloque.id || 'juego'}_nivel_${numNivel}`,
        subtitulo: `Nivel ${numNivel} de ${trozos.length} · ${resNivel.bloque.subtitulo || tituloSugeridoFinal}`,
      })
    }

    return res.json({
      tema_sugerido: temaSugeridoFinal,
      titulo_sugerido: `${tituloSugeridoFinal} (${bloquesNiveles.length} Niveles)`,
      bloque: bloquesNiveles[0],
      bloques: bloquesNiveles,
      total_niveles: bloquesNiveles.length,
    })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// ============================================================================
// MURO DE PUBLICACIONES ESTILO RED SOCIAL (CON AUDIENCIA ESPECÍFICA)
// ============================================================================
enrutadorCoordinador.get('/publicaciones-muro', async (_req, res) => {
  try {
    return res.json(await listarPublicacionesMuro())
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/publicaciones-muro', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const tieneTexto = String(cuerpo.texto || '').trim().length > 0
    const tieneImagen = String(cuerpo.imagen_base64 || '').trim().length > 0
    const tieneAdjunto =
      cuerpo.tipo_adjunto && cuerpo.tipo_adjunto !== 'solo_texto' && Number(cuerpo.referencia_id || 0) > 0
    if (!tieneTexto && !tieneImagen && !tieneAdjunto) {
      return res.status(400).json({
        detail: 'Agrega texto, una imagen o adjunta un contenido/juego/video antes de publicar.',
      })
    }
    const creada = await insertarPublicacionMuro(cuerpo)
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/publicaciones-muro/:id', async (req, res) => {
  try {
    const ok = await eliminarPublicacionMuroPorId(req.params.id)
    if (!ok) return res.status(404).json({ detail: 'La publicación no existe.' })
    return res.json({ eliminado: true, id: Number(req.params.id) })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

// ============================================================================
// APP ULTRALIGERA PARA PC + NOTIFICACIONES Y VISUALIZACIÓN DE PUBLICACIONES
// ============================================================================
function usuarioCoincideConAudiencia(notif, usuario) {
  if (!usuario || usuario.activo === false) return false
  // Los formadores cuentan con el panel de Visualización de Publicaciones, no reciben bandeja de notificaciones
  if (usuario.rol === 'formador') return false

  const rolesDestino = Array.isArray(notif.audiencia_roles)
    ? notif.audiencia_roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean)
    : []
  if (rolesDestino.includes('ninguno')) return false
  if (rolesDestino.length > 0 && !rolesDestino.includes(String(usuario.rol || '').toLowerCase())) {
    return false
  }

  const tipo = String(notif.audiencia_tipo || 'todos').toLowerCase()
  if (tipo === 'todos' || tipo === 'dia' || tipo === 'tema') {
    return true
  }
  if (tipo === 'personas') {
    const personas = Array.isArray(notif.audiencia_personas) ? notif.audiencia_personas : []
    if (personas.length === 0) return true
    const nom = String(usuario.nombre_completo || '').trim().toLowerCase()
    const ident = String(usuario.identificador_acceso || '').trim().toLowerCase()
    return personas.some((p) => {
      const pl = String(p || '').trim().toLowerCase()
      return pl && (pl === nom || pl === ident || nom.includes(pl))
    })
  }
  if (tipo === 'area') {
    const areaObj = String(notif.audiencia_area || '').trim().toLowerCase()
    if (!areaObj || areaObj === 'general') return true
    if (usuario.rol === 'supervisor') return true
    const areasUsuario = Array.isArray(usuario.areas_asignadas) ? usuario.areas_asignadas : []
    const areaSugerida = String(usuario.area_sugerida_formador || '').trim().toLowerCase()
    if (areasUsuario.length === 0 && !areaSugerida) return true
    return (
      areasUsuario.some((a) => String(a || '').trim().toLowerCase() === areaObj) ||
      areaSugerida === areaObj
    )
  }
  return true
}

const DIR_ACTUAL_RUTAS = path.dirname(fileURLToPath(import.meta.url))
const RUTA_EXE_APP_PC = path.resolve(
  DIR_ACTUAL_RUTAS,
  '../../publico/Contigo_Notificaciones_PC.exe',
)

enrutadorCoordinador.get('/descargar-app-pc', (req, res) => {
  try {
    // Si el ejecutable nativo C# (.exe ~35 KB) ya fue compilado en backend/publico/, lo entregamos directamente
    if (fs.existsSync(RUTA_EXE_APP_PC)) {
      res.setHeader('Content-Type', 'application/octet-stream')
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Contigo_Notificaciones_PC.exe"',
      )
      return res.sendFile(RUTA_EXE_APP_PC)
    }

    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim()
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:8000')
      .split(',')[0]
      .trim()
    const urlBase = `${proto}://${host}`
    const contenidoHta = generarAppPcHta(urlBase)

    res.setHeader('Content-Type', 'application/hta; charset=utf-8')
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Contigo_Notificaciones_PC.hta"',
    )
    return res.send(Buffer.from(contenidoHta, 'utf8'))
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/notificaciones-pendientes', async (req, res) => {
  try {
    const usuarioId = Number(req.query.usuario_id || 0)
    const identificador = String(req.query.identificador || '').trim()

    let usuario = usuarioId > 0 ? await buscarUsuarioPorId(usuarioId) : null
    if (!usuario && identificador) {
      usuario = await buscarUsuarioPorIdentificador(identificador)
    }
    if (!usuario || usuario.activo === false) {
      return res.json({ notificaciones: [] })
    }

    const [todas, confirmaciones] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
    ])

    const clavesConfirmadas = new Set(
      confirmaciones
        .filter((c) => Number(c.usuario_id) === Number(usuario.id))
        .map((c) => c.notificacion_clave),
    )

    // Orden cronológico ascendente para mostrar primero la más antigua sin confirmar
    const pendientes = todas
      .filter(
        (n) => !clavesConfirmadas.has(n.clave) && usuarioCoincideConAudiencia(n, usuario),
      )
      .sort((a, b) => new Date(a.fecha || 0).getTime() - new Date(b.fecha || 0).getTime())

    return res.json({
      usuario_id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      notificaciones: pendientes,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/mis-notificaciones', async (req, res) => {
  try {
    const usuarioId = Number(req.query.usuario_id || 0)
    const identificador = String(req.query.identificador || '').trim()

    let usuario = usuarioId > 0 ? await buscarUsuarioPorId(usuarioId) : null
    if (!usuario && identificador) {
      usuario = await buscarUsuarioPorIdentificador(identificador)
    }
    if (!usuario || usuario.activo === false || usuario.rol === 'formador') {
      return res.json({
        usuario_id: usuario?.id || 0,
        nombre_completo: usuario?.nombre_completo || '',
        total_pendientes: 0,
        total_confirmadas: 0,
        notificaciones: [],
      })
    }

    const [todas, confirmaciones] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
    ])

    const mapaConfirmaciones = new Map()
    for (const c of confirmaciones) {
      if (Number(c.usuario_id) === Number(usuario.id)) {
        mapaConfirmaciones.set(c.notificacion_clave, c)
      }
    }

    const aplicables = todas
      .filter((n) => usuarioCoincideConAudiencia(n, usuario))
      .map((n) => {
        const conf = mapaConfirmaciones.get(n.clave) || null
        return {
          ...n,
          confirmada: Boolean(conf),
          fecha_confirmacion: conf?.fecha_confirmacion || null,
        }
      })
      .sort((a, b) => {
        if (a.confirmada !== b.confirmada) return a.confirmada ? 1 : -1
        return new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime()
      })

    const totalPendientes = aplicables.filter((n) => !n.confirmada).length
    const totalConfirmadas = aplicables.length - totalPendientes

    return res.json({
      usuario_id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      total_pendientes: totalPendientes,
      total_confirmadas: totalConfirmadas,
      notificaciones: aplicables,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/notificaciones/:clave/confirmar-lectura', async (req, res) => {
  try {
    const clave = String(req.params.clave || '').trim()
    const cuerpo = req.body || {}
    let usuarioId = Number(cuerpo.usuario_id || 0)
    let nombre = String(cuerpo.nombre_completo || '').trim()
    let identificador = String(cuerpo.identificador_acceso || '').trim()
    let rol = String(cuerpo.rol || 'aprendiz').trim()

    const usuarioBd =
      usuarioId > 0
        ? await buscarUsuarioPorId(usuarioId)
        : identificador
          ? await buscarUsuarioPorIdentificador(identificador)
          : null

    if (usuarioBd) {
      usuarioId = Number(usuarioBd.id)
      nombre = usuarioBd.nombre_completo || nombre
      identificador = usuarioBd.identificador_acceso || identificador
      rol = usuarioBd.rol || rol
    }

    if (!clave || !usuarioId) {
      return res.status(400).json({
        detail: 'Faltan datos del usuario o de la notificación para confirmar lectura.',
      })
    }

    const confirmacion = await registrarConfirmacionLectura({
      notificacion_clave: clave,
      usuario_id: usuarioId,
      identificador_acceso: identificador,
      nombre_completo: nombre || 'Usuario',
      rol,
      origen_confirmacion: String(cuerpo.origen_confirmacion || 'app_pc').trim(),
    })

    return res.status(201).json({ confirmado: true, confirmacion })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.delete('/notificaciones/:clave', async (req, res) => {
  try {
    const clave = String(req.params.clave || '').trim()
    const ok = await eliminarNotificacionPorClave(clave)
    if (!ok) {
      return res.status(404).json({ detail: 'La notificación no existe o ya fue eliminada.' })
    }
    return res.json({ eliminado: true, clave })
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.post('/notificaciones-alerta', async (req, res) => {
  try {
    const cuerpo = req.body || {}
    const titulo = String(cuerpo.titulo || '').trim()
    const texto = String(cuerpo.texto || '').trim()
    if (titulo.length < 3 && texto.length < 3) {
      return res.status(400).json({
        detail: 'Escribe un título o mensaje para enviar la notificación a los equipos.',
      })
    }
    const creada = await insertarPublicacionMuro({
      titulo: titulo || 'Aviso Operativo',
      texto,
      categoria_notificacion: cuerpo.categoria_notificacion || 'publicacion',
      tipo_adjunto: 'solo_texto',
      audiencia_tipo: cuerpo.audiencia_tipo || 'todos',
      audiencia_area: cuerpo.audiencia_area || '',
      audiencia_dia: cuerpo.audiencia_dia ? Number(cuerpo.audiencia_dia) : null,
      audiencia_personas: Array.isArray(cuerpo.audiencia_personas) ? cuerpo.audiencia_personas : [],
      audiencia_roles: Array.isArray(cuerpo.audiencia_roles) ? cuerpo.audiencia_roles : [],
      creado_por: cuerpo.creado_por || 'Formador',
    })
    return res.status(201).json(creada)
  } catch (error) {
    return res.status(400).json({ detail: error.message })
  }
})

enrutadorCoordinador.get('/visualizacion-publicaciones', async (_req, res) => {
  try {
    const [notificaciones, confirmaciones, todosUsuarios] = await Promise.all([
      listarNotificacionesUnificadas(),
      listarConfirmacionesLectura(),
      listarTodosLosUsuarios(),
    ])

    const usuariosActivos = todosUsuarios.filter((u) => u.activo !== false)
    const baseDestinatarios = usuariosActivos.filter((u) => u.rol !== 'formador')

    const detalle = notificaciones.map((n) => {
      const confsDeEsta = confirmaciones.filter((c) => c.notificacion_clave === n.clave)
      const idsConfirmados = new Set(confsDeEsta.map((c) => Number(c.usuario_id)))

      const destinatariosEsperados = baseDestinatarios.filter((u) =>
        usuarioCoincideConAudiencia(n, u),
      )
      const pendientes = destinatariosEsperados
        .filter((u) => !idsConfirmados.has(Number(u.id)))
        .map((u) => ({
          usuario_id: Number(u.id),
          identificador_acceso: u.identificador_acceso,
          nombre_completo: u.nombre_completo,
          rol: u.rol,
          area:
            u.area_sugerida_formador ||
            (Array.isArray(u.areas_asignadas) && u.areas_asignadas[0]) ||
            'General',
        }))

      const totalEsperados = Math.max(confsDeEsta.length, destinatariosEsperados.length + confsDeEsta.filter((c) => !destinatariosEsperados.some((d) => Number(d.id) === Number(c.usuario_id))).length)
      const porcentaje =
        totalEsperados > 0 ? Math.min(100, Math.round((confsDeEsta.length / totalEsperados) * 100)) : 0

      return {
        ...n,
        confirmados: confsDeEsta,
        pendientes,
        total_confirmados: confsDeEsta.length,
        total_destinatarios: totalEsperados,
        porcentaje_lectura: porcentaje,
      }
    })

    return res.json({
      total_publicaciones: detalle.length,
      total_confirmaciones_globales: confirmaciones.length,
      publicaciones: detalle,
    })
  } catch (error) {
    return res.status(500).json({ detail: error.message })
  }
})

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `enrutadorCoordinador` para conectarlo en `principal.js`.
export default enrutadorCoordinador
