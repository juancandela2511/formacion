// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/servicio_ollama.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Se comunica desde Node.js con el servidor local de Ollama (`/api/generate`)
//   para generar preguntas interactivas basadas en la información subida por el
//   Formador (`correo_corporativo`, `arrastrar_soltar` y `seleccion_multiple`),
//   incluyendo un generador local de respaldo desde el mismo material.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `backend/aplicacion/configuracion/ajustes.js`.
//   - Importa `validarPreguntaOllamaJSON` desde: `backend/aplicacion/esquemas/quiz.js`.
//   - Es utilizado por: `backend/aplicacion/rutas/rutas_aprendiz.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ajustes } ...`) importa la configuración de Ollama.
import { ajustes } from '../configuracion/ajustes.js'
import { validarPreguntaOllamaJSON } from '../esquemas/quiz.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos el prompt de sistema que exige JSON estructurado y estricta fidelidad al material sin alucinaciones.
const INSTRUCCION_SISTEMA_OLLAMA = `
Eres un evaluador técnico y corporativo de alta precisión. Tu tarea es generar UNA pregunta práctica e interactiva con 4 opciones basada ÚNICA Y EXCLUSIVAMENTE en el «MATERIAL DE ESTUDIO» subido por el Formador.

REGLAS ESTRICTAS DE FIDELIDAD AL MATERIAL (CERO ALUCINACIÓN - CERO INVENCIÓN):
1. BÁSATE 100% EN EL TEXTO DEL MATERIAL: Toda pregunta, concepto, opción y refuerzo debe provenir directamente de lo que dice el material adjunto.
2. TIENES ESTRICTAMENTE PROHIBIDO INVENTAR O MEZCLAR TECNOLOGÍAS/TEMAS AJENOS:
   - Si el material trata sobre Excel, NO menciones Python, SQL, Java ni herramientas que no estén explícitamente en el texto.
   - Si el material trata sobre logística de Ontime (Alina, Padua, Incidencias, Recogidas), NO introduzcas conceptos teóricos externos que no aparezcan en la información subida.
   - Si un dato o procedimiento no está en el material, NO lo asumas ni lo inventes.
3. PREGUNTAS CORTAS Y OPCIONES EQUILIBRADAS EN CARACTERES:
   - La pregunta ("enunciado_pregunta") debe ser CORTA, clara y directa (máximo 90 caracteres, fácil de leer).
   - Las 4 opciones deben ser CORTAS (entre 25 y 60 caracteres cada una) y tener APROXIMADAMENTE LA MISMA CANTIDAD DE CARACTERES entre sí (diferencia máxima de 12 caracteres entre la más corta y la más larga).
   - La opción correcta debe derivarse fielmente del texto suministrado.
   - Las 3 opciones incorrectas (distractores) deben ser errores del MISMO tema del material, NUNCA temas ajenos.
4. EXPLICACIÓN DE REFUERZO: Breve (1 frase clara) indicando exactamente qué punto del material repasar.

Responde ÚNICAMENTE con un objeto JSON válido con estas claves exactas:
{
  "enunciado_pregunta": "¿Pregunta corta y clara sobre el material?",
  "opciones": ["Opción A corta", "Opción B mismo largo", "Opción C mismo largo", "Opción D mismo largo"],
  "indice_correcto": 0,
  "habilidad_evaluada": "Tema específico evaluado del material",
  "explicacion_refuerzo": "Refuerzo breve y concreto según el material.",
  "tipo_interaccion": "correo_corporativo | arrastrar_soltar | seleccion_multiple"
}
`.trim()

// [BLOQUE 3 - LÓGICA Y FUNCIONES (GENERACIÓN CON OLLAMA Y CONTEXTO INTERACTIVO)]:
// Aquí construimos el contexto de correo o arrastre y consultamos a Ollama con respaldo local.
function elegirModalidadInteractiva(numeroOrden) {
  const modalidades = ['correo_corporativo', 'arrastrar_soltar', 'seleccion_multiple']
  return modalidades[(Number(numeroOrden || 1) - 1) % modalidades.length]
}

