// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/generador_juegos_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera contenido interactivo fiel al material subido para las 7 plantillas
//   de juegos clásicos (`juego_mario`, `juego_pacman`, `juego_culebrita`,
//   `juego_tetris`, `juego_sopa_letras`, `juego_crucigrama`, `juego_ahorcado`),
//   aprovechando pares Concepto->Definición cuando la IA externa no responde.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades desde: `./procesador_texto_ia.js` y `./normalizador_preguntas_ia.js`.
//   - Re-exportado por: `backend/aplicacion/servicios/servicio_juegos_video_ia.js`.
// ==============================================================================

import { listarBancoPreguntasPorMaterial } from '../../modelos/evaluacion.js'
import {
  CATALOGO_PLANTILLAS,
  capitalizar,
  extraerPalabrasClaveDesdeTexto,
  limpiarPalabraJuego,
  procesarInformacionEntrada,
  recortarEnPalabra,
} from './procesador_texto_ia.js'

// [BLOQUE 1 - CONSTRUCTORES DE ESQUEMA Y RESPALDO POR TIPO DE JUEGO]:
function construirEsquemaJuego(tipo_juego, cantidadPreguntas) {
  if (['juego_mario', 'juego_pacman', 'juego_culebrita', 'juego_tetris'].includes(tipo_juego)) {
    return `Responde ÚNICAMENTE JSON válido:
{
  "tema_sugerido": "Tema concreto",
  "titulo_sugerido": "Título corto del juego",
  "preguntas_juego": [
    { "pregunta": "¿Pregunta corta de máximo 85 chars?", "opciones": ["Correcta (25-58 chars)", "Distractor 1 (mismo largo)", "Distractor 2 (mismo largo)"], "indice_correcto": 0, "explicacion": "Refuerzo breve" }
  ]
}
Genera exactamente ${cantidadPreguntas} preguntas CORTAS que cubran TODA la información suministrada.`
  }
  if (tipo_juego === 'juego_sopa_letras') {
    return `Responde ÚNICAMENTE JSON válido: { "tema_sugerido": "Tema", "titulo_sugerido": "Sopa de Letras: Tema", "palabras_sopa": ["PALABRA1", "PALABRA2", "PALABRA3", "PALABRA4", "PALABRA5", "PALABRA6"] } (MAYÚSCULAS, 4-9 letras).`
  }
  if (tipo_juego === 'juego_crucigrama') {
    return `Responde ÚNICAMENTE JSON válido: { "tema_sugerido": "Tema", "titulo_sugerido": "Crucigrama: Tema", "pistas_crucigrama": [{ "palabra": "PALABRA", "pista": "Definición clara" }] } (5-8 palabras en MAYÚSCULAS de 4-9 letras).`
  }
  return `Responde ÚNICAMENTE JSON válido: { "tema_sugerido": "Tema", "titulo_sugerido": "Ahorcado: Tema", "palabra_ahorcado": "CONCEPTO", "pista_ahorcado": "Pista clara", "explicacion": "Significado breve" } (5-14 letras MAYÚSCULAS).`
}

