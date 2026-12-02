// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/semilla_inicial.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Inicializa al arrancar el servidor Node.js:
//   1. Las tablas SQL en PostgreSQL 16 (si está conectado).
//   2. El catálogo de las 12 áreas operativas reales de Ontime.
//   3. Los usuarios oficiales solicitados (todos con contraseña inicial `123`):
//      - Supervisor / Velador: `jcandela@ontime.es`
//      - Formador: `kmrodriguez@ontime.es`
//      - Practicante: `practicante`
//      - Los 8 Coordinadores reales de Ontime con sus áreas asignadas.
//   4. Limpia materiales que versiones anteriores sembraron a partir del Plan de
//      12 días: el plan es la ESTRUCTURA de la app (`configuracion/plan_formacion.js`),
//      no material para la IA. La IA solo aprende de lo que sube el Formador.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `configuracion/base_datos.js`.
//   - Importa modelos desde: `usuario.js`, `area_material.js` y `evaluacion.js`.
//   - Es invocado al iniciar por: `backend/aplicacion/principal.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ejecutarConsulta, estadoConexionBd } ...`)
// importa el conector de PostgreSQL y el respaldo en memoria de Node.js.
import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import {
  SQL_CREAR_TABLAS_AREAS_MATERIALES,
  buscarAreaPorNombre,
  insertarAreaCapacitacion,
} from '../modelos/area_material.js'
import { SQL_CREAR_TABLAS_EVALUACION } from '../modelos/evaluacion.js'
import {
  RolUsuario,
  SQL_CREAR_TABLA_USUARIOS,
  actualizarPermisosYRolUsuario,
  buscarUsuarioPorIdentificador,
  insertarNuevoUsuario,
} from '../modelos/usuario.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí declaramos las 12 áreas reales de Ontime y las cuentas oficiales con clave "123".
const AREAS_REALES_ONTIME = [
  'Coca-Cola',
  'Acotral Fase Dos',
  'Acotral 1',
  'Siniestros',
  'Facturación',
  'ATC Padua',
  'Recogidas Centros Propios',
  'Centra 888',
  'ATC Colaborador',
  'Internacional',
  'Top',
  'Premium',
]

const USUARIOS_REALES_INICIALES = [
  // Supervisor, Formador y Practicante oficiales
  { identificador_acceso: 'jcandela@ontime.es', nombre_completo: 'Juan Sebastián Candela (Supervisor)', clave_acceso: '123', rol: RolUsuario.SUPERVISOR, areas_asignadas: [] },
  { identificador_acceso: 'kmrodriguez@ontime.es', nombre_completo: 'K. M. Rodríguez (Formador)', clave_acceso: '123', rol: RolUsuario.FORMADOR, areas_asignadas: [] },
  { identificador_acceso: 'practicante', nombre_completo: 'Practicante en Formación', clave_acceso: '123', rol: RolUsuario.APRENDIZ, areas_asignadas: [], tomar_en_cuenta_quiz_diario: true },
  // 8 Coordinadores reales de Ontime con sus áreas asignadas
  { identificador_acceso: 'jjbarros@ontime.es', nombre_completo: 'Jader Barros', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Coca-Cola', 'Acotral Fase Dos'] },
  { identificador_acceso: 'lereyes@ontime.es', nombre_completo: 'Luis Reyes', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Acotral 1'] },
  { identificador_acceso: 'scardenas@ontime.es', nombre_completo: 'Sebastián Cárdenas', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Siniestros', 'Facturación'] },
  { identificador_acceso: 'caranda@ontime.es', nombre_completo: 'Cipriano Aranda', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['ATC Padua'] },
  { identificador_acceso: 'nalexandra@ontime.es', nombre_completo: 'Alexandra Ávila', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Recogidas Centros Propios', 'Centra 888'] },
  { identificador_acceso: 'dlondono@ontime.es', nombre_completo: 'Diego Cárdenas', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['ATC Colaborador', 'Internacional'] },
  { identificador_acceso: 'jccanola@ontime.es', nombre_completo: 'Juan Camilo', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Top', 'Premium'] },
  { identificador_acceso: 'jsrico@ontime.es', nombre_completo: 'Jorge Mario Rico', clave_acceso: '123', rol: RolUsuario.COORDINADOR, areas_asignadas: ['Top', 'Premium'] },
]

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí creamos las tablas, las 12 áreas de Ontime y los usuarios oficiales.
export async function ejecutarSemillaInicial() {
  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(SQL_CREAR_TABLA_USUARIOS)
    await ejecutarConsulta(SQL_CREAR_TABLAS_AREAS_MATERIALES)
    await ejecutarConsulta(SQL_CREAR_TABLAS_EVALUACION)
  }

  for (const nombreArea of AREAS_REALES_ONTIME) {
    const existeArea = await buscarAreaPorNombre(nombreArea)
    if (!existeArea) {
      await insertarAreaCapacitacion({
        nombre_area: nombreArea,
        perfil_especifico: nombreArea,
        descripcion: `Operación ${nombreArea}`,
        habilidades_clave: '',
        caracteristicas_principales: '',
        cupos_requeridos: 0,
        alta_demanda_operativa: false,
        prioridad_refuerzo: false,
        nivel_importancia: 5,
        creado_por: 'ontime',
      })
    }
  }

  for (const datosUsuario of USUARIOS_REALES_INICIALES) {
    const existente = await buscarUsuarioPorIdentificador(datosUsuario.identificador_acceso)
    if (!existente) {
      await insertarNuevoUsuario(datosUsuario)
    } else if (Array.isArray(datosUsuario.areas_asignadas) && datosUsuario.areas_asignadas.length > 0) {
      await actualizarPermisosYRolUsuario(existente.id, {
        areas_asignadas: datosUsuario.areas_asignadas,
      })
    }
  }

  await limpiarMaterialesSembradosDelPlan()
}

// El Plan de 12 días no se usa como material de la IA. Si una versión anterior
// lo sembró como documentos, se eliminan para que la IA no se alimente de ellos.
async function limpiarMaterialesSembradosDelPlan() {
  if (estadoConexionBd.usandoPostgres) {
    await ejecutarConsulta(
      "DELETE FROM materiales_estudio WHERE nombre_archivo LIKE 'plan_formacion_dia_%'",
    )
    return
  }
  const lista = estadoConexionBd.memoria.materiales_estudio
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    if (/^plan_formacion_dia_\d+\.txt$/.test(String(lista[i].nombre_archivo || ''))) {
      lista.splice(i, 1)
    }
  }
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `ejecutarSemillaInicial` para invocarla en `principal.js`.
export default { ejecutarSemillaInicial }
