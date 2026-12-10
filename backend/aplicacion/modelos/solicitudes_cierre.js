// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/solicitudes_cierre.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Gestiona en Node.js las operaciones de base de datos para:
//   1. `solicitudes_personal`: Pedidos de personal por área y características
//      que realizan los Coordinadores de Ontime.
//   2. `observaciones_formador`: Seguimiento diario por practicante y área sugerida.
//   3. `ciclos_cerrados_espana`: Cierre de ciclo que borra las sesiones/preguntas
//      detalladas para ahorrar memoria y guarda el **Informe Oficial para España**.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ejecutarConsulta` y `estadoConexionBd` de: `configuracion/base_datos.js`.
//   - Es reexportado y utilizado por: `modelos/area_material.js` y `rutas/rutas_coordinador.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ejecutarConsulta, estadoConexionBd } ...`)
// importa el gestor de consultas SQL y memoria local de Node.js.
import { ejecutarConsulta, estadoConexionBd } from '../configuracion/base_datos.js'
import { siguienteIdMemoria } from './usuarios/criptografia_clave.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos el nombre por defecto para el formador cuando registra observaciones.
const NOMBRE_FORMADOR_POR_DEFECTO = 'K. M. Rodríguez (Formador)'

// [BLOQUE 3 - LÓGICA Y FUNCIONES (SOLICITUDES, OBSERVACIONES Y CIERRE ESPAÑA)]:
// Aquí insertamos pedidos de coordinadores, observaciones y cerramos ciclos liberando memoria.
export async function insertarSolicitudPersonal({
  area_id,
  coordinador_correo,
  coordinador_nombre,
  cantidad_personal,
  caracteristicas_personal,
}) {
  const idArea = Number(area_id)
  const cantidad = Math.max(1, Number(cantidad_personal || 1))
  const carac = String(caracteristicas_personal || '').trim()
  const correo = String(coordinador_correo || '').trim()
  const nombreCoord = String(coordinador_nombre || correo).trim()

  if (estadoConexionBd.usandoPostgres) {
    const areaRes = await ejecutarConsulta(
      'SELECT * FROM areas_capacitacion WHERE id = $1 LIMIT 1',
      [idArea],
    )
    const area = areaRes.rows[0]
    if (!area) throw new Error('El área seleccionada no existe.')

    const res = await ejecutarConsulta(
      `INSERT INTO solicitudes_personal
       (area_id, nombre_area, coordinador_correo, coordinador_nombre, cantidad_personal, caracteristicas_personal)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [idArea, area.nombre_area, correo, nombreCoord, cantidad, carac],
    )
    await ejecutarConsulta(
      `UPDATE areas_capacitacion
       SET cupos_requeridos = cupos_requeridos + $1, caracteristicas_principales = $2,
           habilidades_clave = CASE WHEN habilidades_clave = '' THEN $2 ELSE habilidades_clave END,
           alta_demanda_operativa = TRUE
       WHERE id = $3`,
      [cantidad, carac, idArea],
    )
    return res.rows[0]
  }

  const area = estadoConexionBd.memoria.areas_capacitacion.find((a) => a.id === idArea)
  if (!area) throw new Error('El área seleccionada no existe.')

  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.solicitudes_personal),
    area_id: idArea,
    nombre_area: area.nombre_area,
    coordinador_correo: correo,
    coordinador_nombre: nombreCoord,
    cantidad_personal: cantidad,
    caracteristicas_personal: carac,
    fecha_solicitud: new Date().toISOString(),
  }
  estadoConexionBd.memoria.solicitudes_personal.push(nueva)
  area.cupos_requeridos = Number(area.cupos_requeridos || 0) + cantidad
  area.caracteristicas_principales = carac
  if (!area.habilidades_clave) area.habilidades_clave = carac
  area.alta_demanda_operativa = true
  return nueva
}

export async function eliminarSolicitudPersonal(solicitudId) {
  const idNum = Number(solicitudId)
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM solicitudes_personal WHERE id = $1 RETURNING *',
      [idNum],
    )
    return res.rows[0] || null
  }
  const idx = estadoConexionBd.memoria.solicitudes_personal.findIndex((s) => s.id === idNum)
  if (idx === -1) return null
  return estadoConexionBd.memoria.solicitudes_personal.splice(idx, 1)[0]
}

export async function listarTodasLasSolicitudesPersonal() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM solicitudes_personal ORDER BY id DESC')
    return res.rows
  }
  return [...estadoConexionBd.memoria.solicitudes_personal].sort((a, b) => b.id - a.id)
}

export async function insertarObservacionFormador(datos) {
  const aprendizId = Number(datos.aprendiz_id)
  const dia = Math.min(12, Math.max(1, Number(datos.dia_organigrama || 1)))
  const formadorNombre = String(datos.formador_nombre || NOMBRE_FORMADOR_POR_DEFECTO)
  const fortalezas = String(datos.fortalezas_detectadas || '').trim()
  const aReforzar = String(datos.habilidades_a_reforzar || '').trim()
  const areaSugerida = String(datos.area_sugerida || '').trim()
  const observacion = String(datos.observacion_detallada || '').trim()

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO observaciones_formador
       (aprendiz_id, formador_nombre, dia_organigrama, fortalezas_detectadas, habilidades_a_reforzar, area_sugerida, observacion_detallada)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [aprendizId, formadorNombre, dia, fortalezas, aReforzar, areaSugerida, observacion],
    )
    return res.rows[0]
  }
  const nueva = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.observaciones_formador),
    aprendiz_id: aprendizId,
    formador_nombre: formadorNombre,
    dia_organigrama: dia,
    fortalezas_detectadas: fortalezas,
    habilidades_a_reforzar: aReforzar,
    area_sugerida: areaSugerida,
    observacion_detallada: observacion,
    fecha_registro: new Date().toISOString(),
  }
  estadoConexionBd.memoria.observaciones_formador.push(nueva)
  return nueva
}

export async function listarObservacionesPorAprendiz(aprendizId) {
  const idNum = Number(aprendizId)
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'SELECT * FROM observaciones_formador WHERE aprendiz_id = $1 ORDER BY dia_organigrama DESC, id DESC',
      [idNum],
    )
    return res.rows
  }
  return estadoConexionBd.memoria.observaciones_formador
    .filter((o) => o.aprendiz_id === idNum)
    .sort((a, b) => b.dia_organigrama - a.dia_organigrama || b.id - a.id)
}

export async function listarTodasLasObservaciones() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM observaciones_formador ORDER BY id DESC')
    return res.rows
  }
  return [...estadoConexionBd.memoria.observaciones_formador].sort((a, b) => b.id - a.id)
}

export async function guardarInformeCierreEspana(datos) {
  const resumenJson = JSON.stringify(datos.resumen_personal || [])
  const entregasJson = JSON.stringify(datos.entregas_por_coordinador || [])

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO ciclos_cerrados_espana
       (nombre_grupo, formador_responsable, total_evaluados, total_aprobados, promedio_general_porcentaje, resumen_personal_json, entregas_por_coordinador_json, observacion_calidad_espana)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        datos.nombre_grupo,
        datos.formador_responsable,
        Number(datos.total_evaluados || 0),
        Number(datos.total_aprobados || 0),
        Number(datos.promedio_general_porcentaje || 0),
        resumenJson,
        entregasJson,
        datos.observacion_calidad_espana || '',
      ],
    )
    await ejecutarConsulta('DELETE FROM preguntas_respondidas')
    await ejecutarConsulta('DELETE FROM sesiones_quiz')
    await ejecutarConsulta('DELETE FROM observaciones_formador')
    const fila = res.rows[0]
    return {
      ...fila,
      resumen_personal: JSON.parse(fila.resumen_personal_json || '[]'),
      entregas_por_coordinador: JSON.parse(fila.entregas_por_coordinador_json || '[]'),
    }
  }

  const nuevoInforme = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.ciclos_cerrados_espana),
    ...datos,
    resumen_personal_json: resumenJson,
    entregas_por_coordinador_json: entregasJson,
    fecha_cierre: new Date().toISOString(),
  }
  estadoConexionBd.memoria.ciclos_cerrados_espana.unshift(nuevoInforme)
  estadoConexionBd.memoria.preguntas_respondidas = []
  estadoConexionBd.memoria.sesiones_quiz = []
  estadoConexionBd.memoria.observaciones_formador = []
  return nuevoInforme
}

export async function listarInformesCierreEspana() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM ciclos_cerrados_espana ORDER BY id DESC')
    return res.rows.map((fila) => ({
      ...fila,
      resumen_personal: JSON.parse(fila.resumen_personal_json || '[]'),
      entregas_por_coordinador: JSON.parse(fila.entregas_por_coordinador_json || '[]'),
    }))
  }
  return estadoConexionBd.memoria.ciclos_cerrados_espana
}

export async function eliminarInformeCierreEspana(informeId) {
  const idNum = Number(informeId)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM ciclos_cerrados_espana WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rows.length > 0
  }
  const lista = estadoConexionBd.memoria.ciclos_cerrados_espana || []
  const idx = lista.findIndex((i) => Number(i.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos todas las funciones de solicitudes, observaciones e Informe España.
export default {
  insertarSolicitudPersonal,
  eliminarSolicitudPersonal,
  listarTodasLasSolicitudesPersonal,
  insertarObservacionFormador,
  listarObservacionesPorAprendiz,
  listarTodasLasObservaciones,
  guardarInformeCierreEspana,
  listarInformesCierreEspana,
  eliminarInformeCierreEspana,
}
