// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/navegacion/configuracion_menu.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza los ítems del menú lateral izquierdo y derecho por rol y el
//   mapa visual de insignias corporativas usadas en la barra superior.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `SeccionMenuFormador` desde: `../../estados/sesion_usuario.ts`.
//   - Consumido por: `../BarraNavegacion.vue`.
// ==============================================================================

import type { SeccionMenuFormador } from '../../estados/sesion_usuario'

export interface ItemMenuBarra {
  id: SeccionMenuFormador
  titulo: string
  deshabilitado?: boolean
}

export const MAPA_ETIQUETAS_ROL: Record<string, { titulo: string; color: string }> = {
  formador: { titulo: 'FORMADOR', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  aprendiz: { titulo: 'EN FORMACIÓN', color: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
  colaborador: { titulo: 'COLABORADOR', color: 'bg-teal-100 text-teal-800 border-teal-300' },
}

export function obtenerMenuIzquierdoPorRol(
  rol: string | null,
  quizEnCurso: boolean,
): ItemMenuBarra[] {
  if (rol === 'formador') {
    return [
      { id: 'home', titulo: 'Home (Animación Scroll)' },
      { id: 'visualizacion_publicaciones', titulo: 'Visualización de Publicación' },
      { id: 'registrar_personal', titulo: 'Registrar Personal' },
      { id: 'contenido_ia', titulo: 'Subir Contenido IA Ollama' },
      { id: 'evaluaciones_quices', titulo: 'Contenido (Links) y Evaluaciones' },
    ]
  }
  if (rol === 'aprendiz' || rol === 'colaborador') {
    return [{ id: 'home', titulo: 'Home (Animación Scroll)' }]
  }
  return [{ id: 'home', titulo: 'Home (Animación Scroll)' }]
}

export function obtenerMenuDerechoPorRol(
  rol: string | null,
  quizEnCurso: boolean,
): ItemMenuBarra[] {
  if (rol === 'formador') {
    return [
      { id: 'quices_evaluaciones', titulo: 'Plan de Formación y Acción' },
      { id: 'metricas_general', titulo: 'Métricas Generales' },
      {
        id: 'chat_ia',
        titulo: quizEnCurso ? 'Chat IA (Bloqueado durante el Quiz)' : 'Chat con Simon (Tutor IA)',
        deshabilitado: quizEnCurso,
      },
      { id: 'configuracion_ia', titulo: 'Configuración de IA (Ollama / Externa)' },
    ]
  }
  if (rol === 'aprendiz' || rol === 'colaborador') {
    return [
      { id: 'panel_operativo', titulo: 'Evaluaciones & Mis Métricas' },
      {
        id: 'chat_ia',
        titulo: quizEnCurso ? 'Chat IA (Bloqueado durante el Quiz)' : 'Chat con Simon (Tutor IA)',
        deshabilitado: quizEnCurso,
      },
    ]
  }
  return [{ id: 'panel_operativo', titulo: 'Panel Operativo Principal' }]
}
