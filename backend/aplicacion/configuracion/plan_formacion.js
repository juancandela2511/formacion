// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/configuracion/plan_formacion.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define la ESTRUCTURA de la aplicación: el Plan de Formación Robusto de
//   12 días y la Evaluación Teórico-Práctica Eliminatoria.
//   - NO es material para la IA (la IA solo aprende de lo que sube el Formador).
//   - Organiza los días de quiz, la carga de material por día, el progreso de
//     cada practicante y el motor de analítica (qué componente evalúa cada día,
//     pesos y notas mínimas para la certificación).
//
// ¿Con qué otros archivos se conecta?
//   - Es utilizado por: `servicios/motor_metricas.js`, `servicios/motor_analitica.js`,
//     `rutas/rutas_coordinador.js` y `servicios/servicio_ollama.js`.
// ==============================================================================

export const TOTAL_DIAS_PLAN = 12
export const NOTA_MINIMA_GLOBAL = 85

export const PLAN_FORMACION_12_DIAS = [
  { dia: 1, modulo: 'Inducción y contexto logístico', contenidos_principales: 'Ontime, funciones del gestor, geografía de España, provincias, códigos postales y horarios.', evidencia_practica: 'Identifica correctamente los actores, las zonas y los conceptos básicos del servicio.', componente_codigo: 'teoria_aplicada' },
  { dia: 2, modulo: 'Fundamentos logísticos y líneas de servicio', contenidos_principales: 'Logística integral, recogidas, entregas, tránsito, expediciones y diferencias entre XS, XP y XL.', evidencia_practica: 'Resuelve casos y selecciona correctamente el servicio aplicable.', componente_codigo: 'teoria_aplicada' },
  { dia: 3, modulo: 'Sistema Alina — XS', contenidos_principales: 'Navegación, búsqueda de envíos, estados, seguimiento, histórico y trazabilidad.', evidencia_practica: 'Localiza un envío, interpreta su estado y explica el siguiente paso.', componente_codigo: 'practica_aplicativo' },
  { dia: 4, modulo: 'Gestión de incidencias XS', contenidos_principales: 'Tipos de incidencias, actuaciones, devoluciones, pendientes de llegada y comentarios de delegaciones.', evidencia_practica: 'Diagnostica incidencias y determina la actuación correcta según el procedimiento.', componente_codigo: 'practica_aplicativo' },
  { dia: 5, modulo: 'Recogidas, creación y filtros XS', contenidos_principales: 'Creación de envíos y recogidas, horarios, recogidas fijas, filtros e informes operativos.', evidencia_practica: 'Ejecuta una gestión simulada y selecciona los filtros adecuados sin errores críticos.', componente_codigo: 'practica_aplicativo' },
  { dia: 6, modulo: 'Sistema Padua — recogidas XP/XL', contenidos_principales: 'Navegación, gestión de recogidas, recogidas manuales, servicios directos y horarios.', evidencia_practica: 'Gestiona solicitudes y valida los datos necesarios antes de ejecutar.', componente_codigo: 'practica_aplicativo' },
  { dia: 7, modulo: 'Expediciones XP/XL', contenidos_principales: 'Histórico, bultos, tracking, eventos, POD, incidencias, viajes y devoluciones.', evidencia_practica: 'Consulta expediciones, interpreta eventos y documenta la actuación correspondiente.', componente_codigo: 'practica_aplicativo' },
  { dia: 8, modulo: 'Atención al cliente y aplicativos', contenidos_principales: 'Genesys, correo, documentación de consulta, comunicación y registro de gestiones.', evidencia_practica: 'Resuelve simulaciones de llamadas y redacta correos claros y completos.', componente_codigo: 'comunicacion_cliente' },
  { dia: 9, modulo: 'Operativas específicas de clientes', contenidos_principales: 'Clientes Top y otros segmentos, delegaciones, gestores, KAM, intranet y procedimientos particulares.', evidencia_practica: 'Encuentra y aplica la normativa específica correcta.', componente_codigo: 'teoria_aplicada' },
  { dia: 10, modulo: 'Simulación integral de operación', contenidos_principales: 'Combinación de incidencias, recogidas, expediciones, correos, llamadas y prioridades.', evidencia_practica: 'Gestiona individualmente una cola de casos con precisión y trazabilidad.', componente_codigo: 'simulacion_integral' },
  { dia: 11, modulo: 'Evaluación diagnóstica y refuerzo', contenidos_principales: 'Identificación de brechas individuales y refuerzo dirigido por competencia.', evidencia_practica: 'Supera nuevamente las pruebas de las habilidades que no había demostrado.', componente_codigo: 'simulacion_integral' },
  { dia: 12, modulo: 'Certificación final', contenidos_principales: 'Examen teórico, ejercicios en aplicativos, casos integrados y comunicación con clientes.', evidencia_practica: 'Obtiene la nota mínima y supera todos los criterios eliminatorios.', componente_codigo: 'simulacion_integral' },
]

export const MATRIZ_EVALUACION_ELIMINATORIA = [
  { codigo: 'teoria_aplicada', componente: 'Teoría aplicada', prueba_propuesta: '40 preguntas sobre procesos, estados, aplicativos, normativa, prioridades y resolución de situaciones.', peso_porcentaje: 20, nota_minima_exigida: 85, criterio_aprobacion: 'Demuestra comprensión y capacidad para aplicar los procedimientos, no solo memorizar conceptos.', dias_asociados: [1, 2, 9] },
  { codigo: 'practica_aplicativo', componente: 'Práctica en aplicativo', prueba_propuesta: '8 tareas individuales de búsqueda, trazabilidad, incidencias, recogidas, expediciones, filtros y registro.', peso_porcentaje: 30, nota_minima_exigida: 90, criterio_aprobacion: 'Ejecuta correctamente las tareas sin errores críticos y deja la trazabilidad completa.', dias_asociados: [3, 4, 5, 6, 7] },
  { codigo: 'simulacion_integral', componente: 'Simulación integral', prueba_propuesta: '3 casos completos: entrega demorada, solicitud de recogida e incidencia que puede requerir escalado.', peso_porcentaje: 35, nota_minima_exigida: 85, criterio_aprobacion: 'Diagnostica, consulta, decide, actúa, registra, comunica y cierra correctamente.', dias_asociados: [10, 11, 12] },
  { codigo: 'comunicacion_cliente', componente: 'Comunicación con el cliente', prueba_propuesta: '2 simulaciones de atención y 1 correo electrónico.', peso_porcentaje: 15, nota_minima_exigida: 80, criterio_aprobacion: 'Escucha, formula preguntas adecuadas, comunica hechos verificados y gestiona expectativas.', dias_asociados: [8] },
]

export function obtenerModuloDelDia(dia) {
  return PLAN_FORMACION_12_DIAS.find((p) => p.dia === Number(dia)) || null
}

export function obtenerComponenteDelDia(dia) {
  const modulo = obtenerModuloDelDia(dia)
  return MATRIZ_EVALUACION_ELIMINATORIA.find((c) => c.codigo === modulo?.componente_codigo) || null
}

export default {
  TOTAL_DIAS_PLAN,
  NOTA_MINIMA_GLOBAL,
  PLAN_FORMACION_12_DIAS,
  MATRIZ_EVALUACION_ELIMINATORIA,
  obtenerModuloDelDia,
  obtenerComponenteDelDia,
}
