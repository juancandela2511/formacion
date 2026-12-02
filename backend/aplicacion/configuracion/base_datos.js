// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/configuracion/base_datos.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Administra la conexión del Backend Node.js con PostgreSQL 16 y el almacén
//   en memoria local para usuarios reales, áreas de Ontime, solicitudes de
//   personal por área, documentos, quices, observaciones e informes de cierre
//   de ciclo para España.
// ==============================================================================

import pg from 'pg'
import { ajustes } from './ajustes.js'

const { Pool } = pg

export const poolBd = new Pool({
  connectionString: ajustes.URL_BASE_DATOS,
  connectionTimeoutMillis: 5000,
})

export const estadoConexionBd = {
  usandoPostgres: false,
  memoria: {
    usuarios: [],
    areas_capacitacion: [],
    solicitudes_personal: [],
    materiales_estudio: [],
    sesiones_quiz: [],
    preguntas_respondidas: [],
    observaciones_formador: [],
    ciclos_cerrados_espana: [],
    modulos_contenido_bloques: [
      {
        id: 1,
        area_id: 1,
        nombre_area: 'Coca-Cola',
        dia_organigrama: 3,
        tema: 'Sistema Alina — Trazabilidad y Gestión XS',
        titulo: 'Módulo Interactivo: Trazabilidad, Documentación y Juego de Flujo XS',
        creado_por: 'K. M. Rodríguez',
        fecha_creacion: new Date().toISOString(),
        bloques: [
          {
            id: 'b1',
            tipo: 'texto',
            subtitulo: 'Protocolo de Validación de Expedición en Alina XS',
            contenido:
              '1. Consultar el envío por código de expedición o referencia de cliente.\n2. Verificar el último estado de tránsito y delegación responsable.\n3. Documentar en comentarios internos cualquier novedad antes de escalar.',
          },
          {
            id: 'b2',
            tipo: 'juego_ordenar',
            subtitulo: 'Juego por Bloques: Ordena los 4 pasos del protocolo ante una entrega demorada',
            pasos_orden_correcto: [
              'Localizar la expedición en Alina XS y verificar último escaneo de delegación',
              'Validar si existe incidencia abierta o comentario de ruta del conductor',
              'Registrar actuación y contactar a la delegación responsable con SLA activo',
              'Confirmar solución al cliente con hechos verificados y trazabilidad completa',
            ],
          },
          {
            id: 'b3',
            tipo: 'juego_emparejar',
            subtitulo: 'Juego de Relacionar: Aplicativo / Estado vs. Acción Operativa',
            pares: [
              {
                concepto: 'Alina — Línea XS',
                definicion: 'Seguimiento de paquetería pequeña, estados e incidencias XS',
              },
              {
                concepto: 'Padua — Líneas XP / XL',
                definicion: 'Gestión de recogidas manuales, paletería y servicios directos',
              },
              {
                concepto: 'POD (Proof of Delivery)',
                definicion: 'Albarán o comprobante firmado que certifica la entrega efectiva',
              },
            ],
          },
        ],
      },
    ],
    consultas_frecuentes_ia: [
      {
        clave: '¿cuáles son los protocolos clave de validación y trazabilidad en alina xs?',
        pregunta: '¿Cuáles son los protocolos clave de validación y trazabilidad en Alina XS?',
        total_consultas: 14,
      },
      {
        clave: '¿cómo gestionar una incidencia de entrega demorada y escalamiento con sla?',
        pregunta: '¿Cómo gestionar una incidencia de entrega demorada y escalamiento con SLA?',
        total_consultas: 11,
      },
      {
        clave: '¿qué diferencias operativas existen entre los servicios xs, xp y xl en padua?',
        pregunta: '¿Qué diferencias operativas existen entre los servicios XS, XP y XL en Padua?',
        total_consultas: 9,
      },
      {
        clave: '¿cuál es la estructura obligatoria para responder un correo corporativo a cliente?',
        pregunta: '¿Cuál es la estructura obligatoria para responder un correo corporativo a cliente?',
        total_consultas: 7,
      },
    ],
    configuracion_formacion: {
      preguntas_por_quiz_diario: 5,
      evaluaciones_diarias_activas: true,
      dias_habilitados: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      evaluacion_final_disponible: true,
      modo_quiz_diario: 'todos_temas_dia',
      material_diario_id: null,
    },
    publicaciones_video: [],
    publicaciones_muro: [],
    eventos_notificacion: [],
    confirmaciones_lectura_publicacion: [],
  },
}

export async function verificarConexionBaseDatos() {
  try {
    const cliente = await poolBd.connect()
    await cliente.query('SELECT 1')
    cliente.release()
    estadoConexionBd.usandoPostgres = true
    console.log('✅ [Base de Datos]: Conectado exitosamente a PostgreSQL 16.')
    return true
  } catch {
    estadoConexionBd.usandoPostgres = false
    console.warn(
      '⚠️ [Base de Datos]: PostgreSQL no detectado en local. Activando motor en memoria de Node.js.',
    )
    return false
  }
}

export async function ejecutarConsulta(textoSql, parametros = []) {
  return poolBd.query(textoSql, parametros)
}

export default {
  poolBd,
  estadoConexionBd,
  verificarConexionBaseDatos,
  ejecutarConsulta,
}
