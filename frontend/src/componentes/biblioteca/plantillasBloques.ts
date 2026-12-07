/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/plantillasBloques.ts
 * ----------------------------------------------------------------------------
 * Utilidades del Constructor de Bloques para Formadores:
 *  - Generación de bloques plantilla según el tipo seleccionado
 *  - Extracción básica de texto legible desde archivos PDF en navegador
 * ========================================================================= */

import type {
  BloqueContenidoInteractivo,
  TipoBloqueInteractivo,
} from '../../tipos/modelos'

/** Extrae fragmentos legibles de un ArrayBuffer PDF para retroalimentar la IA. */
export function extraerTextoLegibleDePdf(buffer: ArrayBuffer): string {
  const textoLatin = new TextDecoder('latin1').decode(new Uint8Array(buffer))
  const fragmentos: string[] = []
  const regexParentesis = /\(([^()\\]{3,200})\)/g
  let match: RegExpExecArray | null = regexParentesis.exec(textoLatin)
  while (match !== null) {
    const limpio = match[1].replace(/[^\x20-\x7EÁÉÍÓÚáéíóúÑñ]/g, ' ').trim()
    if (
      limpio.length >= 4 &&
      !/^(Type|Font|Page|Catalog|MediaBox|Resources|Filter|Length|FlateDecode|Obj)/i.test(limpio)
    ) {
      fragmentos.push(limpio)
    }
    match = regexParentesis.exec(textoLatin)
  }
  return fragmentos.join(' ').replace(/\s+/g, ' ').trim().slice(0, 3500)
}

/** Genera un nuevo bloque plantilla inicializado según el tipo elegido por el Formador. */
export function crearBloquePlantilla(tipo: TipoBloqueInteractivo, orden: number): BloqueContenidoInteractivo {
  const id = `b_${Date.now()}_${orden}`
  if (tipo === 'texto') {
    return { id, tipo: 'texto', subtitulo: 'Explicación o protocolo del tema', contenido: '' }
  }
  if (tipo === 'pdf') {
    return { id, tipo: 'pdf', subtitulo: 'Documento PDF de estudio', contenido: '', nombre_archivo: '', archivo_base64: '' }
  }
  if (tipo === 'imagen') {
    return { id, tipo: 'imagen', subtitulo: 'Infografía o guía visual', contenido: '', nombre_archivo: '', archivo_base64: '' }
  }
  if (tipo === 'video') {
    return { id, tipo: 'video', subtitulo: 'Video explicativo del tema', url_recurso: '', contenido: '' }
  }
  if (tipo === 'link_externo') {
    return { id, tipo: 'link_externo', subtitulo: 'Recurso externo de consulta', url_recurso: '', contenido: '' }
  }
  if (tipo === 'juego_ordenar') {
    return {
      id,
      tipo: 'juego_ordenar',
      subtitulo: 'Juego: Ordena los pasos del procedimiento operativo',
      pasos_orden_correcto: [
        'Paso 1: Consultar el envío en el aplicativo',
        'Paso 2: Validar estado y documentar novedad',
        'Paso 3: Escalar o confirmar solución al cliente',
      ],
    }
  }
  if (tipo === 'juego_emparejar') {
    return {
      id,
      tipo: 'juego_emparejar',
      subtitulo: 'Juego: Relaciona cada concepto con su acción correcta',
      pares: [
        { concepto: 'Alina XS', definicion: 'Seguimiento e incidencias de paquetería XS' },
        { concepto: 'Padua XP/XL', definicion: 'Gestión de recogidas y expediciones XP/XL' },
      ],
    }
  }
  if (tipo === 'juego_reto') {
    return {
      id,
      tipo: 'juego_reto',
      subtitulo: 'Reto rápido: ¿Cuál es la acción prioritaria ante esta situación?',
      opciones: [
        'Verificar trazabilidad en el sistema y registrar comentario',
        'Cerrar el caso sin consultar delegación',
        'Esperar 48 horas sin documentar',
      ],
      indice_correcto: 0,
      explicacion: 'Siempre se debe verificar trazabilidad y dejar registro auditable.',
    }
  }
  if (tipo === 'juego_cartas') {
    return {
      id,
      tipo: 'juego_cartas',
      subtitulo: 'Juego de Memoria de Cartas: Empareja Conceptos y Acciones',
      pares: [
        { concepto: 'Alina XS', definicion: 'Incidencias y seguimiento de paquetería' },
        { concepto: 'Padua XP/XL', definicion: 'Expediciones y recogidas de paletería' },
        { concepto: 'POD', definicion: 'Prueba de entrega firmada con DNI' },
        { concepto: 'SLA', definicion: 'Acuerdo de nivel de servicio y tiempo de respuesta' },
      ],
    }
  }
  return {
    id,
    tipo: 'juego_culebrita',
    subtitulo: 'Culebrita Operativa: Conduce y Captura la Opción Correcta',
    contenido: '¿Cuál es el procedimiento obligatorio al detectar una novedad en ruta?',
    opciones: [
      'Registrar comentario con trazabilidad en el aplicativo',
      'Omitir la notificación a la delegación',
      'Borrar el historial de incidencias',
    ],
    indice_correcto: 0,
    explicacion: 'Excelente maniobra operativa: la trazabilidad en el aplicativo es obligatoria para garantizar auditoría.',
  }
}
