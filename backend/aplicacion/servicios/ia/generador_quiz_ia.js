// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/ia/generador_quiz_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera preguntas evaluativas interactivas (`correo_corporativo`,
//   `arrastrar_soltar` y `seleccion_multiple`) estrictamente fieles al material
//   subido por el Formador, balanceando longitudes y orden de opciones, con
//   respaldo local determinista cuando Ollama/API externa no responde.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `validarPreguntaOllamaJSON` desde: `../../esquemas/quiz.js`.
//   - Importa `generarJsonIaUnificado` desde: `../proveedor_ia.js`.
//   - Re-exportado por: `backend/aplicacion/servicios/servicio_ollama.js`.
// ==============================================================================

import { validarPreguntaOllamaJSON } from '../../esquemas/quiz.js'
import { generarJsonIaUnificado } from '../proveedor_ia.js'

// [BLOQUE 1 - PROMPT DE EVALUADOR Y UTILIDADES DE EQUILIBRADO]:
const INSTRUCCION_SISTEMA_OLLAMA = `
Eres un evaluador técnico y corporativo de alta precisión. Tu tarea es generar UNA pregunta práctica e interactiva con 4 opciones basada ÚNICA Y EXCLUSIVAMENTE en el «MATERIAL DE ESTUDIO» subido por el Formador.

REGLAS ESTRICTAS DE FIDELIDAD AL MATERIAL (CERO ALUCINACIÓN - CERO INVENCIÓN):
1. BÁSATE 100% EN EL TEXTO DEL MATERIAL: Toda pregunta, concepto, opción y refuerzo debe provenir directamente del material adjunto.
2. PROHIBIDO INVENTAR O MEZCLAR TEMAS AJENOS: Si un dato o procedimiento no está en el material, NO lo asumas.
3. PREGUNTAS CORTAS Y OPCIONES EQUILIBRADAS:
   - "enunciado_pregunta": máximo 90 caracteres, clara y directa.
   - 4 opciones CORTAS (25 a 60 caracteres cada una) con longitud parecida entre sí.
4. EXPLICACIÓN DE REFUERZO: 1 frase concreta indicando el punto del material a repasar.

Responde ÚNICAMENTE con JSON válido:
{
  "enunciado_pregunta": "¿Pregunta corta y clara sobre el material?",
  "opciones": ["Opción A corta", "Opción B mismo largo", "Opción C mismo largo", "Opción D mismo largo"],
  "indice_correcto": 0,
  "habilidad_evaluada": "Tema específico evaluado del material",
  "explicacion_refuerzo": "Refuerzo breve y concreto según el material.",
  "tipo_interaccion": "correo_corporativo | arrastrar_soltar | seleccion_multiple"
}
`.trim()

function elegirModalidadInteractiva(numeroOrden) {
  const modalidades = ['correo_corporativo', 'arrastrar_soltar', 'seleccion_multiple']
  return modalidades[(Number(numeroOrden || 1) - 1) % modalidades.length]
}

function construirContextoInteractivo({
  modalidad,
  nombre_area,
  tema_especifico,
  habilidad,
  oracionClave,
  dia_organigrama,
}) {
  if (modalidad === 'correo_corporativo') {
    return {
      remitente_correo: `operaciones.${String(nombre_area || '').toLowerCase().replace(/[^a-z0-9]/g, '')}@ontime.es`,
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
      pista_operativa: `Estándar: ${String(oracionClave || '').slice(0, 90)}...`,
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
    recortarTextoEnPalabra(
      String(o || '').replace(/^[A-D1-4][\)\.\-:]\s*/i, '').replace(/\.+$/, ''),
      68,
    ),
  )
  const minLen = Math.min(...opcionesLimpias.map((o) => o.length))
  const maxPermitido = Math.max(38, Math.min(68, minLen + 18))
  const opcionesBalanceadas = opcionesLimpias.map((o) =>
    o.length > maxPermitido ? recortarTextoEnPalabra(o, maxPermitido) : o,
  )

  const pares = opcionesBalanceadas.map((texto, idx) => ({
    texto,
    esCorrecta: idx === Number(pregunta.indice_correcto),
  }))
  for (let i = pares.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pares[i], pares[j]] = [pares[j], pares[i]]
  }

  return {
    ...pregunta,
    enunciado_pregunta: enunciado,
    opciones: pares.map((p) => p.texto),
    indice_correcto: Math.max(0, pares.findIndex((p) => p.esCorrecta)),
  }
}

// [BLOQUE 2 - GENERADOR PRINCIPAL CON RESPALDO LOCAL DETERMINISTA]:
function construirPreguntaRespaldo({
  nombre_area,
  habilidades_clave,
  tema_especifico,
  contenido_texto,
  dia_organigrama = 1,
  numero_orden = 1,
}) {
  const oraciones = String(contenido_texto || '')
    .replace(/\n/g, ' ')
    .split('.')
    .map((o) => o.trim())
    .filter((o) => o.length > 20)
  const oracionClave =
    oraciones.length > 0
      ? oraciones[(numero_orden - 1) % oraciones.length]
      : String(contenido_texto || '').slice(0, 140).trim()
  const listaHab = String(habilidades_clave || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)
  const habilidad =
    listaHab.length > 0 ? listaHab[(numero_orden - 1) % listaHab.length] : tema_especifico
  const modalidad = elegirModalidadInteractiva(numero_orden)

  const claveCorta = recortarTextoEnPalabra(oracionClave, 52)
  const habCorta = recortarTextoEnPalabra(habilidad, 24)
  const temaCorto = recortarTextoEnPalabra(tema_especifico, 28)

  const opcionesBase = [
    claveCorta,
    recortarTextoEnPalabra(`Omitir el paso de ${habCorta} y cerrar sin validar`, 54),
    recortarTextoEnPalabra(`Pasar el caso sin revisar ${temaCorto}`, 54),
    recortarTextoEnPalabra('Responder al azar sin seguir la guía actual', 54),
  ]

  const enunciado =
    modalidad === 'correo_corporativo'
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
    contexto_interactivo: construirContextoInteractivo({
      modalidad,
      nombre_area,
      tema_especifico,
      habilidad,
      oracionClave,
      dia_organigrama,
    }),
    explicacion_refuerzo: `Refuerzo (${nombre_area} · Día ${dia_organigrama}): en «${temaCorto}» aplica: ${claveCorta}.`,
  })
}

export async function generarPreguntaConOllama(datos) {
  const modalidad = elegirModalidadInteractiva(datos.numero_orden || 1)
  const prompt = `${INSTRUCCION_SISTEMA_OLLAMA}\nDÍA: ${datos.dia_organigrama || 1}\nMODALIDAD: ${modalidad}\nÁREA: ${datos.nombre_area}\nTEMA: ${datos.tema_especifico}\nMATERIAL:\n${String(datos.contenido_texto || '').slice(0, 6000)}`

  try {
    const { datos: jsonDatos } = await generarJsonIaUnificado({
      prompt,
      temperature: 0.3,
      timeoutMs: 45000,
    })
    const validada = equilibrarPreguntaQuiz(validarPreguntaOllamaJSON(jsonDatos || {}))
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
  }
}
