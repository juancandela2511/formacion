// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/servicio_ollama.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fachada unificada de servicios conversacionales y evaluativos de IA:
//   generación de preguntas interactivas para quices (`generarPreguntaConOllama`)
//   y respuestas directas de "Chat con Simon" (`conversarConTutorIaOllama`).
//
// ¿Con qué otros archivos se conecta?
//   - Re-exporta desde: `./ia/generador_quiz_ia.js` y `./ia/tutor_chat_directo.js`.
//   - Consumido por: `rutas_aprendiz.js` y `rutas/coordinador/`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIÓN Y RE-EXPORTACIÓN]:
import {
  generarLotePreguntasConIa,
  generarPreguntaConOllama,
} from './ia/generador_quiz_ia.js'
import { conversarConTutorIaOllama } from './ia/tutor_chat_directo.js'

export {
  conversarConTutorIaOllama,
  generarLotePreguntasConIa,
  generarPreguntaConOllama,
}
export default {
  generarLotePreguntasConIa,
  generarPreguntaConOllama,
  conversarConTutorIaOllama,
}
