// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/principal.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Es el punto de arranque principal del microservicio Backend en **Node.js +
//   Express**. Al iniciar y en cada consulta de diagnóstico:
//   1. Verifica en tiempo real el estado de **TODO EL SISTEMA**:
//      - **Backend**: Servidor Node.js + Express en el puerto 8000.
//      - **Frontend**: Servidor Vue 3 + Vite en el puerto 5173.
//      - **Base de Datos (DB)**: Conexión viva con PostgreSQL 16 (o Motor en
//        Memoria Local de respaldo) junto con conteo de registros cargados.
//      - **Inteligencia Artificial (IA)**: Conexión viva con el servidor Ollama
//        (`http://localhost:11434/api/tags`) y verificación de si el modelo
//        configurado está cargado o si opera con motor local de respaldo.
//   2. Ejecuta `semilla_inicial.js` para crear automáticamente las áreas de
//      Ontime y los usuarios oficiales (`jcandela@ontime.es`, `kmrodriguez@ontime.es`,
//      `practicante` y los 8 coordinadores).
//   3. Expone el diagnóstico integral en `GET /` y `GET /api/salud`, e imprime
//      en consola la tabla completa del estado de cada subsistema.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `configuracion/ajustes.js`.
//   - Importa `verificarConexionBaseDatos` y `poolBd` desde: `configuracion/base_datos.js`.
//   - Importa `ejecutarSemillaInicial` desde: `servicios/semilla_inicial.js`.
//   - Importa los 4 enrutadores desde: `backend/aplicacion/rutas/`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import cors from 'cors'`) importa el middleware
// que permite al Frontend Vue 3 (puerto 5173) hablar con el Backend Node.js (8000).
import cors from 'cors'
import express from 'express'
import { ajustes } from './configuracion/ajustes.js'
import {
  estadoConexionBd,
  poolBd,
  verificarConexionBaseDatos,
} from './configuracion/base_datos.js'
import { enrutadorAprendiz } from './rutas/rutas_aprendiz.js'
import { enrutadorAutenticacion } from './rutas/rutas_autenticacion.js'
import { enrutadorCoordinador } from './rutas/rutas_coordinador.js'
import { enrutadorMetricas } from './rutas/rutas_metricas.js'
import { ejecutarSemillaInicial } from './servicios/semilla_inicial.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí creamos la aplicación servidor de Express, guardamos la marca de tiempo
// de encendido y habilitamos JSON y CORS.
const aplicacionApi = express()
const fechaInicioServidor = new Date()

aplicacionApi.use(cors())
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

// [BLOQUE 3 - LÓGICA Y FUNCIONES (VERIFICACIÓN INTEGRAL DE TODO EL SISTEMA)]:
// Aquí verificamos en vivo si están activos: Backend, Frontend, Base de Datos (DB) e IA (Ollama).

async function verificarEstadoFrontend() {
  const inicio = Date.now()
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), 2000)

  try {
    const respuesta = await fetch(ajustes.URL_FRONTEND, {
      method: 'GET',
      signal: controlador.signal,
    })
    return {
      activo: respuesta.ok || respuesta.status < 500,
      estado: 'ACTIVO',
      motor: 'Vue 3 + Vite',
      url: ajustes.URL_FRONTEND,
      puerto: ajustes.PUERTO_FRONTEND,
      codigo_http: respuesta.status,
      latencia_ms: Date.now() - inicio,
      detalle: `Frontend Vue 3 respondiendo en ${ajustes.URL_FRONTEND}`,
    }
  } catch (error) {
    return {
      activo: false,
      estado: 'INACTIVO',
      motor: 'Vue 3 + Vite',
      url: ajustes.URL_FRONTEND,
      puerto: ajustes.PUERTO_FRONTEND,
      codigo_http: null,
      latencia_ms: Date.now() - inicio,
      detalle: `No se detectó respuesta en ${ajustes.URL_FRONTEND} (${error.name === 'AbortError' ? 'tiempo agotado' : error.message})`,
    }
  } finally {
    clearTimeout(temporizador)
  }
}

