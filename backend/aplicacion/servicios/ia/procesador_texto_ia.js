// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/procesador_texto_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Contiene el catálogo de las 7 plantillas clásicas de juego, detectores
//   visuales de temática y utilidades puras de limpieza lingüística, extracción
//   de pares Concepto->Definición y construcción del contexto estructurado
//   para los generadores de video cápsula y juegos educativos IA.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `./normalizador_preguntas_ia.js`, `./generador_video_ia.js`
//     y `./generador_juegos_ia.js`.
// ==============================================================================

// [BLOQUE 1 - CATÁLOGO DE JUEGOS Y STOPWORDS]:
export const CATALOGO_PLANTILLAS = {
  juego_mario: {
    nombre: 'Tipo Mario (Plataformas)',
    descripcion: 'Salta a los bloques de respuesta correcta en un nivel de plataformas.',
  },
  juego_pacman: {
    nombre: 'Pac-Man Operativo',
    descripcion: 'Recorre el laberinto evitando fantasmas y come la respuesta correcta.',
  },
  juego_culebrita: {
    nombre: 'Culebrita (Snake)',
    descripcion: 'Conduce la culebrita hacia el número de la opción correcta en el tablero.',
  },
  juego_tetris: {
    nombre: 'Tetris Operativo',
    descripcion: 'Encaja piezas y desbloquea bonos respondiendo retos del tema.',
  },
  juego_sopa_letras: {
    nombre: 'Sopa de Letras',
    descripcion: 'Encuentra los términos clave del procedimiento ocultos en la matriz.',
  },
  juego_crucigrama: {
    nombre: 'Crucigrama',
    descripcion: 'Completa palabras horizontales y verticales a partir de pistas operativas.',
  },
  juego_ahorcado: {
    nombre: 'Ahorcado',
    descripcion: 'Descubre el concepto clave letra por letra antes de agotar intentos.',
  },
}

export const TIPOS_ANIMACION_VALIDOS = [
  'intro_personaje',
  'pasos_flujo',
  'alerta_vs_bien',
  'resumen_meta',
]

const STOPWORDS_ES = new Set([
  'PARA', 'COMO', 'ESTA', 'ESTE', 'ESTOS', 'ESTAS', 'CON', 'POR', 'UNA', 'UNO',
  'UNOS', 'UNAS', 'LOS', 'LAS', 'DEL', 'SOBRE', 'DESDE', 'HASTA', 'CUANDO',
  'DONDE', 'TODOS', 'TODAS', 'CADA', 'CREA', 'CREAR', 'GENERA', 'GENERAR',
  'HAZME', 'VIDEO', 'VIDEOS', 'CAPSULA', 'JUEGO', 'EXPLICANDO', 'EXPLICAR',
  'EXPLICA', 'TEMA', 'TEMAS', 'PROCESO', 'DEBE', 'DEBEN', 'PUEDE', 'PUEDEN',
  'TIENE', 'TIENEN', 'HACER', 'SEGUIR', 'ANTES', 'LUEGO', 'ENTRE', 'SEGUN',
  'FORMA', 'CASOS', 'NIVEL', 'DATOS', 'QUIZ', 'MODULO', 'ACERCA', 'SIMPLE',
  'FACIL', 'ENTENDER', 'CUALQUIER', 'PERSONA', 'INFORMACION', 'CONTENIDO',
  'ANIMADO', 'CORTO', 'PASO', 'PASOS', 'QUE', 'CUAL', 'CUALES', 'SIEMPRE',
  'NUNCA', 'PERO', 'SINO', 'MUY', 'MAS', 'MENOS', 'SOLO', 'TAMBIEN', 'AQUI',
  'ESOS', 'ESAS', 'ESTO', 'ELLO', 'ELLOS', 'ELLAS', 'NUESTRO', 'NUESTRA',
])

