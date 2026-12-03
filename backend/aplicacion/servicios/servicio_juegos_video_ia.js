// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/servicio_juegos_video_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa las dos herramientas generativas del estudio "Crear Contenido"
//   optimizadas para un servidor de 8 GB de RAM:
//   1. Generador de Videos Animados Explicativos con IA:
//      - Procesa a fondo ÚNICAMENTE la información o tema suministrado por el
//        usuario (sin mezclar documentos ajenos).
//      - Genera un guion claro y fácil de entender para cualquier persona,
//        estructurado en escenas animadas (`intro_personaje`, `pasos_flujo`,
//        `alerta_vs_bien`, `resumen_meta`) que el reproductor Canvas 60 FPS
//        renderiza como video animado real (y exportable a .webm).
//      - Genera una pregunta de pausa al 50% CORTA, estrictamente del mismo tema
//        del video y con opciones equilibradas en cantidad de caracteres.
//   2. Generador de Juegos Educativos con IA (7 plantillas clásicas ligeras):
//      - `juego_mario`, `juego_pacman`, `juego_culebrita`, `juego_tetris`,
//        `juego_sopa_letras`, `juego_crucigrama`, `juego_ahorcado`.
// ==============================================================================

import { ajustes } from '../configuracion/ajustes.js'
import { generarJsonIaUnificado } from './proveedor_ia.js'

const CATALOGO_PLANTILLAS = {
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

const TIPOS_ANIMACION_VALIDOS = [
  'intro_personaje',
  'pasos_flujo',
  'alerta_vs_bien',
  'resumen_meta',
]

function detectarVisualTema(texto = '') {
  const n = normalizarComparacion(texto)
  if (
    /(planeta|mundo|tierra|franja horaria|zona horaria|horario|colombia|espana|pais|paises|internacional|viaje|vuelo|utc|global|continente)/.test(
      n,
    )
  ) {
    const tieneColombia = /\bcolombia\b/.test(n)
    const tieneEspana = /\bespana\b/.test(n)
    return {
      visual_tema: 'planeta_conexiones',
      etiqueta_a: tieneColombia ? 'Colombia' : 'Origen',
      etiqueta_b: tieneEspana ? 'España' : 'Destino',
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

function normalizarComparacion(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function limpiarPalabraJuego(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ]/g, '')
    .trim()
}

function extraerPalabrasClaveDesdeTexto(texto = '', minimo = 4, maximo = 14) {
  const limpias = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= minimo && w.length <= maximo && !STOPWORDS_ES.has(w))

  return Array.from(new Set(limpias))
}

function recortarEnPalabra(texto = '', maxLen = 60, agregarPuntos = false) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maxLen) return limpio
  const corte = limpio.slice(0, maxLen)
  const ultimoEspacio = corte.lastIndexOf(' ')
  const base = ultimoEspacio > Math.floor(maxLen * 0.55) ? corte.slice(0, ultimoEspacio) : corte
  const sinCola = base.replace(/[,;:\-–—\s]+$/, '').trim()
  return agregarPuntos ? `${sinCola}...` : sinCola
}

