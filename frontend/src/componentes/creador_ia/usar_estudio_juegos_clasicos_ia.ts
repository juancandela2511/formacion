// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/usar_estudio_juegos_clasicos_ia.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que administra la selección de plantillas clásicas, configuración
//   multinivel, generación IA de vista previa y publicación de juegos educativos.
//
// ¿Con qué otros archivos se conecta?
//   - Usa `usarSesionUsuario` y `clienteApi`.
//   - Consumido por: `./EstudioJuegosClasicosIa.vue`.
// ==============================================================================

import { computed, ref } from 'vue'
import { usarSesionUsuario } from '../../estados/sesion_usuario'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, PlantillaJuegoClasico } from '../../tipos/modelos'
import type {
  BorradorJuegoIa,
  ModoFuenteContenido,
  TarjetaContenidoDisponible,
} from './tipos_y_fuentes_creador'

// Encapsula el flujo de creación y publicación de las 7 plantillas de juegos clásicos IA.
export function usarEstudioJuegosClasicosIa(
  obtenerAreas: () => AreaCapacitacion[],
  obtenerTarjetas: () => TarjetaContenidoDisponible[],
  callbacks: {
    onPublicado: (mensaje: string) => void
    onError: (mensaje: string) => void
  },
) {
  const { usuarioActual } = usarSesionUsuario()

  const plantillaElegida = ref<PlantillaJuegoClasico>('juego_mario')
  const modoFuenteJuego = ref<ModoFuenteContenido>('material_especifico')
  const materialJuegoId = ref<number>(0)
  const tarjetaJuegoUid = ref<string>('')
  const nombreArchivoJuego = ref('')
  const textoArchivoJuego = ref('')
  const juegoAreaId = ref<number>(0)
  const juegoDia = ref<number>(1)
  const nivelesJuego = ref<number>(0)
  const nivelPreviewActivo = ref<number>(0)
  const promptJuego = ref('')
  const generandoJuego = ref(false)
  const publicandoJuego = ref(false)
  const juegoValidadoPorFormador = ref(false)
  const rolesNotifJuego = ref<string[]>(['aprendiz'])
  const borradorJuego = ref<BorradorJuegoIa | null>(null)

  const modosFuenteJuego: Array<{ id: ModoFuenteContenido; etiqueta: string }> = [
    { id: 'solo_prompt', etiqueta: 'Solo mi tema' },
    { id: 'material_especifico', etiqueta: 'Tarjeta subida' },
    { id: 'arrastrar_archivo', etiqueta: 'Archivo PDF/TXT' },
    { id: 'todos_temas_dia', etiqueta: 'Todos del Día' },
  ]

  const areaJuegoActual = computed(
    () => obtenerAreas().find((a) => a.id === juegoAreaId.value) || null,
  )
  const tarjetaJuegoActiva = computed(
    () => obtenerTarjetas().find((t) => t.uid === tarjetaJuegoUid.value) || null,
  )

  // Valida si hay datos suficientes para solicitar la generación del juego al backend.
  const puedeGenerarJuego = computed(() => {
    if (generandoJuego.value) return false
    if (modoFuenteJuego.value === 'solo_prompt') return promptJuego.value.trim().length > 0
    if (modoFuenteJuego.value === 'material_especifico') {
      return Boolean(tarjetaJuegoUid.value) || promptJuego.value.trim().length > 0
    }
    if (modoFuenteJuego.value === 'arrastrar_archivo') {
      return textoArchivoJuego.value.trim().length > 0 || promptJuego.value.trim().length > 0
    }
    return true
  })

  // Cambia la plantilla clásica activa y reinicia cualquier borrador previo.
  function seleccionarPlantilla(id: PlantillaJuegoClasico): void {
    plantillaElegida.value = id
    borradorJuego.value = null
    juegoValidadoPorFormador.value = false
  }

  // Registra la tarjeta documental seleccionada como fuente del juego.
  function alSeleccionarTarjeta(t: TarjetaContenidoDisponible): void {
    tarjetaJuegoUid.value = t.uid
    materialJuegoId.value = t.material_id
  }

  // Invoca la IA para construir el juego clásico (en 1 o varios niveles) en modo vista previa.
  async function generarVistaPreviaJuego(): Promise<void> {
    callbacks.onError('')
    juegoValidadoPorFormador.value = false
    generandoJuego.value = true
    try {
      const modoApi =
        modoFuenteJuego.value === 'link_web' ? 'solo_prompt' : modoFuenteJuego.value
      const res = await clienteApi.generarJuegoClasicoIa({
        tipo_juego: plantillaElegida.value,
        prompt_usuario: promptJuego.value.trim(),
        area_id: juegoAreaId.value,
        nombre_area:
          areaJuegoActual.value?.nombre_area || tarjetaJuegoActiva.value?.nombre_area || 'General',
        dia_organigrama: juegoDia.value,
        modo_fuente: modoApi,
        material_id: modoFuenteJuego.value === 'material_especifico' ? materialJuegoId.value : null,
        texto_adjunto_directo:
          modoFuenteJuego.value === 'arrastrar_archivo'
            ? textoArchivoJuego.value.trim()
            : modoFuenteJuego.value === 'material_especifico' &&
                tarjetaJuegoActiva.value &&
                !materialJuegoId.value
              ? tarjetaJuegoActiva.value.contenido_texto
              : '',
        nombre_archivo_adjunto:
          modoFuenteJuego.value === 'arrastrar_archivo'
            ? nombreArchivoJuego.value
            : modoFuenteJuego.value === 'material_especifico' && tarjetaJuegoActiva.value
              ? tarjetaJuegoActiva.value.titulo_documento
              : '',
        cantidad_niveles: nivelesJuego.value,
      })
      const bloquesGenerados =
        Array.isArray(res.bloques) && res.bloques.length > 0 ? res.bloques : [res.bloque]
      nivelPreviewActivo.value = 0
      borradorJuego.value = {
        tema: res.tema_sugerido,
        titulo: res.titulo_sugerido,
        bloque: bloquesGenerados[0],
        bloques: bloquesGenerados,
      }
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'No se pudo generar el juego.')
    } finally {
      generandoJuego.value = false
    }
  }

  // Publica el juego supervisado para los destinatarios seleccionados.
  async function publicarJuegoParaAprendices(): Promise<void> {
    if (!borradorJuego.value || !juegoValidadoPorFormador.value) return
    publicandoJuego.value = true
    callbacks.onError('')
    try {
      await clienteApi.crearContenidoBloques({
        area_id: juegoAreaId.value,
        nombre_area: areaJuegoActual.value?.nombre_area || 'General',
        dia_organigrama: juegoDia.value,
        tema: borradorJuego.value.tema,
        titulo: borradorJuego.value.titulo,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        retroalimentar_ia: false,
        audiencia_roles: [...rolesNotifJuego.value],
        bloques: borradorJuego.value.bloques,
      })
      const tituloPublicado = borradorJuego.value.titulo
      borradorJuego.value = null
      promptJuego.value = ''
      juegoValidadoPorFormador.value = false
      callbacks.onPublicado(`Juego «${tituloPublicado}» aprobado y publicado para aprendices.`)
    } catch (e) {
      callbacks.onError(e instanceof Error ? e.message : 'Error al publicar el juego.')
    } finally {
      publicandoJuego.value = false
    }
  }

  return {
    plantillaElegida,
    modoFuenteJuego,
    tarjetaJuegoUid,
    nombreArchivoJuego,
    textoArchivoJuego,
    juegoAreaId,
    juegoDia,
    nivelesJuego,
    nivelPreviewActivo,
    promptJuego,
    generandoJuego,
    publicandoJuego,
    juegoValidadoPorFormador,
    rolesNotifJuego,
    borradorJuego,
    modosFuenteJuego,
    puedeGenerarJuego,
    seleccionarPlantilla,
    alSeleccionarTarjeta,
    generarVistaPreviaJuego,
    publicarJuegoParaAprendices,
  }
}
