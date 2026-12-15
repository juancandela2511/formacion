// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/evaluaciones/quices_publicados_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona los Quices Publicados con mínimos de aprobación diferenciados para
//   1.ª, 2.ª y 3.ª oportunidad, el bloqueo automático tras presentar el quiz,
//   la consulta de resultados por aprendiz y la autorización exclusiva del
//   Formador para otorgar una 2.ª o 3.ª oportunidad.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

export function obtenerMinimoAciertosPorIntento(quiz, numeroIntento = 1) {
  const n = Math.max(1, Math.min(3, Number(numeroIntento || 1)))
  if (n === 1) return Number(quiz.min_aciertos_intento_1 || 1)
  if (n === 2) return Number(quiz.min_aciertos_intento_2 || quiz.min_aciertos_intento_1 || 1)
  return Number(quiz.min_aciertos_intento_3 || quiz.min_aciertos_intento_2 || 1)
}

function normalizarQuizPublicado(fila) {
  const cant = Math.max(1, Number(fila.cantidad_preguntas || 5))
  const esFinal = Boolean(fila.es_evaluacion_final)
  const tope = esFinal ? 100 : cant
  return {
    id: Number(fila.id),
    titulo: String(fila.titulo || '').trim(),
    tema: String(fila.tema || '').trim(),
    material_id: fila.material_id ? Number(fila.material_id) : null,
    cantidad_preguntas: cant,
    min_aciertos_intento_1: Math.min(tope, Math.max(1, Number(fila.min_aciertos_intento_1 || (esFinal ? 80 : 1)))),
    min_aciertos_intento_2: Math.min(tope, Math.max(1, Number(fila.min_aciertos_intento_2 || (esFinal ? 85 : 1)))),
    min_aciertos_intento_3: Math.min(tope, Math.max(1, Number(fila.min_aciertos_intento_3 || (esFinal ? 90 : 1)))),
    es_evaluacion_final: esFinal,
    activo: fila.activo !== false,
    creado_por: String(fila.creado_por || 'Formador'),
    fecha_creacion: fila.fecha_creacion,
  }
}