async function verificarEstadoBaseDatos() {
  const inicio = Date.now()
  try {
    const cliente = await poolBd.connect()
    await cliente.query('SELECT 1')
    cliente.release()
    estadoConexionBd.usandoPostgres = true

    return {
      activo: true,
      estado: 'ACTIVO (POSTGRESQL 16)',
      modo: 'postgresql',
      usando_postgres: true,
      motor: 'PostgreSQL 16',
      latencia_ms: Date.now() - inicio,
      detalle: 'Conexión principal a PostgreSQL 16 establecida y operativa.',
    }
  } catch {
    estadoConexionBd.usandoPostgres = false
    const mem = estadoConexionBd.memoria
    return {
      activo: true,
      estado: 'ACTIVO (MEMORIA LOCAL DE RESPALDO)',
      modo: 'memoria_local',
      usando_postgres: false,
      motor: 'Motor en Memoria Node.js (Fallback)',
      latencia_ms: Date.now() - inicio,
      registros_en_memoria: {
        usuarios: mem.usuarios.length,
        areas_capacitacion: mem.areas_capacitacion.length,
        solicitudes_personal: mem.solicitudes_personal.length,
        materiales_estudio: mem.materiales_estudio.length,
        sesiones_quiz: mem.sesiones_quiz.length,
      },
      detalle:
        'PostgreSQL no detectado en local; operando con almacén en memoria de Node.js.',
    }
  }
}

async function verificarEstadoIaOllama() {
  const inicio = Date.now()
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), 2500)

  try {
    const respuesta = await fetch(`${ajustes.URL_OLLAMA}/api/tags`, {
      method: 'GET',
      signal: controlador.signal,
    })
    if (!respuesta.ok) {
      throw new Error(`HTTP ${respuesta.status}`)
    }
    const datos = await respuesta.json()
    const modelosInstalados = Array.isArray(datos.models)
      ? datos.models.map((m) => m.name)
      : []
    const modeloConfiguradoDisponible = modelosInstalados.some(
      (nombre) =>
        nombre === ajustes.MODELO_OLLAMA ||
        nombre.startsWith(`${ajustes.MODELO_OLLAMA.split(':')[0]}`),
    )

    return {
      activo: true,
      ollama_en_linea: true,
      estado: modeloConfiguradoDisponible
        ? 'ACTIVO (OLLAMA + MODELO LISTO)'
        : 'ACTIVO (OLLAMA EN LÍNEA - MODELO POR DESCARGAR)',
      motor: 'Ollama LLM Server',
      url: ajustes.URL_OLLAMA,
      modelo_configurado: ajustes.MODELO_OLLAMA,
      modelo_disponible: modeloConfiguradoDisponible,
      modelos_detectados: modelosInstalados,
      latencia_ms: Date.now() - inicio,
      respaldo_adaptativo_activo: true,
      detalle: modeloConfiguradoDisponible
        ? `Servidor Ollama activo y modelo ${ajustes.MODELO_OLLAMA} disponible.`
        : `Servidor Ollama activo en ${ajustes.URL_OLLAMA}, usando respaldo local si falta el modelo ${ajustes.MODELO_OLLAMA}.`,
    }
  } catch {
    return {
      activo: true,
      ollama_en_linea: false,
      estado: 'ACTIVO (MOTOR IA LOCAL DE RESPALDO)',
      motor: 'Generador Adaptativo Local Node.js (Fallback sin Ollama)',
      url: ajustes.URL_OLLAMA,
      modelo_configurado: ajustes.MODELO_OLLAMA,
      modelo_disponible: false,
      modelos_detectados: [],
      latencia_ms: Date.now() - inicio,
      respaldo_adaptativo_activo: true,
      detalle: `Demonio Ollama no detectado en ${ajustes.URL_OLLAMA}; el motor local genera los quices interactivos a partir del material subido.`,
    }
  } finally {
    clearTimeout(temporizador)
  }
}

