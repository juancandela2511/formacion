// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/bloques_videos_repositorio.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona la persistencia en PostgreSQL 16 y memoria local para módulos de
//   contenido interactivo por bloques, publicaciones de video cápsula IA y la
//   configuración general de evaluaciones diarias y finales.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `../../configuracion/base_datos.js`.
//   - Importa `siguienteIdMemoria` de: `../usuarios/criptografia_clave.js`.
//   - Re-exportado por: `backend/aplicacion/modelos/area_material.js`.
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

// [BLOQUE 1 - MÓDULOS DE CONTENIDO INTERACTIVO POR BLOQUES]:
function mapearFilaModulo(fila, bloquesRespaldo) {
  let bloques = Array.isArray(bloquesRespaldo) ? bloquesRespaldo : []
  if (!bloques.length && fila.bloques_json) {
    try {
      bloques = JSON.parse(fila.bloques_json)
    } catch {
      bloques = []
    }
  }
  return {
    id: Number(fila.id),
    area_id: Number(fila.area_id || 1),
    nombre_area: fila.nombre_area,
    dia_organigrama: Number(fila.dia_organigrama || 1),
    tema: fila.tema,
    titulo: fila.titulo,
    creado_por: fila.creado_por,
    fecha_creacion: fila.fecha_creacion,
    retroalimenta_ia: Boolean(fila.retroalimenta_ia),
    material_ia_id: fila.material_ia_id ? Number(fila.material_ia_id) : null,
    bloques,
  }
}

export async function listarModulosContenidoBloques() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM modulos_contenido_bloques ORDER BY id DESC',
    )
    return res.rows.map((fila) => mapearFilaModulo(fila))
  }
  const lista = estadoConexionBd.memoria.modulos_contenido_bloques || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

export async function insertarModuloContenidoBloques(datos) {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO modulos_contenido_bloques
       (area_id, nombre_area, dia_organigrama, tema, titulo, creado_por, retroalimenta_ia, material_ia_id, bloques_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        Number(datos.area_id || 0),
        String(datos.nombre_area || 'General'),
        Number(datos.dia_organigrama || 1),
        String(datos.tema || ''),
        String(datos.titulo || ''),
        String(datos.creado_por || 'Formador'),
        datos.retroalimenta_ia !== false,
        datos.material_ia_id ? Number(datos.material_ia_id) : null,
        JSON.stringify(datos.bloques || []),
      ],
    )
    return mapearFilaModulo(res.rows[0], datos.bloques || [])
  }

  if (!Array.isArray(estadoConexionBd.memoria.modulos_contenido_bloques)) {
    estadoConexionBd.memoria.modulos_contenido_bloques = []
  }
  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.modulos_contenido_bloques),
    area_id: Number(datos.area_id || 1),
    nombre_area: String(datos.nombre_area || 'General'),
    dia_organigrama: Number(datos.dia_organigrama || 1),
    tema: String(datos.tema || ''),
    titulo: String(datos.titulo || ''),
    creado_por: String(datos.creado_por || 'Formador'),
    fecha_creacion: new Date().toISOString(),
    retroalimenta_ia: datos.retroalimenta_ia !== false,
    material_ia_id: datos.material_ia_id ? Number(datos.material_ia_id) : null,
    bloques: datos.bloques || [],
  }
  estadoConexionBd.memoria.modulos_contenido_bloques.push(nuevo)
  return nuevo
}

export async function eliminarModuloContenidoBloquesPorId(moduloId) {
  const idNum = Number(moduloId)
  if (!idNum) return null
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM modulos_contenido_bloques WHERE id = $1 RETURNING *',
      [idNum],
    )
    return res.rows[0] || null
  }
  const lista = estadoConexionBd.memoria.modulos_contenido_bloques || []
  const idx = lista.findIndex((m) => Number(m.id) === idNum)
  if (idx === -1) return null
  return lista.splice(idx, 1)[0]
}