function construirContextoInteractivo({ modalidad, nombre_area, tema_especifico, habilidad, oracionClave, dia_organigrama }) {
  if (modalidad === 'correo_corporativo') {
    return {
      remitente_correo: `operaciones.${nombre_area.toLowerCase().replace(/[^a-z0-9]/g, '')}@ontime.es`,
      destinatario_correo: 'practicante.turno@ontime.es',
      asunto_correo: `[Día ${dia_organigrama} · ${tema_especifico}] Solicitud urgente sobre ${habilidad}`,
      cuerpo_correo: `Hola equipo de ${nombre_area},\n\nTenemos un caso crítico en curso sobre "${tema_especifico}". Indica qué lineamiento exacto aplicar de inmediato para cumplir el SLA.`,
      firma_sugerida: `Protocolo Oficial ${nombre_area} — Día ${dia_organigrama}`,
    }
  }
  if (modalidad === 'arrastrar_soltar') {
    return {
      instruccion_arrastre: `Arrastra la tarjeta con el procedimiento correcto hacia el contenedor de «${tema_especifico}»:`,
      zona_destino_titulo: `Flujo Operativo: ${nombre_area} (Día ${dia_organigrama})`,
      pista_operativa: `Estándar: ${oracionClave.slice(0, 90)}...`,
    }
  }
  return { escenario_operativo: `Simulación Día ${dia_organigrama} — ${nombre_area}` }
}

function recortarTextoEnPalabra(texto = '', maxLen = 60) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maxLen) return limpio
  const corte = limpio.slice(0, maxLen)
  const ultimoEspacio = corte.lastIndexOf(' ')
  return (ultimoEspacio > Math.floor(maxLen * 0.55) ? corte.slice(0, ultimoEspacio) : corte)
    .replace(/[,;:\-–—\s]+$/, '')
    .trim()
}

function equilibrarPreguntaQuiz(pregunta) {
  const enunciado = recortarTextoEnPalabra(pregunta.enunciado_pregunta, 105)
  const opcionesLimpias = (pregunta.opciones || []).map((o) =>
    recortarTextoEnPalabra(String(o || '').replace(/^[A-D1-4][\)\.\-:]\s*/i, '').replace(/\.+$/, ''), 68),
  )
  const longitudes = opcionesLimpias.map((o) => o.length)
  const minLen = Math.min(...longitudes)
  const maxPermitido = Math.max(38, Math.min(68, minLen + 18))
  const opcionesBalanceadas = opcionesLimpias.map((o) =>
    o.length > maxPermitido ? recortarTextoEnPalabra(o, maxPermitido) : o,
  )

  const pares = opcionesBalanceadas.map((texto, idx) => ({
    texto,
    esCorrecta: idx === Number(pregunta.indice_correcto),
  }))
  for (let i = pares.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = pares[i]
    pares[i] = pares[j]
    pares[j] = tmp
  }

  return {
    ...pregunta,
    enunciado_pregunta: enunciado,
    opciones: pares.map((p) => p.texto),
    indice_correcto: Math.max(0, pares.findIndex((p) => p.esCorrecta)),
  }
}

function construirPreguntaRespaldo({ nombre_area, habilidades_clave, tema_especifico, contenido_texto, dia_organigrama = 1, numero_orden = 1 }) {
  const oraciones = String(contenido_texto || '').replace(/\n/g, ' ').split('.').map((o) => o.trim()).filter((o) => o.length > 20)
  const oracionClave = oraciones.length > 0 ? oraciones[(numero_orden - 1) % oraciones.length] : String(contenido_texto).slice(0, 140).trim()
  const listaHab = String(habilidades_clave || '').split(',').map((h) => h.trim()).filter(Boolean)
  const habilidad = listaHab.length > 0 ? listaHab[(numero_orden - 1) % listaHab.length] : tema_especifico
  const modalidad = elegirModalidadInteractiva(numero_orden)

  const claveCorta = recortarTextoEnPalabra(oracionClave, 52)
  const habCorta = recortarTextoEnPalabra(habilidad, 24)
  const temaCorto = recortarTextoEnPalabra(tema_especifico, 28)

  const opcionCorrecta = claveCorta
  const opcionesBase = [
    opcionCorrecta,
    recortarTextoEnPalabra(`Omitir el paso de ${habCorta} y cerrar sin validar`, 54),
    recortarTextoEnPalabra(`Pasar el caso sin revisar ${temaCorto}`, 54),
    recortarTextoEnPalabra(`Responder al azar sin seguir la guía actual`, 54),
  ]

  const enunciado = modalidad === 'correo_corporativo'
    ? `Correo sobre «${temaCorto}»: ¿qué acción debes responder?`
    : modalidad === 'arrastrar_soltar'
      ? `En «${temaCorto}», arrastra la acción correcta:`
      : `Sobre «${temaCorto}», ¿qué acción es correcta?`

  return equilibrarPreguntaQuiz({
    enunciado_pregunta: enunciado,
    opciones: opcionesBase,
    indice_correcto: 0,
    habilidad_evaluada: habilidad,
    tipo_interaccion: modalidad,
    contexto_interactivo: construirContextoInteractivo({ modalidad, nombre_area, tema_especifico, habilidad, oracionClave, dia_organigrama }),
    explicacion_refuerzo: `Refuerzo (${nombre_area} · Día ${dia_organigrama}): en «${temaCorto}» aplica: ${claveCorta}.`,
  })
}

