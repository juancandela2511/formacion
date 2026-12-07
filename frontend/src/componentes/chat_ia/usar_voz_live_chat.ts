// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/usar_voz_live_chat.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que encapsula el Modo Voz Live continuo del Tutor IA (escucha
//   por Web Speech API, locución de respuestas, pausa, interrupción y apagado).
//
// ¿Con qué otros archivos se conecta?
//   - Usa primitivas de voz desde: `./motor_voz_chat.ts`.
//   - Consumido por: `./usar_chat_tutor_ia.ts` y `../ModuloChatTutorIa.vue`.
// ==============================================================================

import { ref, type Ref } from 'vue'
import {
  detenerLocucionNavegador,
  navegadorSoportaReconocimientoVoz,
  obtenerConstructorReconocimientoVoz,
  reproducirRespuestaPorVoz,
  type EstadoVozLive,
  type SpeechRecognitionInstancia,
} from './motor_voz_chat'

// Administra el ciclo completo de reconocimiento de voz y síntesis hablada para Chat con Simon.
export function usarVozLiveChat(opciones: {
  quizEnCurso: Ref<boolean>
  enviando: Ref<boolean>
  onTextoReconocido: (texto: string) => void
}) {
  const modoVozActivo = ref(false)
  const estadoVoz = ref<EstadoVozLive>('inactivo')
  const microfonoPausado = ref(false)
  const transcripcionParcial = ref('')
  const errorVoz = ref('')

  let reconocimientoVoz: SpeechRecognitionInstancia | null = null
  let timerReinicioEscucha: ReturnType<typeof setTimeout> | null = null

  // Detiene el motor SpeechRecognition activo y cancela cualquier reinicio programado.
  function detenerReconocimiento(): void {
    if (timerReinicioEscucha) {
      clearTimeout(timerReinicioEscucha)
      timerReinicioEscucha = null
    }
    if (!reconocimientoVoz) return
    try {
      reconocimientoVoz.onend = null
      reconocimientoVoz.onresult = null
      reconocimientoVoz.onerror = null
      reconocimientoVoz.abort()
    } catch {
      // Ignorar estado abortado
    }
    reconocimientoVoz = null
  }

  // Apaga por completo el Modo Voz Live, deteniendo micrófono y locución.
  function desactivarModoVoz(): void {
    modoVozActivo.value = false
    microfonoPausado.value = false
    estadoVoz.value = 'inactivo'
    transcripcionParcial.value = ''
    detenerReconocimiento()
    detenerLocucionNavegador()
  }

  // Inicia una sesión de escucha continua en español y dispara el envío al detectar frase final.
  function iniciarEscuchaVoz(): void {
    if (!modoVozActivo.value || microfonoPausado.value || opciones.quizEnCurso.value) return
    if (estadoVoz.value === 'pensando' || estadoVoz.value === 'hablando') return
    const Ctor = obtenerConstructorReconocimientoVoz()
    if (!Ctor) {
      errorVoz.value = 'Tu navegador no soporta reconocimiento de voz.'
      desactivarModoVoz()
      return
    }

    detenerReconocimiento()
    errorVoz.value = ''
    transcripcionParcial.value = ''
    const rec = new Ctor()
    rec.lang = 'es-CO'
    rec.continuous = false
    rec.interimResults = true
    reconocimientoVoz = rec
    estadoVoz.value = 'escuchando'

    rec.onresult = (ev) => {
      let textoFinal = ''
      let textoInterino = ''
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const frase = ev.results[i][0]?.transcript || ''
        if (ev.results[i].isFinal) textoFinal += `${frase} `
        else textoInterino += `${frase} `
      }
      transcripcionParcial.value = (textoFinal || textoInterino).trim()
      if (textoFinal.trim().length >= 2) {
        detenerReconocimiento()
        transcripcionParcial.value = ''
        opciones.onTextoReconocido(textoFinal.trim())
      }
    }
    rec.onerror = (ev) => {
      if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
        errorVoz.value = 'Permite el acceso al micrófono para hablar con Simon.'
        desactivarModoVoz()
      } else if (ev?.error === 'no-speech' && modoVozActivo.value && !microfonoPausado.value) {
        timerReinicioEscucha = setTimeout(iniciarEscuchaVoz, 250)
      }
    }
    rec.onend = () => {
      if (
        modoVozActivo.value &&
        !microfonoPausado.value &&
        estadoVoz.value === 'escuchando' &&
        !opciones.enviando.value
      ) {
        timerReinicioEscucha = setTimeout(iniciarEscuchaVoz, 250)
      }
    }
    try {
      rec.start()
    } catch {
      timerReinicioEscucha = setTimeout(iniciarEscuchaVoz, 400)
    }
  }

  // Reproduce en voz alta la respuesta de la IA y reanuda la escucha si sigue en Modo Voz Live.
  function hablarRespuestaIa(texto: string, reanudarAlTerminar = true): void {
    reproducirRespuestaPorVoz(texto, {
      onAlIniciar: () => (estadoVoz.value = 'hablando'),
      onAlTerminar: () => {
        if (!modoVozActivo.value) {
          estadoVoz.value = 'inactivo'
          return
        }
        estadoVoz.value = microfonoPausado.value ? 'inactivo' : 'escuchando'
        if (reanudarAlTerminar && !microfonoPausado.value) iniciarEscuchaVoz()
      },
    })
  }

  // Activa el Modo Voz Live si el navegador dispone de SpeechRecognition.
  function activarModoVoz(): void {
    if (!navegadorSoportaReconocimientoVoz()) {
      errorVoz.value = 'Usa Google Chrome o Microsoft Edge para hablar por voz con Simon.'
      return
    }
    errorVoz.value = ''
    modoVozActivo.value = true
    microfonoPausado.value = false
    detenerLocucionNavegador()
    iniciarEscuchaVoz()
  }

  // Interrumpe la locución actual de la IA para volver a escuchar inmediatamente al usuario.
  function interrumpirVoz(): void {
    detenerLocucionNavegador()
    microfonoPausado.value = false
    estadoVoz.value = 'escuchando'
    iniciarEscuchaVoz()
  }

  // Pausa o reanuda la captura del micrófono dentro del Modo Voz Live.
  function alternarPausaMicrofono(): void {
    microfonoPausado.value = !microfonoPausado.value
    if (microfonoPausado.value) detenerReconocimiento()
    else iniciarEscuchaVoz()
  }

  return {
    modoVozActivo,
    estadoVoz,
    microfonoPausado,
    transcripcionParcial,
    errorVoz,
    activarModoVoz,
    desactivarModoVoz,
    hablarRespuestaIa,
    interrumpirVoz,
    alternarPausaMicrofono,
  }
}
