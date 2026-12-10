// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/servicios/api/api_usuarios_areas.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Agrupa los métodos HTTP para autenticación JWT, gestión de cuentas y
//   permisos por rol, administración de áreas operativas, solicitudes de
//   personal de Coordinadores y carga/extracción de materiales para la IA.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `peticionHttp` y `guardarTokenJwt` desde: `./http_base.ts`.
//   - Importa los contratos desde: `../../tipos/modelos.ts`.
//   - Integrado en: `frontend/src/servicios/cliente_api.ts`.
// ==============================================================================

import type {
  AreaCapacitacion,
  DatosCrearArea,
  DatosCrearUsuario,
  MaterialEstudio,
  RespuestaInicioSesion,
  RolUsuario,
  SolicitudPersonalArea,
  TipoRecursoEstudio,
  UsuarioAutenticado,
} from '../../tipos/modelos'
import { guardarTokenJwt, peticionHttp } from './http_base'

// [BLOQUE 1 - ENDPOINTS DE AUTENTICACIÓN, ROLES, ÁREAS Y DOCUMENTOS IA]:
export const apiUsuariosAreas = {
  async iniciarSesion(identificador_acceso: string, clave_acceso: string) {
    const respuesta = await peticionHttp<RespuestaInicioSesion>(
      '/api/autenticacion/iniciar-sesion',
      {
        method: 'POST',
        body: JSON.stringify({ identificador_acceso, clave_acceso }),
      },
    )
    guardarTokenJwt(respuesta.token || respuesta.token_simulado)
    return respuesta
  },

  crearUsuario(datos: DatosCrearUsuario) {
    return peticionHttp<UsuarioAutenticado>('/api/autenticacion/usuarios', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  actualizarPermisosUsuario(
    usuarioId: number,
    datos: {
      rol?: RolUsuario
      activo?: boolean
      permisos?: string[]
      areas_asignadas?: string[]
      area_sugerida_formador?: string
      tomar_en_cuenta_quiz_diario?: boolean
    },
  ) {
    return peticionHttp<UsuarioAutenticado>(
      `/api/autenticacion/usuarios/${usuarioId}/permisos`,
      {
        method: 'PUT',
        body: JSON.stringify(datos),
      },
    )
  },

  editarUsuarioCompleto(
    usuarioId: number,
    datos: {
      identificador_acceso?: string
      nombre_completo?: string
      clave_acceso?: string
      rol?: RolUsuario
      activo?: boolean
      permisos?: string[]
      areas_asignadas?: string[]
      area_sugerida_formador?: string
      tomar_en_cuenta_quiz_diario?: boolean
    },
  ) {
    return peticionHttp<UsuarioAutenticado>(
      `/api/autenticacion/usuarios/${usuarioId}`,
      {
        method: 'PUT',
        body: JSON.stringify(datos),
      },
    )
  },

  eliminarUsuario(usuarioId: number) {
    return peticionHttp<{ eliminado: boolean; id: number }>(
      `/api/autenticacion/usuarios/${usuarioId}`,
      { method: 'DELETE' },
    )
  },

  listarUsuarios(incluirClaves = false) {
    return peticionHttp<UsuarioAutenticado[]>(
      `/api/autenticacion/usuarios${incluirClaves ? '?incluir_claves=true' : ''}`,
    )
  },

  listarAreas() {
    return peticionHttp<AreaCapacitacion[]>('/api/coordinador/areas')
  },

  crearAreaCapacitacion(datos: DatosCrearArea) {
    return peticionHttp<AreaCapacitacion>('/api/coordinador/areas', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  editarAreaCapacitacion(areaId: number, nombre_area: string) {
    return peticionHttp<AreaCapacitacion>(`/api/coordinador/areas/${areaId}`, {
      method: 'PUT',
      body: JSON.stringify({ nombre_area }),
    })
  },

  actualizarPrioridadArea(areaId: number, datos: Record<string, unknown>) {
    return peticionHttp<AreaCapacitacion>(
      `/api/coordinador/areas/${areaId}/prioridad`,
      {
        method: 'PUT',
        body: JSON.stringify(datos),
      },
    )
  },

  crearSolicitudPersonal(datos: {
    area_id: number
    coordinador_correo: string
    coordinador_nombre: string
    cantidad_personal: number
    caracteristicas_personal: string
  }) {
    return peticionHttp<SolicitudPersonalArea>('/api/coordinador/solicitudes', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarSolicitudPersonal(solicitudId: number) {
    return peticionHttp<{ eliminada: boolean; id: number }>(
      `/api/coordinador/solicitudes/${solicitudId}`,
      { method: 'DELETE' },
    )
  },

  cargarMaterialEstudio(datos: {
    area_id: number
    dia_organigrama: number
    titulo_documento: string
    tema_especifico: string
    contenido_texto: string
    tipo_recurso?: TipoRecursoEstudio
    nombre_archivo?: string
    archivo_base64?: string
    es_transversal?: boolean
    areas_aplicacion?: string[]
    temas_vinculados?: string[]
    subtema?: string
    palabras_clave?: string
    tipo_documento_objetivo?: string
    audiencia_roles?: string[]
    creado_por?: string
  }) {
    return peticionHttp<MaterialEstudio>('/api/coordinador/materiales', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  extraerTextoPdf(archivo_base64: string) {
    return peticionHttp<{ texto: string; longitud: number }>(
      '/api/coordinador/extraer-texto-pdf',
      {
        method: 'POST',
        body: JSON.stringify({ archivo_base64 }),
      },
    )
  },

  extraerTextoArchivo(datos: {
    archivo_base64: string
    nombre_archivo: string
    tipo_mime?: string
  }) {
    return peticionHttp<{
      texto: string
      longitud: number
      tipo_detectado: string
      aviso?: string
      modelo_vision?: string
    }>('/api/coordinador/extraer-texto-archivo', {
      method: 'POST',
      body: JSON.stringify(datos),
    })
  },

  eliminarMaterialEstudio(materialId: number) {
    return peticionHttp<{ eliminado: boolean; id: number; mensaje: string }>(
      `/api/coordinador/materiales/${materialId}`,
      { method: 'DELETE' },
    )
  },
}
