// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/vistas/aprendiz/matriz_plan_12_dias.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Fuente única de verdad en el frontend para la estructura curricular del Plan
//   de Formación de 12 Días de Ontime / Contigo Call Center y la matriz de
//   evaluación teórico-práctica eliminatoria.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../../componentes/quices/SelectorMatrizEvaluaciones.vue`,
//     `../../componentes/ModuloQuicesFormador.vue` y `./RutaProgreso12Dias.vue`.
// ==============================================================================

// [BLOQUE 1 - CONTRATOS CURRICULARES]:
export interface DiaPlanFormacion {
  dia: number
  modulo: string
  contenidos: string
  evidencia: string
}

export interface CriterioEvaluacionEliminatoria {
  componente: string
  prueba: string
  peso: string
  minima: string
  criterio: string
}

// [BLOQUE 2 - PLAN OFICIAL DE 12 DÍAS]:
export const PLAN_FORMACION_12_DIAS: DiaPlanFormacion[] = [
  {
    dia: 1,
    modulo: 'Inducción y contexto logístico',
    contenidos: 'Ontime, funciones del gestor, geografía de España, provincias, códigos postales y horarios.',
    evidencia: 'Identifica correctamente los actores, las zonas y los conceptos básicos del servicio.',
  },
  {
    dia: 2,
    modulo: 'Fundamentos logísticos y líneas de servicio',
    contenidos: 'Logística integral, recogidas, entregas, tránsito, expediciones y diferencias entre XS, XP y XL.',
    evidencia: 'Resuelve casos y selecciona correctamente el servicio aplicable.',
  },
  {
    dia: 3,
    modulo: 'Sistema Alina — XS',
    contenidos: 'Navegación, búsqueda de envíos, estados, seguimiento, histórico y trazabilidad.',
    evidencia: 'Localiza un envío, interpreta su estado y explica el siguiente paso.',
  },
  {
    dia: 4,
    modulo: 'Gestión de incidencias XS',
    contenidos: 'Tipos de incidencias, actuaciones, devoluciones, pendientes de llegada y comentarios de delegaciones.',
    evidencia: 'Diagnostica incidencias y determina la actuación correcta según el procedimiento.',
  },
  {
    dia: 5,
    modulo: 'Recogidas, creación y filtros XS',
    contenidos: 'Creación de envíos y recogidas, horarios, recogidas fijas, filtros e informes operativos.',
    evidencia: 'Ejecuta una gestión simulada y selecciona los filtros adecuados sin errores críticos.',
  },
  {
    dia: 6,
    modulo: 'Sistema Padua — recogidas XP/XL',
    contenidos: 'Navegación, gestión de recogidas, recogidas manuales, servicios directos y horarios.',
    evidencia: 'Gestiona solicitudes y valida los datos necesarios antes de ejecutar.',
  },
  {
    dia: 7,
    modulo: 'Expediciones XP/XL',
    contenidos: 'Histórico, bultos, tracking, eventos, POD, incidencias, viajes y devoluciones.',
    evidencia: 'Consulta expediciones, interpreta eventos y documenta la actuación correspondiente.',
  },
  {
    dia: 8,
    modulo: 'Atención al cliente y aplicativos',
    contenidos: 'Genesys, correo, documentación de consulta, comunicación y registro de gestiones.',
    evidencia: 'Resuelve simulaciones de llamadas y redacta correos claros y completos.',
  },
  {
    dia: 9,
    modulo: 'Operativas específicas de clientes',
    contenidos: 'Clientes Top y otros segmentos, delegaciones, gestores, KAM, intranet y procedimientos particulares.',
    evidencia: 'Encuentra y aplica la normativa específica correcta.',
  },
  {
    dia: 10,
    modulo: 'Simulación integral de operación',
    contenidos: 'Combinación de incidencias, recogidas, expediciones, correos, llamadas y prioridades.',
    evidencia: 'Gestiona individualmente una cola de casos con precisión y trazabilidad.',
  },
  {
    dia: 11,
    modulo: 'Evaluación diagnóstica y refuerzo',
    contenidos: 'Identificación de brechas individuales y refuerzo dirigido por competencia.',
    evidencia: 'Supera nuevamente las pruebas de las habilidades que no había demostrado.',
  },
  {
    dia: 12,
    modulo: 'Certificación final',
    contenidos: 'Examen teórico, ejercicios en aplicativos, casos integrados y comunicación con clientes.',
    evidencia: 'Obtiene la nota mínima y supera todos los criterios eliminatorios.',
  },
]

// [BLOQUE 3 - MATRIZ ELIMINATORIA TEÓRICO-PRÁCTICA]:
export const MATRIZ_EVALUACION_ELIMINATORIA: CriterioEvaluacionEliminatoria[] = [
  {
    componente: 'Teoría aplicada',
    prueba: '40 preguntas sobre procesos, estados, aplicativos, normativa, prioridades y resolución de situaciones.',
    peso: '20%',
    minima: '85%',
    criterio: 'Demuestra comprensión y capacidad para aplicar los procedimientos, no solo memorizar conceptos.',
  },
  {
    componente: 'Práctica en aplicativo',
    prueba: '8 tareas individuales de búsqueda, trazabilidad, incidencias, recogidas, expediciones, filtros y registro.',
    peso: '30%',
    minima: '90%',
    criterio: 'Ejecuta correctamente las tareas sin errores críticos y deja la trazabilidad completa.',
  },
  {
    componente: 'Simulación integral',
    prueba: '3 casos completos: entrega demorada, solicitud de recogida e incidencia que puede requerir escalado.',
    peso: '35%',
    minima: '85%',
    criterio: 'Diagnostica, consulta, decide, actúa, registra, comunica y cierra correctamente.',
  },
  {
    componente: 'Comunicación con el cliente',
    prueba: '2 simulaciones de atención y 1 correo electrónico.',
    peso: '15%',
    minima: '80%',
    criterio: 'Escucha, formula preguntas adecuadas, comunica hechos verificados y gestiona expectativas.',
  },
  {
    componente: 'Resultado final',
    prueba: 'Certificación individual',
    peso: '100%',
    minima: '85/100 global',
    criterio: 'Debe cumplir la nota global, todos los mínimos por componente y no cometer errores críticos.',
  },
]
