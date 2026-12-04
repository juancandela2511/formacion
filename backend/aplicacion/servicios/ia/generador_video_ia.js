// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/generador_video_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera guiones de Video Corto Continuo o láminas estructuradas
//   (`diapositiva` / `foto`) con Ollama/IA Externa y respaldo determinista local,
//   preservando cobertura completa del material y evitando frases mutiladas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../../configuracion/ajustes.js`.
//   - Importa utilidades desde: `./procesador_texto_ia.js` y `./normalizador_preguntas_ia.js`.
//   - Re-exportado por: `backend/aplicacion/servicios/servicio_juegos_video_ia.js`.
// ==============================================================================

import { ajustes } from '../../configuracion/ajustes.js'
import {
  consultarOllamaJson,
  esCoherenteConTema,
  limpiarOracionCompleta,
  resumirIdeaCompleta,
} from './normalizador_preguntas_ia.js'
import {
  TIPOS_ANIMACION_VALIDOS,
  capitalizar,
  detectarVisualTema,
  dividirEnOracionesLimpias,
  normalizarComparacion,
  procesarInformacionEntrada,
  recortarEnPalabra,
} from './procesador_texto_ia.js'

// [BLOQUE 1 - ANALIZADOR LOCAL Y DURACIÓN DE LECTURA]:
function calcularDuracionPorPalabras(texto = '') {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean).length
  return Math.min(95, Math.max(14, Math.ceil(palabras / 2.35) + 3))
}

function analizarYResumirContenido({ temaPrincipal, oracionesFuente = [], queHacerConInfo = '' }) {
  const limpias = oracionesFuente
    .map((o) => limpiarOracionCompleta(o))
    .filter((o) => o.length >= 16 && normalizarComparacion(o) !== normalizarComparacion(temaPrincipal))

  let seleccionadas = []
  if (limpias.length <= 14) {
    seleccionadas = [...limpias]
  } else {
    const conScore = limpias.map((texto, idxOriginal) => {
      let score = idxOriginal === 0 ? 3 : 0
      if (/\d/.test(texto)) score += 3
      if (/(utc|hora|diferencia|paso|importante|clave|cambio|estado|inicial|transitorio|final|incidencia|asignad|realizad|anulad|fallid)/i.test(texto)) score += 2
      if (texto.length >= 20 && texto.length <= 220) score += 1
      return { texto, idxOriginal, score }
    })
    seleccionadas = conScore.sort((a, b) => b.score - a.score).slice(0, 14)
      .sort((a, b) => a.idxOriginal - b.idxOriginal).map((x) => x.texto)
  }

  if (seleccionadas.length === 0) {
    seleccionadas = [
      `Hablemos de forma clara y directa sobre ${temaPrincipal}.`,
      queHacerConInfo ? limpiarOracionCompleta(queHacerConInfo) : `Revisa los datos principales de ${temaPrincipal} antes de aplicarlo en tu gestión.`,
    ]
  } else if (queHacerConInfo && seleccionadas.length < 14) {
    const objLimpio = limpiarOracionCompleta(queHacerConInfo)
    if (objLimpio && !seleccionadas.some((s) => normalizarComparacion(s) === normalizarComparacion(objLimpio))) {
      seleccionadas.push(objLimpio)
    }
  }

  const puntosCompletos = seleccionadas
    .map((o) => resumirIdeaCompleta(o))
    .filter((p, idx, arr) => p.length >= 12 && arr.indexOf(p) === idx)
    .slice(0, 10)

  return { oracionesOrdenadas: seleccionadas, guionContinuo: seleccionadas.join(' '), puntosCompletos }
}

