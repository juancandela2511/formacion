// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/usar_proteccion_foco_quiz.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable dedicado al control antifraude de foco durante evaluaciones
//   activas: monitorea cambio de pestaña (`visibilitychange`), pérdida de foco
//   de ventana (`blur`) y salida de pantalla completa (`fullscreenchange`).
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `./usar_vista_aprendiz.ts`.
// ==============================================================================

import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

// Activa vigilancia de foco/pantalla completa cuando hay un quiz sin terminar.
export function usarProteccionFocoQuiz(opciones: {
  tieneQuizActivo: Ref<boolean>
  establecerQuizEnCurso: (activo: boolean) => void
  onReiniciarPorInfraccion: (motivo: string) => void
}) {
  const proteccionVisibilidadActiva = ref(false)
  const proteccionBlurActiva = ref(false)
  let timerVisibilidad: ReturnType<typeof setTimeout> | null = null
  let timerBlur: ReturnType<typeof setTimeout> | null = null

  // Desactiva temporalmente las banderas de vigilancia para evitar reinicios duplicados.
  function desactivarBanderas(): void {
    proteccionVisibilidadActiva.value = false
    proteccionBlurActiva.value = false
  }

  // Detecta cambio de pestaña o minimización del navegador durante el examen.
  function alCambiarVisibilidad(): void {
    if (document.hidden && proteccionVisibilidadActiva.value) {
      desactivarBanderas()
      opciones.onReiniciarPorInfraccion(
        'Evaluación reiniciada: cambiaste de pestaña o minimizaste el navegador.',
      )
    }
  }

  // Detecta pérdida de foco de la ventana hacia otra aplicación externa.
  function alPerderFocoVentana(): void {
    if (proteccionBlurActiva.value) {
      desactivarBanderas()
      opciones.onReiniciarPorInfraccion(
        'Evaluación reiniciada: saliste de la ventana del examen hacia otra aplicación.',
      )
    }
  }

  // Detecta salida manual del modo pantalla completa durante una evaluación activa.
  function alSalirPantallaCompleta(): void {
    if (!document.fullscreenElement && proteccionVisibilidadActiva.value) {
      desactivarBanderas()
      opciones.onReiniciarPorInfraccion(
        'Evaluación reiniciada: saliste del modo pantalla completa durante la prueba.',
      )
    }
  }

  watch(
    opciones.tieneQuizActivo,
    (activo) => {
      opciones.establecerQuizEnCurso(activo)
      if (timerVisibilidad) clearTimeout(timerVisibilidad)
      if (timerBlur) clearTimeout(timerBlur)
      if (activo) {
        timerVisibilidad = setTimeout(() => {
          if (opciones.tieneQuizActivo.value) proteccionVisibilidadActiva.value = true
        }, 1500)
        timerBlur = setTimeout(() => {
          if (opciones.tieneQuizActivo.value) proteccionBlurActiva.value = true
        }, 4000)
      } else {
        desactivarBanderas()
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      }
    },
    { immediate: true },
  )

  onMounted(() => {
    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    window.addEventListener('blur', alPerderFocoVentana)
    document.addEventListener('fullscreenchange', alSalirPantallaCompleta)
  })

  onBeforeUnmount(() => {
    opciones.establecerQuizEnCurso(false)
    if (timerVisibilidad) clearTimeout(timerVisibilidad)
    if (timerBlur) clearTimeout(timerBlur)
    document.removeEventListener('visibilitychange', alCambiarVisibilidad)
    window.removeEventListener('blur', alPerderFocoVentana)
    document.removeEventListener('fullscreenchange', alSalirPantallaCompleta)
  })
}
