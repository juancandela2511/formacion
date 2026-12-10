// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/esquemas/quiz.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Valida en Node.js la estructura JSON que devuelve Ollama al generar
//   preguntas interactivas (simulación de correo, arrastrar y soltar o caso
//   operativo), las peticiones del Formador para subir material al organigrama
//   de 14 días y las respuestas enviadas por el Practicante.
// ==============================================================================

const MINIMO_PREGUNTAS = 1
const MAXIMO_PREGUNTAS = 25
const CANTIDAD_OPCIONES_QUIZ = 4

export function validarPreguntaOllamaJSON(objetoCrudo = {}) {
  const enunciado = String(objetoCrudo.enunciado_pregunta || '').trim()
  const opciones = Array.isArray(objetoCrudo.opciones)
    ? objetoCrudo.opciones.map((o) => String(o).trim()).filter(Boolean)
    : []
  const indice = Number(objetoCrudo.indice_correcto)
  const habilidad = String(objetoCrudo.habilidad_evaluada || 'Competencia Operativa').trim()
  const explicacion = String(objetoCrudo.explicacion_refuerzo || '').trim()
  const tipoInteraccion = ['correo_corporativo', 'arrastrar_soltar', 'seleccion_multiple'].includes(
    objetoCrudo.tipo_interaccion,
  )
    ? objetoCrudo.tipo_interaccion
    : 'seleccion_multiple'
  const contextoInteractivo =
    objetoCrudo.contexto_interactivo && typeof objetoCrudo.contexto_interactivo === 'object'
      ? objetoCrudo.contexto_interactivo
      : {}

  if (
    !enunciado ||
    opciones.length !== CANTIDAD_OPCIONES_QUIZ ||
    Number.isNaN(indice) ||
    indice < 0 ||
    indice > 3 ||
    !explicacion
  ) {
    throw new Error('El JSON devuelto por Ollama no cumple la estructura de 4 opciones.')
  }

  return {
    enunciado_pregunta: enunciado,
    opciones,
    indice_correcto: indice,
    habilidad_evaluada: habilidad,
    explicacion_refuerzo: explicacion,
    tipo_interaccion: tipoInteraccion,
    contexto_interactivo: contextoInteractivo,
  }
}

export function validarPeticionCargarMaterial(cuerpo = {}) {
  const areaIdRaw = Number(cuerpo.area_id || 0)
  const areaId = Number.isNaN(areaIdRaw) ? 0 : Math.max(0, areaIdRaw)
  const diaRaw =
    cuerpo.dia_organigrama === undefined || cuerpo.dia_organigrama === null || cuerpo.dia_organigrama === ''
      ? 0
      : Number(cuerpo.dia_organigrama)
  const diaOrganigrama = Number.isNaN(diaRaw) ? 0 : Math.min(12, Math.max(0, diaRaw))
  const titulo = String(cuerpo.titulo_documento || '').trim()
  const tema = String(cuerpo.tema_especifico || '').trim() || titulo
  const contenido = String(cuerpo.contenido_texto || '').trim()
  const tipoRecurso = ['texto', 'pdf', 'imagen'].includes(cuerpo.tipo_recurso)
    ? cuerpo.tipo_recurso
    : 'texto'
  const nombreArchivo = String(cuerpo.nombre_archivo || '').trim()
  const archivoBase64 = String(cuerpo.archivo_base64 || '').trim()
  const esTransversal = Boolean(cuerpo.es_transversal) || areaId === 0
  const areasAplicacion = Array.isArray(cuerpo.areas_aplicacion)
    ? cuerpo.areas_aplicacion.map((a) => String(a).trim()).filter(Boolean)
    : []
  const temasVinculados = Array.isArray(cuerpo.temas_vinculados)
    ? Array.from(new Set(cuerpo.temas_vinculados.map((t) => String(t).trim()).filter(Boolean)))
    : []
  const subtema = String(cuerpo.subtema || '').trim()
  const palabrasClave = Array.isArray(cuerpo.palabras_clave)
    ? cuerpo.palabras_clave.map((p) => String(p).trim()).filter(Boolean)
    : cuerpo.palabras_clave
      ? String(cuerpo.palabras_clave).split(',').map((p) => p.trim()).filter(Boolean)
      : []
  const tipoDocumentoObjetivo = String(
    cuerpo.tipo_documento_objetivo || 'Base de Conocimiento IA',
  ).trim()

  if (titulo.length < 2 || contenido.length < 5) {
    throw new Error(
      'Verifica que el título y el contenido técnico (o archivo adjunto) estén completos.',
    )
  }
  return {
    area_id: areaId,
    dia_organigrama: diaOrganigrama,
    titulo_documento: titulo,
    tema_especifico: tema,
    contenido_texto: contenido,
    tipo_recurso: tipoRecurso,
    nombre_archivo: nombreArchivo,
    archivo_base64: archivoBase64,
    es_transversal: esTransversal,
    areas_aplicacion: areasAplicacion,
    temas_vinculados: temasVinculados,
    subtema: subtema,
    palabras_clave: palabrasClave,
    tipo_documento_objetivo: tipoDocumentoObjetivo,
  }
}

