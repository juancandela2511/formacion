// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/buscador_fuentes_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa la normalización lingüística en español (sin tildes, sin palabras
//   vacías) y el algoritmo de puntuación semántica por palabras clave y día del
//   plan para seleccionar exclusivamente documentos relevantes ante una consulta.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/ia/tutor_chat_directo.js`.
// ==============================================================================

// [BLOQUE 1 - STOPWORDS Y NORMALIZACIÓN DE TEXTO]:
export const STOPWORDS_CHAT_ES = new Set([
  'que', 'como', 'cual', 'cuales', 'cuando', 'donde', 'quien', 'quienes', 'porque',
  'para', 'por', 'con', 'sin', 'sobre', 'entre', 'hacia', 'desde', 'hasta', 'segun',
  'una', 'uno', 'unos', 'unas', 'los', 'las', 'del', 'al', 'este', 'esta', 'estos',
  'estas', 'eso', 'esa', 'esos', 'esas', 'aqui', 'alla', 'todo', 'toda', 'todos',
  'todas', 'cada', 'mas', 'menos', 'muy', 'solo', 'tambien', 'pero', 'sino', 'aunque',
  'dime', 'explica', 'explicame', 'cuentame', 'necesito', 'saber', 'quiero', 'puedes',
  'podrias', 'ayuda', 'ayudame', 'tengo', 'duda', 'pregunta', 'hola', 'buenas',
  'buenos', 'dias', 'tardes', 'noches', 'favor', 'gracias', 'hay', 'tiene', 'tienen',
  'debe', 'deben', 'hacer', 'hace', 'hacen', 'trata', 'tratan', 'significa', 'son',
  'estan', 'fue', 'ser', 'ver', 'info', 'informacion', 'tema', 'temas',
])

export function limpiarNombreHumano(nombreCrudo = 'compañero') {
  return String(nombreCrudo || 'compañero')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizarTextoBuscador(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// [BLOQUE 2 - RANKING DE MATERIALES POR COINCIDENCIA REAL CON LA CONSULTA]:
export function puntuarMaterialesPorConsulta(preguntaLimpia, materialesContexto = []) {
  const norm = normalizarTextoBuscador(preguntaLimpia)
  const palabrasClave = norm
    .split(' ')
    .filter((w) => w.length >= 3 && !STOPWORDS_CHAT_ES.has(w))

  const matchDia = norm.match(/dia\s*(\d{1,2})\b/)
  const diaPreguntado = matchDia ? Number(matchDia[1]) : 0

  const evaluados = materialesContexto.map((m) => {
    const tituloN = normalizarTextoBuscador(m.titulo_documento || '')
    const temaN = normalizarTextoBuscador(m.tema_especifico || '')
    const subtemaN = normalizarTextoBuscador(m.subtema || '')
    const tagsN = normalizarTextoBuscador(
      Array.isArray(m.palabras_clave) ? m.palabras_clave.join(' ') : m.palabras_clave || '',
    )
    const areaN = normalizarTextoBuscador(m.nombre_area || '')
    const cuerpoN = normalizarTextoBuscador(m.contenido_texto || '')

    let puntos = diaPreguntado > 0 && Number(m.dia_organigrama) === diaPreguntado ? 15 : 0
    let coincidenciasTexto = 0

    for (const pal of palabrasClave) {
      let hubo = false
      if (temaN.includes(pal) || subtemaN.includes(pal)) {
        puntos += 10
        hubo = true
      }
      if (tituloN.includes(pal) || tagsN.includes(pal)) {
        puntos += 8
        hubo = true
      }
      if (areaN.includes(pal)) {
        puntos += 6
        hubo = true
      }
      if (cuerpoN.includes(pal)) {
        puntos += 4
        hubo = true
      }
      if (hubo) coincidenciasTexto += 1
    }

    return { material: m, puntos, coincidenciasTexto }
  })

  evaluados.sort((a, b) => b.puntos - a.puntos)
  return { palabrasClave, diaPreguntado, evaluados }
}
