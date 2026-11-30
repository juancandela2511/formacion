// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/configuracion/ajustes.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Lee y centraliza todas las variables de entorno del servidor Node.js
//   (puerto HTTP, cadena de conexión a PostgreSQL 16, URL de Ollama, modelo
//   `qwen2.5:3b` y puntaje meta de aprobación).
//
// ¿Con qué otros archivos se conecta?
//   - Importa `dotenv` desde: `backend/package.json`.
//   - Es utilizado por:
//     * `backend/aplicacion/configuracion/base_datos.js`
//     * `backend/aplicacion/servicios/servicio_ollama.js`
//     * `backend/aplicacion/servicios/motor_metricas.js`
//     * `backend/aplicacion/principal.js`
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import dotenv from 'dotenv'`) carga la librería
// que lee el archivo `.env` y lo inyecta en `process.env` de Node.js.
import dotenv from 'dotenv'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí inicializamos la lectura de variables de entorno del sistema operativo.
dotenv.config()

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí normalizamos la URL de PostgreSQL (por si viene con prefijo de otro
// driver) y construimos el objeto inmutable de ajustes del servidor Node.js.
const urlCrudaBd =
  process.env.URL_BASE_DATOS ||
  'postgresql://admin_capacitacion:clave_segura_123@localhost:5432/bd_capacitacion_ia'

const urlNormalizadaBd = urlCrudaBd

export const ajustes = {
  NOMBRE_PROYECTO: 'Plataforma Empresarial de Evaluación Adaptativa con IA (Node.js + Vue 3)',
  VERSION_API: '1.0.0',
  PUERTO_BACKEND: Number(process.env.PUERTO_BACKEND || 8000),
  PUERTO_FRONTEND: Number(process.env.PUERTO_FRONTEND || 5173),
  URL_FRONTEND:
    process.env.URL_FRONTEND ||
    `http://localhost:${Number(process.env.PUERTO_FRONTEND || 5173)}`,
  URL_BASE_DATOS: urlNormalizadaBd,
  URL_OLLAMA: process.env.URL_OLLAMA || 'http://localhost:11434',
  MODELO_OLLAMA: process.env.MODELO_OLLAMA || 'qwen2.5:3b',
  CLAVE_SECRETA_JWT:
    process.env.CLAVE_SECRETA_JWT || 'secreto_super_seguro_empresarial_2026',
  PUNTAJE_META_APROBACION: Number(process.env.PUNTAJE_META_APROBACION || 500),
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos `ajustes` para que cualquier módulo de Node.js lo consulte.
export default ajustes