export async function generarPreguntaConOllama(datos) {
  const modalidad = elegirModalidadInteractiva(datos.numero_orden || 1)
  const prompt = `${INSTRUCCION_SISTEMA_OLLAMA}\nDÍA: ${datos.dia_organigrama || 1}\nMODALIDAD: ${modalidad}\nÁREA: ${datos.nombre_area}\nTEMA: ${datos.tema_especifico}\nMATERIAL:\n${datos.contenido_texto}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000)

  try {
    const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({ model: ajustes.MODELO_OLLAMA, prompt, stream: false, format: 'json', options: { temperature: 0.35 } }),
    })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const json = await resp.json()
    const validada = equilibrarPreguntaQuiz(validarPreguntaOllamaJSON(JSON.parse(json.response || '{}')))
    return {
      ...validada,
      tipo_interaccion: modalidad,
      contexto_interactivo: construirContextoInteractivo({
        modalidad,
        nombre_area: datos.nombre_area,
        tema_especifico: datos.tema_especifico,
        habilidad: validada.habilidad_evaluada,
        oracionClave: String(datos.contenido_texto || '').slice(0, 130),
        dia_organigrama: datos.dia_organigrama || 1,
      }),
    }
  } catch {
    return construirPreguntaRespaldo(datos)
  } finally {
    clearTimeout(timer)
  }
}

function limpiarNombreHumano(nombreCrudo = 'compañero') {
  return String(nombreCrudo || 'compañero')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOPWORDS_CHAT_ES = new Set([
  'que', 'como', 'cual', 'cuales', 'cuando', 'donde', 'quien', 'quienes', 'porque',
  'para', 'por', 'con', 'sin', 'sobre', 'entre', 'hacia', 'desde', 'hasta', 'segun',
  'una', 'uno', 'unos', 'unas', 'los', 'las', 'del', 'al', 'este', 'esta', 'estos',
  'estas', 'eso', 'esa', 'esos', 'esas', 'aqui', 'alla', 'todo', 'toda', 'todos',
  'todas', 'cada', 'mas', 'menos', 'muy', 'solo', 'tambien', 'pero', 'sino', 'aunque',
  'dime', 'explica', 'explicame', 'cuentame', 'necesito', 'saber', 'quiero', 'puedes',
  'podrias', 'ayuda', 'ayudame', 'tengo', 'duda', 'pregunta', 'hola', 'buenas',
  'buenos', 'dias', 'tardes', 'noches', 'favor', 'gracias', 'hay', 'tiene', 'tienen',
  'debe', 'deben', 'hacer', 'hace', 'hacen', 'trata', 'tratan', 'significa', 'son',
  'esta', 'estan', 'fue', 'ser', 'ver', 'info', 'informacion', 'tema', 'temas',
])

function normalizarTextoBuscador(texto = '') {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function puntuarMaterialesPorConsulta(preguntaLimpia, materialesContexto = []) {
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

    let puntos = 0
    let coincidenciasTexto = 0

    if (diaPreguntado > 0 && Number(m.dia_organigrama) === diaPreguntado) {
      puntos += 15
    }

    for (const pal of palabrasClave) {
      let huboEnEstaPalabra = false
      if (temaN.includes(pal) || subtemaN.includes(pal)) {
        puntos += 10
        huboEnEstaPalabra = true
      }
      if (tituloN.includes(pal) || tagsN.includes(pal)) {
        puntos += 8
        huboEnEstaPalabra = true
      }
      if (areaN.includes(pal)) {
        puntos += 6
        huboEnEstaPalabra = true
      }
      if (cuerpoN.includes(pal)) {
        puntos += 4
        huboEnEstaPalabra = true
      }
      if (huboEnEstaPalabra) coincidenciasTexto += 1
    }

    return { material: m, puntos, coincidenciasTexto }
  })

  evaluados.sort((a, b) => b.puntos - a.puntos)
  return { palabrasClave, diaPreguntado, evaluados }
}

export async function conversarConTutorIaOllama({
  mensaje_usuario,
  rol_usuario = 'aprendiz',
  nombre_usuario = 'Usuario',
  area_filtro = '',
  dia_filtro = 0,
  materiales_activos = [],
  historial_mensajes = [],
}) {
  const preguntaLimpia = String(mensaje_usuario || '').trim()
  if (!preguntaLimpia) {
    throw new Error('Escribe una pregunta o consulta para la IA.')
  }

  const nombreHumano = limpiarNombreHumano(nombre_usuario)
  const primerNombre = nombreHumano.split(' ')[0] || nombreHumano

  // Filtrar materiales activos si el usuario seleccionó un área o día específico
  let materialesContexto = Array.isArray(materiales_activos)
    ? materiales_activos
    : []
  if (area_filtro) {
    materialesContexto = materialesContexto.filter(
      (m) =>
        String(m.nombre_area || '').toLowerCase() === String(area_filtro).toLowerCase() ||
        Boolean(m.es_transversal),
    )
  }
  if (Number(dia_filtro) > 0) {
    materialesContexto = materialesContexto.filter(
      (m) => Number(m.dia_organigrama || 1) === Number(dia_filtro),
    )
  }

  // Saludo puro sin pregunta concreta -> respuesta breve al grano
  const normSaludo = normalizarTextoBuscador(preguntaLimpia)
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)$/.test(normSaludo)) {
    return {
      respuesta: `Hola ${primerNombre}. Indica el procedimiento, área o tema exacto que deseas consultar del material subido.`,
      motor_ia: 'Tutor IA Preciso',
      total_documentos_consultados: materialesContexto.length,
      fuentes: [],
    }
  }

  // REGLA ESTRICTA CERO INVENCIÓN #1: Si no hay documentos cargados en el filtro
  if (materialesContexto.length === 0) {
    return {
      respuesta:
        `No hay material subido para este filtro${area_filtro ? ` (Área: ${area_filtro})` : ''}${Number(dia_filtro) > 0 ? ` (Día ${dia_filtro})` : ''}. No puedo inventar información sin documentos cargados.`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  // REGLA ESTRICTA CERO INVENCIÓN #2: Verificar coincidencia real con lo que pregunta el usuario
  const { palabrasClave, diaPreguntado, evaluados } = puntuarMaterialesPorConsulta(
    preguntaLimpia,
    materialesContexto,
  )

  const relevantes = evaluados.filter((x) => x.puntos > 0).slice(0, 4)
  if (relevantes.length === 0 && (palabrasClave.length > 0 || diaPreguntado > 0)) {
    const temasDisponibles = Array.from(
      new Set(materialesContexto.map((m) => `Día ${m.dia_organigrama}: ${m.tema_especifico}`)),
    )
      .slice(0, 6)
      .join(' · ')
    return {
      respuesta: `No encontré información subida en el sistema sobre «${preguntaLimpia}». No voy a inventar datos que no estén documentados.\n\nTemas actualmente cargados en este filtro: ${temasDisponibles || 'Sin temas coincidentes'}.`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: materialesContexto.length,
      fuentes: [],
    }
  }

  const seleccionFinal = (relevantes.length > 0 ? relevantes : evaluados.slice(0, 3)).map(
    (x) => x.material,
  )

  const fuentesUsadas = seleccionFinal.map((m) => ({
    id: m.id,
    nombre_area: m.nombre_area,
    dia_organigrama: m.dia_organigrama,
    titulo_documento: m.titulo_documento,
    tema_especifico: m.tema_especifico,
    tipo_recurso: m.tipo_recurso || 'texto',
  }))

  const bloqueConocimiento = seleccionFinal
    .map(
      (m) =>
        `FUENTE: ${m.titulo_documento} (Área: ${m.nombre_area} · Día ${m.dia_organigrama} · Tema: ${m.tema_especifico})\nCONTENIDO EXACTO:\n${String(m.contenido_texto || '').slice(0, 1400)}`,
    )
    .join('\n\n---\n\n')

  const historialTexto = Array.isArray(historial_mensajes)
    ? historial_mensajes
        .slice(-4)
        .map((h) => `${h.emisor === 'ia' ? 'IA' : primerNombre}: ${h.texto}`)
        .join('\n')
    : ''

  const promptChat = `
Eres un asistente técnico corporativo de precisión absoluta. Respondes a ${primerNombre}.
REGLAS INQUEBRANTABLES:
1. VE DIRECTO AL GRANO: sin saludos largos, sin relleno, sin frases genéricas ni preguntas innecesarias al final.
2. RESPONDE CON DATOS EXACTOS: usa viñetas concretas, pasos exactos, nombres de procesos o cifras que estén literalmente en las FUENTES abajo.
3. CERO INVENCIÓN: si la pregunta (o una parte puntual de la pregunta) NO está respondida en las FUENTES abajo, dilo explícitamente: "No tengo información subida sobre ese punto específico." NUNCA supongas ni agregues conocimiento externo.
4. Indica al final en una sola línea qué documento y día respalda tu respuesta.

FUENTES VERIFICADAS DEL SISTEMA:
${bloqueConocimiento}

${historialTexto ? `CONTEXTO PREVIO:\n${historialTexto}\n` : ''}
PREGUNTA EXACTA:
${preguntaLimpia}
`.trim()

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000)

  try {
    const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: ajustes.MODELO_OLLAMA,
        prompt: promptChat,
        stream: false,
        options: { temperature: 0.15 },
      }),
    })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const json = await resp.json()
    const textoRespuesta = String(json.response || '')
      .replace(/\s*\((Formador|Supervisor|Coordinador|Aprendiz|Practicante)\)/gi, '')
      .trim()
    if (!textoRespuesta) throw new Error('Respuesta vacía de Ollama')

    return {
      respuesta: textoRespuesta,
      motor_ia: `Ollama (${ajustes.MODELO_OLLAMA}) · Modo Preciso`,
      total_documentos_consultados: seleccionFinal.length,
      fuentes: fuentesUsadas,
    }
  } catch {
    return construirRespuestaTutorLocal({
      preguntaLimpia,
      palabrasClave,
      seleccionFinal,
      fuentesUsadas,
    })
  } finally {
    clearTimeout(timer)
  }
}

function construirRespuestaTutorLocal({
  preguntaLimpia,
  palabrasClave = [],
  seleccionFinal = [],
  fuentesUsadas = [],
}) {
  if (!seleccionFinal.length) {
    return {
      respuesta: `No encontré material subido que responda a «${preguntaLimpia}». Sube un documento sobre ese tema para poder consultarlo.`,
      motor_ia: 'Control Estricto Anti-Invención',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  const bloquesDirectos = seleccionFinal.slice(0, 2).map((mat) => {
    const textoLimpio = String(mat.contenido_texto || '')
      .replace(/^\[[^\]]+\]:\s*/g, '')
      .trim()
    const oraciones = textoLimpio
      .split(/(?<=[.!?\n])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10)

    const oracionesCoincidentes = oraciones.filter((or) => {
      const n = normalizarTextoBuscador(or)
      return palabrasClave.some((p) => n.includes(p))
    })

    const extracto =
      oracionesCoincidentes.length > 0
        ? oracionesCoincidentes.slice(0, 4).map((o) => `• ${o}`).join('\n')
        : oraciones.slice(0, 3).map((o) => `• ${o}`).join('\n')

    return `${mat.titulo_documento} (Día ${mat.dia_organigrama} · ${mat.nombre_area} · Tema: ${mat.tema_especifico}):\n${extracto || textoLimpio.slice(0, 350)}`
  })

  return {
    respuesta: bloquesDirectos.join('\n\n'),
    motor_ia: 'Extractor Directo de Material (Sin Invención)',
    total_documentos_consultados: seleccionFinal.length,
    fuentes: fuentesUsadas,
  }
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `generarPreguntaConOllama` y `conversarConTutorIaOllama`.
export default { generarPreguntaConOllama, conversarConTutorIaOllama }
