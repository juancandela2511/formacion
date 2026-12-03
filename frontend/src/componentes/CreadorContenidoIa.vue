<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/CreadorContenidoIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el módulo **"Crear Contenido"** exclusivo para el Formador con
  dos herramientas generativas y **Vista Previa Obligatoria antes de publicar**:
    1. Generador de Videos Explicativos con IA (prompt -> vista previa en vivo
       en `ReproductorVideoCapsula` -> edición de descripción -> publicar en 1
       clic al feed de Publicaciones de Video).
    2. Generador de Juegos Educativos con IA con selector de 7 plantillas
       clásicas (Tipo Mario, Pac-Man, Culebrita, Tetris, Sopa de Letras,
       Crucigrama y Ahorcado) -> prueba interactiva obligatoria en
       `MotorJuegosClasicos` -> validación y publicación para aprendices.
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AreaCapacitacion,
  BloqueContenidoInteractivo,
  EscenaVideoCapsula,
  FormatoSalidaContenido,
  ModuloContenidoBloques,
  PlantillaJuegoClasico,
  PreguntaJuegoClasico,
} from '../tipos/modelos'
import MotorJuegosClasicos from './MotorJuegosClasicos.vue'
import ReproductorVideoCapsula from './ReproductorVideoCapsula.vue'
import SelectorDestinatariosNotificacion from './SelectorDestinatariosNotificacion.vue'

const props = defineProps<{
  areas: AreaCapacitacion[]
}>()

const emit = defineEmits<{
  (e: 'videoPublicado'): void
  (e: 'juegoPublicado'): void
}>()

const { usuarioActual, cambiarSeccionFormador } = usarSesionUsuario()

const herramientaActiva = ref<'video_ia' | 'juego_ia'>('video_ia')
const mensajeExito = ref('')
const mensajeError = ref('')
const rolesNotifVideo = ref<string[]>(['aprendiz'])
const rolesNotifJuego = ref<string[]>(['aprendiz'])

// ============================================================================
// SELECTOR DE FUENTE DE INFORMACIÓN
// 1. Texto propio | 2. Tarjeta IA Ollama | 3. Desde un Link
// ============================================================================
type ModoFuenteContenido =
  | 'solo_prompt'
  | 'material_especifico'
  | 'link_web'
  | 'todos_temas_dia'
  | 'arrastrar_archivo'
const modoFuenteVideo = ref<ModoFuenteContenido>('material_especifico')
const materialVideoId = ref<number>(0)
const tarjetaVideoUid = ref<string>('')
const filtroTarjetasVideo = ref('')
const textoArrastradoVideo = ref('')
const nombreArchivoVideo = ref('')
const arrastrandoVideo = ref(false)

const modoFuenteJuego = ref<ModoFuenteContenido>('material_especifico')
const materialJuegoId = ref<number>(0)
const tarjetaJuegoUid = ref<string>('')
const filtroTarjetasJuego = ref('')
const textoArrastradoJuego = ref('')
const nombreArchivoJuego = ref('')
const arrastrandoJuego = ref(false)

// Carga en vivo de todas las tarjetas subidas (tanto en "Subir Contenido IA Ollama" como en "Contenido por Bloques")
const areasFrescas = ref<AreaCapacitacion[]>([])
const modulosBloquesSubidos = ref<ModuloContenidoBloques[]>([])
const cargandoTarjetas = ref(false)

interface TarjetaContenidoDisponible {
  uid: string
  material_id: number
  area_id: number
  nombre_area: string
  dia_organigrama: number
  tema_especifico: string
  titulo_documento: string
  tipo_recurso: string
  origen_etiqueta: string
  contenido_texto: string
}

async function recargarTarjetasSubidas(): Promise<void> {
  cargandoTarjetas.value = true
  try {
    const [resAreas, resModulos] = await Promise.all([
      clienteApi.listarAreas().catch(() => []),
      clienteApi.listarContenidoBloques().catch(() => []),
    ])
    if (resAreas.length > 0) areasFrescas.value = resAreas
    modulosBloquesSubidos.value = resModulos
  } finally {
    cargandoTarjetas.value = false
  }
}

onMounted(() => {
  recargarTarjetasSubidas()
})

watch([modoFuenteVideo, modoFuenteJuego], ([mv, mj]) => {
  if (mv === 'material_especifico' || mj === 'material_especifico') {
    recargarTarjetasSubidas()
  }
})

const todosMaterialesSubidos = computed<TarjetaContenidoDisponible[]>(() => {
  const fuenteAreas = areasFrescas.value.length > 0 ? areasFrescas.value : props.areas || []
  const lista: TarjetaContenidoDisponible[] = []
  const idsMaterialesVistos = new Set<number>()

  for (const a of fuenteAreas) {
    for (const m of a.materiales || []) {
      idsMaterialesVistos.add(Number(m.id))
      lista.push({
        uid: `mat_${m.id}`,
        material_id: Number(m.id),
        area_id: a.id,
        nombre_area: m.es_transversal ? 'General' : a.nombre_area,
        dia_organigrama: Number(m.dia_organigrama || 0),
        tema_especifico: m.tema_especifico,
        titulo_documento: m.titulo_documento,
        tipo_recurso: m.tipo_recurso || 'texto',
        origen_etiqueta: 'IA Ollama',
        contenido_texto: String(m.contenido_texto || '').trim(),
      })
    }
  }

  // Incluir también módulos de estudio creados en "Contenido por Bloques" que no estén duplicados
  for (const mod of modulosBloquesSubidos.value) {
    if (mod.material_ia_id && idsMaterialesVistos.has(Number(mod.material_ia_id))) continue
    const bloquesEstudio = (mod.bloques || []).filter((b) =>
      ['texto', 'lectura', 'pdf', 'imagen', 'video', 'link_externo'].includes(b.tipo),
    )
    if (bloquesEstudio.length === 0) continue
    const textoSintetizado = bloquesEstudio
      .map((b) => `${b.subtitulo || mod.titulo}: ${b.contenido || b.nombre_archivo || b.url_recurso || ''}`.trim())
      .filter(Boolean)
      .join('\n')
    if (textoSintetizado.length < 10) continue

    const primerTipo = bloquesEstudio[0]?.tipo || 'texto'
    lista.push({
      uid: `mod_${mod.id}`,
      material_id: 0,
      area_id: Number(mod.area_id || 0),
      nombre_area: mod.nombre_area || 'General',
      dia_organigrama: Number(mod.dia_organigrama || 1),
      tema_especifico: mod.tema || mod.titulo,
      titulo_documento: mod.titulo,
      tipo_recurso: primerTipo === 'lectura' ? 'texto' : primerTipo,
      origen_etiqueta: 'Contenido Subido',
      contenido_texto: textoSintetizado,
    })
  }

  return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.material_id - a.material_id)
})