function construirPreguntasRespaldoJuego(info, temaTitulo) {
  if (info.paresConceptoDefinicion.length >= 2) {
    const pares = info.paresConceptoDefinicion.slice(0, 8)
    const preguntasPares = pares
      .map((par, idx) => {
        const otros = pares.filter((_, j) => j !== idx)
        const d1 = otros[0]?.definicion || 'Aplica únicamente cuando el cliente anula manualmente el envío'
        const d2 = otros[1]?.definicion || 'Indica que el proceso aún no se ha registrado en el sistema'
        return normalizarPreguntaCortaYEquilibrada(
          {
            pregunta: `¿Qué significa «${recortarEnPalabra(par.concepto, 34, false)}»?`,
            opciones: [
              capitalizar(recortarEnPalabra(par.definicion, 58, false)),
              capitalizar(recortarEnPalabra(d1, 58, false)),
              capitalizar(recortarEnPalabra(d2, 58, false)),
            ],
            indice_correcto: 0,
            explicacion: `${par.concepto}: ${par.definicion}`,
          },
          3,
        )
      })
      .filter(Boolean)
    if (preguntasPares.length > 0) return preguntasPares
  }

  const temaCorto = recortarEnPalabra(temaTitulo, 30, false)
  const ideas = [
    info.ideasCortas[0] || `Aplicar la base de ${recortarEnPalabra(temaTitulo, 26, false)}`,
    info.ideasCortas[1] || 'Seguir el orden correcto de pasos',
    info.ideasCortas[2] || 'Confirmar el resultado al terminar',
  ]
  const plantillas = [
    [`En «${temaCorto}», ¿cuál es la acción correcta?`, ideas[0], 'Saltarse la guía y actuar sin revisar nada', 'Dejar el proceso incompleto y sin validar', `Correcto: en «${temaCorto}» aplica siempre esa regla clave.`],
    [`¿Qué asegura buenos resultados en «${temaCorto}»?`, ideas[1], 'Omitir la revisión para terminar más rápido', 'Improvisar pasos que no están en la guía', 'Seguir el orden explicado evita errores comunes.'],
    [`Al cerrar una tarea de «${temaCorto}», ¿qué haces?`, ideas[2], 'Cerrar sin confirmar si quedó bien resuelto', 'Ignorar cualquier detalle pendiente al final', 'Confirmar al cierre garantiza claridad y calidad.'],
  ]
  return plantillas
    .map(([pregunta, ok, d1, d2, explicacion]) =>
      normalizarPreguntaCortaYEquilibrada({ pregunta, opciones: [capitalizar(recortarEnPalabra(ok, 48, false)), d1, d2], indice_correcto: 0, explicacion }, 3),
    )
    .filter(Boolean)
}

