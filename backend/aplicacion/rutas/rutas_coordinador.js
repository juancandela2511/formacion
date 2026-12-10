// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/rutas_coordinador.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Enrutador unificado `/api/coordinador` para Coordinadores y Formadores.
//   Monta los 5 sub-enrutadores modulares por dominio manteniendo intactas
//   todas las rutas HTTP existentes.
//
// ¿Con qué otros archivos se conecta?
//   - Sub-enrutadores: `./coordinador/rutas_*.js`.
//   - Registrado en: `backend/aplicacion/principal.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES DE SUB-ENRUTADORES]:
import { Router } from 'express'
import { exigirRoles } from '../middlewares/autenticacion_jwt.js'
import { enrutadorAnalisisIa } from './coordinador/rutas_analisis_ia.js'
import { enrutadorAreasMateriales } from './coordinador/rutas_areas_materiales.js'
import { enrutadorBloquesChat } from './coordinador/rutas_bloques_chat.js'
import { enrutadorConfigCierre } from './coordinador/rutas_config_cierre.js'
import { enrutadorCreadorIa } from './coordinador/rutas_creador_juegos_videos.js'
import { enrutadorNotificacionesPc } from './coordinador/rutas_notificaciones_pc.js'

// [BLOQUE 2 - MONTAJE CON PROTECCIÓN DE ROLES EN RUTAS ADMINISTRATIVAS]:
export const enrutadorCoordinador = Router()
const soloGestion = exigirRoles('formador', 'coordinador', 'supervisor')

enrutadorCoordinador.use((req, res, next) => {
  const esMutacionAdmin =
    (req.method === 'DELETE' && !req.path.startsWith('/notificaciones/')) ||
    req.path.startsWith('/creador-ia/') ||
    req.path === '/analizar-documento-ia'
  return esMutacionAdmin ? soloGestion(req, res, next) : next()
})

enrutadorCoordinador.use(enrutadorAnalisisIa)
enrutadorCoordinador.use(enrutadorAreasMateriales)
enrutadorCoordinador.use(enrutadorBloquesChat)
enrutadorCoordinador.use(enrutadorCreadorIa)
enrutadorCoordinador.use(enrutadorNotificacionesPc)
enrutadorCoordinador.use(enrutadorConfigCierre)

export default enrutadorCoordinador