function capitalizar(texto = '') {
  const s = String(texto || '').trim()
  if (!s) return ''
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function limpiarPrefijoComando(prompt = '') {
  let limpio = String(prompt || '').trim()

  // Quita frases conversacionales iniciales: "creame un video donde explique de forma rapida...", "quiero que crees..."
  limpio = limpio
    .replace(
      /^(por favor,?\s*)?(quiero|necesito|deseo|podr[ií]as|puedes)?\s*(que\s+)?(me\s+)?(cr[eé]ame|creame|crees|crea|crear|gen[eé]rame|generame|generes|genera|generar|h[aá]zme|hazme|hagas|haz|expl[ií]came|explicame|expliques|explica|explicar)\s+(un|una|el|la)?\s*(video|videos|c[aá]psula|explicaci[oó]n|juego|actividad|sopa|crucigrama|ahorcado|tetris|mario|pacman|culebrita)?\s*(animado|corto|explicativo|educativo|interactivo|r[aá]pido|facil|f[aá]cil)?\s*((donde|en el que|en donde|que)\s+(me\s+)?(explique|expliques|hable|hables|muestre|muestres|ense[nñ]e|ense[nñ]es))?\s*(de forma r[aá]pida|de manera r[aá]pida|r[aá]pidamente|f[aá]cilmente|paso a paso)?\s*(explicando|sobre|acerca de|de|del|para)?\s*/i,
      '',
    )
    .replace(/^[:\-–—,\s]+/, '')
    .trim()

  // Segunda pasada por si quedó "donde explique..." o "sobre..."
  limpio = limpio
    .replace(
      /^(donde|que)\s+(me\s+)?(explique|expliques|hable|muestre)\s+(de forma r[aá]pida|r[aá]pidamente|sobre|acerca de)?\s*/i,
      '',
    )
    .replace(/^(sobre|acerca de)\s+/i, '')
    .trim()

  // Quita instrucciones de formato al final ("que sea corto y muestre...", "fácil de entender")
  limpio = limpio
    .replace(
      /,?\s*(que sea corto|que sea breve|f[aá]cil de entender|para cualquier persona|y muestre el planeta.*|explicando r[aá]pido.*)$/i,
      '',
    )
    .replace(/[,;:\-–—\s]+$/, '')
    .trim()

  return limpio
}

function dividirEnOracionesLimpias(texto = '') {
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
    .map((s) =>
      s
        .replace(/^[\-\*\d\.\)\s:]+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((s) => s.length >= 16)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
}

function extraerParesConceptoDefinicion(texto = '') {
  const pares = []
  const bloques = String(texto || '')
    .split(/\r?\n\s*\r?\n+/)
    .map((b) =>
      b
        .split(/\r?\n+/)
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    )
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

  // También soportar formato en una sola línea: "CONCEPTO: definición..."
  if (pares.length < 3) {
    const lineas = String(texto || '')
      .split(/\r?\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
    for (const l of lineas) {
      const m = l.match(/^([A-ZÁÉÍÓÚÑ0-9\s\-]{3,42}):\s+(.{12,})$/)
      if (m && !pares.some((p) => p.concepto.toLowerCase() === m[1].trim().toLowerCase())) {
        pares.push({ concepto: m[1].trim(), definicion: m[2].trim() })
      }
    }
  }
  return pares.slice(0, 12)
}

function procesarInformacionEntrada({ prompt_usuario = '', materiales_area = [] }) {
  const promptLimpio = String(prompt_usuario || '').trim()
  const listaMateriales = Array.isArray(materiales_area) ? materiales_area : []

  // Construimos el bloque de contexto completo preservando saltos de línea (hasta 24000 caracteres reales)
  const partesMaterial = listaMateriales.slice(0, 6).map((m) => {
    const cuerpo = String(m.contenido_texto || '')
      .replace(/^\[[^\]]+\]:\s*/g, '')
      .trim()
    const limite = listaMateriales.length === 1 ? 24000 : 8000
    return `DOCUMENTO: ${m.titulo_documento || 'Material'}\nTEMA: ${m.tema_especifico || ''}\nCONTENIDO:\n${cuerpo.slice(0, limite)}`
  })
  const contextoMaterial = partesMaterial.join('\n\n---\n\n')

  const promptSinComando = limpiarPrefijoComando(promptLimpio) || promptLimpio

  // Determinar tema principal claro y conciso
  let temaPrincipal = ''
  if (listaMateriales.length === 1 && (!promptLimpio || /^explica\b/i.test(promptLimpio))) {
    temaPrincipal = String(
      listaMateriales[0].tema_especifico || listaMateriales[0].titulo_documento || promptSinComando,
    ).trim()
  } else {
    const primeraLinea = promptSinComando.split(/[\n.!?]/)[0]?.trim() || promptSinComando
    temaPrincipal = recortarEnPalabra(primeraLinea, 68, false)
  }
  temaPrincipal = capitalizar(temaPrincipal || 'Tema de Formación')

  // Texto fuente real combinado (únicamente lo que dio el usuario o el material seleccionado)
  const textoFuenteTotal = [
    promptSinComando,
    ...listaMateriales.map((m) => String(m.contenido_texto || '').replace(/^\[[^\]]+\]:\s*/g, '')),
  ]
    .filter(Boolean)
    .join('\n\n')

  const paresConceptoDefinicion = extraerParesConceptoDefinicion(textoFuenteTotal)
  const oracionesFuente = dividirEnOracionesLimpias(textoFuenteTotal)
  const palabrasClave = extraerPalabrasClaveDesdeTexto(`${temaPrincipal} ${textoFuenteTotal}`, 4, 14)

  // Ideas cortas extraídas directamente del texto real del usuario (sin repetir la orden/comando completo)
  const ideasCortas = oracionesFuente
    .map((o) => {
      const sinCmd = limpiarPrefijoComando(o)
      return recortarEnPalabra(sinCmd || o, 72, false)
    })
    .filter((o, idx, arr) => o.length >= 14 && arr.indexOf(o) === idx && normalizarComparacion(o) !== normalizarComparacion(temaPrincipal))
    .slice(0, 24)

  return {
    promptLimpio,
    promptSinComando,
    temaPrincipal,
    contextoMaterial,
    tieneMaterial: listaMateriales.length > 0,
    paresConceptoDefinicion,
    oracionesFuente,
    ideasCortas,
    palabrasClave,
  }
}

function mezclarOpciones(opciones = [], indiceCorrecto = 0) {
  const pares = opciones.map((texto, idx) => ({
    texto,
    esCorrecta: idx === indiceCorrecto,
  }))
  for (let i = pares.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = pares[i]
    pares[i] = pares[j]
    pares[j] = tmp
  }
  return {
    opciones: pares.map((p) => p.texto),
    indice_correcto: Math.max(0, pares.findIndex((p) => p.esCorrecta)),
  }
}

/**
 * Garantiza que TODA pregunta sea:
 * - Corta y directa (máx ~92 caracteres, sin encabezados largos).
 * - Con opciones cortas y de longitud de caracteres equilibrada entre sí.
 * - Con la opción correcta en posición aleatoria (no siempre la A).
 */
export function normalizarPreguntaCortaYEquilibrada(preguntaObj, cantidadOpciones = 3) {
  if (!preguntaObj || !preguntaObj.pregunta || !Array.isArray(preguntaObj.opciones)) {
    return null
  }

  let preguntaLimpia = String(preguntaObj.pregunta)
    .replace(/^(verificaci[oó]n r[aá]pida|pausa de verificaci[oó]n|pregunta r[aá]pida|seg[uú]n lo visto en la primera mitad)[^:¿]*[:\-]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (preguntaLimpia.length > 96) {
    const tieneCierre = preguntaLimpia.endsWith('?')
    preguntaLimpia = recortarEnPalabra(preguntaLimpia.replace(/\?$/, ''), 92, false)
    if (tieneCierre || preguntaLimpia.startsWith('¿')) {
      preguntaLimpia = `${preguntaLimpia}?`
    }
  }
  if (preguntaLimpia.startsWith('¿') && !preguntaLimpia.endsWith('?')) {
    preguntaLimpia = `${preguntaLimpia}?`
  }

  const rawOpciones = preguntaObj.opciones
    .slice(0, cantidadOpciones)
    .map((o) =>
      String(o || '')
        .replace(/^[A-D1-4][\)\.\-:]\s*/i, '')
        .replace(/\s+/g, ' ')
        .replace(/\.+$/, '')
        .trim(),
    )
    .filter(Boolean)

  if (rawOpciones.length < cantidadOpciones) return null

  const indiceOriginal = Math.min(
    rawOpciones.length - 1,
    Math.max(0, Number(preguntaObj.indice_correcto || 0)),
  )

  // Paso 1: limitar todas las opciones a un máximo limpio (62 chars) para que sean cortas
  let opcionesEquilibradas = rawOpciones.map((op) => capitalizar(recortarEnPalabra(op, 62, false)))

  // Paso 2: equilibrar longitudes de caracteres (evitar que una opción sea mucho más larga que las demás)
  const longitudes = opcionesEquilibradas.map((o) => o.length)
  const minLen = Math.min(...longitudes)
  const maxPermitido = Math.max(36, Math.min(62, minLen + 18))

  opcionesEquilibradas = opcionesEquilibradas.map((op) => {
    if (op.length > maxPermitido) {
      return capitalizar(recortarEnPalabra(op, maxPermitido, false))
    }
    return op
  })

  // Paso 3: mezclar orden de opciones para no dejar siempre la correcta en A
  const mezclada = mezclarOpciones(opcionesEquilibradas, indiceOriginal)

  const explicacionLimpia = recortarEnPalabra(
    String(preguntaObj.explicacion || 'Correcto, esa es la idea principal vista en el video.').trim(),
    115,
    false,
  )

  return {
    pregunta: preguntaLimpia,
    opciones: mezclada.opciones,
    indice_correcto: mezclada.indice_correcto,
    explicacion: explicacionLimpia,
  }
}

function esCoherenteConTema(textoCandidato = '', palabrasClaveTema = [], textoEscenas = '') {
  const normCandidato = normalizarComparacion(textoCandidato)
  if (!normCandidato || normCandidato.length < 10) return false

  const tokensEscenas = extraerPalabrasClaveDesdeTexto(textoEscenas, 4, 16)
  const universo = Array.from(new Set([...palabrasClaveTema, ...tokensEscenas])).map((w) =>
    w.toLowerCase(),
  )
  if (universo.length === 0) return true

  let coincidencias = 0
  for (const token of universo) {
    const raiz = token.length >= 6 ? token.slice(0, token.length - 1) : token
    if (normCandidato.includes(raiz)) {
      coincidencias += 1
      if (coincidencias >= 1) return true
    }
  }
  return false
}

function construirPreguntaDesdeEscenas(temaPrincipal, escenas = []) {
  const escena1 = escenas[0]
  const escena2 = escenas[1]
  const temaCorto = recortarEnPalabra(temaPrincipal, 34, false)
  const puntoReal =
    escena2?.puntos_clave?.[0] ||
    escena1?.puntos_clave?.[0] ||
    `Seguir el orden explicado sobre ${recortarEnPalabra(temaCorto, 22, false)}`

  const opcionCorrecta = capitalizar(recortarEnPalabra(puntoReal, 50, false))

  // Creamos distractores cortos con longitud similar a la opción correcta
  const largoObjetivo = opcionCorrecta.length
  const distractoresBase =
    largoObjetivo <= 34
      ? ['Saltarse los pasos explicados', 'Actuar sin revisar la guía']
      : [
          'Omitir los pasos explicados y actuar al azar',
          'Ignorar la guía principal y cerrar sin revisar',
        ]

  return normalizarPreguntaCortaYEquilibrada(
    {
      pregunta: `Sobre «${temaCorto}», ¿qué paso es correcto?`,
      opciones: [opcionCorrecta, distractoresBase[0], distractoresBase[1]],
      indice_correcto: 0,
      explicacion: `Así es: en «${temaCorto}» lo clave es ${opcionCorrecta.toLowerCase()}.`,
    },
    3,
  )
}

async function consultarOllamaJson(prompt, timeoutMs = 40000) {
  const { datos } = await generarJsonIaUnificado({
    prompt,
    temperature: 0.2,
    timeoutMs,
  })
  return datos || {}
}

function limpiarOracionCompleta(oracion = '') {
  let s = limpiarPrefijoComando(oracion)
    .replace(/\ba\.\s*m\./gi, 'AM')
    .replace(/\bp\.\s*m\./gi, 'PM')
    .replace(/\s+/g, ' ')
    .replace(/^[,;:\-–—\s]+/, '')
    .trim()
  if (!s) return ''
  s = capitalizar(s)
  if (!/[.!?]$/.test(s)) s = `${s}.`
  return s
}

function resumirIdeaCompleta(oracion = '') {
  let s = limpiarOracionCompleta(oracion).replace(/\.$/, '')
  if (!s) return ''
  // Si ya es concisa (<= 92 chars), se deja íntegra sin mutilar ninguna palabra
  if (s.length <= 92) return s

  // Si tiene paréntesis largos aclaratorios, simplificar conservando la oración principal completa
  const sinParentesisLargos = s.replace(/\s*\([^)]{18,}\)/g, '').replace(/\s+/g, ' ').trim()
  if (sinParentesisLargos.length >= 18 && sinParentesisLargos.length <= 95) {
    return capitalizar(sinParentesisLargos)
  }

  // Si tiene dos cláusulas separadas por punto y coma o dos puntos, tomar la cláusula más informativa completa
  const partes = sinParentesisLargos.split(/\s*[;:]\s*/).map((p) => p.trim()).filter((p) => p.length >= 16)
  if (partes.length >= 2) {
    const conDatos = partes.find((p) => /\d/.test(p) && p.length <= 95) || partes[0]
    if (conDatos.length <= 95) return capitalizar(conDatos)
  }

  // Como último recurso, cortar en coma natural (cláusula completa) antes de 95 chars
  const comaIdx = sinParentesisLargos.lastIndexOf(',', 95)
  if (comaIdx >= 35) {
    return capitalizar(sinParentesisLargos.slice(0, comaIdx).trim())
  }
  return capitalizar(recortarEnPalabra(sinParentesisLargos, 92, false))
}