const tarjetasFiltradasVideo = computed(() => {
  const q = filtroTarjetasVideo.value.trim().toLowerCase()
  if (!q) return todosMaterialesSubidos.value
  return todosMaterialesSubidos.value.filter(
    (t) =>
      t.titulo_documento.toLowerCase().includes(q) ||
      t.tema_especifico.toLowerCase().includes(q) ||
      t.nombre_area.toLowerCase().includes(q) ||
      `d${t.dia_organigrama}`.includes(q) ||
      `dia ${t.dia_organigrama}`.includes(q),
  )
})

const tarjetasFiltradasJuego = computed(() => {
  const q = filtroTarjetasJuego.value.trim().toLowerCase()
  if (!q) return todosMaterialesSubidos.value
  return todosMaterialesSubidos.value.filter(
    (t) =>
      t.titulo_documento.toLowerCase().includes(q) ||
      t.tema_especifico.toLowerCase().includes(q) ||
      t.nombre_area.toLowerCase().includes(q) ||
      `d${t.dia_organigrama}`.includes(q) ||
      `dia ${t.dia_organigrama}`.includes(q),
  )
})

const tarjetaVideoActiva = computed(
  () => todosMaterialesSubidos.value.find((t) => t.uid === tarjetaVideoUid.value) || null,
)

const tarjetaJuegoActiva = computed(
  () => todosMaterialesSubidos.value.find((t) => t.uid === tarjetaJuegoUid.value) || null,
)

function seleccionarTarjetaParaVideo(t: TarjetaContenidoDisponible): void {
  tarjetaVideoUid.value = t.uid
  materialVideoId.value = t.material_id
  if (!tituloVideoInput.value.trim()) {
    tituloVideoInput.value = t.titulo_documento
  }
}

function seleccionarTarjetaParaJuego(t: TarjetaContenidoDisponible): void {
  tarjetaJuegoUid.value = t.uid
  materialJuegoId.value = t.material_id
}

function extraerTextoDePdfBuffer(buffer: ArrayBuffer): string {
  const limiteBytes = Math.min(buffer.byteLength, 350_000)
  const textoLatin = new TextDecoder('latin1').decode(new Uint8Array(buffer, 0, limiteBytes))
  const partes: string[] = []
  const regex = /\(([^()\\]{3,160})\)/g
  let m = regex.exec(textoLatin)
  let iter = 0
  while (m && iter < 250 && partes.length < 80) {
    iter += 1
    const limpio = m[1].replace(/[^\x20-\x7EÁÉÍÓÚáéíóúÑñ]/g, ' ').trim()
    if (limpio.length >= 4 && !/^(Type|Font|Page|Catalog|MediaBox|Filter|FlateDecode)/i.test(limpio)) {
      partes.push(limpio)
    }
    m = regex.exec(textoLatin)
  }
  return partes.join(' ').replace(/\s+/g, ' ').trim().slice(0, 3000)
}

async function procesarArchivoArrastrado(archivo: File, destino: 'video' | 'juego'): Promise<void> {
  mensajeError.value = ''
  const lower = archivo.name.toLowerCase()
  const esPdf = archivo.type === 'application/pdf' || lower.endsWith('.pdf')
  const esTexto = archivo.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(lower)
  let texto = ''
  if (esPdf) {
    texto = extraerTextoDePdfBuffer(await archivo.slice(0, 350_000).arrayBuffer())
    if (texto.length < 20) {
      mensajeError.value = 'El PDF parece escaneado o comprimido. Pega el contenido clave en el cuadro de texto.'
    }
  } else if (esTexto) {
    texto = (await archivo.slice(0, 120_000).text()).replace(/\u0000/g, '').trim().slice(0, 12000)
  } else {
    mensajeError.value = `Archivo «${archivo.name}» no es texto plano ni PDF. Para evitar congelamiento del navegador, pega el texto clave directamente en el cuadro.`
  }
  if (destino === 'video') {
    nombreArchivoVideo.value = archivo.name
    if (texto) textoArrastradoVideo.value = texto
  } else {
    nombreArchivoJuego.value = archivo.name
    if (texto) textoArrastradoJuego.value = texto
  }
}

function alSoltarArchivo(ev: DragEvent, destino: 'video' | 'juego'): void {
  if (destino === 'video') arrastrandoVideo.value = false
  else arrastrandoJuego.value = false
  const archivo = ev.dataTransfer?.files?.[0]
  if (archivo) procesarArchivoArrastrado(archivo, destino)
}

function alElegirArchivo(ev: Event, destino: 'video' | 'juego'): void {
  const input = ev.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (archivo) procesarArchivoArrastrado(archivo, destino)
}

// ============================================================================
// 1. ESTADO: GENERADOR DE VIDEOS / DIAPOSITIVAS / FOTOS CON IA
// ============================================================================
const videoAreaId = ref<number>(0)
const videoDia = ref<number>(0)
const formatoSalidaVideo = ref<FormatoSalidaContenido>('video')
const tituloVideoInput = ref('')
const promptVideo = ref('')
const queHacerVideoInput = ref('')
const urlVideoExternoOpcional = ref('')
const generandoVideo = ref(false)
const publicandoVideo = ref(false)

// Pregunta manual en segundo exacto (creada por el Formador, no por la IA)
const incluirPreguntaManual = ref(false)
const segundoPausaManual = ref<number>(15)
const preguntaManualTexto = ref('')
const opcionesManuales = ref<[string, string, string]>(['', '', ''])
const indiceCorrectoManual = ref<number>(0)
const explicacionManual = ref('')

// Destino al publicar
const publicarEnFeedVideos = ref(true)
const subirADiaAprendices = ref(false)

const borradorVideo = ref<{
  titulo: string
  descripcion: string
  origen_video: 'capsula_ia' | 'api_externa' | 'url_formador'
  formato_salida?: FormatoSalidaContenido
  url_video: string
  escenas_video: EscenaVideoCapsula[]
  pregunta_pausa_mitad?: PreguntaJuegoClasico | null
  duracion_estimada_segundos: number
  motor_generacion: string
  fuente_aplicada?: string
} | null>(null)

const areaVideoActual = computed(
  () => props.areas.find((a) => a.id === videoAreaId.value) || null,
)

