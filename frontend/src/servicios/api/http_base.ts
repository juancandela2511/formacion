// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/http_base.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Implementa el núcleo HTTP (`fetch`) del Frontend Vue 3:
//   - Resuelve dinámicamente la URL del Backend Node.js adaptando `localhost`
//     a la IP de red local (ej. `192.168.x.x`) cuando se accede desde otro equipo.
//   - Inyecta automáticamente el token JWT (`Authorization: Bearer <token>`)
//     almacenado al iniciar sesión.
//   - Traduce fallos crudos de red (`Failed to fetch`) y tiempos de espera
//     agotados a mensajes ejecutivos claros en español.
//
// ¿Con qué otros archivos se conecta?
//   - Utilizado por todos los submódulos en `frontend/src/servicios/api/`.
//   - Sincroniza el token JWT con `frontend/src/estados/sesion_usuario.ts`.
// ==============================================================================

// [BLOQUE 1 - CONSTANTES Y GESTIÓN DE TOKEN JWT]:
// Clave de almacenamiento local para persistir el token firmado del servidor.
export const CLAVE_TOKEN_JWT = 'token_jwt_capacitacion_ia'

export function guardarTokenJwt(token?: string | null): void {
  if (!token) return
  try {
    localStorage.setItem(CLAVE_TOKEN_JWT, token)
  } catch {
    // Ignorar si el almacenamiento del navegador está restringido
  }
}

export function leerTokenJwt(): string | null {
  try {
    return localStorage.getItem(CLAVE_TOKEN_JWT)
  } catch {
    return null
  }
}

export function limpiarTokenJwt(): void {
  try {
    localStorage.removeItem(CLAVE_TOKEN_JWT)
  } catch {
    // Ignorar errores de almacenamiento
  }
}

// [BLOQUE 2 - RESOLUCIÓN INTELIGENTE DE URL EN LOCALHOST Y RED LAN]:
// Si el contenedor se compiló con `http://localhost:PUERTO` pero el usuario abre
// la web desde la IP del servidor LAN, adapta el hostname automáticamente.
const ENV_URL_API = (import.meta as unknown as { env?: Record<string, string> }).env
  ?.VITE_URL_API

export function resolverUrlBaseApi(): string {
  const hostNavegador =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost'
  const protocoloNavegador =
    typeof window !== 'undefined' && window.location.protocol
      ? window.location.protocol
      : 'http:'
  const puertoNavegador =
    typeof window !== 'undefined' ? window.location.port : ''
  const esHostRemoto =
    hostNavegador !== 'localhost' && hostNavegador !== '127.0.0.1'
  const esIpLocal = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostNavegador)
  const esTunelODominioExterno =
    protocoloNavegador === 'https:' ||
    /\.trycloudflare\.com$/i.test(hostNavegador) ||
    (esHostRemoto && !esIpLocal && !puertoNavegador)

  if (ENV_URL_API === 'MISMO_ORIGEN') return ''
  if (esTunelODominioExterno) return ''

  if (ENV_URL_API) {
    if (
      esHostRemoto &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(ENV_URL_API)
    ) {
      return ENV_URL_API.replace(
        /^(https?:\/\/)(localhost|127\.0\.0\.1)/i,
        `$1${hostNavegador}`,
      )
    }
    return ENV_URL_API
  }
  return esHostRemoto
    ? `${protocoloNavegador}//${hostNavegador}:8000`
    : 'http://localhost:8000'
}

export const URL_BASE_API: string = resolverUrlBaseApi()

// [BLOQUE 3 - CLIENTE FETCH CENTRALIZADO CON TIMEOUT Y SEGURIDAD]:
// Ejecuta peticiones JSON tipadas con control de aborto y mensajes claros.
export async function peticionHttp<T>(
  ruta: string,
  opciones: RequestInit = {},
  timeoutMs = 95000,
): Promise<T> {
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs)
  const token = leerTokenJwt()

  const cabeceras: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((opciones.headers as Record<string, string>) || {}),
  }

  try {
    const respuesta = await fetch(`${URL_BASE_API}${ruta}`, {
      ...opciones,
      headers: cabeceras,
      signal: opciones.signal || controlador.signal,
    })

    if (!respuesta.ok) {
      const err = await respuesta.json().catch(() => ({}))
      throw new Error(
        err.detail || `El servidor respondió con código HTTP ${respuesta.status}.`,
      )
    }

    return (await respuesta.json()) as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(
        'La operación tardó más de lo esperado. Verifica la carga del servidor o intenta nuevamente.',
      )
    }
    if (
      error instanceof TypeError &&
      /fetch|network|failed/i.test(error.message)
    ) {
      throw new Error(
        `No fue posible conectar con el servidor (${URL_BASE_API || 'API'}). Verifica la red o que el servicio backend esté en ejecución.`,
      )
    }
    throw error
  } finally {
    clearTimeout(temporizador)
  }
}