// [BLOQUE 2 - PUBLICACIONES DE VIDEO CÁPSULA IA]:
export async function listarPublicacionesVideo() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM publicaciones_video ORDER BY id DESC')
    return res.rows.map((fila) => {
      let escenas = []
      let preguntaPausa = null
      try {
        escenas = JSON.parse(fila.escenas_video_json || '[]')
      } catch {
        escenas = []
      }
      try {
        preguntaPausa = fila.pregunta_pausa_json
          ? JSON.parse(fila.pregunta_pausa_json)
          : null
      } catch {
        preguntaPausa = null
      }
      return {
        id: Number(fila.id),
        area_id: Number(fila.area_id || 0),
        nombre_area: fila.nombre_area,
        dia_organigrama: Number(fila.dia_organigrama ?? 0),
        titulo: fila.titulo,
        descripcion: fila.descripcion || '',
        prompt_origen: fila.prompt_origen || '',
        url_video: fila.url_video || '',
        origen_video: fila.origen_video || 'capsula_ia',
        formato_salida:
          Array.isArray(escenas) && escenas[0]?.formato_salida
            ? escenas[0].formato_salida
            : 'video',
        escenas_video: Array.isArray(escenas) ? escenas : [],
        pregunta_pausa_mitad: preguntaPausa,
        duracion_estimada_segundos: Number(fila.duracion_estimada_segundos || 45),
        creado_por: fila.creado_por || 'Formador',
        fecha_publicacion: fila.fecha_publicacion,
      }
    })
  }
  const lista = estadoConexionBd.memoria.publicaciones_video || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

export async function insertarPublicacionVideo(datos) {
  const formatoSalida = ['video', 'diapositiva', 'foto'].includes(datos.formato_salida)
    ? datos.formato_salida
    : 'video'
  const escenas = Array.isArray(datos.escenas_video)
    ? datos.escenas_video.map((e, idx) =>
        idx === 0 ? { ...e, formato_salida: formatoSalida } : e,
      )
    : []
  const preguntaPausa = datos.pregunta_pausa_mitad || null
  const duracion =
    Number(datos.duracion_estimada_segundos) ||
    escenas.reduce((acc, e) => acc + Number(e.duracion_segundos || 10), 0) ||
    45

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO publicaciones_video
       (area_id, nombre_area, dia_organigrama, titulo, descripcion, prompt_origen, url_video, origen_video, escenas_video_json, pregunta_pausa_json, duracion_estimada_segundos, creado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        Number(datos.area_id || 0),
        String(datos.nombre_area || 'General'),
        Math.min(12, Math.max(0, Number(datos.dia_organigrama ?? 0))),
        String(datos.titulo || '').trim(),
        String(datos.descripcion || '').trim(),
        String(datos.prompt_origen || '').trim(),
        String(datos.url_video || '').trim(),
        String(datos.origen_video || 'capsula_ia'),
        JSON.stringify(escenas),
        JSON.stringify(preguntaPausa),
        duracion,
        String(datos.creado_por || 'Formador').trim(),
      ],
    )
    const f = res.rows[0]
    return {
      id: Number(f.id),
      area_id: Number(f.area_id || 0),
      nombre_area: f.nombre_area,
      dia_organigrama: Number(f.dia_organigrama ?? 0),
      titulo: f.titulo,
      descripcion: f.descripcion || '',
      prompt_origen: f.prompt_origen || '',
      url_video: f.url_video || '',
      origen_video: f.origen_video || 'capsula_ia',
      formato_salida: formatoSalida,
      escenas_video: escenas,
      pregunta_pausa_mitad: preguntaPausa,
      duracion_estimada_segundos: duracion,
      creado_por: f.creado_por || 'Formador',
      fecha_publicacion: f.fecha_publicacion,
    }
  }

  if (!Array.isArray(estadoConexionBd.memoria.publicaciones_video)) {
    estadoConexionBd.memoria.publicaciones_video = []
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.publicaciones_video),
    area_id: Number(datos.area_id || 0),
    nombre_area: String(datos.nombre_area || 'General'),
    dia_organigrama: Math.min(12, Math.max(0, Number(datos.dia_organigrama ?? 0))),
    titulo: String(datos.titulo || '').trim(),
    descripcion: String(datos.descripcion || '').trim(),
    prompt_origen: String(datos.prompt_origen || '').trim(),
    url_video: String(datos.url_video || '').trim(),
    origen_video: String(datos.origen_video || 'capsula_ia'),
    formato_salida: formatoSalida,
    escenas_video: escenas,
    pregunta_pausa_mitad: preguntaPausa,
    duracion_estimada_segundos: duracion,
    creado_por: String(datos.creado_por || 'Formador').trim(),
    fecha_publicacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.publicaciones_video.push(nueva)
  return nueva
}