// [BLOQUE 2 - ORQUESTADOR PRINCIPAL DE JUEGOS CLÁSICOS IA]:
export async function generarJuegoClasicoIa({
  tipo_juego,
  prompt_usuario,
  nombre_area = 'General',
  dia_organigrama = 1,
  materiales_area = [],
}) {
  const plantilla = CATALOGO_PLANTILLAS[tipo_juego]
  if (!plantilla) throw new Error('Selecciona una de las 7 plantillas válidas de juego educativo.')

  const info = procesarInformacionEntrada({ prompt_usuario, materiales_area })
  if (info.promptLimpio.length < 4 && !info.tieneMaterial) {
    throw new Error('Describe la temática o selecciona un documento base para el juego.')
  }

  const temaTitulo = info.temaPrincipal
  const esJuegoPreguntas = ['juego_mario', 'juego_pacman', 'juego_culebrita', 'juego_tetris'].includes(tipo_juego)

  // Los recursos de IA (Ollama / API externa) se reservan exclusivamente para
  // análisis de archivos, redacción de preguntas de evaluación y Chat de IA.
  // Los juegos reutilizan preguntas ya analizadas del banco o el motor local instantáneo.
  const resultadoIa = null
  const idBloque = `juego_${tipo_juego}_${Date.now()}`

  if (esJuegoPreguntas) {
    const preguntasBanco = []
    for (const mat of Array.isArray(materiales_area) ? materiales_area.slice(0, 3) : []) {
      if (!mat?.id) continue
      const filas = await listarBancoPreguntasPorMaterial(mat.id)
      for (const f of filas) {
        if (!Array.isArray(f.opciones) || f.opciones.length < 3) continue
        const correcta = f.opciones[f.indice_correcto] || f.opciones[0]
        const distractores = f.opciones.filter((_, idx) => idx !== f.indice_correcto).slice(0, 2)
        const opciones3 = [correcta, ...distractores]
        preguntasBanco.push({
          pregunta: f.enunciado_pregunta,
          opciones: opciones3,
          indice_correcto: 0,
          explicacion: f.explicacion_refuerzo,
        })
      }
    }
    const preguntas =
      preguntasBanco.length > 0
        ? preguntasBanco.slice(0, 8)
        : construirPreguntasRespaldoJuego(info, temaTitulo)
    const primera = preguntas[0]
    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(resultadoIa?.titulo_sugerido || `${plantilla.nombre}: ${temaTitulo.slice(0, 55)}`).trim(),
      bloque: {
        id: idBloque, tipo: tipo_juego, subtitulo: `${plantilla.nombre} — ${temaTitulo.slice(0, 65)}`,
        contenido: primera.pregunta, opciones: primera.opciones,
        indice_correcto: primera.indice_correcto, explicacion: primera.explicacion, preguntas_juego: preguntas,
      },
    }
  }

  if (tipo_juego === 'juego_sopa_letras') {
    let palabras = Array.isArray(resultadoIa?.palabras_sopa)
      ? Array.from(new Set(resultadoIa.palabras_sopa.map(limpiarPalabraJuego).filter((w) => w.length >= 4 && w.length <= 9))).slice(0, 6)
      : []
    if (palabras.length < 4) {
      const extraidas = extraerPalabrasClaveDesdeTexto(`${info.promptSinComando} ${info.contextoMaterial}`, 4, 9)
      palabras = Array.from(new Set([...palabras, ...extraidas, 'PROCESO', 'CALIDAD', 'CONTROL', 'PASOS', 'GUIA', 'EXITO'])).slice(0, 6)
    }
    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(resultadoIa?.titulo_sugerido || `Sopa de Letras: ${temaTitulo.slice(0, 55)}`).trim(),
      bloque: {
        id: idBloque, tipo: 'juego_sopa_letras', subtitulo: `Sopa de Letras — ${temaTitulo.slice(0, 65)}`,
        contenido: `Encuentra las ${palabras.length} palabras clave relacionadas con ${temaTitulo}.`, palabras_sopa: palabras,
      },
    }
  }

  if (tipo_juego === 'juego_crucigrama') {
    let pistas = Array.isArray(resultadoIa?.pistas_crucigrama)
      ? resultadoIa.pistas_crucigrama
          .map((item) => ({ palabra: limpiarPalabraJuego(item?.palabra || ''), pista: String(item?.pista || '').trim() }))
          .filter((item) => item.palabra.length >= 4 && item.palabra.length <= 9 && item.pista.length >= 5)
          .slice(0, 8)
      : []
    if (pistas.length < 3) {
      const ex = extraerPalabrasClaveDesdeTexto(`${info.promptSinComando} ${info.contextoMaterial}`, 4, 9)
      const vistas = new Set(pistas.map((p) => p.palabra))
      for (const fb of [
        { palabra: ex[0] || 'PROCESO', pista: `Concepto clave tratado en ${temaTitulo}.` },
        { palabra: ex[1] || 'ORDEN', pista: 'Secuencia clara para completar bien el tema.' },
        { palabra: ex[2] || 'CONTROL', pista: 'Revisión final para asegurar buenos resultados.' },
        { palabra: ex[3] || 'CALIDAD', pista: 'Estándar buscado al aplicar correctamente la guía.' },
      ]) {
        if (!vistas.has(fb.palabra) && pistas.length < 4) { pistas.push(fb); vistas.add(fb.palabra) }
      }
    }
    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(resultadoIa?.titulo_sugerido || `Crucigrama: ${temaTitulo.slice(0, 55)}`).trim(),
      bloque: {
        id: idBloque, tipo: 'juego_crucigrama', subtitulo: `Crucigrama — ${temaTitulo.slice(0, 65)}`,
        contenido: `Resuelve las pistas sobre ${temaTitulo}.`, pistas_crucigrama: pistas,
      },
    }
  }

  let palabraAhorcado = limpiarPalabraJuego(resultadoIa?.palabra_ahorcado || '')
  if (palabraAhorcado.length < 5 || palabraAhorcado.length > 14) {
    palabraAhorcado = extraerPalabrasClaveDesdeTexto(`${info.promptSinComando} ${info.contextoMaterial}`, 5, 12)[0] || 'PROCESO'
  }
  const pistaAhorcado = String(resultadoIa?.pista_ahorcado || '').trim() || `Concepto clave del tema «${temaTitulo}» (${nombre_area} · Día ${dia_organigrama}).`
  return {
    tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
    titulo_sugerido: String(resultadoIa?.titulo_sugerido || `Ahorcado: ${temaTitulo.slice(0, 55)}`).trim(),
    bloque: {
      id: idBloque, tipo: 'juego_ahorcado', subtitulo: `Ahorcado — ${temaTitulo.slice(0, 65)}`,
      contenido: pistaAhorcado, palabra_ahorcado: palabraAhorcado, pista_ahorcado: pistaAhorcado,
      explicacion: String(resultadoIa?.explicacion || '').trim() || `«${palabraAhorcado}» es un término fundamental dentro de ${temaTitulo}.`,
    },
  }
}