const preguntaManualConstruida = computed<PreguntaJuegoClasico | null>(() => {
  if (!incluirPreguntaManual.value) return null
  const p = preguntaManualTexto.value.trim()
  const ops = opcionesManuales.value.map((o) => o.trim())
  if (p.length < 3 || ops.some((o) => o.length === 0)) return null
  return {
    pregunta: p,
    opciones: ops,
    indice_correcto: indiceCorrectoManual.value,
    explicacion: explicacionManual.value.trim(),
    segundo_pausa: Math.max(1, Number(segundoPausaManual.value || 10)),
  }
})

function esUrlVideoDirecto(url: string): boolean {
  const u = String(url || '').trim()
  if (!u) return false
  return (
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i.test(u) ||
    /vimeo\.com\/(\d+)/i.test(u) ||
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(u)
  )
}

async function generarVistaPreviaVideo(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  const urlOpcional = urlVideoExternoOpcional.value.trim()
  const urlEsVideoValido = esUrlVideoDirecto(urlOpcional)

  if (modoFuenteVideo.value === 'link_web' && urlEsVideoValido && formatoSalidaVideo.value === 'video') {
    borradorVideo.value = {
      titulo:
        tituloVideoInput.value.trim() ||
        `Video Formativo — ${areaVideoActual.value?.nombre_area || 'General'}`,
      descripcion:
        queHacerVideoInput.value.trim() ||
        'Material audiovisual publicado por el Formador.',
      origen_video: 'url_formador',
      formato_salida: 'video',
      url_video: urlOpcional,
      escenas_video: [],
      duracion_estimada_segundos: 60,
      motor_generacion: 'Video externo / MP4 / YouTube',
    }
    return
  }

  generandoVideo.value = true
  try {
    const res = await clienteApi.generarVideoIa({
      prompt_usuario: promptVideo.value.trim(),
      titulo_personalizado: tituloVideoInput.value.trim(),
      que_hacer_con_info: queHacerVideoInput.value.trim(),
      formato_salida: formatoSalidaVideo.value,
      area_id: videoAreaId.value,
      nombre_area: areaVideoActual.value?.nombre_area || tarjetaVideoActiva.value?.nombre_area || 'General',
      dia_organigrama: videoDia.value,
      modo_fuente: modoFuenteVideo.value,
      material_id:
        modoFuenteVideo.value === 'material_especifico' ? materialVideoId.value : null,
      texto_adjunto_directo:
        modoFuenteVideo.value === 'material_especifico' && tarjetaVideoActiva.value && !materialVideoId.value
          ? tarjetaVideoActiva.value.contenido_texto
          : '',
      nombre_archivo_adjunto:
        modoFuenteVideo.value === 'material_especifico' && tarjetaVideoActiva.value
          ? tarjetaVideoActiva.value.titulo_documento
          : '',
      url_fuente: modoFuenteVideo.value === 'link_web' && !urlEsVideoValido ? urlOpcional : '',
    })
    borradorVideo.value = {
      ...res,
      formato_salida: formatoSalidaVideo.value,
      url_video: urlEsVideoValido ? urlOpcional : res.url_video,
      origen_video: urlEsVideoValido ? 'api_externa' : res.origen_video,
    }
    segundoPausaManual.value = Math.max(
      4,
      Math.round((res.duracion_estimada_segundos || 30) / 2),
    )
    if (videoDia.value > 0) {
      subirADiaAprendices.value = true
    }
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo generar la vista previa.'
  } finally {
    generandoVideo.value = false
  }
}

async function publicarVideoAlFeed(): Promise<void> {
  if (!borradorVideo.value) return
  if (!publicarEnFeedVideos.value && !(subirADiaAprendices.value && videoDia.value > 0)) {
    mensajeError.value = 'Selecciona al menos un destino (Publicaciones o el Día seleccionado).'
    return
  }
  if (incluirPreguntaManual.value && !preguntaManualConstruida.value) {
    mensajeError.value =
      'Completa la pregunta y las 3 opciones de respuesta (o desactiva la pregunta manual).'
    return
  }

  publicandoVideo.value = true
  mensajeError.value = ''
  try {
    const preguntaFinal = preguntaManualConstruida.value
    const formatoFinal = borradorVideo.value.formato_salida || formatoSalidaVideo.value
    const nombreAreaFinal = areaVideoActual.value?.nombre_area || 'General'

    if (publicarEnFeedVideos.value) {
      await clienteApi.crearPublicacionVideo({
        area_id: videoAreaId.value,
        nombre_area: nombreAreaFinal,
        dia_organigrama: videoDia.value,
        titulo: borradorVideo.value.titulo,
        descripcion: borradorVideo.value.descripcion,
        prompt_origen: promptVideo.value.trim(),
        url_video: borradorVideo.value.url_video,
        origen_video: borradorVideo.value.origen_video,
        formato_salida: formatoFinal,
        escenas_video: borradorVideo.value.escenas_video,
        pregunta_pausa_mitad: preguntaFinal,
        duracion_estimada_segundos: borradorVideo.value.duracion_estimada_segundos,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        audiencia_roles: [...rolesNotifVideo.value],
      })
    }

    if (subirADiaAprendices.value && videoDia.value > 0) {
      await clienteApi.crearContenidoBloques({
        area_id: videoAreaId.value || props.areas[0]?.id || 1,
        nombre_area: nombreAreaFinal,
        dia_organigrama: videoDia.value,
        tema: borradorVideo.value.titulo,
        titulo: borradorVideo.value.titulo,
        creado_por: usuarioActual.value?.nombre_completo || 'Formador',
        retroalimentar_ia: false,
        audiencia_roles: publicarEnFeedVideos.value ? ['ninguno'] : [...rolesNotifVideo.value],
        bloques: [
          {
            id: `video_${Date.now()}`,
            tipo: 'video',
            subtitulo: borradorVideo.value.titulo,
            contenido: borradorVideo.value.descripcion,
            url_recurso: borradorVideo.value.url_video || '',
            formato_salida: formatoFinal,
            escenas_video: borradorVideo.value.escenas_video,
            pregunta_pausa_mitad: preguntaFinal,
          },
        ],
      })
    }

    mensajeExito.value = `«${borradorVideo.value.titulo}» publicado correctamente.`
    borradorVideo.value = null
    tituloVideoInput.value = ''
    promptVideo.value = ''
    queHacerVideoInput.value = ''
    urlVideoExternoOpcional.value = ''
    incluirPreguntaManual.value = false
    preguntaManualTexto.value = ''
    opcionesManuales.value = ['', '', '']
    explicacionManual.value = ''
    emit('videoPublicado')
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al publicar.'
  } finally {
    publicandoVideo.value = false
  }
}