// [BLOQUE 2 - UTILIDADES LINGÜÍSTICAS Y DETECTOR VISUAL]:
export function normalizarComparacion(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detectarVisualTema(texto = '') {
  const n = normalizarComparacion(texto)
  if (/(planeta|mundo|tierra|franja horaria|zona horaria|horario|colombia|espana|pais|internacional|viaje|utc|global)/.test(n)) {
    return {
      visual_tema: 'planeta_conexiones',
      etiqueta_a: /\bcolombia\b/.test(n) ? 'Colombia' : 'Origen',
      etiqueta_b: /\bespana\b/.test(n) ? 'España' : 'Destino',
    }
  }
  if (/(phishing|seguridad|fraude|contrasena|clave|alerta|riesgo|estafa|virus)/.test(n)) {
    return { visual_tema: 'seguridad_alerta', etiqueta_a: '', etiqueta_b: '' }
  }
  if (/(cliente|llamada|atencion|soporte|correo|chat|comunicacion|venta|usuario)/.test(n)) {
    return { visual_tema: 'atencion_comunicacion', etiqueta_a: '', etiqueta_b: '' }
  }
  if (/(excel|tabla|dato|datos|metrica|sistema|reporte|grafico|formula|numero)/.test(n)) {
    return { visual_tema: 'proceso_datos', etiqueta_a: '', etiqueta_b: '' }
  }
  return { visual_tema: 'general', etiqueta_a: '', etiqueta_b: '' }
}

export function limpiarPalabraJuego(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ]/g, '')
    .trim()
}

export function extraerPalabrasClaveDesdeTexto(texto = '', minimo = 4, maximo = 14) {
  const limpias = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= minimo && w.length <= maximo && !STOPWORDS_ES.has(w))
  return Array.from(new Set(limpias))
}

export function recortarEnPalabra(texto = '', maxLen = 60, agregarPuntos = false) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maxLen) return limpio
  const corte = limpio.slice(0, maxLen)
  const ultimoEspacio = corte.lastIndexOf(' ')
  const base = ultimoEspacio > Math.floor(maxLen * 0.55) ? corte.slice(0, ultimoEspacio) : corte
  const sinCola = base.replace(/[,;:\-–—\s]+$/, '').trim()
  return agregarPuntos ? `${sinCola}...` : sinCola
}

export function capitalizar(texto = '') {
  const s = String(texto || '').trim()
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''
}

export function limpiarPrefijoComando(prompt = '') {
  let limpio = String(prompt || '').trim()
  limpio = limpio
    .replace(
      /^(por favor,?\s*)?(quiero|necesito|deseo|podr[ií]as|puedes)?\s*(que\s+)?(me\s+)?(cr[eé]ame|creame|crees|crea|crear|gen[eé]rame|generame|generes|genera|generar|h[aá]zme|hazme|hagas|haz|expl[ií]came|explicame|expliques|explica|explicar)\s+(un|una|el|la)?\s*(video|videos|c[aá]psula|explicaci[oó]n|juego|actividad|sopa|crucigrama|ahorcado|tetris|mario|pacman|culebrita)?\s*(animado|corto|explicativo|educativo|interactivo|r[aá]pido|facil|f[aá]cil)?\s*((donde|en el que|en donde|que)\s+(me\s+)?(explique|expliques|hable|hables|muestre|muestres|ense[nñ]e|ense[nñ]es))?\s*(de forma r[aá]pida|de manera r[aá]pida|r[aá]pidamente|f[aá]cilmente|paso a paso)?\s*(explicando|sobre|acerca de|de|del|para)?\s*/i,
      '',
    )
    .replace(/^[:\-–—,\s]+/, '')
    .trim()
  limpio = limpio
    .replace(/^(donde|que)\s+(me\s+)?(explique|expliques|hable|muestre)\s+(de forma r[aá]pida|r[aá]pidamente|sobre|acerca de)?\s*/i, '')
    .replace(/^(sobre|acerca de)\s+/i, '')
    .replace(/,?\s*(que sea corto|que sea breve|f[aá]cil de entender|para cualquier persona|y muestre el planeta.*|explicando r[aá]pido.*)$/i, '')
    .replace(/[,;:\-–—\s]+$/, '')
    .trim()
  return limpio
}

