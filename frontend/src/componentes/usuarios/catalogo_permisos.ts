// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/usuarios/catalogo_permisos.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Centraliza el catálogo de permisos granulares, las asignaciones por defecto
//   según el rol corporativo y las utilidades compartidas de formato de nombres e
//   iniciales usadas por los submódulos de gestión de usuarios.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `RolUsuario` desde: `../../tipos/modelos.ts`.
//   - Consumido por: `GestorUsuariosPermisos.vue`, `FormularioCrearUsuario.vue`,
//     `TarjetaUsuarioDirectorio.vue` y `ModalEditarUsuario.vue`.
// ==============================================================================

import type { RolUsuario } from '../../tipos/modelos'

// [BLOQUE 1 - CONSTANTES DE CATÁLOGO Y SEGURIDAD]:
// Máscara estándar devuelta por el backend cuando la clave ya está cifrada con scrypt.
export const MASCARA_CLAVE_SEGURA = '••••••••'

export interface DefinicionPermiso {
  codigo: string
  etiqueta: string
}

export const CATALOGO_PERMISOS: DefinicionPermiso[] = [
  { codigo: 'realizar_quices_diarios', etiqueta: 'Realizar quices diarios' },
  { codigo: 'realizar_evaluacion_final', etiqueta: 'Realizar evaluación final' },
  { codigo: 'proctoring_camara_obligatorio', etiqueta: 'Verificación de cámara (1 persona)' },
  { codigo: 'ver_areas_reforzar', etiqueta: 'Ver áreas a reforzar' },
  { codigo: 'gestionar_plan_formacion', etiqueta: 'Gestionar contenido e IA' },
  { codigo: 'registrar_observaciones_diarias', etiqueta: 'Observaciones y sugerir área' },
  { codigo: 'cerrar_ciclo_informe_espana', etiqueta: 'Cerrar ciclo e Informe España' },
  { codigo: 'crear_demanda_personal', etiqueta: 'Solicitar demanda de personal' },
  { codigo: 'ver_metricas_globales', etiqueta: 'Ver métricas y profundizar' },
  { codigo: 'crear_usuarios_todos', etiqueta: 'Crear usuarios' },
  { codigo: 'asignar_permisos', etiqueta: 'Asignar permisos' },
]

// [BLOQUE 2 - REGLAS POR ROL Y FORMATO VISUAL]:
export function permisosPorDefectoSegunRol(rol: RolUsuario): string[] {
  if (rol === 'aprendiz') {
    return [
      'realizar_quices_diarios',
      'ver_areas_reforzar',
      'realizar_evaluacion_final',
      'proctoring_camara_obligatorio',
    ]
  }
  if (rol === 'colaborador') {
    return [
      'capacitacion_aprobada',
      'realizar_quices_diarios',
      'ver_areas_reforzar',
      'realizar_evaluacion_final',
    ]
  }
  if (rol === 'formador') {
    return [
      'gestionar_plan_formacion',
      'registrar_observaciones_diarias',
      'cerrar_ciclo_informe_espana',
      'crear_usuarios_todos',
      'asignar_permisos',
    ]
  }
  if (rol === 'coordinador') {
    return ['crear_demanda_personal']
  }
  return ['ver_metricas_globales', 'crear_usuarios_todos', 'asignar_permisos']
}

export function limpiarNombreUsuario(nombre: string): string {
  return (nombre || '').replace(/\s*\([^)]*\)\s*$/, '').trim()
}

export function obtenerInicialesUsuario(nombre: string): string {
  const limpio = limpiarNombreUsuario(nombre)
  const palabras = limpio.split(/\s+/).filter((p) => /[a-zA-ZÁÉÍÓÚáéíóúÑñ]/.test(p))
  if (palabras.length >= 2) {
    const l1 = palabras[0].replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '')[0] || ''
    const l2 = palabras[1].replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '')[0] || ''
    return (l1 + l2).toUpperCase() || 'US'
  }
  return limpio.replace(/[^a-zA-ZÁÉÍÓÚáéíóúÑñ]/g, '').slice(0, 2).toUpperCase() || 'US'
}