function calcularDuracionPorPalabras(texto = '') {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean).length
  // ~2.35 palabras por segundo + margen de lectura cómodo
  return Math.min(95, Math.max(14, Math.ceil(palabras / 2.35) + 3))
}

function analizarYResumirContenido({
  temaPrincipal,
  oracionesFuente = [],
  queHacerConInfo = '',
}) {
  const limpias = oracionesFuente
    .map((o) => limpiarOracionCompleta(o))
    .filter((o) => o.length >= 16 && normalizarComparacion(o) !== normalizarComparacion(temaPrincipal))

  // Seleccionar todas las oraciones clave (hasta 14) manteniendo su ORDEN LÓGICO ORIGINAL para no dejar información por fuera
  let seleccionadas = []
  if (limpias.length <= 14) {
    seleccionadas = [...limpias]
  } else {
    const conScore = limpias.map((texto, idxOriginal) => {
      let score = idxOriginal === 0 ? 3 : 0
      if (/\d/.test(texto)) score += 3
      if (/(utc|hora|diferencia|verano|invierno|adelant|atras|paso|importante|clave|cambio|estado|inicial|transitorio|final|incidencia|asignad|realizad|anulad|fallid)/i.test(texto)) score += 2
      if (texto.length >= 20 && texto.length <= 220) score += 1
      return { texto, idxOriginal, score }
    })
    seleccionadas = conScore
      .sort((a, b) => b.score - a.score)
      .slice(0, 14)
      .sort((a, b) => a.idxOriginal - b.idxOriginal)
      .map((x) => x.texto)
  }

  if (seleccionadas.length === 0) {
    seleccionadas = [
      `Hablemos de forma clara y directa sobre ${temaPrincipal}.`,
      queHacerConInfo
        ? limpiarOracionCompleta(queHacerConInfo)
        : `Revisa los datos principales de ${temaPrincipal} antes de aplicarlo en tu gestión.`,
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

  const guionContinuo = seleccionadas.join(' ')

  return {
    oracionesOrdenadas: seleccionadas,
    guionContinuo,
    puntosCompletos,
  }
}

export async function generarVideoExplicativoIa({
  prompt_usuario,
  titulo_personalizado = '',
  que_hacer_con_info = '',
  formato_salida = 'video',
  nombre_area = 'General',
  dia_organigrama = 0,
  materiales_area = [],
  modo_fuente = 'solo_prompt',
}) {
  const info = procesarInformacionEntrada({ prompt_usuario, materiales_area })
  const tituloFinalBase = String(titulo_personalizado || '').trim()
    ? capitalizar(recortarEnPalabra(String(titulo_personalizado).trim(), 78, false))
    : info.temaPrincipal
  const instruccionQueHacer = String(que_hacer_con_info || '').trim()
  const formato = ['video', 'diapositiva', 'foto'].includes(formato_salida)
    ? formato_salida
    : 'video'

  if (info.promptLimpio.length < 4 && !info.tieneMaterial && !tituloFinalBase) {
    throw new Error(
      'Escribe el tema o pega la información base del material (o selecciona un documento/link).',
    )
  }

  const bloqueFuenteExacta = info.tieneMaterial
    ? `INFORMACIÓN BASE SUMINISTRADA:\n${info.contextoMaterial}\n\n${info.promptLimpio ? `NOTA ADICIONAL:\n${info.promptLimpio}` : ''}`
    : `INFORMACIÓN SUMINISTRADA POR EL USUARIO:\n${info.promptLimpio}`

  const coloresEscenas = ['#1e1b4b', '#0f3d3e', '#1e3a8a', '#064e3b']
  const visualDetectado = detectarVisualTema(
    `${tituloFinalBase} ${info.promptLimpio} ${instruccionQueHacer}`,
  )

  const etiquetaFuente =
    modo_fuente === 'link_web'
      ? `Link web (${recortarEnPalabra(materiales_area[0]?.titulo_documento || 'Página consultada', 38, false)})`
      : modo_fuente === 'solo_prompt'
        ? 'Texto / Información propia'
        : info.tieneMaterial
          ? `Tarjeta subida (${recortarEnPalabra(materiales_area[0]?.titulo_documento || tituloFinalBase, 38, false)})`
          : 'Información del usuario'

  // ==========================================================================
  // MODO VIDEO CORTO CONTINUO (SIN CORTARLO POR PARTES NI CORTAR ORACIONES)
  // ==========================================================================
  if (formato === 'video') {
    const promptVideoContinuo = `
Eres un locutor y guionista educativo experto. Debes redactar el guion de UN SOLO VIDEO CORTO Y CONTINUO (sin dividirlo en partes ni escenas separadas) que sea muy claro, natural y fácil de entender para cualquier persona.

REGLAS ESTRICTAS:
1. COBERTURA COMPLETA DE PRINCIPIO A FIN: Redacta de 5 a 10 oraciones completas, fluidas y bien conectadas en español sencillo que cubran TODAS las secciones, estados, pasos o reglas importantes del documento. NUNCA dejes frases incompletas ni omitas bloques clave.
2. BÁSATE 100% EN LOS DATOS SUMINISTRADOS ABAJO: Conserva con exactitud las cifras, horas, estados, países o reglas que aparecen en el texto, explicados con claridad. No inventes temas ajenos.
3. ${instruccionQueHacer ? `ENFOQUE SOLICITADO POR EL FORMADOR: ${instruccionQueHacer}` : 'ENFOQUE: Explicar toda la información principal y los datos exactos de forma directa y amena.'}

Responde ÚNICAMENTE con JSON válido con este formato exacto:
{
  "titulo": "${tituloFinalBase}",
  "descripcion": "Resumen claro en 1 o 2 oraciones completas",
  "guion_continuo": "Explicación hablada completa, fluida y natural de 5 a 10 oraciones bien redactadas (aprox. 90 a 200 palabras) cubriendo todo el contenido.",
  "puntos_visuales": [
    "Idea clave completa 1 (oración breve y clara, sin cortar)",
    "Idea clave completa 2 (con el dato exacto)",
    "Idea clave completa 3 (siguiente bloque o estado)",
    "Idea clave completa 4 (siguiente bloque o regla)",
    "Idea clave completa 5 (conclusión o regla práctica)"
  ]
}

TÍTULO: ${tituloFinalBase}
${bloqueFuenteExacta}
`.trim()

    try {
      const json = await consultarOllamaJson(promptVideoContinuo, 35000)
      const guionIa = String(json.guion_continuo || '').replace(/\s+/g, ' ').trim()
      const puntosIa = Array.isArray(json.puntos_visuales)
        ? json.puntos_visuales
            .map((p) => resumirIdeaCompleta(String(p || '').trim()))
            .filter(Boolean)
            .slice(0, 6)
        : []

      if (
        guionIa.length >= 35 &&
        esCoherenteConTema(`${json.titulo || tituloFinalBase} ${guionIa}`, info.palabrasClave, `${tituloFinalBase} ${info.promptSinComando}`)
      ) {
        const duracion = calcularDuracionPorPalabras(guionIa)
        const escenaUnica = {
          tipo_animacion: 'intro_personaje',
          visual_tema: visualDetectado.visual_tema,
          etiqueta_a: visualDetectado.etiqueta_a,
          etiqueta_b: visualDetectado.etiqueta_b,
          titulo: titulo_personalizado
            ? tituloFinalBase
            : capitalizar(String(json.titulo || tituloFinalBase).trim()).slice(0, 78),
          narracion: limpiarOracionCompleta(guionIa),
          puntos_clave:
            puntosIa.length >= 2
              ? puntosIa
              : analizarYResumirContenido({
                  temaPrincipal: tituloFinalBase,
                  oracionesFuente: dividirEnOracionesLimpias(guionIa),
                }).puntosCompletos,
          ejemplo_simple: '',
          hacer: [],
          evitar: [],
          duracion_segundos: duracion,
          color_fondo: coloresEscenas[0],
        }

        return {
          titulo: escenaUnica.titulo,
          descripcion: String(json.descripcion || guionIa).trim(),
          origen_video: 'capsula_ia',
          formato_salida: 'video',
          url_video: '',
          escenas_video: [escenaUnica],
          pregunta_pausa_mitad: null,
          duracion_estimada_segundos: duracion,
          motor_generacion: `Video Corto Continuo IA (${ajustes.MODELO_OLLAMA})`,
          fuente_aplicada: etiquetaFuente,
        }
      }
    } catch {
      // Si Ollama está apagado, armamos el video continuo bien redactado con el analizador local
    }

    const sintesisLocal = analizarYResumirContenido({
      temaPrincipal: tituloFinalBase,
      oracionesFuente: info.oracionesFuente,
      queHacerConInfo: instruccionQueHacer,
    })
    const duracionLocal = calcularDuracionPorPalabras(sintesisLocal.guionContinuo)
    const escenaUnicaLocal = {
      tipo_animacion: 'intro_personaje',
      visual_tema: visualDetectado.visual_tema,
      etiqueta_a: visualDetectado.etiqueta_a,
      etiqueta_b: visualDetectado.etiqueta_b,
      titulo: tituloFinalBase,
      narracion: sintesisLocal.guionContinuo,
      puntos_clave:
        sintesisLocal.puntosCompletos.length > 0
          ? sintesisLocal.puntosCompletos
          : [resumirIdeaCompleta(sintesisLocal.guionContinuo)],
      ejemplo_simple: '',
      hacer: [],
      evitar: [],
      duracion_segundos: duracionLocal,
      color_fondo: coloresEscenas[0],
    }

    return {
      titulo: tituloFinalBase,
      descripcion: sintesisLocal.oracionesOrdenadas.slice(0, 2).join(' '),
      origen_video: 'capsula_ia',
      formato_salida: 'video',
      url_video: '',
      escenas_video: [escenaUnicaLocal],
      pregunta_pausa_mitad: null,
      duracion_estimada_segundos: duracionLocal,
      motor_generacion: 'Video Corto Continuo · Guion Completo',
      fuente_aplicada: etiquetaFuente,
    }
  }

  // ==========================================================================
  // MODO DIAPOSITIVAS O FOTO / INFOGRAFÍA (LÁMINAS ESTRUCTURADAS SIN CORTAR FRASES)
  // ==========================================================================
  const instruccionLaminas = `
Eres un diseñador instruccional experto. Sintetiza TODA la información suministrada en 4 a 8 láminas claras con frases COMPLETAS (nunca cortadas a la mitad), cubriendo todas las secciones o estados del documento.
${instruccionQueHacer ? `OBJETIVO: ${instruccionQueHacer}` : ''}

Responde ÚNICAMENTE con JSON válido:
{
  "titulo": "${tituloFinalBase}",
  "descripcion": "Resumen claro de 1 o 2 oraciones completas",
  "escenas_video": [
    {
      "tipo_animacion": "intro_personaje",
      "titulo": "Título claro de la lámina",
      "narracion": "Explicación breve en 1 o 2 oraciones completas.",
      "puntos_clave": ["Idea completa 1", "Idea completa 2", "Idea completa 3"]
    }
  ]
}

TÍTULO: ${tituloFinalBase}
${bloqueFuenteExacta}
`.trim()

  try {
    const json = await consultarOllamaJson(instruccionLaminas, 35000)
    const escenasRaw = Array.isArray(json.escenas_video) ? json.escenas_video : []
    if (escenasRaw.length >= 2) {
      const escenas = escenasRaw.slice(0, 8).map((e, idx) => ({
        tipo_animacion: TIPOS_ANIMACION_VALIDOS[idx % TIPOS_ANIMACION_VALIDOS.length],
        visual_tema: visualDetectado.visual_tema,
        etiqueta_a: visualDetectado.etiqueta_a,
        etiqueta_b: visualDetectado.etiqueta_b,
        titulo: capitalizar(String(e.titulo || `Lámina ${idx + 1}`).trim()).slice(0, 68),
        narracion: limpiarOracionCompleta(String(e.narracion || '')),
        puntos_clave: Array.isArray(e.puntos_clave)
          ? e.puntos_clave.map((p) => resumirIdeaCompleta(String(p || ''))).filter(Boolean).slice(0, 3)
          : [],
        ejemplo_simple: '',
        hacer: [],
        evitar: [],
        duracion_segundos: 10,
        color_fondo: coloresEscenas[idx % coloresEscenas.length],
      }))

      return {
        titulo: titulo_personalizado
          ? tituloFinalBase
          : capitalizar(String(json.titulo || tituloFinalBase).trim()).slice(0, 78),
        descripcion: String(json.descripcion || escenas[0]?.narracion || tituloFinalBase).trim(),
        origen_video: 'capsula_ia',
        formato_salida: formato,
        url_video: '',
        escenas_video: escenas,
        pregunta_pausa_mitad: null,
        duracion_estimada_segundos: escenas.length * 10,
        motor_generacion: `IA Ollama (${ajustes.MODELO_OLLAMA}) · Contenido Completo`,
        fuente_aplicada: etiquetaFuente,
      }
    }
  } catch {
    // Respaldo local de láminas sin cortar oraciones
  }

  const sintesisLaminas = analizarYResumirContenido({
    temaPrincipal: tituloFinalBase,
    oracionesFuente: info.oracionesFuente,
    queHacerConInfo: instruccionQueHacer,
  })
  const laminasLocal = sintesisLaminas.oracionesOrdenadas.map((oracion, idx) => ({
    tipo_animacion: 'intro_personaje',
    visual_tema: visualDetectado.visual_tema,
    etiqueta_a: visualDetectado.etiqueta_a,
    etiqueta_b: visualDetectado.etiqueta_b,
    titulo: idx === 0 ? tituloFinalBase : `Punto clave ${idx + 1}`,
    narracion: oracion,
    puntos_clave: [resumirIdeaCompleta(oracion)],
    ejemplo_simple: '',
    hacer: [],
    evitar: [],
    duracion_segundos: 10,
    color_fondo: coloresEscenas[idx % coloresEscenas.length],
  }))

  return {
    titulo: tituloFinalBase,
    descripcion: sintesisLaminas.oracionesOrdenadas.slice(0, 2).join(' '),
    origen_video: 'capsula_ia',
    formato_salida: formato,
    url_video: '',
    escenas_video: laminasLocal,
    pregunta_pausa_mitad: null,
    duracion_estimada_segundos: laminasLocal.length * 10,
    motor_generacion: 'Contenido Estructurado Completo',
    fuente_aplicada: etiquetaFuente,
  }
}

export async function generarJuegoClasicoIa({
  tipo_juego,
  prompt_usuario,
  nombre_area = 'General',
  dia_organigrama = 1,
  materiales_area = [],
}) {
  const plantilla = CATALOGO_PLANTILLAS[tipo_juego]
  if (!plantilla) {
    throw new Error('Selecciona una de las 7 plantillas válidas de juego educativo.')
  }

  const info = procesarInformacionEntrada({ prompt_usuario, materiales_area })
  if (info.promptLimpio.length < 4 && !info.tieneMaterial) {
    throw new Error('Describe la temática o selecciona un documento base para el juego.')
  }

  const temaTitulo = info.temaPrincipal
  const esJuegoPreguntas = ['juego_mario', 'juego_pacman', 'juego_culebrita', 'juego_tetris'].includes(
    tipo_juego,
  )

  let esquemaEsperado = ''
  if (esJuegoPreguntas) {
    const cantidadPreguntasObjetivo = Math.min(
      8,
      Math.max(4, info.paresConceptoDefinicion.length || Math.ceil(info.ideasCortas.length / 2)),
    )
    esquemaEsperado = `{
  "tema_sugerido": "Tema concreto",
  "titulo_sugerido": "Título corto del juego",
  "preguntas_juego": [
    {
      "pregunta": "¿Pregunta corta de máximo 85 caracteres?",
      "opciones": [
        "Opción correcta corta (25-58 chars)",
        "Distractor de largo similar (25-58 chars)",
        "Distractor de largo similar (25-58 chars)"
      ],
      "indice_correcto": 0,
      "explicacion": "Refuerzo breve en 1 frase"
    }
  ]
}
Genera exactamente ${cantidadPreguntasObjetivo} preguntas CORTAS que cubran TODA la información suministrada (todos los conceptos, estados, pasos o reglas), cada una con 3 opciones CORTAS y de longitud similar.`
  } else if (tipo_juego === 'juego_sopa_letras') {
    esquemaEsperado = `{
  "tema_sugerido": "Tema concreto",
  "titulo_sugerido": "Sopa de Letras: Tema",
  "palabras_sopa": ["PALABRA1", "PALABRA2", "PALABRA3", "PALABRA4", "PALABRA5", "PALABRA6", "PALABRA7", "PALABRA8"]
}
Genera hasta 8 palabras clave (una sola palabra en MAYÚSCULAS sin espacios, entre 4 y 9 letras) que representen TODA la información suministrada.`
  } else if (tipo_juego === 'juego_crucigrama') {
    esquemaEsperado = `{
  "tema_sugerido": "Tema concreto",
  "titulo_sugerido": "Crucigrama: Tema",
  "pistas_crucigrama": [
    { "palabra": "PALABRA", "pista": "Definición clara y breve para adivinar la palabra" }
  ]
}
Genera entre 5 y 8 palabras clave (una sola palabra en MAYÚSCULAS sin espacios, entre 4 y 9 letras) cubriendo toda la información con sus pistas claras.`
  } else {
    esquemaEsperado = `{
  "tema_sugerido": "Tema concreto",
  "titulo_sugerido": "Ahorcado: Tema",
  "palabra_ahorcado": "CONCEPTO",
  "pista_ahorcado": "Pista clara que orienta al aprendiz sin regalar la palabra",
  "explicacion": "Explicación corta de qué significa este concepto"
}
Usa una palabra o término clave (en MAYÚSCULAS sin tildes, entre 5 y 14 letras).`
  }

  const promptIa = `
Eres un diseñador de juegos educativos claros y fáciles de entender.
Genera contenido para la plantilla «${plantilla.nombre}» estrictamente sobre la información suministrada abajo (CERO invención ni mezcla de otros temas).
${info.tieneMaterial ? `INFORMACIÓN OFICIAL SELECCIONADA:\n${info.contextoMaterial}\n` : ''}
SOLICITUD DEL USUARIO: ${info.promptLimpio}

Responde ÚNICAMENTE con JSON válido siguiendo este formato:
${esquemaEsperado}
`.trim()

  let resultadoIa = null
  try {
    resultadoIa = await consultarOllamaJson(promptIa, 35000)
  } catch {
    resultadoIa = null
  }

  const idBloque = `juego_${tipo_juego}_${Date.now()}`

  if (esJuegoPreguntas) {
    let preguntas = Array.isArray(resultadoIa?.preguntas_juego)
      ? resultadoIa.preguntas_juego
          .map((p) => normalizarPreguntaCortaYEquilibrada(p, 3))
          .filter(
            (p) =>
              p &&
              esCoherenteConTema(
                `${p.pregunta} ${p.opciones[p.indice_correcto] || ''}`,
                info.palabrasClave,
                info.promptSinComando,
              ),
          )
          .slice(0, 8)
      : []

    if (preguntas.length === 0 && info.paresConceptoDefinicion.length >= 2) {
      // Construir preguntas cubriendo TODOS los conceptos y definiciones reales del documento subido (hasta 8 por nivel)
      const pares = info.paresConceptoDefinicion.slice(0, 8)
      preguntas = pares
        .map((par, idx) => {
          const otros = pares.filter((_, j) => j !== idx)
          const distractor1 =
            otros[0]?.definicion || 'Aplica únicamente cuando el cliente anula manualmente el envío'
          const distractor2 =
            otros[1]?.definicion || 'Indica que el proceso aún no se ha registrado en el sistema'
          return normalizarPreguntaCortaYEquilibrada(
            {
              pregunta: `¿Qué significa «${recortarEnPalabra(par.concepto, 34, false)}»?`,
              opciones: [
                capitalizar(recortarEnPalabra(par.definicion, 58, false)),
                capitalizar(recortarEnPalabra(distractor1, 58, false)),
                capitalizar(recortarEnPalabra(distractor2, 58, false)),
              ],
              indice_correcto: 0,
              explicacion: `${par.concepto}: ${par.definicion}`,
            },
            3,
          )
        })
        .filter(Boolean)
    }

    if (preguntas.length === 0) {
      const idea1 = info.ideasCortas[0] || `Aplicar la base de ${recortarEnPalabra(temaTitulo, 26, false)}`
      const idea2 = info.ideasCortas[1] || `Seguir el orden correcto de pasos`
      const idea3 = info.ideasCortas[2] || `Confirmar el resultado al terminar`
      const temaCorto = recortarEnPalabra(temaTitulo, 30, false)

      preguntas = [
        normalizarPreguntaCortaYEquilibrada(
          {
            pregunta: `En «${temaCorto}», ¿cuál es la acción correcta?`,
            opciones: [
              capitalizar(recortarEnPalabra(idea1, 48, false)),
              'Saltarse la guía y actuar sin revisar nada',
              'Dejar el proceso incompleto y sin validar',
            ],
            indice_correcto: 0,
            explicacion: `Correcto: en «${temaCorto}» aplica siempre esa regla clave.`,
          },
          3,
        ),
        normalizarPreguntaCortaYEquilibrada(
          {
            pregunta: `¿Qué asegura buenos resultados en «${temaCorto}»?`,
            opciones: [
              capitalizar(recortarEnPalabra(idea2, 48, false)),
              'Omitir la revisión para terminar más rápido',
              'Improvisar pasos que no están en la guía',
            ],
            indice_correcto: 0,
            explicacion: 'Seguir el orden explicado evita errores comunes.',
          },
          3,
        ),
        normalizarPreguntaCortaYEquilibrada(
          {
            pregunta: `Al cerrar una tarea de «${temaCorto}», ¿qué haces?`,
            opciones: [
              capitalizar(recortarEnPalabra(idea3, 48, false)),
              'Cerrar sin confirmar si quedó bien resuelto',
              'Ignorar cualquier detalle pendiente al final',
            ],
            indice_correcto: 0,
            explicacion: 'Confirmar al cierre garantiza claridad y calidad.',
          },
          3,
        ),
      ].filter(Boolean)
    }

    const primera = preguntas[0]
    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(
        resultadoIa?.titulo_sugerido || `${plantilla.nombre}: ${temaTitulo.slice(0, 55)}`,
      ).trim(),
      bloque: {
        id: idBloque,
        tipo: tipo_juego,
        subtitulo: `${plantilla.nombre} — ${temaTitulo.slice(0, 65)}`,
        contenido: primera.pregunta,
        opciones: primera.opciones,
        indice_correcto: primera.indice_correcto,
        explicacion: primera.explicacion,
        preguntas_juego: preguntas,
      },
    }
  }

  if (tipo_juego === 'juego_sopa_letras') {
    let palabras = Array.isArray(resultadoIa?.palabras_sopa)
      ? Array.from(
          new Set(
            resultadoIa.palabras_sopa
              .map((w) => limpiarPalabraJuego(w))
              .filter((w) => w.length >= 4 && w.length <= 9),
          ),
        ).slice(0, 6)
      : []

    if (palabras.length < 4) {
      const extraidas = extraerPalabrasClaveDesdeTexto(
        `${info.promptSinComando} ${info.contextoMaterial}`,
        4,
        9,
      )
      const baseOperativa = ['PROCESO', 'CALIDAD', 'CONTROL', 'PASOS', 'GUIA', 'EXITO']
      palabras = Array.from(new Set([...palabras, ...extraidas, ...baseOperativa])).slice(0, 6)
    }

    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(
        resultadoIa?.titulo_sugerido || `Sopa de Letras: ${temaTitulo.slice(0, 55)}`,
      ).trim(),
      bloque: {
        id: idBloque,
        tipo: 'juego_sopa_letras',
        subtitulo: `Sopa de Letras — ${temaTitulo.slice(0, 65)}`,
        contenido: `Encuentra las ${palabras.length} palabras clave relacionadas con ${temaTitulo}.`,
        palabras_sopa: palabras,
      },
    }
  }

  if (tipo_juego === 'juego_crucigrama') {
    let pistas = Array.isArray(resultadoIa?.pistas_crucigrama)
      ? resultadoIa.pistas_crucigrama
          .map((item) => ({
            palabra: limpiarPalabraJuego(item?.palabra || ''),
            pista: String(item?.pista || '').trim(),
          }))
          .filter((item) => item.palabra.length >= 4 && item.palabra.length <= 9 && item.pista.length >= 5)
          .slice(0, 8)
      : []

    if (pistas.length < 3) {
      const extraidas = extraerPalabrasClaveDesdeTexto(
        `${info.promptSinComando} ${info.contextoMaterial}`,
        4,
        9,
      )
      const fallbackPistas = [
        { palabra: extraidas[0] || 'PROCESO', pista: `Concepto clave tratado en ${temaTitulo}.` },
        { palabra: extraidas[1] || 'ORDEN', pista: 'Secuencia clara para completar bien el tema.' },
        { palabra: extraidas[2] || 'CONTROL', pista: 'Revisión final para asegurar buenos resultados.' },
        { palabra: extraidas[3] || 'CALIDAD', pista: 'Estándar buscado al aplicar correctamente la guía.' },
      ]
      const vistas = new Set(pistas.map((p) => p.palabra))
      for (const fb of fallbackPistas) {
        if (!vistas.has(fb.palabra) && pistas.length < 4) {
          pistas.push(fb)
          vistas.add(fb.palabra)
        }
      }
    }

    return {
      tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
      titulo_sugerido: String(
        resultadoIa?.titulo_sugerido || `Crucigrama: ${temaTitulo.slice(0, 55)}`,
      ).trim(),
      bloque: {
        id: idBloque,
        tipo: 'juego_crucigrama',
        subtitulo: `Crucigrama — ${temaTitulo.slice(0, 65)}`,
        contenido: `Resuelve las pistas sobre ${temaTitulo}.`,
        pistas_crucigrama: pistas,
      },
    }
  }

  // juego_ahorcado
  let palabraAhorcado = limpiarPalabraJuego(resultadoIa?.palabra_ahorcado || '')
  if (palabraAhorcado.length < 5 || palabraAhorcado.length > 14) {
    const extraidas = extraerPalabrasClaveDesdeTexto(
      `${info.promptSinComando} ${info.contextoMaterial}`,
      5,
      12,
    )
    palabraAhorcado = extraidas[0] || 'PROCESO'
  }
  const pistaAhorcado =
    String(resultadoIa?.pista_ahorcado || '').trim() ||
    `Concepto clave del tema «${temaTitulo}» (${nombre_area} · Día ${dia_organigrama}).`
  const explicacionAhorcado =
    String(resultadoIa?.explicacion || '').trim() ||
    `«${palabraAhorcado}» es un término fundamental dentro de ${temaTitulo}.`

  return {
    tema_sugerido: String(resultadoIa?.tema_sugerido || temaTitulo).trim(),
    titulo_sugerido: String(
      resultadoIa?.titulo_sugerido || `Ahorcado: ${temaTitulo.slice(0, 55)}`,
    ).trim(),
    bloque: {
      id: idBloque,
      tipo: 'juego_ahorcado',
      subtitulo: `Ahorcado — ${temaTitulo.slice(0, 65)}`,
      contenido: pistaAhorcado,
      palabra_ahorcado: palabraAhorcado,
      pista_ahorcado: pistaAhorcado,
      explicacion: explicacionAhorcado,
    },
  }
}

export default {
  generarVideoExplicativoIa,
  generarJuegoClasicoIa,
  normalizarPreguntaCortaYEquilibrada,
}
