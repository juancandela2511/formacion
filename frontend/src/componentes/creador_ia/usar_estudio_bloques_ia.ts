// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/usar_estudio_bloques_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable con el estado reactivo, composición de prompts y llamadas API
//   para generar y publicar módulos de Bloques Interactivos con IA.
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarSesionUsuario` y `clienteApi`.
//   - Consumido por: `./EstudioBloquesInteractivosIa.vue`.
// ==============================================================================

import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, BloqueContenidoInteractivo } from '../../tipos/modelos'
import type { ModoFuenteContenido, TarjetaContenidoDisponible } from './tipos_y_fuentes_creador'

export interface BorradorBloquesIa {
  titulo: string
  tema: string
  bloques: BloqueContenidoInteractivo[]
}

// Centraliza la lógica de generación en vista previa y publicación de bloques interactivos IA.
export function usarEstudioBloquesIa(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerTarjetas: () => TarjetaContenidoDisponible[],
  callbacks: {
    onPublicado: (mensaje: string) => void
    onError: (mensaje: string) => void
  },
) {
  const { usuarioActual } = usarSesionUsuario()

  const modoFuente = ref<ModoFuenteContenido>('material_especifico')
  const tarjetaUid = ref('')
  const nombreArchivo = ref('')
  const textoArchivo = ref('')
  const areaId = ref<number>(0)
  const diaOrganigrama = ref<number>(1)
  const instruccionExtra = ref('')
  const generando = ref(false)
  const publicando = ref(false)
  const supervisado = ref(false)
  const rolesNotificacion = ref<string[]>(['aprendiz'])
  const retroalimentarIa = ref(false)
  const borrador = ref<BorradorBloquesIa | null>(null)

  const modosDisponibles: Array<{ id: ModoFuenteContenido; etiqueta: string }> = [
    { id: 'material_especifico', etiqueta: 'Tarjeta IA' },
    { id: 'arrastrar_archivo', etiqueta: 'Archivo PDF/TXT' },
    { id: 'solo_prompt', etiqueta: 'Instrucción libre' },
  ]

  const areaActual = computed(() => obtenerAreas().find((a) => a.id === areaId.value) || null)
  const tarjetaActiva = computed(() => obtenerTarjetas().find((t) => t.uid === tarjetaUid.value) || null)

  // Construye la instrucción final combinando el enfoque del formador con la fuente elegida.
  const instruccionCompuesta = computed(() => {
    const foco = instruccionExtra.value.trim()
    if (modoFuente.value === 'material_especifico' && tarjetaActiva.value) {
      const base = `${tarjetaActiva.value.titulo_documento} (${tarjetaActiva.value.tema_especifico}):\n${tarjetaActiva.value.contenido_texto.slice(0, 5000)}`
      return foco ? `${foco}\n\nBasado estrictamente en:\n${base}` : base
    }
    if (modoFuente.value === 'arrastrar_archivo' && textoArchivo.value.trim()) {
      const base = textoArchivo.value.trim().slice(0, 5000)
      return foco ? `${foco}\n\nDocumento (${nombreArchivo.value}):\n${base}` : base
    }
    return foco
  })

  // Solicita al backend un borrador de bloques interactivos para revisión del formador.
  async function generarBloquesVistaPrevia(): Promise<void> {
    if (!instruccionCompuesta.value.trim() || generando.value) return
    callbacks.onError('')
    supervisado.value = false
    generando.value = true
    try {
      const res = await clienteApi.generarJuegoIa({
        instruccion: instruccionCompuesta.value,
        nombre_area: areaActual.value?.nombre_area || tarjetaActiva.value?.nombre_area || 'General',
        dia_organigrama: diaOrganigrama.value,
      })
      borrador.value = {
        titulo: res.titulo_sugerido,
        tema: res.tema_sugerido,
        bloques: res.bloques || [],
      }
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'No fue posible generar los bloques interactivos.',
      )
    } finally {
      generando.value = false
    }
  }

  // Publica el borrador supervisado en la biblioteca de Contenido por Bloques.
  async function publicarBloques(): Promise<void> {
    if (!borrador.value || !supervisado.value || publicando.value) return
    publicando.value = true
    callbacks.onError('')
    try {
      await clienteApi.crearContenidoBloques({
        area_id: areaId.value || obtenerAreas()[0]?.id || 1,
        nombre_area: areaActual.value?.nombre_area || 'General',
        dia_organigrama: diaOrganigrama.value,
        tema: borrador.value.tema,
        titulo: borrador.value.titulo,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        retroalimentar_ia: retroalimentarIa.value,
        audiencia_roles: [...rolesNotificacion.value],
        bloques: borrador.value.bloques,
      })
      const tituloPublicado = borrador.value.titulo
      borrador.value = null
      instruccionExtra.value = ''
      supervisado.value = false
      callbacks.onPublicado(
        `Módulo interactivo «${tituloPublicado}» publicado en Contenido por Bloques.`,
      )
    } catch (e) {
      callbacks.onError(
        e instanceof Error ? e.message : 'Error al publicar los bloques interactivos.',
      )
    } finally {
      publicando.value = false
    }
  }

  return {
    modoFuente,
    tarjetaUid,
    nombreArchivo,
    textoArchivo,
    areaId,
    diaOrganigrama,
    instruccionExtra,
    generando,
    publicando,
    supervisado,
    rolesNotificacion,
    retroalimentarIa,
    borrador,
    modosDisponibles,
    instruccionCompuesta,
    generarBloquesVistaPrevia,
    publicarBloques,
  }
}
