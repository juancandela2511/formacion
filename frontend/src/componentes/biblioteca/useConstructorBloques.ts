/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/useConstructorBloques.ts
 * ----------------------------------------------------------------------------
 * Composable con el estado y la lógica de negocio del Constructor Manual de
 * Bloques para Formadores:
 *  - Alta, reordenamiento, eliminación y carga de archivos PDF/imagen en bloques
 *  - Generación rápida de bloques de juego con IA
 *  - Validación y publicación del módulo en el backend
 * ========================================================================= */

import { ref, watch } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  AreaCapacitacion,
  BloqueContenidoInteractivo,
  ModuloContenidoBloques,
  TipoBloqueInteractivo,
} from '../../tipos/modelos'
import { crearBloquePlantilla, extraerTextoLegibleDePdf } from './plantillasBloques'

/** Gestiona el borrador, carga de archivos, generación IA y publicación de bloques. */
export function useConstructorBloques(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerNombreCreador: () => string,
  callbacks: {
    onPublicado: (payload: { modulo: ModuloContenidoBloques; mensaje: string }) => void
    onMensajeExito: (msg: string) => void
    onMensajeError: (msg: string) => void
  },
) {
  const nuevaAreaId = ref<number>(obtenerAreas()[0]?.id || 1)
  const nuevoDia = ref<number>(1)
  const nuevoTema = ref<string>('')
  const nuevoTitulo = ref<string>('')
  const retroalimentarIaConBloques = ref<boolean>(true)
  const rolesNotifBloques = ref<string[]>(['aprendiz'])
  const guardandoModulo = ref<boolean>(false)
  const instruccionJuegoIa = ref<string>('')
  const generandoJuegoIa = ref<boolean>(false)

  const bloquesBorrador = ref<BloqueContenidoInteractivo[]>([
    { id: `b_${Date.now()}_1`, tipo: 'texto', subtitulo: 'Protocolo o explicación principal', contenido: '' },
  ])

  watch(
    obtenerAreas,
    (areas) => {
      if (areas.length > 0 && !nuevaAreaId.value) nuevaAreaId.value = areas[0].id
    },
    { immediate: true },
  )

  /** Agrega un nuevo bloque plantilla al borrador. */
  function agregarNuevoBloque(tipo: TipoBloqueInteractivo): void {
    bloquesBorrador.value.push(crearBloquePlantilla(tipo, bloquesBorrador.value.length + 1))
  }

  /** Elimina un bloque del borrador si queda al menos uno. */
  function eliminarBloqueBorrador(idx: number): void {
    if (bloquesBorrador.value.length <= 1) return
    bloquesBorrador.value.splice(idx, 1)
  }

  /** Intercambia la posición de un bloque con su vecino superior o inferior. */
  function moverBloqueBorrador(idx: number, direccion: -1 | 1): void {
    const destino = idx + direccion
    if (destino < 0 || destino >= bloquesBorrador.value.length) return
    const temp = bloquesBorrador.value[idx]
    bloquesBorrador.value[idx] = bloquesBorrador.value[destino]
    bloquesBorrador.value[destino] = temp
  }

  /** Carga un archivo PDF o imagen en el bloque y extrae texto de apoyo para la IA. */
  async function cargarArchivoEnBloque(bloque: BloqueContenidoInteractivo, evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement
    const archivo = input.files?.[0]
    if (!archivo) return
    bloque.nombre_archivo = archivo.name
    const nombreSinExt = archivo.name.replace(/\.[^/.]+$/, '')
    if (!bloque.subtitulo.trim() || bloque.subtitulo === 'Documento PDF de estudio' || bloque.subtitulo === 'Infografía o guía visual') {
      bloque.subtitulo = nombreSinExt
    }
    if (!nuevoTitulo.value.trim()) nuevoTitulo.value = nombreSinExt
    if (!nuevoTema.value.trim()) nuevoTema.value = `Protocolo ${nombreSinExt}`

    bloque.archivo_base64 = await new Promise<string>((resolver) => {
      const lector = new FileReader()
      lector.onload = () => resolver(String(lector.result || ''))
      lector.readAsDataURL(archivo)
    })

    if (bloque.tipo === 'pdf') {
      const extraido = extraerTextoLegibleDePdf(await archivo.arrayBuffer())
      if (extraido.length >= 25 && !(bloque.contenido || '').trim()) {
        bloque.contenido = `[Contenido extraído del PDF "${archivo.name}" para retroalimentar IA]: ${extraido}`
      } else if (!(bloque.contenido || '').trim()) {
        bloque.contenido = `[Documento PDF "${archivo.name}"]: Protocolo operativo sobre ${bloque.subtitulo} para retroalimentación de la IA.`
      }
    } else if (bloque.tipo === 'imagen' && !(bloque.contenido || '').trim()) {
      bloque.contenido = `[Guía Visual / Imagen "${archivo.name}"]: Procedimiento sobre ${bloque.subtitulo} para retroalimentación de la IA.`
    }
  }

  /** Solicita a la IA generar bloques interactivos de juego a partir de una instrucción. */
  async function generarJuegoConIa(): Promise<void> {
    callbacks.onMensajeError('')
    callbacks.onMensajeExito('')
    if (instruccionJuegoIa.value.trim().length < 3) {
      callbacks.onMensajeError('Escribe qué tema o gestión quieres enseñar con el juego.')
      return
    }
    generandoJuegoIa.value = true
    try {
      const areas = obtenerAreas()
      const areaObj = areas.find((a) => a.id === nuevaAreaId.value) || areas[0]
      const resultado = await clienteApi.generarJuegoIa({
        instruccion: instruccionJuegoIa.value.trim(),
        nombre_area: areaObj ? areaObj.nombre_area : 'Operaciones',
        dia_organigrama: nuevoDia.value,
      })
      if (!nuevoTema.value.trim()) nuevoTema.value = resultado.tema_sugerido
      if (!nuevoTitulo.value.trim()) nuevoTitulo.value = resultado.titulo_sugerido
      bloquesBorrador.value = bloquesBorrador.value.filter(
        (b) => !(b.tipo === 'texto' && !(b.contenido || '').trim()),
      )
      bloquesBorrador.value.push(...resultado.bloques)
      callbacks.onMensajeExito(
        `La IA generó ${resultado.bloques.length} bloques de juego para «${resultado.tema_sugerido}». Revísalos, edítalos si quieres y publica.`,
      )
      instruccionJuegoIa.value = ''
    } catch (e) {
      callbacks.onMensajeError(e instanceof Error ? e.message : 'No se pudo generar el juego.')
    } finally {
      generandoJuegoIa.value = false
    }
  }

  /** Publica el módulo por bloques en el backend y notifica al componente padre. */
  async function guardarModuloPorBloques(): Promise<void> {
    callbacks.onMensajeExito('')
    callbacks.onMensajeError('')
    if (!nuevoTema.value.trim() || !nuevoTitulo.value.trim()) {
      callbacks.onMensajeError('Completa el tema y el título del contenido.')
      return
    }
    guardandoModulo.value = true
    try {
      const areas = obtenerAreas()
      const areaObj = areas.find((a) => a.id === nuevaAreaId.value) || areas[0]
      const creado = await clienteApi.crearContenidoBloques({
        area_id: areaObj ? areaObj.id : 1,
        nombre_area: areaObj ? areaObj.nombre_area : 'General',
        dia_organigrama: nuevoDia.value,
        tema: nuevoTema.value.trim(),
        titulo: nuevoTitulo.value.trim(),
        creado_por: obtenerNombreCreador() || 'Formador',
        retroalimentar_ia: retroalimentarIaConBloques.value,
        audiencia_roles: [...rolesNotifBloques.value],
        bloques: bloquesBorrador.value,
      })
      const mensaje = retroalimentarIaConBloques.value
        ? `Contenido por bloques «${creado.titulo}» subido: la IA ya se retroalimentó de él y está disponible para los aprendices.`
        : `Contenido por bloques «${creado.titulo}» publicado para los aprendices.`
      nuevoTema.value = ''
      nuevoTitulo.value = ''
      callbacks.onPublicado({ modulo: creado, mensaje })
    } catch (e) {
      callbacks.onMensajeError(e instanceof Error ? e.message : 'Error al guardar contenido por bloques.')
    } finally {
      guardandoModulo.value = false
    }
  }

  return {
    nuevaAreaId,
    nuevoDia,
    nuevoTema,
    nuevoTitulo,
    retroalimentarIaConBloques,
    rolesNotifBloques,
    guardandoModulo,
    instruccionJuegoIa,
    generandoJuegoIa,
    bloquesBorrador,
    agregarNuevoBloque,
    eliminarBloqueBorrador,
    moverBloqueBorrador,
    cargarArchivoEnBloque,
    generarJuegoConIa,
    guardarModuloPorBloques,
  }
}