export async function eliminarPublicacionVideoPorId(pubId) {
  const idNum = Number(pubId)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM publicaciones_video WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rowCount > 0
  }
  const lista = estadoConexionBd.memoria.publicaciones_video || []
  const idx = lista.findIndex((p) => Number(p.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}

// [BLOQUE 3 - CONFIGURACIÓN GLOBAL DE EVALUACIONES]:
export async function obtenerConfiguracionEvaluaciones() {
  const cfgMem = estadoConexionBd.memoria.configuracion_formacion || {}
  const porDefecto = {
    preguntas_por_quiz_diario: Number(cfgMem.preguntas_por_quiz_diario || 5),
    evaluaciones_diarias_activas: cfgMem.evaluaciones_diarias_activas !== false,
    dias_habilitados: Array.isArray(cfgMem.dias_habilitados)
      ? cfgMem.dias_habilitados
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    evaluacion_final_disponible: true,
    modo_quiz_diario: cfgMem.modo_quiz_diario || 'todos_temas_dia',
    material_diario_id: cfgMem.material_diario_id || null,
  }
  if (!estadoConexionBd.usandoPostgres) return porDefecto

  const res = await ejecutarConsulta(
    'SELECT * FROM configuracion_evaluaciones WHERE id = 1 LIMIT 1',
  )
  const fila = res.rows[0]
  if (!fila) return porDefecto
  let dias = porDefecto.dias_habilitados
  try {
    const parsed = JSON.parse(fila.dias_habilitados_json || '[]')
    if (Array.isArray(parsed)) {
      dias = parsed.map(Number).filter((d) => d >= 1 && d <= 12)
    }
  } catch {
    dias = porDefecto.dias_habilitados
  }
  return {
    preguntas_por_quiz_diario: Number(fila.preguntas_por_quiz_diario || 5),
    evaluaciones_diarias_activas: Boolean(fila.evaluaciones_diarias_activas),
    dias_habilitados: dias,
    evaluacion_final_disponible: true,
    modo_quiz_diario: fila.modo_quiz_diario || 'todos_temas_dia',
    material_diario_id: fila.material_diario_id ? Number(fila.material_diario_id) : null,
  }
}

export async function guardarConfiguracionEvaluaciones(datos = {}) {
  const actual = await obtenerConfiguracionEvaluaciones()
  const preguntas =
    datos.preguntas_por_quiz_diario !== undefined
      ? Math.min(20, Math.max(3, Number(datos.preguntas_por_quiz_diario)))
      : actual.preguntas_por_quiz_diario
  const diariasActivas =
    datos.evaluaciones_diarias_activas !== undefined
      ? Boolean(datos.evaluaciones_diarias_activas)
      : actual.evaluaciones_diarias_activas
  const diasHabilitados = Array.isArray(datos.dias_habilitados)
    ? Array.from(
        new Set(
          datos.dias_habilitados
            .map(Number)
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 12),
        ),
      ).sort((a, b) => a - b)
    : actual.dias_habilitados
  const modoQuizDiario =
    datos.modo_quiz_diario === 'tema_especifico' ? 'tema_especifico' : 'todos_temas_dia'
  const materialDiarioId =
    modoQuizDiario === 'tema_especifico' && datos.material_diario_id
      ? Number(datos.material_diario_id)
      : null

  const resultado = {
    preguntas_por_quiz_diario: preguntas,
    evaluaciones_diarias_activas: diariasActivas,
    dias_habilitados: diasHabilitados,
    evaluacion_final_disponible: true,
    modo_quiz_diario: modoQuizDiario,
    material_diario_id: materialDiarioId,
  }
  estadoConexionBd.memoria.configuracion_formacion = { ...resultado }

  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      `INSERT INTO configuracion_evaluaciones
       (id, preguntas_por_quiz_diario, evaluaciones_diarias_activas, dias_habilitados_json, evaluacion_final_disponible, modo_quiz_diario, material_diario_id, fecha_actualizacion)
       VALUES (1, $1, $2, $3, TRUE, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         preguntas_por_quiz_diario = EXCLUDED.preguntas_por_quiz_diario,
         evaluaciones_diarias_activas = EXCLUDED.evaluaciones_diarias_activas,
         dias_habilitados_json = EXCLUDED.dias_habilitados_json,
         evaluacion_final_disponible = TRUE,
         modo_quiz_diario = EXCLUDED.modo_quiz_diario,
         material_diario_id = EXCLUDED.material_diario_id,
         fecha_actualizacion = CURRENT_TIMESTAMP`,
      [preguntas, diariasActivas, JSON.stringify(diasHabilitados), modoQuizDiario, materialDiarioId],
    )
  }
  return resultado
}
