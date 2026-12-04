// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/servicio_juegos_video_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fachada de generación de contenido multimedia IA: videos animados cortos,
//   diapositivas/infografías, normalización de preguntas equilibradas y 7
//   plantillas clásicas de juegos educativos.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exporta desde: `./ia/generador_video_ia.js`, `./ia/generador_juegos_ia.js`
//     y `./ia/normalizador_preguntas_ia.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIÓN Y RE-EXPORTACIÓN]:
import { generarJuegoClasicoIa } from './ia/generador_juegos_ia.js'
import { generarVideoExplicativoIa } from './ia/generador_video_ia.js'
import { normalizarPreguntaCortaYEquilibrada } from './ia/normalizador_preguntas_ia.js'

export {
  generarJuegoClasicoIa,
  generarVideoExplicativoIa,
  normalizarPreguntaCortaYEquilibrada,
}

export default {
  generarVideoExplicativoIa,
  generarJuegoClasicoIa,
  normalizarPreguntaCortaYEquilibrada,
}
