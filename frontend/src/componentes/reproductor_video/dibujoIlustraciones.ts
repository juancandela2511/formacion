/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/reproductor_video/dibujoIlustraciones.ts
 * ----------------------------------------------------------------------------
 * Detector temático de ilustraciones y dibujado de motivos vectoriales
 * (planeta, escudo de seguridad, gráfico de datos, burbuja de comunicación
 * o presentador animado) para las escenas del video e infografía.
 * ============================================================================ */

import type { EscenaVideoCapsula, TipoVisualTema } from '../../tipos/modelos'
import { dibujarPersonajeAnimado } from './dibujoPersonaje'
import { dibujarPlanetaConexiones } from './dibujoPlaneta'
import { dibujarRectRedondeado } from './utilidadesCanvas'

export interface InfoVisualTema {
  visual: TipoVisualTema
  etiquetaA: string
  etiquetaB: string
  esHorario: boolean
}

/** Detecta el tema visual adecuado según la configuración o palabras clave de la escena. */
export function resolverVisualTemaEscena(
  tituloBase: string,
  escena: EscenaVideoCapsula,
): InfoVisualTema {
  const textoCompleto = `${tituloBase || ''} ${escena.titulo || ''} ${escena.narracion || ''} ${(escena.puntos_clave || []).join(' ')}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const esHorario = /(franja horaria|zona horaria|horario|hora|utc|diferencia)/.test(textoCompleto)
  const tieneCol = /\bcolombia\b/.test(textoCompleto)
  const tieneEsp = /\bespana\b/.test(textoCompleto)

  if (
    escena.visual_tema === 'planeta_conexiones' ||
    /(planeta|mundo|tierra|franja horaria|zona horaria|colombia|espana|pais|internacional|utc|global)/.test(
      textoCompleto,
    )
  ) {
    return {
      visual: 'planeta_conexiones',
      etiquetaA: escena.etiqueta_a || (tieneCol ? 'Colombia' : 'Origen'),
      etiquetaB: escena.etiqueta_b || (tieneEsp ? 'España' : 'Destino'),
      esHorario,
    }
  }
  if (
    escena.visual_tema === 'seguridad_alerta' ||
    /(phishing|seguridad|fraude|contrasena|alerta|riesgo|estafa)/.test(textoCompleto)
  ) {
    return { visual: 'seguridad_alerta', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (
    escena.visual_tema === 'atencion_comunicacion' ||
    /(cliente|llamada|atencion|soporte|correo|chat|comunicacion|venta)/.test(textoCompleto)
  ) {
    return { visual: 'atencion_comunicacion', etiquetaA: '', etiquetaB: '', esHorario }
  }
  if (
    escena.visual_tema === 'proceso_datos' ||
    /(excel|tabla|dato|datos|metrica|sistema|reporte|grafico|formula)/.test(textoCompleto)
  ) {
    return { visual: 'proceso_datos', etiquetaA: '', etiquetaB: '', esHorario }
  }
  return { visual: 'general', etiquetaA: '', etiquetaB: '', esHorario }
}

/** Renderiza la ilustración temática animada correspondiente a la escena. */
export function dibujarIlustracionTematica(
  ctx: CanvasRenderingContext2D,
  tituloBase: string,
  escena: EscenaVideoCapsula,
  cx: number,
  cy: number,
  t: number,
  hablando: boolean,
): void {
  const info = resolverVisualTemaEscena(tituloBase, escena)
  if (info.visual === 'planeta_conexiones') {
    dibujarPlanetaConexiones(ctx, cx, cy - 12, 128, t, info.etiquetaA, info.etiquetaB, info.esHorario)
    return
  }

  if (info.visual === 'seguridad_alerta') {
    ctx.save()
    const pulso = 1 + Math.sin(t * 3.5) * 0.04
    ctx.translate(cx, cy)
    ctx.scale(pulso, pulso)
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)'
    ctx.beginPath()
    ctx.arc(0, 0, 125, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, -84)
    ctx.lineTo(74, -52)
    ctx.quadraticCurveTo(72, 34, 0, 86)
    ctx.quadraticCurveTo(-72, 34, -74, -52)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 8
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-26, 2)
    ctx.lineTo(-6, 22)
    ctx.lineTo(30, -20)
    ctx.stroke()
    ctx.restore()
    return
  }

  if (info.visual === 'proceso_datos') {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)'
    dibujarRectRedondeado(ctx, -135, -100, 270, 200, 26)
    ctx.fill()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)'
    ctx.lineWidth = 2.5
    ctx.stroke()
    const alturas = [65, 110, 85, 132]
    const colores = ['#38bdf8', '#34d399', '#818cf8', '#facc15']
    alturas.forEach((h, i) => {
      const animH = h * (0.75 + 0.25 * Math.sin(t * 3 + i))
      ctx.fillStyle = colores[i]
      dibujarRectRedondeado(ctx, -98 + i * 54, 66 - animH, 34, animH, 10)
      ctx.fill()
    })
    ctx.restore()
    return
  }

  if (info.visual === 'atencion_comunicacion') {
    ctx.save()
    ctx.translate(cx, cy)
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 - i * 0.1})`
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 0, 72 + i * 26 + Math.sin(t * 4 - i) * 5, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#0284c7'
    dibujarRectRedondeado(ctx, -84, -46, 168, 92, 26)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 3; i++) {
      const yDot = Math.sin(t * 6 + i * 0.9) * 6
      ctx.beginPath()
      ctx.arc(-34 + i * 34, yDot, 9, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    return
  }

  dibujarPersonajeAnimado(ctx, cx, cy, 1.05, t, hablando)
}
