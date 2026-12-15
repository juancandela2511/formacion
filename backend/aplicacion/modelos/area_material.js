// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/area_material.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fachada/barril unificada para todos los repositorios de áreas, materiales
//   de estudio, evaluaciones, notificaciones,
//   solicitudes de personal, observaciones e informes de cierre España.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exporta los submódulos en `backend/aplicacion/modelos/materiales/`.
//   - Re-exporta funciones de `backend/aplicacion/modelos/solicitudes_cierre.js`.
// ==============================================================================

// [BLOQUE 1 - RE-EXPORTACIÓN DE ESQUEMAS Y REPOSITORIOS MODULARES]:
export { SQL_CREAR_TABLAS_AREAS_MATERIALES } from './materiales/esquema_materiales_sql.js'
export {
  buscarAreaPorNombre,
  editarNombreAreaCapacitacion,
  eliminarMaterialEstudioPorId,
  insertarAreaCapacitacion,
  insertarMaterialEstudio,
  listarAreasConMateriales,
  modificarPrioridadArea,
} from './materiales/areas_repositorio.js'
export {
  eliminarEnlaceContenidoPorId,
  insertarEnlaceContenido,
  listarEnlacesContenido,
} from './materiales/enlaces_contenido_repositorio.js'
export {
  guardarConfiguracionEvaluaciones,
  obtenerConfiguracionEvaluaciones,
} from './materiales/configuracion_evaluaciones_repositorio.js'
export {
  guardarConfiguracionIa,
  obtenerConfiguracionIa,
} from './materiales/configuracion_ia_repositorio.js'
export {
  crearTemaConocimiento,
  eliminarTemaConocimientoPorId,
  listarTemasConocimiento,
} from './materiales/temas_repositorio.js'
export {
  guardarPlanAccionFormacion,
  obtenerPlanAccionFormacion,
  restaurarPlanAccionDefecto,
} from './materiales/plan_accion_repositorio.js'
export {
  eliminarNotificacionPorClave,
  eliminarPublicacionMuroPorId,
  insertarEventoNotificacion,
  insertarPublicacionMuro,
  listarEventosNotificacion,
  listarPublicacionesMuro,
} from './materiales/publicaciones_eventos_repositorio.js'
export {
  listarConfirmacionesLectura,
  listarNotificacionesUnificadas,
  registrarConfirmacionLectura,
} from './materiales/lecturas_notificaciones_repositorio.js'
export {
  eliminarInformeCierreEspana,
  eliminarSolicitudPersonal,
  guardarInformeCierreEspana,
  insertarObservacionFormador,
  insertarSolicitudPersonal,
  listarInformesCierreEspana,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  listarTodasLasSolicitudesPersonal,
} from './solicitudes_cierre.js'

import {
  buscarAreaPorNombre,
  editarNombreAreaCapacitacion,
  eliminarMaterialEstudioPorId,
  insertarAreaCapacitacion,
  insertarMaterialEstudio,
  listarAreasConMateriales,
  modificarPrioridadArea,
} from './materiales/areas_repositorio.js'
import { SQL_CREAR_TABLAS_AREAS_MATERIALES } from './materiales/esquema_materiales_sql.js'

// [BLOQUE 2 - EXPORTACIÓN POR DEFECTO RETROCOMPATIBLE]:
export default {
  SQL_CREAR_TABLAS_AREAS_MATERIALES,
  listarAreasConMateriales,
  buscarAreaPorNombre,
  insertarAreaCapacitacion,
  editarNombreAreaCapacitacion,
  modificarPrioridadArea,
  insertarMaterialEstudio,
  eliminarMaterialEstudioPorId,
}