export function validarPeticionGenerarQuiz(cuerpo = {}) {
  const aprendizId = Number(cuerpo.aprendiz_id)
  const cantidad = Number(cuerpo.cantidad_preguntas || 5)
  const diaOrganigrama =
    cuerpo.dia_organigrama !== undefined && cuerpo.dia_organigrama !== null
      ? Math.min(12, Math.max(1, Number(cuerpo.dia_organigrama)))
      : null
  const esEvaluacionFinal = Boolean(cuerpo.es_evaluacion_final)
  const materialId =
    cuerpo.material_id !== undefined && cuerpo.material_id !== null && Number(cuerpo.material_id) > 0
      ? Number(cuerpo.material_id)
      : null
  const quizPublicadoId =
    cuerpo.quiz_publicado_id !== undefined &&
    cuerpo.quiz_publicado_id !== null &&
    Number(cuerpo.quiz_publicado_id) > 0
      ? Number(cuerpo.quiz_publicado_id)
      : null

  if (!aprendizId || cantidad < MINIMO_PREGUNTAS || cantidad > MAXIMO_PREGUNTAS) {
    throw new Error('Cantidad de preguntas o identificador de practicante inválido.')
  }
  return {
    aprendiz_id: aprendizId,
    cantidad_preguntas: cantidad,
    dia_organigrama: diaOrganigrama,
    es_evaluacion_final: esEvaluacionFinal,
    material_id: materialId,
    quiz_publicado_id: quizPublicadoId,
  }
}

export function formatearPreguntaParaFrontend(filaPregunta) {
  let contexto = {}
  try {
    contexto = filaPregunta.contexto_interactivo_json
      ? JSON.parse(filaPregunta.contexto_interactivo_json)
      : {}
  } catch {
    contexto = {}
  }
  return {
    id: Number(filaPregunta.id),
    sesion_id: Number(filaPregunta.sesion_id),
    area_id: Number(filaPregunta.area_id),
    nombre_area: filaPregunta.nombre_area,
    dia_organigrama: Number(filaPregunta.dia_organigrama || 1),
    es_evaluacion_final: Boolean(filaPregunta.es_evaluacion_final),
    tipo_interaccion: filaPregunta.tipo_interaccion || 'seleccion_multiple',
    contexto_interactivo: contexto,
    habilidad_evaluada: filaPregunta.habilidad_evaluada,
    enunciado_pregunta: filaPregunta.enunciado_pregunta,
    opciones: JSON.parse(filaPregunta.opciones_json),
    respondida: Boolean(filaPregunta.respondida),
    indice_elegido:
      filaPregunta.indice_elegido !== null && filaPregunta.indice_elegido !== undefined
        ? Number(filaPregunta.indice_elegido)
        : null,
    es_correcta: filaPregunta.respondida ? Boolean(filaPregunta.es_correcta) : null,
    explicacion_refuerzo: filaPregunta.respondida
      ? filaPregunta.explicacion_refuerzo
      : null,
  }
}

export default {
  validarPreguntaOllamaJSON,
  validarPeticionCargarMaterial,
  validarPeticionGenerarQuiz,
  formatearPreguntaParaFrontend,
}