// ============================================================================
// 2. ESTADO: GENERADOR DE JUEGOS EDUCATIVOS CON IA (7 PLANTILLAS CLÁSICAS)
// ============================================================================
const plantillasClasicas: Array<{
  id: PlantillaJuegoClasico
  nombre: string
  mecanica: string
  color: string
}> = [
  { id: 'juego_mario', nombre: 'Tipo Mario', mecanica: 'Plataformas y salto a bloques A/B/C', color: 'border-rose-300 bg-rose-50 text-rose-900' },
  { id: 'juego_pacman', nombre: 'Pac-Man', mecanica: 'Laberinto, fantasmas y orbes 1/2/3', color: 'border-amber-300 bg-amber-50 text-amber-900' },
  { id: 'juego_culebrita', nombre: 'Culebrita (Snake)', mecanica: 'Tablero arcade capturando respuestas', color: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
  { id: 'juego_tetris', nombre: 'Tetris', mecanica: 'Piezas + retos bono que despejan filas', color: 'border-sky-300 bg-sky-50 text-sky-900' },
  { id: 'juego_sopa_letras', nombre: 'Sopa de Letras', mecanica: 'Matriz 10x10 con palabras clave', color: 'border-indigo-300 bg-indigo-50 text-[#26287A]' },
  { id: 'juego_crucigrama', nombre: 'Crucigrama', mecanica: 'Definiciones y casillas interactivas', color: 'border-violet-300 bg-violet-50 text-violet-900' },
  { id: 'juego_ahorcado', nombre: 'Ahorcado', mecanica: 'Descubrir concepto letra por letra', color: 'border-teal-300 bg-teal-50 text-teal-900' },
]

const plantillaElegida = ref<PlantillaJuegoClasico>('juego_mario')
const juegoAreaId = ref<number>(0)
const juegoDia = ref<number>(1)
const nivelesJuego = ref<number>(0)
const nivelPreviewActivo = ref<number>(0)
const promptJuego = ref('')
const generandoJuego = ref(false)
const publicandoJuego = ref(false)
const juegoValidadoPorFormador = ref(false)

const borradorJuego = ref<{
  tema: string
  titulo: string
  bloque: BloqueContenidoInteractivo
  bloques: BloqueContenidoInteractivo[]
} | null>(null)

const areaJuegoActual = computed(
  () => props.areas.find((a) => a.id === juegoAreaId.value) || null,
)

async function generarVistaPreviaJuego(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  juegoValidadoPorFormador.value = false
  generandoJuego.value = true
  try {
    const res = await clienteApi.generarJuegoClasicoIa({
      tipo_juego: plantillaElegida.value,
      prompt_usuario: promptJuego.value.trim(),
      area_id: juegoAreaId.value,
      nombre_area: areaJuegoActual.value?.nombre_area || tarjetaJuegoActiva.value?.nombre_area || 'General',
      dia_organigrama: juegoDia.value,
      modo_fuente: modoFuenteJuego.value,
      material_id: modoFuenteJuego.value === 'material_especifico' ? materialJuegoId.value : null,
      texto_adjunto_directo:
        modoFuenteJuego.value === 'arrastrar_archivo'
          ? textoArrastradoJuego.value.trim()
          : modoFuenteJuego.value === 'material_especifico' && tarjetaJuegoActiva.value && !materialJuegoId.value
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
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo generar el juego.'
  } finally {
    generandoJuego.value = false
  }
}

async function publicarJuegoParaAprendices(): Promise<void> {
  if (!borradorJuego.value || !juegoValidadoPorFormador.value) return
  publicandoJuego.value = true
  mensajeError.value = ''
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
    mensajeExito.value = `Juego «${borradorJuego.value.titulo}» aprobado y publicado en Actividades Interactivas y Juegos.`
    borradorJuego.value = null
    promptJuego.value = ''
    juegoValidadoPorFormador.value = false
    emit('juegoPublicado')
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al publicar el juego.'
  } finally {
    publicandoJuego.value = false
  }
}
</script>

<template>
  <section class="space-y-6">
    <!-- Cabecera del Estudio Crear Contenido -->
    <div class="rounded-[2.25rem] border border-indigo-200 bg-gradient-to-r from-[#1a1d63] via-[#26287A] to-emerald-800 p-6 text-white shadow-lg sm:p-7">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span class="rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-200">
            Estudio Creativo del Formador · Ejecución Ligera para Servidor 8 GB RAM
          </span>
          <h3 class="mt-2 text-xl font-black">Crear Contenido y Juegos con IA</h3>
          <p class="mt-1 max-w-2xl text-xs text-indigo-100/90">
            Genera videos explicativos o juegos clásicos asistidos por IA con vista previa obligatoria antes de publicar. Los juegos corren 100% en el navegador del aprendiz y los videos no saturan la RAM del servidor.
          </p>
        </div>

        <div class="flex flex-wrap gap-2 rounded-full border border-white/20 bg-slate-950/30 p-1.5">
          <button
            type="button"
            @click="herramientaActiva = 'video_ia'"
            class="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-black transition"
            :class="herramientaActiva === 'video_ia' ? 'bg-white text-[#26287A] shadow' : 'text-white/85 hover:bg-white/10'"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            <span>1. Generador de Videos IA</span>
          </button>
          <button
            type="button"
            @click="herramientaActiva = 'juego_ia'"
            class="inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-black transition"
            :class="herramientaActiva === 'juego_ia' ? 'bg-emerald-400 text-slate-950 shadow' : 'text-white/85 hover:bg-white/10'"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1"/><circle cx="17.5" cy="13" r="1"/></svg>
            <span>2. Generador de Juegos IA (7)</span>
          </button>
        </div>
      </div>
    </div>

    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-5 py-3 text-xs font-extrabold text-emerald-900">
      {{ mensajeExito }}
    </p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-5 py-3 text-xs font-extrabold text-rose-900">
      {{ mensajeError }}
    </p>

    <!-- =======================================================================
         HERRAMIENTA 1: GENERADOR DE VIDEOS EXPLICATIVOS CON IA
    ======================================================================== -->
    <div v-if="herramientaActiva === 'video_ia'" class="grid gap-6 xl:grid-cols-12">
      <!-- Panel de Configuración (3 Opciones + Formato + Destino) -->
      <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5">
        <h4 class="text-sm font-black text-slate-900">Crear Video, Diapositiva o Foto</h4>

        <!-- 1. Destino exacto: Área (opcional) + Día (opcional) -->
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Área destino (opcional)</label>
            <select v-model.number="videoAreaId" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-bold">
              <option :value="0">General (Sin área específica)</option>
              <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan (opcional)</label>
            <select v-model.number="videoDia" class="w-full rounded-full border border-slate-300 px-3.5 py-2 text-xs font-extrabold text-[#26287A]">
              <option :value="0">Sin día (Solo Publicaciones)</option>
              <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
            </select>
          </div>
        </div>

        <!-- 2. Formato a crear: Video, Diapositiva o Foto -->
        <div class="space-y-1.5 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3">
          <label class="block text-[11px] font-black uppercase tracking-wider text-emerald-950">
            ¿Qué quieres crear?
          </label>
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              @click="formatoSalidaVideo = 'video'"
              class="rounded-full px-3 py-1.5 text-xs font-black transition"
              :class="formatoSalidaVideo === 'video' ? 'bg-emerald-600 text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              Video Animado
            </button>
            <button
              type="button"
              @click="formatoSalidaVideo = 'diapositiva'"
              class="rounded-full px-3 py-1.5 text-xs font-black transition"
              :class="formatoSalidaVideo === 'diapositiva' ? 'bg-sky-600 text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              Diapositiva
            </button>
            <button
              type="button"
              @click="formatoSalidaVideo = 'foto'"
              class="rounded-full px-3 py-1.5 text-xs font-black transition"
              :class="formatoSalidaVideo === 'foto' ? 'bg-indigo-700 text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              Foto / Infografía
            </button>
          </div>
        </div>

        <!-- 3. Las 3 opciones exactas de creación -->
        <div class="space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
          <label class="block text-[11px] font-black uppercase tracking-wider text-[#26287A]">
            Elige cómo crear el contenido (3 opciones)
          </label>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              @click="modoFuenteVideo = 'solo_prompt'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-black transition"
              :class="modoFuenteVideo === 'solo_prompt' ? 'bg-[#26287A] text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              1. Texto propio
            </button>
            <button
              type="button"
              @click="modoFuenteVideo = 'material_especifico'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-black transition"
              :class="modoFuenteVideo === 'material_especifico' ? 'bg-[#26287A] text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              2. Tarjeta Ollama
            </button>
            <button
              type="button"
              @click="modoFuenteVideo = 'link_web'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-black transition"
              :class="modoFuenteVideo === 'link_web' ? 'bg-[#26287A] text-white shadow' : 'bg-white border border-slate-200 text-slate-700'"
            >
              3. Desde un Link
            </button>
          </div>

          <!-- Título común a las 3 opciones -->
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-700">Título</label>
            <input
              v-model="tituloVideoInput"
              type="text"
              placeholder="Ej: Diferencia horaria Colombia - España"
              class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold"
            />
          </div>

          <!-- Opción 1: Texto propio -->
          <div v-if="modoFuenteVideo === 'solo_prompt'" class="space-y-2.5">
            <div>
              <label class="mb-1 block text-[11px] font-bold text-slate-700">
                Información o texto base (la IA lo analizará y resumirá)
              </label>
              <textarea
                v-model="promptVideo"
                rows="4"
                placeholder="Pega o escribe aquí la información base..."
                class="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs"
              ></textarea>
            </div>
          </div>

          <!-- Opción 2: Mini-panel visual de Tarjetas de Contenido Subido -->
          <div v-else-if="modoFuenteVideo === 'material_especifico'" class="space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-[11px] font-bold text-slate-700">
                Haz clic en una tarjeta de contenido subido ({{ todosMaterialesSubidos.length }})
              </label>
              <button
                type="button"
                @click="recargarTarjetasSubidas"
                class="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-[#26287A] hover:bg-indigo-50"
              >
                {{ cargandoTarjetas ? 'Actualizando...' : '↻ Actualizar tarjetas' }}
              </button>
            </div>

            <!-- Pequeño Panel Visual con las Tarjetas Subidas -->
            <div class="space-y-2.5 rounded-2xl border border-indigo-200/80 bg-white p-3 shadow-inner">
              <input
                v-if="todosMaterialesSubidos.length > 0"
                v-model="filtroTarjetasVideo"
                type="search"
                placeholder="Buscar tarjeta por título, tema, área o día..."
                class="w-full rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-[11px] font-semibold"
              />

              <div
                v-if="tarjetasFiltradasVideo.length > 0"
                class="max-h-60 space-y-2 overflow-y-auto pr-1"
              >
                <div
                  v-for="t in tarjetasFiltradasVideo"
                  :key="t.uid"
                  role="button"
                  tabindex="0"
                  @click="seleccionarTarjetaParaVideo(t)"
                  @keydown.enter.prevent="seleccionarTarjetaParaVideo(t)"
                  class="cursor-pointer rounded-2xl border-2 p-3 text-left transition"
                  :class="
                    tarjetaVideoUid === t.uid
                      ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-200 shadow-sm'
                      : 'border-slate-200/90 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30'
                  "
                >
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex flex-wrap items-center gap-1">
                      <span
                        class="rounded-full px-2 py-0.5 text-[9px] font-black uppercase"
                        :class="
                          t.tipo_recurso === 'pdf'
                            ? 'bg-rose-100 text-rose-800'
                            : t.tipo_recurso === 'imagen'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        "
                      >
                        {{ t.tipo_recurso }}
                      </span>
                      <span class="rounded-full bg-[#26287A] px-2 py-0.5 text-[9px] font-extrabold text-white">
                        {{ t.nombre_area }} · D{{ t.dia_organigrama }}
                      </span>
                      <span class="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-bold text-[#26287A]">
                        {{ t.origen_etiqueta }}
                      </span>
                    </div>

                    <span
                      v-if="tarjetaVideoUid === t.uid"
                      class="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[9px] font-black text-white"
                    >
                      ✓ Seleccionada
                    </span>
                  </div>

                  <p class="mt-1.5 text-xs font-black text-slate-900">{{ t.titulo_documento }}</p>
                  <p class="text-[11px] font-semibold text-[#26287A]">Tema: {{ t.tema_especifico }}</p>
                  <p class="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-600">
                    {{ t.contenido_texto }}
                  </p>
                </div>
              </div>

              <div
                v-else
                class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-600"
              >
                <p class="font-bold text-slate-800">
                  {{
                    todosMaterialesSubidos.length === 0
                      ? 'Aún no hay tarjetas de contenido subidas.'
                      : 'Ninguna tarjeta coincide con tu búsqueda.'
                  }}
                </p>
                <p v-if="todosMaterialesSubidos.length === 0" class="mt-1 text-[11px] text-slate-500">
                  Sube primero un PDF, imagen o guía en «Subir Contenido IA Ollama» para que aparezca aquí como tarjeta.
                </p>
                <button
                  v-if="todosMaterialesSubidos.length === 0"
                  type="button"
                  @click="cambiarSeccionFormador('contenido_ia')"
                  class="mt-2.5 rounded-full bg-[#26287A] px-4 py-1.5 text-[11px] font-black text-white shadow-sm hover:bg-[#1d2068]"
                >
                  + Ir a Subir Contenido IA Ollama
                </button>
              </div>
            </div>
          </div>

          <!-- Opción 3: Desde un Link -->
          <div v-else class="space-y-2.5">
            <label class="mb-1 block text-[11px] font-bold text-slate-700">
              Link / URL de donde agarrar la información (o link MP4/YouTube)
            </label>
            <input
              v-model="urlVideoExternoOpcional"
              type="url"
              placeholder="https://..."
              class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs"
            />
          </div>

          <!-- ¿Cómo y qué hacer con esa información? (para las 3 opciones) -->
          <div>
            <label class="mb-1 block text-[11px] font-bold text-slate-700">
              ¿Cómo y qué hacer con esa información?
            </label>
            <textarea
              v-model="queHacerVideoInput"
              rows="2"
              placeholder="Ej: Resúmelo fácil para cualquier persona y explica qué hacer en turno..."
              class="w-full rounded-2xl border border-slate-300 bg-white p-2.5 text-xs"
            ></textarea>
          </div>
        </div>

        <button
          type="button"
          :disabled="
            generandoVideo ||
            (modoFuenteVideo === 'solo_prompt' && !promptVideo.trim()) ||
            (modoFuenteVideo === 'material_especifico' && !tarjetaVideoUid) ||
            (modoFuenteVideo === 'link_web' && !urlVideoExternoOpcional.trim())
          "
          @click="generarVistaPreviaVideo"
          class="flex w-full items-center justify-center gap-2 rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
        >
          <span>{{ generandoVideo ? 'Analizando y estructurando...' : 'Generar Vista Previa' }}</span>
        </button>
      </div>

      <!-- Vista Previa Obligatoria + Pregunta Manual en Segundo Exacto + Destino -->
      <div class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h4 class="text-sm font-black text-slate-900">Vista Previa Obligatoria antes de Publicar</h4>
          <div v-if="borradorVideo" class="flex flex-wrap items-center gap-1.5">
            <span v-if="borradorVideo.fuente_aplicada" class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-black text-[#26287A]">
              Fuente: {{ borradorVideo.fuente_aplicada }}
            </span>
            <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[10px] font-black text-emerald-900">
              {{ borradorVideo.motor_generacion }}
            </span>
          </div>
        </div>

        <template v-if="borradorVideo">
          <ReproductorVideoCapsula
            :titulo="borradorVideo.titulo"
            :url-video="borradorVideo.url_video"
            :formato-salida="borradorVideo.formato_salida"
            :escenas="borradorVideo.escenas_video"
            :pregunta-pausa-mitad="preguntaManualConstruida"
          />

          <!-- Pregunta Manual en Segundo Exacto (opcional, creada por el Formador) -->
          <div
            v-if="(borradorVideo.formato_salida || 'video') === 'video'"
            class="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 text-xs"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="flex cursor-pointer items-center gap-2 font-black text-amber-950">
                <input v-model="incluirPreguntaManual" type="checkbox" class="h-4 w-4 accent-amber-600" />
                <span>Agregar pregunta manual en un segundo exacto del video</span>
              </label>
              <span class="text-[11px] font-bold text-amber-800">
                Duración total: {{ borradorVideo.duracion_estimada_segundos }}s
              </span>
            </div>

            <div v-if="incluirPreguntaManual" class="space-y-2.5 pt-1">
              <div class="grid gap-2.5 sm:grid-cols-12">
                <div class="sm:col-span-3">
                  <label class="mb-1 block text-[10px] font-black uppercase text-amber-900">Segundo exacto</label>
                  <input
                    v-model.number="segundoPausaManual"
                    type="number"
                    min="1"
                    :max="borradorVideo.duracion_estimada_segundos || 120"
                    class="w-full rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-black text-slate-900"
                  />
                </div>
                <div class="sm:col-span-9">
                  <label class="mb-1 block text-[10px] font-black uppercase text-amber-900">Tu pregunta corta</label>
                  <input
                    v-model="preguntaManualTexto"
                    type="text"
                    placeholder="Escribe aquí tu pregunta..."
                    class="w-full rounded-full border border-amber-300 bg-white px-4 py-1.5 text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div class="grid gap-2 sm:grid-cols-3">
                <div v-for="opIdx in [0, 1, 2]" :key="opIdx" class="space-y-1">
                  <div class="flex items-center justify-between px-1 text-[10px] font-bold">
                    <button
                      type="button"
                      @click="indiceCorrectoManual = opIdx"
                      class="rounded-full px-2 py-0.5 text-[10px] font-black"
                      :class="indiceCorrectoManual === opIdx ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300 text-slate-600'"
                    >
                      {{ indiceCorrectoManual === opIdx ? `✓ ${['A', 'B', 'C'][opIdx]} Correcta` : `Marcar ${['A', 'B', 'C'][opIdx]}` }}
                    </button>
                    <span class="text-slate-400">{{ opcionesManuales[opIdx].length }} car.</span>
                  </div>
                  <input
                    v-model="opcionesManuales[opIdx]"
                    type="text"
                    :placeholder="`Opción ${['A', 'B', 'C'][opIdx]}...`"
                    class="w-full rounded-full border px-3 py-1.5 text-[11px] font-semibold"
                    :class="indiceCorrectoManual === opIdx ? 'border-emerald-400 bg-emerald-50 text-emerald-950' : 'border-slate-300 bg-white text-slate-700'"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <label class="mb-1 block text-[11px] font-black text-slate-600">Título de la publicación</label>
              <input v-model="borradorVideo.titulo" type="text" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold" />
            </div>
            <div>
              <label class="mb-1 block text-[11px] font-black text-slate-600">Descripción breve para los aprendices</label>
              <textarea v-model="borradorVideo.descripcion" rows="2" class="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs"></textarea>
            </div>

            <!-- Destino de publicación -->
            <div class="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
              <label class="flex cursor-pointer items-center gap-2 font-bold text-slate-800">
                <input v-model="publicarEnFeedVideos" type="checkbox" class="h-4 w-4 accent-[#26287A]" />
                <span>Publicar en Feed de Videos</span>
              </label>
              <label
                v-if="videoDia > 0"
                class="flex cursor-pointer items-center gap-2 font-bold text-emerald-900"
              >
                <input v-model="subirADiaAprendices" type="checkbox" class="h-4 w-4 accent-emerald-600" />
                <span>Subir también al Día {{ videoDia }} (Material para Aprendices)</span>
              </label>
            </div>

            <SelectorDestinatariosNotificacion
              v-model="rolesNotifVideo"
              :compacto="true"
              titulo="¿A quiénes les llega la notificación de este video?"
            />

            <div class="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                @click="borradorVideo = null"
                class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                Descartar
              </button>
              <button
                type="button"
                :disabled="publicandoVideo"
                @click="publicarVideoAlFeed"
                class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
              >
                {{ publicandoVideo ? 'Publicando...' : 'Publicar Contenido' }}
              </button>
            </div>
          </div>
        </template>

        <div v-else class="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          Elige una de las 3 opciones a la izquierda, selecciona <strong>Video, Diapositiva o Foto</strong> y pulsa <strong>Generar Vista Previa</strong>.
        </div>
      </div>
    </div>

    <!-- =======================================================================
         HERRAMIENTA 2: GENERADOR DE JUEGOS EDUCATIVOS CON IA (7 PLANTILLAS)
    ======================================================================== -->
    <div v-else class="space-y-6">
      <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <h4 class="text-sm font-black text-slate-900">Paso 1: Elige una de las 7 plantillas clásicas</h4>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <button
            v-for="pl in plantillasClasicas"
            :key="pl.id"
            type="button"
            @click="plantillaElegida = pl.id; borradorJuego = null; juegoValidadoPorFormador = false"
            class="rounded-2xl border-2 p-3 text-left transition"
            :class="
              plantillaElegida === pl.id
                ? 'border-[#26287A] bg-indigo-50 ring-2 ring-indigo-200 shadow-sm'
                : 'border-slate-200 bg-white hover:border-indigo-300'
            "
          >
            <span class="inline-block rounded-full border px-2 py-0.5 text-[10px] font-black" :class="pl.color">
              {{ pl.nombre }}
            </span>
            <p class="mt-2 text-[11px] font-semibold leading-snug text-slate-600">{{ pl.mecanica }}</p>
          </button>
        </div>

        <!-- Selector de Fuente para Juegos IA: Solo mi texto vs Tema subido vs Archivo vs Todos del Día -->
        <div class="mt-5 space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="text-xs font-black uppercase tracking-wider text-[#26287A]">
              ¿De qué tema o información exacta quieres crear este juego?
            </label>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" @click="modoFuenteJuego = 'solo_prompt'" class="rounded-full px-3.5 py-1 text-xs font-black" :class="modoFuenteJuego === 'solo_prompt' ? 'bg-indigo-700 text-white' : 'bg-white border border-slate-200 text-slate-700'">Solo mi tema</button>
              <button type="button" @click="modoFuenteJuego = 'material_especifico'" class="rounded-full px-3.5 py-1 text-xs font-black" :class="modoFuenteJuego === 'material_especifico' ? 'bg-[#26287A] text-white' : 'bg-white border border-slate-200 text-slate-700'">Tema específico subido</button>
              <button type="button" @click="modoFuenteJuego = 'arrastrar_archivo'" class="rounded-full px-3.5 py-1 text-xs font-black" :class="modoFuenteJuego === 'arrastrar_archivo' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Subir / Arrastrar archivo</button>
              <button type="button" @click="modoFuenteJuego = 'todos_temas_dia'" class="rounded-full px-3.5 py-1 text-xs font-black" :class="modoFuenteJuego === 'todos_temas_dia' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Todos los temas del Día</button>
            </div>
          </div>

          <p v-if="modoFuenteJuego === 'solo_prompt'" class="rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-indigo-950">
            Modo estricto: el juego usará <strong>únicamente</strong> el tema o texto que escribas abajo, sin mezclar otros documentos.
          </p>

          <!-- Pequeño Panel Visual con las Tarjetas de Contenido Subido (Juegos IA) -->
          <div v-else-if="modoFuenteJuego === 'material_especifico'" class="space-y-2.5 rounded-2xl border border-indigo-200/80 bg-white p-3.5 shadow-inner">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-bold text-slate-700">
                Selecciona una tarjeta de contenido subido ({{ todosMaterialesSubidos.length }})
              </span>
              <input
                v-if="todosMaterialesSubidos.length > 0"
                v-model="filtroTarjetasJuego"
                type="search"
                placeholder="Buscar tarjeta por título, tema o área..."
                class="w-full max-w-xs rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-[11px] font-semibold"
              />
            </div>

            <div
              v-if="tarjetasFiltradasJuego.length > 0"
              class="grid max-h-60 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2"
            >
              <div
                v-for="t in tarjetasFiltradasJuego"
                :key="t.uid"
                role="button"
                tabindex="0"
                @click="seleccionarTarjetaParaJuego(t)"
                @keydown.enter.prevent="seleccionarTarjetaParaJuego(t)"
                class="cursor-pointer rounded-2xl border-2 p-3 text-left transition"
                :class="
                  tarjetaJuegoUid === t.uid
                    ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-200 shadow-sm'
                    : 'border-slate-200/90 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30'
                "
              >
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <div class="flex flex-wrap items-center gap-1">
                    <span
                      class="rounded-full px-2 py-0.5 text-[9px] font-black uppercase"
                      :class="
                        t.tipo_recurso === 'pdf'
                          ? 'bg-rose-100 text-rose-800'
                          : t.tipo_recurso === 'imagen'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      "
                    >
                      {{ t.tipo_recurso }}
                    </span>
                    <span class="rounded-full bg-[#26287A] px-2 py-0.5 text-[9px] font-extrabold text-white">
                      {{ t.nombre_area }} · D{{ t.dia_organigrama }}
                    </span>
                  </div>
                  <span
                    v-if="tarjetaJuegoUid === t.uid"
                    class="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-black text-white"
                  >
                    ✓ Seleccionada
                  </span>
                </div>
                <p class="mt-1.5 text-xs font-black text-slate-900">{{ t.titulo_documento }}</p>
                <p class="text-[11px] font-semibold text-[#26287A]">Tema: {{ t.tema_especifico }}</p>
                <p class="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-600">{{ t.contenido_texto }}</p>
              </div>
            </div>

            <div
              v-else
              class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-600"
            >
              <p class="font-bold text-slate-800">No hay tarjetas de contenido subidas todavía.</p>
              <button
                type="button"
                @click="cambiarSeccionFormador('contenido_ia')"
                class="mt-2 rounded-full bg-[#26287A] px-4 py-1.5 text-[11px] font-black text-white"
              >
                + Ir a Subir Contenido IA Ollama
              </button>
            </div>
          </div>

          <p v-else-if="modoFuenteJuego === 'todos_temas_dia'" class="text-xs font-semibold text-teal-900">
            El juego evaluará todos los temas subidos del Día {{ juegoDia }} ({{ todosMaterialesSubidos.filter((m) => m.dia_organigrama === juegoDia).length }} documento(s) cargados).
          </p>

          <div
            v-else
            @dragover.prevent="arrastrandoJuego = true"
            @dragleave.prevent="arrastrandoJuego = false"
            @drop.prevent="alSoltarArchivo($event, 'juego')"
            class="space-y-2 rounded-2xl border-2 border-dashed p-3.5 text-center"
            :class="arrastrandoJuego ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300 bg-white'"
          >
            <input type="file" accept=".pdf,.txt" @change="alElegirArchivo($event, 'juego')" class="text-xs" />
            <p class="text-[11px] font-semibold text-slate-500">{{ nombreArchivoJuego || 'Arrastra y suelta un PDF o TXT aquí (o pega el texto abajo)' }}</p>
            <textarea v-model="textoArrastradoJuego" rows="2" placeholder="Texto extraído o pegado directamente para generar el juego..." class="w-full rounded-xl border border-slate-200 p-2.5 text-xs"></textarea>
          </div>
        </div>

        <div class="mt-4 grid gap-3 md:grid-cols-12">
          <div class="md:col-span-3">
            <label class="mb-1 block text-xs font-bold text-slate-600">Área (opcional)</label>
            <select v-model.number="juegoAreaId" class="w-full rounded-full border border-slate-300 px-3.5 py-2.5 text-xs font-bold">
              <option :value="0">General (Sin área específica)</option>
              <option v-for="a in areas" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="mb-1 block text-xs font-bold text-slate-600">Día</label>
            <select v-model.number="juegoDia" class="w-full rounded-full border border-slate-300 px-3.5 py-2.5 text-xs font-extrabold text-[#26287A]">
              <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="mb-1 block text-xs font-bold text-slate-600">Niveles</label>
            <select v-model.number="nivelesJuego" class="w-full rounded-full border border-slate-300 px-3 py-2.5 text-xs font-bold text-emerald-900">
              <option :value="0">Automático (por tamaño)</option>
              <option :value="1">1 Nivel</option>
              <option :value="2">2 Niveles</option>
              <option :value="3">3 Niveles</option>
              <option :value="4">4 Niveles</option>
            </select>
          </div>
          <div class="md:col-span-3">
            <label class="mb-1 block text-xs font-bold text-slate-600">Enfoque específico (opcional)</label>
            <input
              v-model="promptJuego"
              type="text"
              placeholder="Ej: Solo Estados Transitorios (vacío = toda la tarjeta)..."
              class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs"
            />
          </div>
          <div class="flex items-end md:col-span-2">
            <button
              type="button"
              :disabled="
                generandoJuego ||
                (modoFuenteJuego === 'solo_prompt' && !promptJuego.trim()) ||
                (modoFuenteJuego === 'material_especifico' && !tarjetaJuegoUid && !promptJuego.trim()) ||
                (modoFuenteJuego === 'arrastrar_archivo' && !textoArrastradoJuego.trim() && !promptJuego.trim())
              "
              @click="generarVistaPreviaJuego"
              class="w-full rounded-full bg-[#26287A] py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
            >
              {{ generandoJuego ? 'Generando...' : 'Generar Juego' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Paso 2: Vista Previa Interactiva Obligatoria + Supervisión del Formador -->
      <div v-if="borradorJuego" class="space-y-5 rounded-[2rem] border-2 border-emerald-300 bg-white p-6 shadow-lg">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span class="rounded-full bg-amber-100 px-3 py-0.5 text-[10px] font-black uppercase text-amber-900">
              Paso 2 · Vista Previa y Supervisión Obligatoria
            </span>
            <h4 class="mt-1 text-base font-black text-slate-900">{{ borradorJuego.titulo }}</h4>
          </div>
          <div class="flex flex-wrap gap-2">
            <input v-model="borradorJuego.titulo" type="text" class="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-bold" />
            <input v-model="borradorJuego.tema" type="text" class="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold" />
          </div>
        </div>

        <!-- Selector de Niveles en Vista Previa (si el contenido se dividió en varios niveles) -->
        <div v-if="borradorJuego.bloques.length > 1" class="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
          <span class="text-[11px] font-black uppercase tracking-wider text-emerald-900">
            Juego dividido en {{ borradorJuego.bloques.length }} niveles:
          </span>
          <button
            v-for="(blq, idx) in borradorJuego.bloques"
            :key="blq.id"
            type="button"
            @click="nivelPreviewActivo = idx"
            class="rounded-full px-3.5 py-1 text-xs font-black transition"
            :class="
              nivelPreviewActivo === idx
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100'
            "
          >
            Nivel {{ idx + 1 }}
          </button>
        </div>

        <!-- Juego completamente jugable en vivo para que el Formador lo pruebe -->
        <MotorJuegosClasicos
          :key="borradorJuego.bloques[nivelPreviewActivo]?.id || 'preview'"
          :bloque="borradorJuego.bloques[nivelPreviewActivo] || borradorJuego.bloque"
          :modo-vista-previa="true"
        />

        <!-- Selector de quiénes reciben la notificación del juego -->
        <SelectorDestinatariosNotificacion
          v-model="rolesNotifJuego"
          titulo="¿A quiénes les llega la notificación de este juego?"
          descripcion="Por defecto solo se notifica a Practicantes para que los Colaboradores ya capacitados no tengan que confirmar juegos de formación."
        />

        <!-- Aprobación Obligatoria del Formador -->
        <div class="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <label class="flex cursor-pointer items-center gap-2.5 text-xs font-extrabold text-slate-800">
            <input v-model="juegoValidadoPorFormador" type="checkbox" class="h-4 w-4 accent-emerald-600" />
            <span>He probado y supervisado el juego y confirmo que el contenido es correcto para los aprendices.</span>
          </label>

          <div class="flex items-center gap-2">
            <button type="button" @click="borradorJuego = null" class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">
              Descartar
            </button>
            <button
              type="button"
              :disabled="!juegoValidadoPorFormador || publicandoJuego"
              @click="publicarJuegoParaAprendices"
              class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-40"
            >
              {{ publicandoJuego ? 'Publicando...' : 'Aprobar y Publicar Juego' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
