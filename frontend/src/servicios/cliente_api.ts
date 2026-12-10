// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/cliente_api.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Unifica y expone el cliente API tipado (`clienteApi`) combinando los 4
//   dominios modulares de comunicación HTTP (`api_usuarios_areas`,
//   `api_contenidos_ia`, `api_evaluaciones_metricas` y `api_notificaciones`).
//
// ¿Con qué otros archivos se conecta?
//   - Importa los submódulos desde: `frontend/src/servicios/api/`.
//   - Es consumido por todas las vistas y componentes interactivos de Vue 3.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES MODULARES DE DOMINIOS API]:
import { apiContenidosIa } from './api/api_contenidos_ia'
import { apiEvaluacionesMetricas } from './api/api_evaluaciones_metricas'
import { apiNotificaciones } from './api/api_notificaciones'
import { apiProgresoLms } from './api/api_progreso_lms'
import { apiUsuariosAreas } from './api/api_usuarios_areas'

// [BLOQUE 2 - COMPOSICIÓN Y EXPORTACIÓN DEL CLIENTE API UNIFICADO]:
export const clienteApi = {
  ...apiUsuariosAreas,
  ...apiContenidosIa,
  ...apiEvaluacionesMetricas,
  ...apiNotificaciones,
  ...apiProgresoLms,
}

export default clienteApi