export async function obtenerDiagnosticoCompletoSistema() {
  const [frontend, db, ia] = await Promise.all([
    verificarEstadoFrontend(),
    verificarEstadoBaseDatos(),
    verificarEstadoIaOllama(),
  ])

  const backend = {
    activo: true,
    estado: 'ACTIVO',
    motor: 'Node.js + Express',
    version_node: process.version,
    url: `http://localhost:${ajustes.PUERTO_BACKEND}`,
    puerto: ajustes.PUERTO_BACKEND,
    tiempo_activo_segundos: Math.floor(process.uptime()),
    iniciado_en: fechaInicioServidor.toISOString(),
    rutas_registradas: [
      '/api/salud',
      '/api/sistema/estado',
      '/api/autenticacion',
      '/api/coordinador',
      '/api/aprendiz',
      '/api/metricas',
    ],
  }

  const todosOperativos =
    backend.activo && frontend.activo && db.activo && ia.activo

  return {
    estado_general: todosOperativos
      ? 'SISTEMA_COMPLETO_ACTIVO'
      : 'SISTEMA_PARCIALMENTE_ACTIVO',
    sistema_activo: todosOperativos,
    fecha_verificacion: new Date().toISOString(),
    resumen_componentes: {
      backend: backend.activo ? 'ACTIVO' : 'INACTIVO',
      frontend: frontend.activo ? 'ACTIVO' : 'INACTIVO',
      db: db.estado,
      ia: ia.estado,
    },
    componentes: {
      backend,
      frontend,
      db,
      ia,
    },
    // Campos de compatibilidad hacia atrás
    estado: 'operativo',
    motor_backend: backend.motor,
    base_datos: db.estado,
    modelo_ia_ollama: ajustes.MODELO_OLLAMA,
  }
}

aplicacionApi.use('/api/autenticacion', enrutadorAutenticacion)
aplicacionApi.use('/api/coordinador', enrutadorCoordinador)
aplicacionApi.use('/api/aprendiz', enrutadorAprendiz)
aplicacionApi.use('/api/metricas', enrutadorMetricas)

aplicacionApi.get('/api/salud', async (_req, res) => {
  const diagnostico = await obtenerDiagnosticoCompletoSistema()
  res.json(diagnostico)
})

aplicacionApi.get('/api/sistema/estado', async (_req, res) => {
  const diagnostico = await obtenerDiagnosticoCompletoSistema()
  res.json(diagnostico)
})

aplicacionApi.get('/', async (_req, res) => {
  const diagnostico = await obtenerDiagnosticoCompletoSistema()
  res.json(diagnostico)
})

function imprimirReporteConsolaSistema(diagnostico, intentoFrontend = 1) {
  const { backend, frontend, db, ia } = diagnostico.componentes
  console.log('======================================================================')
  console.log('📊 ESTADO INTEGRAL DEL SISTEMA (BACKEND · FRONTEND · DB · IA)')
  console.log('----------------------------------------------------------------------')
  console.log(
    `✅ [1/4 BACKEND]  : ${backend.estado} -> ${backend.motor} (${backend.url})`,
  )
  console.log(
    `${frontend.activo ? '✅' : '⏳'} [2/4 FRONTEND] : ${frontend.estado} -> ${frontend.motor} (${frontend.url})${!frontend.activo && intentoFrontend === 1 ? ' [Verificando arranque de Vite...]' : ''}`,
  )
  console.log(
    `✅ [3/4 DB]       : ${db.estado} -> ${db.detalle}`,
  )
  console.log(
    `${ia.ollama_en_linea ? '✅' : '🤖'} [4/4 IA]       : ${ia.estado} -> ${ia.detalle}`,
  )
  console.log('----------------------------------------------------------------------')
  console.log(
    `🌐 Diagnóstico JSON en vivo: http://localhost:${ajustes.PUERTO_BACKEND}/api/salud`,
  )
  console.log('======================================================================')
}

async function iniciarServidorNode() {
  await verificarConexionBaseDatos()
  await ejecutarSemillaInicial()

  aplicacionApi.listen(ajustes.PUERTO_BACKEND, '0.0.0.0', async () => {
    const diagnosticoInicial = await obtenerDiagnosticoCompletoSistema()
    imprimirReporteConsolaSistema(diagnosticoInicial, 1)

    // Si el Frontend (Vite) aún está terminando de compilar al arrancar en paralelo,
    // re-verificamos automáticamente a los 3.5 segundos para confirmar que ya está ACTIVO.
    if (!diagnosticoInicial.componentes.frontend.activo) {
      setTimeout(async () => {
        const diagnosticoActualizado = await obtenerDiagnosticoCompletoSistema()
        if (diagnosticoActualizado.componentes.frontend.activo) {
          console.log(
            `✅ [2/4 FRONTEND] : ACTIVO -> Vue 3 + Vite detectado en ${ajustes.URL_FRONTEND} (SISTEMA 100% OPERATIVO)`,
          )
        }
      }, 3500)
    }
  })
}

iniciarServidorNode()

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos la instancia de Express para pruebas o integración.
export default aplicacionApi
