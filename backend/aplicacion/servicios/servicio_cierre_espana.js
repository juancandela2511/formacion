// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/servicio_cierre_espana.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Construye y guarda el **Informe Oficial para España** cuando el Formador
//   cierra un ciclo de capacitación grupal:
//   - Calcula el resumen de porcentaje con que pasó cada persona.
//   - Vincula a qué Coordinador de Ontime y área se entrega cada candidato.
//   - Certifica que la calidad del personal cumple con las características
//     pedidas y elimina el historial de sesiones/preguntas para ahorrar memoria.
//
// ¿Con qué otros archivos se conecta?
//   - Importa modelos de: `area_material.js` y `usuario.js`.
//   - Importa `construirReporteMetricasAprendiz` de: `servicios/motor_metricas.js`.
//   - Es utilizado por: `rutas/rutas_coordinador.js`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { guardarInformeCierreEspana, ... }`)
// importa las funciones de persistencia de cierre y lectura de solicitudes.
import {
  guardarInformeCierreEspana,
  listarTodasLasSolicitudesPersonal,
} from '../modelos/area_material.js'
import { RolUsuario, listarTodosLosUsuarios } from '../modelos/usuario.js'
import { construirReporteMetricasAprendiz } from './motor_metricas.js'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos el umbral porcentual de aprobación estándar para entrega (70%).
const UMBRAL_PORCENTAJE_CALIDAD = 70

// [BLOQUE 3 - LÓGICA Y FUNCIONES (CONSOLIDACIÓN DE INFORME Y AHORRO DE MEMORIA)]:
// Aquí cruzamos el desempeño de cada practicante con el coordinador de su área destino.
export async function procesarCierreCicloEspana(cuerpo = {}) {
  const nombreGrupo = String(
    cuerpo.nombre_grupo || `Ciclo Ontime — ${new Date().toLocaleDateString('es-ES')}`,
  ).trim()
  const formadorResponsable = String(
    cuerpo.formador_responsable || 'K. M. Rodríguez (Formador)',
  ).trim()
  const observacionCalidad = String(
    cuerpo.observacion_calidad_espana ||
      'El personal entregado cumple con el perfil, métricas de evaluación y características operativas solicitadas por los Coordinadores de Ontime.',
  ).trim()

  const usuarios = await listarTodosLosUsuarios()
  const aprendices = usuarios.filter(
    (u) => u.rol === RolUsuario.APRENDIZ || u.rol === RolUsuario.COLABORADOR,
  )
  const coordinadores = usuarios.filter((u) => u.rol === RolUsuario.COORDINADOR)
  const solicitudes = await listarTodasLasSolicitudesPersonal()

  const resumenPersonal = []
  for (const ap of aprendices) {
    const rep = await construirReporteMetricasAprendiz(ap)
    const porcentajeGlobal =
      rep.total_preguntas_respondidas > 0
        ? Number((((rep.total_aciertos || 0) / rep.total_preguntas_respondidas) * 100).toFixed(1))
        : Number(Math.min(100, (rep.puntaje_actual / Math.max(1, rep.puntaje_meta)) * 100).toFixed(1))

    const areaDestino =
      rep.area_sugerida_formador ||
      (rep.area_mayor_afinidad && !rep.area_mayor_afinidad.startsWith('Por determinar')
        ? rep.area_mayor_afinidad
        : 'Por asignar')

    const coordReceptor = coordinadores.find((c) =>
      (c.areas_asignadas || []).some((a) => a.toLowerCase() === areaDestino.toLowerCase()),
    )
    const pedidoArea = solicitudes.find(
      (s) => s.nombre_area.toLowerCase() === areaDestino.toLowerCase(),
    )
    const aprobado = porcentajeGlobal >= UMBRAL_PORCENTAJE_CALIDAD || rep.aprobado_para_ingreso

    resumenPersonal.push({
      aprendiz_id: rep.aprendiz_id,
      cedula: rep.cedula,
      nombre_completo: rep.nombre_completo,
      porcentaje_aprobacion: porcentajeGlobal,
      puntaje_final: rep.puntaje_actual,
      aprobado,
      area_entrega: areaDestino,
      entregado_a_coordinador: coordReceptor
        ? `${coordReceptor.nombre_completo} (${coordReceptor.identificador_acceso})`
        : 'Coordinación General Ontime España',
      caracteristicas_solicitadas: pedidoArea
        ? pedidoArea.caracteristicas_personal
        : 'Estándar Operativo Ontime',
      cumple_calidad_exigida: aprobado
        ? 'SÍ — Calidad verificada conforme a la demanda'
        : 'Requiere refuerzo adicional',
    })
  }

  const totalEvaluados = resumenPersonal.length
  const totalAprobados = resumenPersonal.filter((p) => p.aprobado).length
  const promedioGeneral =
    totalEvaluados > 0
      ? Number(
          (resumenPersonal.reduce((acc, p) => acc + p.porcentaje_aprobacion, 0) / totalEvaluados).toFixed(1),
        )
      : 0

  const mapaEntregas = {}
  for (const item of resumenPersonal) {
    const clave = `${item.area_entrega}:::${item.entregado_a_coordinador}`
    if (!mapaEntregas[clave]) {
      mapaEntregas[clave] = {
        area: item.area_entrega,
        coordinador_destino: item.entregado_a_coordinador,
        caracteristicas_exigidas: item.caracteristicas_solicitadas,
        cantidad_entregada: 0,
        personal: [],
      }
    }
    mapaEntregas[clave].cantidad_entregada += 1
    mapaEntregas[clave].personal.push(`${item.nombre_completo} (${item.porcentaje_aprobacion}%)`)
  }

  return guardarInformeCierreEspana({
    nombre_grupo: nombreGrupo,
    formador_responsable: formadorResponsable,
    total_evaluados: totalEvaluados,
    total_aprobados: totalAprobados,
    promedio_general_porcentaje: promedioGeneral,
    resumen_personal: resumenPersonal,
    entregas_por_coordinador: Object.values(mapaEntregas),
    observacion_calidad_espana: observacionCalidad,
  })
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí entregamos `procesarCierreCicloEspana` para `rutas_coordinador.js`.
export default { procesarCierreCicloEspana }