export async function crearQuizPublicado(datos = {}) {
  const titulo = String(datos.titulo || '').trim()
  if (titulo.length < 2) {
    throw new Error('Escribe un título para el quiz.')
  }
  const cant = Math.min(25, Math.max(1, Number(datos.cantidad_preguntas || 5)))
  const esEvaluacionFinal = Boolean(datos.es_evaluacion_final)
  const tope = esEvaluacionFinal ? 100 : cant
  const min1 = Math.min(
    tope,
    Math.max(1, Number(datos.min_aciertos_intento_1 || (esEvaluacionFinal ? 80 : Math.ceil(cant * 0.7)))),
  )
  const min2 = Math.min(tope, Math.max(1, Number(datos.min_aciertos_intento_2 || (esEvaluacionFinal ? 85 : min1))))
  const min3 = Math.min(tope, Math.max(1, Number(datos.min_aciertos_intento_3 || (esEvaluacionFinal ? 90 : cant))))
  const tema = String(datos.tema || '').trim()
  const materialId = datos.material_id ? Number(datos.material_id) : null
  const creadoPor = String(datos.creado_por || 'Formador').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO quices_publicados
       (titulo, tema, material_id, cantidad_preguntas, min_aciertos_intento_1, min_aciertos_intento_2, min_aciertos_intento_3, es_evaluacion_final, activo, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9) RETURNING *`,
      [titulo, tema, materialId, cant, min1, min2, min3, esEvaluacionFinal, creadoPor],
    )
    return normalizarQuizPublicado(res.rows[0])
  }

  if (!Array.isArray(estadoConexionBd.memoria.quices_publicados)) {
    estadoConexionBd.memoria.quices_publicados = []
  }
  const nuevo = normalizarQuizPublicado({
    id: siguienteIdMemoria(estadoConexionBd.memoria.quices_publicados),
    titulo,
    tema,
    material_id: materialId,
    cantidad_preguntas: cant,
    min_aciertos_intento_1: min1,
    min_aciertos_intento_2: min2,
    min_aciertos_intento_3: min3,
    es_evaluacion_final: esEvaluacionFinal,
    activo: true,
    creado_por: creadoPor,
    fecha_creacion: new Date().toISOString(),
  })
  estadoConexionBd.memoria.quices_publicados.push(nuevo)
  return nuevo
}

export async function listarQuicesPublicados() {
  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = await ejecutarConsulta(
        'SELECT * FROM quices_publicados WHERE activo = TRUE ORDER BY id DESC',
      )
      return res.rows.map(normalizarQuizPublicado)
    } catch {
      return []
    }
  }
  return [...(estadoConexionBd.memoria.quices_publicados || [])]
    .filter((q) => q.activo !== false)
    .sort((a, b) => Number(b.id) - Number(a.id))
    .map(normalizarQuizPublicado)
}

export async function obtenerQuizPublicadoPorId(id) {
  const idNum = Number(id)
  if (!idNum) return null
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM quices_publicados WHERE id = $1 LIMIT 1', [
      idNum,
    ])
    return res.rows[0] ? normalizarQuizPublicado(res.rows[0]) : null
  }
  const q = (estadoConexionBd.memoria.quices_publicados || []).find((x) => Number(x.id) === idNum)
  return q ? normalizarQuizPublicado(q) : null
}

export async function eliminarQuizPublicado(id) {
  const idNum = Number(id)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM quices_publicados WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rows.length > 0
  }
  const lista = estadoConexionBd.memoria.quices_publicados || []
  const idx = lista.findIndex((q) => Number(q.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}

async function obtenerOportunidadesMapa(quizId = null) {
  const mapa = new Map()
  if (estadoConexionBd.usandoPostgres) {
    try {
      const res = quizId
        ? await ejecutarConsulta(
            'SELECT * FROM oportunidades_quiz_aprendiz WHERE quiz_publicado_id = $1',
            [Number(quizId)],
          )
        : await ejecutarConsulta('SELECT * FROM oportunidades_quiz_aprendiz')
      for (const r of res.rows) {
        mapa.set(`${r.quiz_publicado_id}:${r.aprendiz_id}`, Number(r.intentos_autorizados || 1))
      }
    } catch {
      // Tabla aún no inicializada
    }
    return mapa
  }
  for (const r of estadoConexionBd.memoria.oportunidades_quiz_aprendiz || []) {
    if (!quizId || Number(r.quiz_publicado_id) === Number(quizId)) {
      mapa.set(`${r.quiz_publicado_id}:${r.aprendiz_id}`, Number(r.intentos_autorizados || 1))
    }
  }
  return mapa
}

async function listarSesionesDeQuicesPublicados({ quizId = null, aprendizId = null } = {}) {
  if (estadoConexionBd.usandoPostgres) {
    const conds = ['s.quiz_publicado_id IS NOT NULL']
    const params = []
    if (quizId) {
      params.push(Number(quizId))
      conds.push(`s.quiz_publicado_id = $${params.length}`)
    }
    if (aprendizId) {
      params.push(Number(aprendizId))
      conds.push(`s.aprendiz_id = $${params.length}`)
    }
    const res = await ejecutarConsulta(
      `SELECT s.*,
              COALESCE(SUM(CASE WHEN p.respondida AND p.es_correcta THEN 1 ELSE 0 END), 0) AS aciertos_reales,
              COALESCE(SUM(CASE WHEN p.respondida THEN 1 ELSE 0 END), 0) AS respondidas_reales,
              COUNT(p.id) AS total_preguntas_reales
       FROM sesiones_quiz s
       LEFT JOIN preguntas_respondidas p ON p.sesion_id = s.id
       WHERE ${conds.join(' AND ')}
       GROUP BY s.id
       ORDER BY s.id ASC`,
      params,
    )
    return res.rows.map((r) => ({
      id: Number(r.id),
      quiz_publicado_id: Number(r.quiz_publicado_id),
      aprendiz_id: Number(r.aprendiz_id),
      numero_intento: Number(r.numero_intento || 1),
      aciertos: Number(r.aciertos_reales || 0),
      respondidas: Number(r.respondidas_reales || 0),
      total_preguntas: Number(r.total_preguntas_reales || r.cantidad_preguntas || 0),
      completado: Boolean(r.completado),
      fecha_creacion: r.fecha_creacion,
    }))
  }

  const sesiones = (estadoConexionBd.memoria.sesiones_quiz || []).filter(
    (s) =>
      s.quiz_publicado_id &&
      (!quizId || Number(s.quiz_publicado_id) === Number(quizId)) &&
      (!aprendizId || Number(s.aprendiz_id) === Number(aprendizId)),
  )
  const preguntas = estadoConexionBd.memoria.preguntas_respondidas || []
  return sesiones.map((s) => {
    const ps = preguntas.filter((p) => Number(p.sesion_id) === Number(s.id))
    return {
      id: Number(s.id),
      quiz_publicado_id: Number(s.quiz_publicado_id),
      aprendiz_id: Number(s.aprendiz_id),
      numero_intento: Number(s.numero_intento || 1),
      aciertos: ps.filter((p) => p.respondida && p.es_correcta).length,
      respondidas: ps.filter((p) => p.respondida).length,
      total_preguntas: ps.length || Number(s.cantidad_preguntas || 0),
      completado: Boolean(s.completado),
      fecha_creacion: s.fecha_creacion,
    }
  })
}

export function evaluarEstadoQuizAprendiz(quiz, sesionesAprendiz = [], intentosAutorizados = 1) {
  const autorizados = Math.max(1, Math.min(3, Number(intentosAutorizados || 1)))
  const intentosRealizados = sesionesAprendiz.length

  let aprobado = false
  let ultimoAciertos = null
  let ultimoTotal = null
  let minimoUltimoIntento = obtenerMinimoAciertosPorIntento(quiz, 1)

  for (let i = 0; i < sesionesAprendiz.length; i += 1) {
    const s = sesionesAprendiz[i]
    const nIntento = s.numero_intento || i + 1
    const minRequerido = obtenerMinimoAciertosPorIntento(quiz, nIntento)
    const totalPreg = Math.max(1, s.total_preguntas || quiz.cantidad_preguntas)
    const puntajeObtenido = quiz.es_evaluacion_final
      ? Number(((s.aciertos / totalPreg) * 100).toFixed(1))
      : s.aciertos

    ultimoAciertos = puntajeObtenido
    ultimoTotal = quiz.es_evaluacion_final ? 100 : totalPreg
    minimoUltimoIntento = minRequerido
    if (puntajeObtenido >= minRequerido) {
      aprobado = true
    }
  }

  const siguienteIntento = intentosRealizados + 1
  const puedePresentar = !aprobado && intentosRealizados < autorizados && siguienteIntento <= 3
  const bloqueado = !puedePresentar
  const minimoParaSiguiente = obtenerMinimoAciertosPorIntento(
    quiz,
    Math.min(3, Math.max(1, puedePresentar ? siguienteIntento : intentosRealizados || 1)),
  )

  return {
    intentos_realizados: intentosRealizados,
    intentos_autorizados: autorizados,
    aprobado,
    bloqueado,
    puede_presentar: puedePresentar,
    numero_proximo_intento: puedePresentar ? siguienteIntento : null,
    minimo_proximo_intento: minimoParaSiguiente,
    ultimo_aciertos: ultimoAciertos,
    ultimo_total: ultimoTotal,
    minimo_ultimo_intento: minimoUltimoIntento,
    puede_habilitar_oportunidad: !aprobado && intentosRealizados >= autorizados && autorizados < 3,
    siguiente_oportunidad_habilitable:
      !aprobado && intentosRealizados >= autorizados && autorizados < 3 ? autorizados + 1 : null,
  }
}

export async function listarQuicesParaAprendiz(aprendizId) {
  const idApr = Number(aprendizId)
  const [quices, sesiones, mapaOport] = await Promise.all([
    listarQuicesPublicados(),
    listarSesionesDeQuicesPublicados({ aprendizId: idApr }),
    obtenerOportunidadesMapa(),
  ])

  return quices.map((quiz) => {
    const delQuiz = sesiones.filter((s) => Number(s.quiz_publicado_id) === Number(quiz.id))
    const autorizados = mapaOport.get(`${quiz.id}:${idApr}`) || 1
    const estado = evaluarEstadoQuizAprendiz(quiz, delQuiz, autorizados)
    return {
      ...quiz,
      ...estado,
    }
  })
}

export async function obtenerResultadosQuizPublicado(quizId, usuariosAprendices = []) {
  const quiz = await obtenerQuizPublicadoPorId(quizId)
  if (!quiz) throw new Error('El quiz solicitado no existe.')

  const [sesiones, mapaOport] = await Promise.all([
    listarSesionesDeQuicesPublicados({ quizId: quiz.id }),
    obtenerOportunidadesMapa(quiz.id),
  ])

  const filas = usuariosAprendices
    .filter((u) => u.rol === 'aprendiz' || u.rol === 'colaborador')
    .map((u) => {
      const delUsuario = sesiones.filter((s) => Number(s.aprendiz_id) === Number(u.id))
      const autorizados = mapaOport.get(`${quiz.id}:${u.id}`) || 1
      const estado = evaluarEstadoQuizAprendiz(quiz, delUsuario, autorizados)
      return {
        aprendiz_id: Number(u.id),
        nombre_completo: u.nombre_completo,
        identificador_acceso: u.identificador_acceso,
        ...estado,
        historial_intentos: delUsuario.map((s, idx) => {
          const total = s.total_preguntas || quiz.cantidad_preguntas
          const minimo = obtenerMinimoAciertosPorIntento(quiz, s.numero_intento || idx + 1)
          const puntajeSobre100 = total > 0 ? Number(((s.aciertos / total) * 100).toFixed(1)) : 0
          return {
            numero_intento: s.numero_intento || idx + 1,
            aciertos: s.aciertos,
            total,
            minimo,
            aprobado: quiz.es_evaluacion_final ? puntajeSobre100 >= minimo : s.aciertos >= minimo,
            fecha: s.fecha_creacion,
          }
        }),
      }
    })
    .sort((a, b) => b.intentos_realizados - a.intentos_realizados || a.nombre_completo.localeCompare(b.nombre_completo))

  return {
    quiz,
    total_presentaron: filas.filter((f) => f.intentos_realizados > 0).length,
    total_aprobados: filas.filter((f) => f.aprobado).length,
    resultados: filas,
  }
}

export async function habilitarOportunidadQuiz(quizId, aprendizId) {
  const quiz = await obtenerQuizPublicadoPorId(quizId)
  if (!quiz) throw new Error('El quiz solicitado no existe.')
  const idApr = Number(aprendizId)
  if (!idApr) throw new Error('Aprendiz inválido.')

  const mapaOport = await obtenerOportunidadesMapa(quiz.id)
  const actual = mapaOport.get(`${quiz.id}:${idApr}`) || 1
  if (actual >= 3) {
    throw new Error('Este aprendiz ya tiene habilitada la 3.ª oportunidad (máximo permitido).')
  }
  const nuevoLimite = actual + 1

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO oportunidades_quiz_aprendiz (quiz_publicado_id, aprendiz_id, intentos_autorizados, fecha_actualizacion)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (quiz_publicado_id, aprendiz_id) DO UPDATE SET
         intentos_autorizados = EXCLUDED.intentos_autorizados,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [quiz.id, idApr, nuevoLimite],
    )
  } else {
    if (!Array.isArray(estadoConexionBd.memoria.oportunidades_quiz_aprendiz)) {
      estadoConexionBd.memoria.oportunidades_quiz_aprendiz = []
    }
    const existente = estadoConexionBd.memoria.oportunidades_quiz_aprendiz.find(
      (r) => Number(r.quiz_publicado_id) === quiz.id && Number(r.aprendiz_id) === idApr,
    )
    if (existente) {
      existente.intentos_autorizados = nuevoLimite
    } else {
      estadoConexionBd.memoria.oportunidades_quiz_aprendiz.push({
        id: siguienteIdMemoria(estadoConexionBd.memoria.oportunidades_quiz_aprendiz),
        quiz_publicado_id: quiz.id,
        aprendiz_id: idApr,
        intentos_autorizados: nuevoLimite,
        fecha_actualizacion: new Date().toISOString(),
      })
    }
  }

  return {
    quiz_publicado_id: quiz.id,
    aprendiz_id: idApr,
    intentos_autorizados: nuevoLimite,
    minimo_requerido: obtenerMinimoAciertosPorIntento(quiz, nuevoLimite),
  }
}
