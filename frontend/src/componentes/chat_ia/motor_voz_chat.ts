// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/chat_ia/motor_voz_chat.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la gestión de reconocimiento de voz (SpeechRecognition) y síntesis
//   de voz (SpeechSynthesis) para el Modo Voz Live de "Chat con Simon", así como
//   la conversión segura de PDF Base64 a Blob URL con soporte de revocación.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../ModuloChatTutorIa.vue`.
// ==============================================================================

// [BLOQUE 1 - TIPOS Y COMPATIBILIDAD DE VOZ DEL NAVEGADOR]:
export type EstadoVozLive = 'inactivo' | 'escuchando' | 'pensando' | 'hablando'

export interface SpeechRecognitionInstancia {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

export function navegadorSoportaReconocimientoVoz(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as unknown as Record<string, unknown>
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
}

export function obtenerConstructorReconocimientoVoz(): (new () => SpeechRecognitionInstancia) | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstancia
    webkitSpeechRecognition?: new () => SpeechRecognitionInstancia
  }
  return win.SpeechRecognition || win.webkitSpeechRecognition || null
}

// [BLOQUE 2 - LIMPIEZA Y SÍNTESIS DE VOZ NATURAL]:
export function limpiarTextoParaLocucion(texto: string): string {
  return String(texto || '')
    .replace(/[•▪◦●*#`_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detenerLocucionNavegador(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function reproducirRespuestaPorVoz(
  textoCrudo: string,
  callbacks: { onAlIniciar: () => void; onAlTerminar: () => void },
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks.onAlTerminar()
    return
  }

  detenerLocucionNavegador()
  const textoLimpio = limpiarTextoParaLocucion(textoCrudo)
  if (!textoLimpio) {
    callbacks.onAlTerminar()
    return
  }

  const utter = new SpeechSynthesisUtterance(textoLimpio)
  utter.lang = 'es-CO'
  utter.rate = 1.04
  utter.pitch = 1.0

  const voces = window.speechSynthesis.getVoices()
  const vozEs =
    voces.find(
      (v) =>
        /es[-_](CO|MX|ES|US|419)/i.test(v.lang) &&
        /natural|google|neural|helena|sabina|raul/i.test(v.name),
    ) || voces.find((v) => v.lang.toLowerCase().startsWith('es'))
  if (vozEs) utter.voice = vozEs

  callbacks.onAlIniciar()
  utter.onend = () => callbacks.onAlTerminar()
  utter.onerror = () => callbacks.onAlTerminar()
  window.speechSynthesis.speak(utter)
}

// [BLOQUE 3 - CONVERSIÓN SEGURA DE PDF BASE64 A BLOB URL]:
export function crearBlobUrlPdfDesdeBase64(dataUrl: string): string {
  try {
    const soloBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
    const binario = atob(soloBase64)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i)
    }
    return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  } catch {
    return dataUrl
  }
}
