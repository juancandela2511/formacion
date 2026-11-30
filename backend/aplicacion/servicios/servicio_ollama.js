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
// Aquí definimos el prompt de sistema que exige JSON estructurado a Ollama.
const INSTRUCCION_SISTEMA_OLLAMA = `
Eres un evaluador corporativo experto. A partir del MATERIAL DE ESTUDIO subido por el Formador,
genera UNA pregunta práctica e interactiva con 4 opciones. Señala específicamente qué paso de la operación está corto y qué debe reforzar.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves exactas:
{
  "enunciado_pregunta": "Pregunta clara sobre la operación",
  "opciones": ["Opción A", "Opción B", "Opción C", "Opción D"],
  "indice_correcto": 0,
  "habilidad_evaluada": "Habilidad técnica del día",
  "explicacion_refuerzo": "Diagnóstico específico: en esta operación está corto en X protocolo, toca reforzar...",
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

function construirPreguntaRespaldo({ nombre_area, habilidades_clave, tema_especifico, contenido_texto, dia_organigrama = 1, numero_orden = 1 }) {
  const oraciones = String(contenido_texto || '').replace(/\n/g, ' ').split('.').map((o) => o.trim()).filter((o) => o.length > 20)
  const oracionClave = oraciones.length > 0 ? oraciones[(numero_orden - 1) % oraciones.length] : String(contenido_texto).slice(0, 140).trim()
  const listaHab = String(habilidades_clave || '').split(',').map((h) => h.trim()).filter(Boolean)
  const habilidad = listaHab.length > 0 ? listaHab[(numero_orden - 1) % listaHab.length] : tema_especifico
  const modalidad = elegirModalidadInteractiva(numero_orden)

  const opcionCorrecta = modalidad === 'correo_corporativo'
    ? `Responder correo aplicando el protocolo: «${oracionClave}».`
    : `Ejecutar en operación: «${oracionClave}».`

  const opciones = [
    opcionCorrecta,
    `Omitir la validación de «${habilidad}» y cerrar el ticket sin respaldo.`,
    `Transferir el caso sin verificar el protocolo de «${tema_especifico}».`,
    `Improvisar una respuesta manual fuera del estándar del Día ${dia_organigrama}.`,
  ].sort(() => Math.random() - 0.5)

  const enunciado = modalidad === 'correo_corporativo'
    ? `[Día ${dia_organigrama} · Simulación de Correo] Recibiste un correo urgente en ${nombre_area} sobre «${tema_especifico}». Elige la respuesta oficial:`
    : modalidad === 'arrastrar_soltar'
      ? `[Día ${dia_organigrama} · Arrastrar al Flujo] En ${nombre_area} (${tema_especifico}), arrastra la acción correcta para «${habilidad}»:`
      : `[Día ${dia_organigrama} · Caso Operativo ${nombre_area}] En «${tema_especifico}», ¿qué acción garantiza el estándar en «${habilidad}»?`

  return {
    enunciado_pregunta: enunciado,
    opciones,
    indice_correcto: opciones.indexOf(opcionCorrecta),
    habilidad_evaluada: habilidad,
    tipo_interaccion: modalidad,
    contexto_interactivo: construirContextoInteractivo({ modalidad, nombre_area, tema_especifico, habilidad, oracionClave, dia_organigrama }),
    explicacion_refuerzo: `Diagnóstico operativo (${nombre_area} - Día ${dia_organigrama}): En esta operación de «${tema_especifico}» estás corto en «${habilidad}». Toca que refuerces: «${oracionClave}».`,
  }
}

export async function generarPreguntaConOllama(datos) {
  const modalidad = elegirModalidadInteractiva(datos.numero_orden || 1)
  const prompt = `${INSTRUCCION_SISTEMA_OLLAMA}\nDÍA: ${datos.dia_organigrama || 1}\nMODALIDAD: ${modalidad}\nÁREA: ${datos.nombre_area}\nTEMA: ${datos.tema_especifico}\nMATERIAL:\n${datos.contenido_texto}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 9000)

  try {
    const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({ model: ajustes.MODELO_OLLAMA, prompt, stream: false, format: 'json', options: { temperature: 0.45 } }),
    })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const json = await resp.json()
    const validada = validarPreguntaOllamaJSON(JSON.parse(json.response || '{}'))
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
    const porArea = materialesContexto.filter(
      (m) =>
        String(m.nombre_area || '').toLowerCase() ===
        String(area_filtro).toLowerCase(),
    )
    if (porArea.length > 0) materialesContexto = porArea
  }
  if (Number(dia_filtro) > 0) {
    const porDia = materialesContexto.filter(
      (m) => Number(m.dia_organigrama || 1) === Number(dia_filtro),
    )
    if (porDia.length > 0) materialesContexto = porDia
  }

  const fuentesUsadas = materialesContexto.slice(0, 12).map((m) => ({
    id: m.id,
    nombre_area: m.nombre_area,
    dia_organigrama: m.dia_organigrama,
    titulo_documento: m.titulo_documento,
    tema_especifico: m.tema_especifico,
    tipo_recurso: m.tipo_recurso || 'texto',
  }))

  const bloqueConocimiento =
    materialesContexto.length > 0
      ? materialesContexto
          .slice(0, 12)
          .map(
            (m) =>
              `Día ${m.dia_organigrama} (${m.nombre_area}) - ${m.titulo_documento}: ${m.contenido_texto}`,
          )
          .join('\n\n')
      : 'Todavía no hay documentos cargados en esta área o día.'

  const historialTexto = Array.isArray(historial_mensajes)
    ? historial_mensajes
        .slice(-6)
        .map((h) => `${h.emisor === 'ia' ? 'Tutor' : primerNombre}: ${h.texto}`)
        .join('\n')
    : ''

  const promptChat = `
Eres un compañero y tutor experto de Contigo Call Center y Ontime que conversa por chat con ${nombreHumano}.
REGLAS DE ESTILO OBLIGATORIAS:
- Habla de forma 100% humana, natural, cálida y fluida, como en un chat real de WhatsApp o Teams con un compañero de trabajo.
- Dirígete a la persona solo por su nombre (${primerNombre} o ${nombreHumano}), NUNCA pongas su rol entre paréntesis como "(Formador)" o "(Supervisor)", ni uses corchetes como "[DOCUMENTO #1]", ni listas robóticas llenas de etiquetas técnicas.
- Explica con tus propias palabras de manera sencilla, cercana y conversacional basándote únicamente en la información subida que tienes disponible aquí abajo.

INFORMACIÓN DISPONIBLE EN EL SISTEMA:
${bloqueConocimiento}

${historialTexto ? `CONVERSACIÓN RECIENTE:\n${historialTexto}\n` : ''}
MENSAJE DE ${primerNombre}:
${preguntaLimpia}
`.trim()

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10000)

  try {
    const resp = await fetch(`${ajustes.URL_OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: ajustes.MODELO_OLLAMA,
        prompt: promptChat,
        stream: false,
        options: { temperature: 0.45 },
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
      motor_ia: `Ollama (${ajustes.MODELO_OLLAMA})`,
      total_documentos_consultados: materialesContexto.length,
      fuentes: fuentesUsadas,
    }
  } catch {
    return construirRespuestaTutorLocal({
      preguntaLimpia,
      rol_usuario,
      nombreHumano,
      primerNombre,
      materialesContexto,
      fuentesUsadas,
    })
  } finally {
    clearTimeout(timer)
  }
}

function construirRespuestaTutorLocal({
  preguntaLimpia,
  rol_usuario,
  nombreHumano,
  primerNombre,
  materialesContexto,
  fuentesUsadas,
}) {
  if (materialesContexto.length === 0) {
    return {
      respuesta:
        rol_usuario === 'formador'
          ? `Hola ${primerNombre}, por ahora no tengo ningún documento o archivo cargado en esta sección. Apenas subas un texto, un PDF o una imagen en Contenido & IA, lo leo de inmediato para que podamos conversar sobre eso.`
          : `Hola ${primerNombre}, todavía no han subido material para este filtro. Si quieres, selecciona "Todas las áreas" y "Todos los días" a la izquierda para que repasemos juntos el plan de formación de 12 días.`,
      motor_ia: 'Tutor IA Contigo',
      total_documentos_consultados: 0,
      fuentes: [],
    }
  }

  const textoBajo = preguntaLimpia.toLowerCase()

  // Si saluda de forma casual
  if (/^(hola|buenas|buenos dias|buenas tardes|hey|que tal|como estas)\b/i.test(textoBajo) && textoBajo.length < 28) {
    return {
      respuesta: `¡Hola ${primerNombre}! Qué gusto saludarte. Aquí tengo a la mano toda la información que se ha subido al sistema. Cuéntame, ¿qué tema o día del plan de 12 días quieres que repasemos hoy?`,
      motor_ia: 'Tutor IA Contigo',
      total_documentos_consultados: materialesContexto.length,
      fuentes: fuentesUsadas,
    }
  }

  const palabrasConsulta = textoBajo
    .replace(/[^a-záéíóúñ0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 2)

  // Detectar si preguntó por un día específico (ej. "día 3" o "dia 6")
  const matchDia = textoBajo.match(/d[ií]a\s*(\d{1,2})/i)
  const diaPreguntado = matchDia ? Number(matchDia[1]) : 0

  const materialesPuntuados = materialesContexto
    .map((m) => {
      const textoCompleto =
        `${m.nombre_area} ${m.titulo_documento} ${m.tema_especifico} ${m.contenido_texto}`.toLowerCase()
      let puntos = 0
      if (diaPreguntado > 0 && Number(m.dia_organigrama) === diaPreguntado) {
        puntos += 25
      }
      for (const palabra of palabrasConsulta) {
        if (textoCompleto.includes(palabra)) puntos += 3
        if (String(m.tema_especifico || '').toLowerCase().includes(palabra))
          puntos += 5
        if (String(m.nombre_area || '').toLowerCase().includes(palabra))
          puntos += 4
      }
      return { material: m, puntos }
    })
    .sort((a, b) => b.puntos - a.puntos)

  const seleccionados =
    materialesPuntuados[0].puntos > 0
      ? materialesPuntuados.filter((x) => x.puntos > 0).slice(0, 2)
      : materialesPuntuados.slice(0, 2)

  const parrafosConversacionales = seleccionados
    .map(({ material }) => {
      const contenidoLimpio = String(material.contenido_texto || '')
        .replace(/^\[[^\]]+\]:\s*/g, '')
        .trim()
      return `Sobre lo que vemos en el Día ${material.dia_organigrama} con ${material.nombre_area}, la idea principal es esta: ${contenidoLimpio}`
    })
    .join('\n\n')

  const cierreNatural =
    rol_usuario === 'formador'
      ? `Si quieres que profundicemos en otro punto o prefieres subir un nuevo PDF o imagen para actualizar este tema, me dices y lo revisamos enseguida.`
      : `¿Te queda clara esta parte, ${primerNombre}, o quieres que te ponga un caso práctico corto para que entrenemos antes de que hagas el quiz?`

  return {
    respuesta: `Claro que sí, ${nombreHumano}, te explico cómo funciona.\n\n${parrafosConversacionales}\n\n${cierreNatural}`,
    motor_ia: 'Tutor IA Contigo',
    total_documentos_consultados: materialesContexto.length,
    fuentes: fuentesUsadas,
  }
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `generarPreguntaConOllama` y `conversarConTutorIaOllama`.
export default { generarPreguntaConOllama, conversarConTutorIaOllama }
