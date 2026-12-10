// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/principal.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Es el punto de arranque principal del microservicio Backend en Node.js +
//   Express. Orquesta la pila de seguridad HTTP (cabeceras defensivas, CORS,
//   limitación de tasa, parsing JSON hasta 25 MB y autenticación JWT), monta
//   los 4 enrutadores de dominio y expone los endpoints de diagnóstico integral.
//
// ¿Con qué otros archivos se conecta?
//   - Middlewares: `./middlewares/autenticacion_jwt.js` y `./middlewares/seguridad_errores.js`.
//   - Servicios: `./servicios/diagnostico_sistema.js` y `./servicios/semilla_inicial.js`.
//   - Rutas: `./rutas/rutas_*.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
import cors from 'cors'
import express from 'express'
import { ajustes } from './configuracion/ajustes.js'
import { verificarConexionBaseDatos } from './configuracion/base_datos.js'
import { adjuntarUsuarioAutenticado } from './middlewares/autenticacion_jwt.js'
import {
  cabecerasSeguridadHttp,
  crearLimitadorTasa,
  manejadorGlobalErrores,
  manejadorRutaNoEncontrada,
} from './middlewares/seguridad_errores.js'
import { enrutadorAprendiz } from './rutas/rutas_aprendiz.js'
import { enrutadorAutenticacion } from './rutas/rutas_autenticacion.js'
import { enrutadorCoordinador } from './rutas/rutas_coordinador.js'
import { enrutadorMetricas } from './rutas/rutas_metricas.js'
import { enrutadorProgreso } from './rutas/rutas_progreso.js'
import {
  imprimirReporteConsolaSistema,
  obtenerDiagnosticoCompletoSistema,
} from './servicios/diagnostico_sistema.js'
import { ejecutarSemillaInicial } from './servicios/semilla_inicial.js'

// [BLOQUE 2 - INSTANCIA Y MIDDLEWARES TRANSVERSALES DE SEGURIDAD]:
const aplicacionApi = express()
aplicacionApi.disable('x-powered-by')
aplicacionApi.use(cabecerasSeguridadHttp)
aplicacionApi.use(cors())
aplicacionApi.use(
  crearLimitadorTasa({
    ventanaMs: 60_000,
    maxPeticiones: 600,
    mensaje: 'Has superado el límite temporal de peticiones. Espera un momento.',
  }),
)
aplicacionApi.use(
  express.json({
    limit: '25mb',
    type: (req) => {
      const ct = String(req.headers['content-type'] || '').toLowerCase()
      return !ct || ct.includes('json') || ct.includes('text/plain')
    },
  }),
)
aplicacionApi.use(express.urlencoded({ extended: true, limit: '25mb' }))
aplicacionApi.use(adjuntarUsuarioAutenticado)

// [BLOQUE 3 - MONTAJE DE ENRUTADORES, SALUD Y MANEJO DE ERRORES]:
aplicacionApi.use('/api/autenticacion', enrutadorAutenticacion)
aplicacionApi.use('/api/coordinador', enrutadorCoordinador)
aplicacionApi.use('/api/aprendiz', enrutadorAprendiz)
aplicacionApi.use('/api/metricas', enrutadorMetricas)
aplicacionApi.use('/api/progreso', enrutadorProgreso)

const responderDiagnostico = async (_req, res, next) => {
  try {
    const diagnostico = await obtenerDiagnosticoCompletoSistema()
    res.json(diagnostico)
  } catch (error) {
    next(error)
  }
}

aplicacionApi.get('/api/salud', responderDiagnostico)
aplicacionApi.get('/api/sistema/estado', responderDiagnostico)
aplicacionApi.get('/', responderDiagnostico)

aplicacionApi.use(manejadorRutaNoEncontrada)
aplicacionApi.use(manejadorGlobalErrores)

// [BLOQUE 4 - ARRANQUE DEL SERVIDOR NODE.JS]:
async function iniciarServidorNode() {
  await verificarConexionBaseDatos()
  await ejecutarSemillaInicial()

  aplicacionApi.listen(ajustes.PUERTO_BACKEND, async () => {
    const diagnosticoInicial = await obtenerDiagnosticoCompletoSistema()
    imprimirReporteConsolaSistema(diagnosticoInicial, 1)

    if (!diagnosticoInicial.componentes.frontend.activo) {
      setTimeout(async () => {
        const actualizado = await obtenerDiagnosticoCompletoSistema()
        if (actualizado.componentes.frontend.activo) {
          console.log(
            `✅ [2/4 FRONTEND] : ACTIVO -> Vue 3 + Vite detectado en ${ajustes.URL_FRONTEND}`,
          )
        }
      }, 3500)
    }
  })
}

iniciarServidorNode()

export { obtenerDiagnosticoCompletoSistema }
export default aplicacionApi