export function dividirEnOracionesLimpias(texto = '') {
  const protegido = String(texto || '')
    .replace(/\r/g, '\n')
    .replace(/[•▪◦●]/g, '\n')
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\bp\.\s*ej\./gi, 'por ejemplo')
    .replace(/\bej\./gi, 'ejemplo')
    .replace(/\betc\./gi, 'etcétera')

  return protegido
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9(])|\n+/)
    .map((s) => s.replace(/^[\-\*\d\.\)\s:]+/, '').replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 16)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
}

// [BLOQUE 3 - EXTRACCIÓN DE PARES CONCEPTO->DEFINICIÓN Y CONTEXTO DE ENTRADA]:
export function extraerParesConceptoDefinicion(texto = '') {
  const pares = []
  const bloques = String(texto || '')
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.split(/\r?\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean))
    .filter((b) => b.length >= 2)

  for (const b of bloques) {
    const concepto = b[0]
    const definicion = b.slice(1).join(' ').trim()
    if (
      concepto.length >= 3 &&
      concepto.length <= 55 &&
      definicion.length >= 12 &&
      !/^(estados|pagina|página|nota:)/i.test(concepto)
    ) {
      pares.push({ concepto, definicion })
    }
  }

  if (pares.length < 3) {
    for (const l of String(texto || '').split(/\r?\n+/).map((x) => x.trim()).filter(Boolean)) {
      const m = l.match(/^([A-ZÁÉÍÓÚÑ0-9\s\-]{3,42}):\s+(.{12,})$/)
      if (m && !pares.some((p) => p.concepto.toLowerCase() === m[1].trim().toLowerCase())) {
        pares.push({ concepto: m[1].trim(), definicion: m[2].trim() })
      }
    }
  }
  return pares.slice(0, 12)
}

export function procesarInformacionEntrada({ prompt_usuario = '', materiales_area = [] }) {
  const promptLimpio = String(prompt_usuario || '').trim()
  const listaMateriales = Array.isArray(materiales_area) ? materiales_area : []
  const partesMaterial = listaMateriales.slice(0, 6).map((m) => {
    const cuerpo = String(m.contenido_texto || '').replace(/^\[[^\]]+\]:\s*/g, '').trim()
    const limite = listaMateriales.length === 1 ? 24000 : 8000
    return `DOCUMENTO: ${m.titulo_documento || 'Material'}\nTEMA: ${m.tema_especifico || ''}\nCONTENIDO:\n${cuerpo.slice(0, limite)}`
  })
  const promptSinComando = limpiarPrefijoComando(promptLimpio) || promptLimpio

  let temaPrincipal = ''
  if (listaMateriales.length === 1 && (!promptLimpio || /^explica\b/i.test(promptLimpio))) {
    temaPrincipal = String(
      listaMateriales[0].tema_especifico || listaMateriales[0].titulo_documento || promptSinComando,
    ).trim()
  } else {
    temaPrincipal = recortarEnPalabra(promptSinComando.split(/[\n.!?]/)[0]?.trim() || promptSinComando, 68, false)
  }
  temaPrincipal = capitalizar(temaPrincipal || 'Tema de Formación')

  const textoFuenteTotal = [
    promptSinComando,
    ...listaMateriales.map((m) => String(m.contenido_texto || '').replace(/^\[[^\]]+\]:\s*/g, '')),
  ].filter(Boolean).join('\n\n')

  const paresConceptoDefinicion = extraerParesConceptoDefinicion(textoFuenteTotal)
  const oracionesFuente = dividirEnOracionesLimpias(textoFuenteTotal)
  const palabrasClave = extraerPalabrasClaveDesdeTexto(`${temaPrincipal} ${textoFuenteTotal}`, 4, 14)
  const ideasCortas = oracionesFuente
    .map((o) => recortarEnPalabra(limpiarPrefijoComando(o) || o, 72, false))
    .filter((o, idx, arr) => o.length >= 14 && arr.indexOf(o) === idx && normalizarComparacion(o) !== normalizarComparacion(temaPrincipal))
    .slice(0, 24)

  return {
    promptLimpio,
    promptSinComando,
    temaPrincipal,
    contextoMaterial: partesMaterial.join('\n\n---\n\n'),
    tieneMaterial: listaMateriales.length > 0,
    paresConceptoDefinicion,
    oracionesFuente,
    ideasCortas,
    palabrasClave,
  }
}