// [BLOQUE 2 - GENERACIÓN DE VIDEO CONTINUO Y LÁMINAS]:
export async function generarVideoExplicativoIa({
  prompt_usuario,
  titulo_personalizado = '',
  que_hacer_con_info = '',
  formato_salida = 'video',
  materiales_area = [],
  modo_fuente = 'solo_prompt',
}) {
  const info = procesarInformacionEntrada({ prompt_usuario, materiales_area })
  const tituloFinalBase = String(titulo_personalizado || '').trim()
    ? capitalizar(recortarEnPalabra(String(titulo_personalizado).trim(), 78, false))
    : info.temaPrincipal
  const instruccionQueHacer = String(que_hacer_con_info || '').trim()
  const formato = ['video', 'diapositiva', 'foto'].includes(formato_salida) ? formato_salida : 'video'

  if (info.promptLimpio.length < 4 && !info.tieneMaterial && !tituloFinalBase) {
    throw new Error('Escribe el tema o pega la información base del material (o selecciona un documento/link).')
  }

  const bloqueFuenteExacta = info.tieneMaterial
    ? `INFORMACIÓN BASE SUMINISTRADA:\n${info.contextoMaterial}\n\n${info.promptLimpio ? `NOTA ADICIONAL:\n${info.promptLimpio}` : ''}`
    : `INFORMACIÓN SUMINISTRADA POR EL USUARIO:\n${info.promptLimpio}`
  const coloresEscenas = ['#1e1b4b', '#0f3d3e', '#1e3a8a', '#064e3b']
  const visualDetectado = detectarVisualTema(`${tituloFinalBase} ${info.promptLimpio} ${instruccionQueHacer}`)
  const etiquetaFuente =
    modo_fuente === 'link_web'
      ? `Link web (${recortarEnPalabra(materiales_area[0]?.titulo_documento || 'Página consultada', 38, false)})`
      : modo_fuente === 'solo_prompt'
        ? 'Texto / Información propia'
        : info.tieneMaterial
          ? `Tarjeta subida (${recortarEnPalabra(materiales_area[0]?.titulo_documento || tituloFinalBase, 38, false)})`
          : 'Información del usuario'

  if (formato === 'video') {
    const promptVideo = `Eres un locutor y guionista educativo experto. Redacta el guion de UN SOLO VIDEO CORTO Y CONTINUO cubriendo todas las secciones o reglas del documento sin inventar datos ajenos.
${instruccionQueHacer ? `ENFOQUE DEL FORMADOR: ${instruccionQueHacer}` : ''}
Responde ÚNICAMENTE con JSON válido:
{ "titulo": "${tituloFinalBase}", "descripcion": "Resumen en 1-2 oraciones", "guion_continuo": "Explicación hablada natural de 5 a 10 oraciones completas cubriendo todo.", "puntos_visuales": ["Idea clave 1", "Idea clave 2", "Idea clave 3"] }
TÍTULO: ${tituloFinalBase}
${bloqueFuenteExacta}`.trim()

    try {
      const json = await consultarOllamaJson(promptVideo, 35000)
      const guionIa = String(json.guion_continuo || '').replace(/\s+/g, ' ').trim()
      const puntosIa = Array.isArray(json.puntos_visuales)
        ? json.puntos_visuales.map((p) => resumirIdeaCompleta(String(p || '').trim())).filter(Boolean).slice(0, 6)
        : []

      if (guionIa.length >= 35 && esCoherenteConTema(`${json.titulo || tituloFinalBase} ${guionIa}`, info.palabrasClave, `${tituloFinalBase} ${info.promptSinComando}`)) {
        const duracion = calcularDuracionPorPalabras(guionIa)
        const escena = {
          tipo_animacion: 'intro_personaje',
          ...visualDetectado,
          titulo: titulo_personalizado ? tituloFinalBase : capitalizar(String(json.titulo || tituloFinalBase).trim()).slice(0, 78),
          narracion: limpiarOracionCompleta(guionIa),
          puntos_clave: puntosIa.length >= 2 ? puntosIa : analizarYResumirContenido({ temaPrincipal: tituloFinalBase, oracionesFuente: dividirEnOracionesLimpias(guionIa) }).puntosCompletos,
          ejemplo_simple: '', hacer: [], evitar: [], duracion_segundos: duracion, color_fondo: coloresEscenas[0],
        }
        return {
          titulo: escena.titulo, descripcion: String(json.descripcion || guionIa).trim(),
          origen_video: 'capsula_ia', formato_salida: 'video', url_video: '',
          escenas_video: [escena], pregunta_pausa_mitad: null, duracion_estimada_segundos: duracion,
          motor_generacion: `Video Corto Continuo IA (${ajustes.MODELO_OLLAMA})`, fuente_aplicada: etiquetaFuente,
        }
      }
    } catch { /* fallback local abajo */ }

    const sintesis = analizarYResumirContenido({ temaPrincipal: tituloFinalBase, oracionesFuente: info.oracionesFuente, queHacerConInfo: instruccionQueHacer })
    const duracionLocal = calcularDuracionPorPalabras(sintesis.guionContinuo)
    return {
      titulo: tituloFinalBase,
      descripcion: sintesis.oracionesOrdenadas.slice(0, 2).join(' '),
      origen_video: 'capsula_ia', formato_salida: 'video', url_video: '',
      escenas_video: [{
        tipo_animacion: 'intro_personaje', ...visualDetectado, titulo: tituloFinalBase,
        narracion: sintesis.guionContinuo,
        puntos_clave: sintesis.puntosCompletos.length ? sintesis.puntosCompletos : [resumirIdeaCompleta(sintesis.guionContinuo)],
        ejemplo_simple: '', hacer: [], evitar: [], duracion_segundos: duracionLocal, color_fondo: coloresEscenas[0],
      }],
      pregunta_pausa_mitad: null, duracion_estimada_segundos: duracionLocal,
      motor_generacion: 'Video Corto Continuo · Guion Completo', fuente_aplicada: etiquetaFuente,
    }
  }

  const promptLaminas = `Eres diseñador instruccional. Sintetiza TODA la información en 4 a 8 láminas claras con frases COMPLETAS. ${instruccionQueHacer ? `OBJETIVO: ${instruccionQueHacer}` : ''}
Responde ÚNICAMENTE JSON: { "titulo": "${tituloFinalBase}", "descripcion": "Resumen claro", "escenas_video": [{ "tipo_animacion": "intro_personaje", "titulo": "Título", "narracion": "Explicación", "puntos_clave": ["Idea 1", "Idea 2"] }] }
TÍTULO: ${tituloFinalBase}
${bloqueFuenteExacta}`.trim()

  try {
    const json = await consultarOllamaJson(promptLaminas, 35000)
    const raw = Array.isArray(json.escenas_video) ? json.escenas_video : []
    if (raw.length >= 2) {
      const escenas = raw.slice(0, 8).map((e, idx) => ({
        tipo_animacion: TIPOS_ANIMACION_VALIDOS[idx % TIPOS_ANIMACION_VALIDOS.length],
        ...visualDetectado,
        titulo: capitalizar(String(e.titulo || `Lámina ${idx + 1}`).trim()).slice(0, 68),
        narracion: limpiarOracionCompleta(String(e.narracion || '')),
        puntos_clave: Array.isArray(e.puntos_clave) ? e.puntos_clave.map((p) => resumirIdeaCompleta(String(p || ''))).filter(Boolean).slice(0, 3) : [],
        ejemplo_simple: '', hacer: [], evitar: [], duracion_segundos: 10, color_fondo: coloresEscenas[idx % coloresEscenas.length],
      }))
      return {
        titulo: titulo_personalizado ? tituloFinalBase : capitalizar(String(json.titulo || tituloFinalBase).trim()).slice(0, 78),
        descripcion: String(json.descripcion || escenas[0]?.narracion || tituloFinalBase).trim(),
        origen_video: 'capsula_ia', formato_salida: formato, url_video: '',
        escenas_video: escenas, pregunta_pausa_mitad: null, duracion_estimada_segundos: escenas.length * 10,
        motor_generacion: `IA Ollama (${ajustes.MODELO_OLLAMA}) · Contenido Completo`, fuente_aplicada: etiquetaFuente,
      }
    }
  } catch { /* fallback local láminas */ }

  const sintesisLaminas = analizarYResumirContenido({ temaPrincipal: tituloFinalBase, oracionesFuente: info.oracionesFuente, queHacerConInfo: instruccionQueHacer })
  const laminasLocal = sintesisLaminas.oracionesOrdenadas.map((oracion, idx) => ({
    tipo_animacion: 'intro_personaje', ...visualDetectado,
    titulo: idx === 0 ? tituloFinalBase : `Punto clave ${idx + 1}`,
    narracion: oracion, puntos_clave: [resumirIdeaCompleta(oracion)],
    ejemplo_simple: '', hacer: [], evitar: [], duracion_segundos: 10, color_fondo: coloresEscenas[idx % coloresEscenas.length],
  }))
  return {
    titulo: tituloFinalBase, descripcion: sintesisLaminas.oracionesOrdenadas.slice(0, 2).join(' '),
    origen_video: 'capsula_ia', formato_salida: formato, url_video: '',
    escenas_video: laminasLocal, pregunta_pausa_mitad: null, duracion_estimada_segundos: laminasLocal.length * 10,
    motor_generacion: 'Contenido Estructurado Completo', fuente_aplicada: etiquetaFuente,
  }
}
