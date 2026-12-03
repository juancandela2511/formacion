<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/BibliotecaContenidoAprendiz.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Es el módulo asociado al **Nuevo Icono de Menú (`contenido_bloques`)** de la
  barra superior (`BarraNavegacion.vue`):
  1. **Para el Formador**: Permite **crear contenido por bloques** combinando en
     una misma lección:
     - **Bloque de Texto / Protocolo**
     - **Bloque de PDF Descargable / Visualizable**
     - **Bloque de Imagen / Infografía**
     - **Bloque de Juego: Ordenar Secuencia Operativa**
     - **Bloque de Juego: Emparejar Conceptos / Aplicativo vs. Acción**
     - **Bloque de Juego: Reto Rápido Interactivo**
  2. **Para el Aprendiz (y vista previa del Formador)**: Muestra los módulos
     subidos por tema, área y día (`D1..D12`), permitiendo abrir los PDFs,
     estudiar cada bloque y **jugar en vivo los bloques interactivos**.
  3. **Cero emojis**: 100% iconos vectoriales SVG profesionales.
============================================================================= -->

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AreaCapacitacion,
  BloqueContenidoInteractivo,
  ConfiguracionEvaluaciones,
  ModuloContenidoBloques,
  PublicacionVideo,
  TipoBloqueInteractivo,
} from '../tipos/modelos'
import CreadorContenidoIa from './CreadorContenidoIa.vue'
import MotorJuegosClasicos from './MotorJuegosClasicos.vue'
import ReproductorVideoCapsula from './ReproductorVideoCapsula.vue'
import SelectorDestinatariosNotificacion from './SelectorDestinatariosNotificacion.vue'

type SeccionBiblioteca =
  | 'muro_publicaciones'
  | 'documentos_estudio'
  | 'publicaciones_video'
  | 'juegos_interactivos'
  | 'evaluaciones'
  | 'crear_contenido'

const propiedades = withDefaults(
  defineProps<{
    areasPrecargadas?: AreaCapacitacion[]
    seccionInicial?: SeccionBiblioteca
    ocultarPestanasInternas?: boolean
  }>(),
  {
    seccionInicial: 'documentos_estudio',
    ocultarPestanasInternas: false,
  },
)

const emitir = defineEmits<{
  (evento: 'actualizado'): void
  (evento: 'irAQuicesDiarios'): void
  (evento: 'irAEvaluacionFinal'): void
}>()

const { usuarioActual, rolActivo, quizEnCurso } = usarSesionUsuario()
const esFormador = computed(() => rolActivo.value === 'formador' || rolActivo.value === 'supervisor')

const seccionActiva = ref<SeccionBiblioteca>(propiedades.seccionInicial)
watch(
  () => propiedades.seccionInicial,
  (val) => {
    if (val) seccionActiva.value = val
  },
)

const publicacionesVideo = ref<PublicacionVideo[]>([])
const configEvaluaciones = ref<ConfiguracionEvaluaciones>({
  preguntas_por_quiz_diario: 5,
  evaluaciones_diarias_activas: true,
  dias_habilitados: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  evaluacion_final_disponible: true,
  modo_quiz_diario: 'todos_temas_dia',
  material_diario_id: null,
})
const guardandoConfigEval = ref(false)

watch(seccionActiva, (nueva) => {
  if (nueva === 'documentos_estudio') {
    moduloEnLectura.value = null
    modalVisorAbierto.value = false
  } else if (nueva === 'juegos_interactivos') {
    const primero = juegosFiltradosPorActividad.value[0] || null
    if (primero) {
      abrirModuloParaJugar(primero)
    } else {
      moduloActivo.value = null
    }
  }
})

const filtroTipoActividad = ref<
  | 'todas'
  | 'juego_mario'
  | 'juego_pacman'
  | 'juego_culebrita'
  | 'juego_tetris'
  | 'juego_sopa_letras'
  | 'juego_crucigrama'
  | 'juego_ahorcado'
  | 'otros'
>('todas')
const modalVisorAbierto = ref<boolean>(false)
const moduloEnLectura = ref<ModuloContenidoBloques | null>(null)

const areasLocales = ref<AreaCapacitacion[]>([])
const modulosBloques = ref<ModuloContenidoBloques[]>([])
const mostrarConstructorBloques = ref<boolean>(false)
const moduloActivo = ref<ModuloContenidoBloques | null>(null)
const retroalimentarIaConBloques = ref<boolean>(true)
const rolesNotifBloques = ref<string[]>(['aprendiz'])

// Filtros
const areaFiltro = ref<string>('')
const diaFiltro = ref<number>(0)
const busquedaTema = ref<string>('')

// Estado del Constructor de Contenido por Bloques (Formador)
const nuevaAreaId = ref<number>(1)
const nuevoDia = ref<number>(1)
const nuevoTema = ref<string>('')
const nuevoTitulo = ref<string>('')
const bloquesBorrador = ref<BloqueContenidoInteractivo[]>([
  {
    id: `b_${Date.now()}_1`,
    tipo: 'texto',
    subtitulo: 'Protocolo o explicación principal',
    contenido: '',
  },
])
const guardandoModulo = ref<boolean>(false)
const mensajeExito = ref<string>('')
const mensajeError = ref<string>('')

// Estado interactivo de los juegos cuando el Aprendiz los juega
const estadoJuegosOrdenar = reactive<Record<string, { pasos: string[]; verificado: boolean; esCorrecto: boolean }>>({})
const estadoJuegosEmparejar = reactive<
  Record<
    string,
    {
      conceptoElegido: number | null
      definicionesDesordenadas: Array<{ texto: string; indiceOriginal: number }>
      emparejados: number[]
      errorTemporal: boolean
    }
  >
>({})
const estadoJuegosReto = reactive<Record<string, { opcionElegida: number | null; respondido: boolean }>>({})

// Estado interactivo del Juego de Memoria de Cartas (Aprendiz)
interface CartaMemoria {
  id: string
  parIndice: number
  tipo: 'concepto' | 'definicion'
  texto: string
  volteada: boolean
  emparejada: boolean
}

const estadoJuegosCartas = reactive<
  Record<
    string,
    {
      cartas: CartaMemoria[]
      indicesVolteados: number[]
      movimientos: number
      parejasEncontradas: number
      bloqueado: boolean
      completado: boolean
    }
  >
>({})

// Estado interactivo del Juego de Culebrita Operativa (Aprendiz)
interface SegmentoCulebrita {
  x: number
  y: number
}

interface ComidaCulebrita {
  id: number
  x: number
  y: number
  opcionIndice: number
  texto: string
  esCorrecta: boolean
}

interface EstadoCulebrita {
  tamano: number
  serpiente: SegmentoCulebrita[]
  direccion: { x: number; y: number }
  siguienteDireccion: { x: number; y: number }
  comidas: ComidaCulebrita[]
  puntaje: number
  vidas: number
  estado: 'listo' | 'jugando' | 'pausado' | 'victoria' | 'gameover'
  mensajeFeedback: string
  intervaloId: number | null
}

const estadoJuegosCulebrita = reactive<Record<string, EstadoCulebrita>>({})

const areasFuente = computed(() =>
  propiedades.areasPrecargadas && propiedades.areasPrecargadas.length > 0
    ? propiedades.areasPrecargadas
    : areasLocales.value,
)

// Solo mostramos los módulos creados/publicados explícitamente en Contenido por Bloques.
// Los materiales subidos en "Subir Material (IA)" son exclusivamente para alimentar el Chat IA y el Creador de Juegos, no visibles para practicantes.
const todosLosModulosUnificados = computed<ModuloContenidoBloques[]>(() => {
  const lista: ModuloContenidoBloques[] = [...modulosBloques.value]

  return lista.filter((m) => {
    if (areaFiltro.value && m.nombre_area !== areaFiltro.value && !m.es_transversal) return false
    if (diaFiltro.value > 0 && Number(m.dia_organigrama || 1) !== diaFiltro.value) return false
    const q = busquedaTema.value.trim().toLowerCase()
    if (
      q &&
      !m.tema.toLowerCase().includes(q) &&
      !m.titulo.toLowerCase().includes(q) &&
      !m.nombre_area.toLowerCase().includes(q) &&
      !(m.subtema || '').toLowerCase().includes(q) &&
      !(m.palabras_clave || '').toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
})

function conteoPorDia(d: number): number {
  const fuente =
    seccionActiva.value === 'documentos_estudio'
      ? modulosSoloDocumentos.value
      : modulosSoloJuegos.value
  return fuente.filter((m) => Number(m.dia_organigrama || 1) === d).length
}

const TIPOS_BLOQUE_ESTUDIO = new Set([
  'texto',
  'lectura',
  'pdf',
  'imagen',
  'video',
  'link_externo',
])

function obtenerBloquesEstudio(modulo: ModuloContenidoBloques): BloqueContenidoInteractivo[] {
  return (modulo.bloques || []).filter((b) => TIPOS_BLOQUE_ESTUDIO.has(b.tipo))
}

const TIPOS_JUEGOS_CLASICOS_MOTOR = new Set([
  'juego_mario',
  'juego_pacman',
  'juego_culebrita',
  'juego_tetris',
  'juego_sopa_letras',
  'juego_crucigrama',
  'juego_ahorcado',
])

const FILTROS_JUEGOS_CLASICOS: Array<{ id: typeof filtroTipoActividad.value; etiqueta: string }> = [
  { id: 'todas', etiqueta: 'Todos' },
  { id: 'juego_mario', etiqueta: 'Tipo Mario' },
  { id: 'juego_pacman', etiqueta: 'Pac-Man' },
  { id: 'juego_culebrita', etiqueta: 'Culebrita' },
  { id: 'juego_tetris', etiqueta: 'Tetris' },
  { id: 'juego_sopa_letras', etiqueta: 'Sopa de Letras' },
  { id: 'juego_crucigrama', etiqueta: 'Crucigrama' },
  { id: 'juego_ahorcado', etiqueta: 'Ahorcado' },
  { id: 'otros', etiqueta: 'Cartas y Secuencias' },
]

function esJuegoMotorClasico(tipo: string): boolean {
  return TIPOS_JUEGOS_CLASICOS_MOTOR.has(tipo)
}

function nombreCortoJuego(tipo: string): string {
  const mapa: Record<string, string> = {
    juego_mario: 'Tipo Mario',
    juego_pacman: 'Pac-Man',
    juego_culebrita: 'Culebrita',
    juego_tetris: 'Tetris',
    juego_sopa_letras: 'Sopa de Letras',
    juego_crucigrama: 'Crucigrama',
    juego_ahorcado: 'Ahorcado',
    juego_cartas: 'Memoria de Cartas',
    juego_ordenar: 'Ordenar Pasos',
    juego_emparejar: 'Emparejar',
    juego_reto: 'Reto Operativo',
  }
  return mapa[tipo] || 'Actividad Interactiva'
}

function obtenerBloquesJuego(modulo: ModuloContenidoBloques): BloqueContenidoInteractivo[] {
  const juegos = (modulo.bloques || []).filter((b) => b.tipo.startsWith('juego_'))
  if (filtroTipoActividad.value === 'todas') return juegos
  if (filtroTipoActividad.value === 'otros') {
    return juegos.filter((b) => !TIPOS_JUEGOS_CLASICOS_MOTOR.has(b.tipo))
  }
  return juegos.filter((b) => b.tipo === filtroTipoActividad.value)
}

function resumenExtractoDocumento(modulo: ModuloContenidoBloques): string {
  const bloqueTexto = obtenerBloquesEstudio(modulo).find((b) => (b.contenido || '').trim().length > 0)
  if (bloqueTexto?.contenido) {
    const limpio = bloqueTexto.contenido.replace(/\s+/g, ' ').trim()
    return limpio.length > 140 ? `${limpio.slice(0, 140)}...` : limpio
  }
  const bloquePdf = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'pdf')
  if (bloquePdf) return `Documento PDF oficial: ${bloquePdf.nombre_archivo || modulo.titulo}`
  const bloqueVideo = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'video')
  if (bloqueVideo) return `Recurso audiovisual de capacitación sobre ${modulo.tema}.`
  const bloqueLink = obtenerBloquesEstudio(modulo).find((b) => b.tipo === 'link_externo')
  if (bloqueLink) return `Enlace externo de consulta sobre ${modulo.tema}.`
  return `Material de estudio asignado al Día ${modulo.dia_organigrama} (${modulo.nombre_area}).`
}

function etiquetaBotonAccionDocumento(modulo: ModuloContenidoBloques): string {
  const bloques = obtenerBloquesEstudio(modulo)
  if (bloques.some((b) => b.tipo === 'link_externo')) return 'Abrir enlace'
  if (bloques.some((b) => b.tipo === 'video')) return 'Ver video / material'
  return 'Ver material'
}

function categoriaJuegoDeModulo(modulo: ModuloContenidoBloques): Array<{ id: string; etiqueta: string; clase: string }> {
  const vistos = new Set<string>()
  const etiquetas: Array<{ id: string; etiqueta: string; clase: string }> = []
  for (const b of modulo.bloques || []) {
    if (!b.tipo.startsWith('juego_') || vistos.has(b.tipo)) continue
    vistos.add(b.tipo)
    const clase =
      b.tipo === 'juego_mario'
        ? 'bg-rose-100 text-rose-900 border-rose-200'
        : b.tipo === 'juego_pacman'
          ? 'bg-amber-100 text-amber-900 border-amber-200'
          : b.tipo === 'juego_culebrita'
            ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
            : b.tipo === 'juego_tetris'
              ? 'bg-sky-100 text-sky-900 border-sky-200'
              : b.tipo === 'juego_sopa_letras'
                ? 'bg-indigo-100 text-[#26287A] border-indigo-200'
                : b.tipo === 'juego_crucigrama'
                  ? 'bg-violet-100 text-violet-900 border-violet-200'
                  : 'bg-teal-100 text-teal-900 border-teal-200'
    etiquetas.push({ id: b.tipo, etiqueta: nombreCortoJuego(b.tipo), clase })
  }
  return etiquetas
}

const publicacionesVideoFiltradas = computed<PublicacionVideo[]>(() => {
  return publicacionesVideo.value.filter((p) => {
    if (areaFiltro.value && p.nombre_area !== areaFiltro.value) return false
    if (diaFiltro.value > 0 && Number(p.dia_organigrama || 1) !== diaFiltro.value) return false
    const q = busquedaTema.value.trim().toLowerCase()
    if (
      q &&
      !p.titulo.toLowerCase().includes(q) &&
      !p.descripcion.toLowerCase().includes(q) &&
      !p.nombre_area.toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })
})

interface GrupoDiaEstructurado {
  dia: number
  etiqueta: string
  documentos: ModuloContenidoBloques[]
  videos: PublicacionVideo[]
  juegos: ModuloContenidoBloques[]
  total: number
}

const contenidoEstructuradoPorDia = computed<GrupoDiaEstructurado[]>(() => {
  const mapa = new Map<number, GrupoDiaEstructurado>()
  const obtenerGrupo = (diaRaw: number) => {
    const dia = Number(diaRaw || 0)
    if (!mapa.has(dia)) {
      mapa.set(dia, {
        dia,
        etiqueta: dia > 0 ? `Día ${dia}` : 'Contenido General (Sin día)',
        documentos: [],
        videos: [],
        juegos: [],
        total: 0,
      })
    }
    return mapa.get(dia)!
  }

  for (const doc of modulosSoloDocumentos.value) {
    const g = obtenerGrupo(Number(doc.dia_organigrama || 0))
    g.documentos.push(doc)
    g.total += 1
  }
  for (const vid of publicacionesVideoFiltradas.value) {
    const g = obtenerGrupo(Number(vid.dia_organigrama || 0))
    g.videos.push(vid)
    g.total += 1
  }
  for (const j of modulosSoloJuegos.value) {
    const g = obtenerGrupo(Number(j.dia_organigrama || 0))
    g.juegos.push(j)
    g.total += 1
  }

  return Array.from(mapa.values()).sort((a, b) => {
    if (a.dia === 0) return 1
    if (b.dia === 0) return -1
    return a.dia - b.dia
  })
})

function cerrarVisorDocumento(): void {
  modalVisorAbierto.value = false
  moduloEnLectura.value = null
}

// Separación limpia requerida: Módulos de Documentos vs Módulos de Juegos
const modulosSoloDocumentos = computed<ModuloContenidoBloques[]>(() => {
  return todosLosModulosUnificados.value.filter((m) =>
    m.bloques.some((b) => TIPOS_BLOQUE_ESTUDIO.has(b.tipo)),
  )
})

const modulosSoloJuegos = computed<ModuloContenidoBloques[]>(() => {
  return todosLosModulosUnificados.value.filter((m) =>
    m.bloques.some((b) => b.tipo.startsWith('juego_')),
  )
})

const juegosFiltradosPorActividad = computed<ModuloContenidoBloques[]>(() => {
  const lista = modulosSoloJuegos.value
  if (filtroTipoActividad.value === 'todas') return lista
  if (filtroTipoActividad.value === 'otros') {
    return lista.filter((m) =>
      m.bloques.some((b) => b.tipo.startsWith('juego_') && !TIPOS_JUEGOS_CLASICOS_MOTOR.has(b.tipo)),
    )
  }
  return lista.filter((m) => m.bloques.some((b) => b.tipo === filtroTipoActividad.value))
})

async function eliminarPublicacionVideo(id: number): Promise<void> {
  try {
    await clienteApi.eliminarPublicacionVideo(id)
    publicacionesVideo.value = publicacionesVideo.value.filter((p) => p.id !== id)
    mensajeExito.value = 'Publicación de video eliminada.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo eliminar la publicación.'
  }
}

function alternarDiaEvaluacionHabilitado(dia: number): void {
  const actuales = [...(configEvaluaciones.value.dias_habilitados || [])]
  const idx = actuales.indexOf(dia)
  if (idx >= 0) {
    actuales.splice(idx, 1)
  } else {
    actuales.push(dia)
  }
  configEvaluaciones.value.dias_habilitados = actuales.sort((a, b) => a - b)
}

const todosMaterialesTarjetas = computed(() => {
  const lista: Array<{
    id: number
    dia_organigrama: number
    nombre_area: string
    tema_especifico: string
    titulo_documento: string
  }> = []
  for (const a of areasFuente.value) {
    for (const m of a.materiales || []) {
      lista.push({
        id: m.id,
        dia_organigrama: Number(m.dia_organigrama || 1),
        nombre_area: a.nombre_area,
        tema_especifico: m.tema_especifico,
        titulo_documento: m.titulo_documento,
      })
    }
  }
  return lista.sort((a, b) => a.dia_organigrama - b.dia_organigrama || b.id - a.id)
})

function abrirMaterialDesdeMuro(materialId: number): void {
  const mod = modulosSoloDocumentos.value.find(
    (m) => Number(m.material_ia_id) === Number(materialId) || m.id === 100000 + Number(materialId),
  )
  seccionActiva.value = 'documentos_estudio'
  if (mod) abrirVisorDocumento(mod)
}

function abrirJuegoDesdeMuro(moduloId: number): void {
  const mod = modulosSoloJuegos.value.find((m) => Number(m.id) === Number(moduloId))
  seccionActiva.value = 'juegos_interactivos'
  if (mod) abrirModuloParaJugar(mod)
}

async function guardarConfiguracionEvaluacionesFormador(): Promise<void> {
  guardandoConfigEval.value = true
  mensajeError.value = ''
  mensajeExito.value = ''
  try {
    configEvaluaciones.value = await clienteApi.actualizarConfiguracionEvaluaciones({
      preguntas_por_quiz_diario: configEvaluaciones.value.preguntas_por_quiz_diario,
      evaluaciones_diarias_activas: configEvaluaciones.value.evaluaciones_diarias_activas,
      dias_habilitados: configEvaluaciones.value.dias_habilitados,
      evaluacion_final_disponible: true,
      modo_quiz_diario: configEvaluaciones.value.modo_quiz_diario || 'todos_temas_dia',
      material_diario_id:
        configEvaluaciones.value.modo_quiz_diario === 'tema_especifico'
          ? configEvaluaciones.value.material_diario_id || null
          : null,
    })
    mensajeExito.value = 'Configuración de Evaluaciones Diarias y Final guardada correctamente.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar configuración de evaluaciones.'
  } finally {
    guardandoConfigEval.value = false
  }
}

function abrirVisorDocumento(modulo: ModuloContenidoBloques): void {
  moduloActivo.value = modulo
  moduloEnLectura.value = modulo
  modalVisorAbierto.value = true
  abrirModuloParaJugar(modulo)
}

async function cargarDatosBloques(): Promise<void> {
  try {
    const [resModulos, resVideos, resEval, resAreas] = await Promise.allSettled([
      clienteApi.listarContenidoBloques(),
      clienteApi.listarPublicacionesVideo(),
      clienteApi.obtenerConfiguracionEvaluaciones(),
      !propiedades.areasPrecargadas || propiedades.areasPrecargadas.length === 0
        ? clienteApi.listarAreas()
        : Promise.resolve(propiedades.areasPrecargadas),
    ])
    if (resModulos.status === 'fulfilled') {
      modulosBloques.value = resModulos.value
    }
    if (resVideos.status === 'fulfilled') {
      publicacionesVideo.value = resVideos.value
    }
    if (resEval.status === 'fulfilled') {
      configEvaluaciones.value = resEval.value
    }
    if (resAreas.status === 'fulfilled' && (!propiedades.areasPrecargadas || propiedades.areasPrecargadas.length === 0)) {
      areasLocales.value = resAreas.value
    }
    if (areasFuente.value.length > 0 && !nuevaAreaId.value) {
      nuevaAreaId.value = areasFuente.value[0].id
    }
    if (!moduloActivo.value && modulosSoloJuegos.value.length > 0) {
      abrirModuloParaJugar(modulosSoloJuegos.value[0])
    }
  } catch {
    // Manejo silencioso
  }
}

// ============================================================================
// FUNCIONES DEL CONSTRUCTOR DE BLOQUES (PARA EL FORMADOR)
// ============================================================================
function agregarNuevoBloque(tipo: TipoBloqueInteractivo): void {
  const id = `b_${Date.now()}_${bloquesBorrador.value.length + 1}`
  if (tipo === 'texto') {
    bloquesBorrador.value.push({
      id,
      tipo: 'texto',
      subtitulo: 'Explicación o protocolo del tema',
      contenido: '',
    })
  } else if (tipo === 'pdf') {
    bloquesBorrador.value.push({
      id,
      tipo: 'pdf',
      subtitulo: 'Documento PDF de estudio',
      contenido: '',
      nombre_archivo: '',
      archivo_base64: '',
    })
  } else if (tipo === 'imagen') {
    bloquesBorrador.value.push({
      id,
      tipo: 'imagen',
      subtitulo: 'Infografía o guía visual',
      contenido: '',
      nombre_archivo: '',
      archivo_base64: '',
    })
  } else if (tipo === 'juego_ordenar') {
    bloquesBorrador.value.push({
      id,
      tipo: 'juego_ordenar',
      subtitulo: 'Juego: Ordena los pasos del procedimiento operativo',
      pasos_orden_correcto: [
        'Paso 1: Consultar el envío en el aplicativo',
        'Paso 2: Validar estado y documentar novedad',
        'Paso 3: Escalar o confirmar solución al cliente',
      ],
    })
  } else if (tipo === 'juego_emparejar') {
    bloquesBorrador.value.push({
      id,
      tipo: 'juego_emparejar',
      subtitulo: 'Juego: Relaciona cada concepto con su acción correcta',
      pares: [
        { concepto: 'Alina XS', definicion: 'Seguimiento e incidencias de paquetería XS' },
        { concepto: 'Padua XP/XL', definicion: 'Gestión de recogidas y expediciones XP/XL' },
      ],
    })
  } else if (tipo === 'video') {
    bloquesBorrador.value.push({
      id,
      tipo: 'video',
      subtitulo: 'Video explicativo del tema',
      url_recurso: '',
      contenido: '',
    })
  } else if (tipo === 'link_externo') {
    bloquesBorrador.value.push({
      id,
      tipo: 'link_externo',
      subtitulo: 'Recurso externo de consulta',
      url_recurso: '',
      contenido: '',
    })
  } else if (tipo === 'juego_reto') {
    bloquesBorrador.value.push({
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
    })
  } else if (tipo === 'juego_cartas') {
    bloquesBorrador.value.push({
      id,
      tipo: 'juego_cartas',
      subtitulo: 'Juego de Memoria de Cartas: Empareja Conceptos y Acciones',
      pares: [
        { concepto: 'Alina XS', definicion: 'Incidencias y seguimiento de paquetería' },
        { concepto: 'Padua XP/XL', definicion: 'Expediciones y recogidas de paletería' },
        { concepto: 'POD', definicion: 'Prueba de entrega firmada con DNI' },
        { concepto: 'SLA', definicion: 'Acuerdo de nivel de servicio y tiempo de respuesta' },
      ],
    })
  } else if (tipo === 'juego_culebrita') {
    bloquesBorrador.value.push({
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
    })
  }
}

// ============================================================================
// GENERADOR IA DE JUEGOS: "Créame un juego para enseñar este tema"
// ============================================================================
const instruccionJuegoIa = ref<string>('')
const generandoJuegoIa = ref<boolean>(false)

async function generarJuegoConIa(): Promise<void> {
  mensajeError.value = ''
  mensajeExito.value = ''
  if (instruccionJuegoIa.value.trim().length < 3) {
    mensajeError.value = 'Escribe qué tema o gestión quieres enseñar con el juego.'
    return
  }
  generandoJuegoIa.value = true
  try {
    const areaObj = areasFuente.value.find((a) => a.id === nuevaAreaId.value) || areasFuente.value[0]
    const resultado = await clienteApi.generarJuegoIa({
      instruccion: instruccionJuegoIa.value.trim(),
      nombre_area: areaObj ? areaObj.nombre_area : 'Operaciones',
      dia_organigrama: nuevoDia.value,
    })
    if (!nuevoTema.value.trim()) nuevoTema.value = resultado.tema_sugerido
    if (!nuevoTitulo.value.trim()) nuevoTitulo.value = resultado.titulo_sugerido
    // Quitamos el bloque inicial si está vacío y agregamos los bloques generados
    bloquesBorrador.value = bloquesBorrador.value.filter(
      (b) => !(b.tipo === 'texto' && !(b.contenido || '').trim()),
    )
    bloquesBorrador.value.push(...resultado.bloques)
    mensajeExito.value = `La IA generó ${resultado.bloques.length} bloques de juego para «${resultado.tema_sugerido}». Revísalos, edítalos si quieres y publica.`
    instruccionJuegoIa.value = ''
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo generar el juego.'
  } finally {
    generandoJuegoIa.value = false
  }
}

// ============================================================================
// VISORES: PDF (Blob URL), VIDEO (YouTube/Vimeo/Drive o archivo directo) Y LINKS
// ============================================================================
const cacheBlobPdf = new Map<string, string>()

function urlVisiblePdf(dataUrl?: string): string {
  if (!dataUrl) return ''
  if (!dataUrl.startsWith('data:')) return dataUrl
  const enCache = cacheBlobPdf.get(dataUrl)
  if (enCache) return enCache
  try {
    const [cabecera, datos] = dataUrl.split(',')
    const mime = /data:([^;]+)/.exec(cabecera)?.[1] || 'application/pdf'
    const binario = atob(datos)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i)
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
    cacheBlobPdf.set(dataUrl, url)
    return url
  } catch {
    return dataUrl
  }
}

function normalizarUrl(url?: string): string {
  const limpio = (url || '').trim()
  if (!limpio) return ''
  return /^https?:\/\//i.test(limpio) ? limpio : `https://${limpio}`
}

function urlEmbebidaVideo(url?: string): { tipo: 'iframe' | 'video' | 'ninguno'; src: string } {
  const u = normalizarUrl(url)
  if (!u) return { tipo: 'ninguno', src: '' }
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i.exec(u)
  if (yt) return { tipo: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` }
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(u)
  if (vimeo) return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` }
  const drive = /drive\.google\.com\/file\/d\/([\w-]+)/i.exec(u)
  if (drive) return { tipo: 'iframe', src: `https://drive.google.com/file/d/${drive[1]}/preview` }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(u)) return { tipo: 'video', src: u }
  return { tipo: 'ninguno', src: u }
}

function dominioDe(url?: string): string {
  try {
    return new URL(normalizarUrl(url)).hostname.replace(/^www\./, '')
  } catch {
    return url || ''
  }
}

function eliminarBloqueBorrador(idx: number): void {
  if (bloquesBorrador.value.length <= 1) return
  bloquesBorrador.value.splice(idx, 1)
}

function moverBloqueBorrador(idx: number, direccion: -1 | 1): void {
  const destino = idx + direccion
  if (destino < 0 || destino >= bloquesBorrador.value.length) return
  const temp = bloquesBorrador.value[idx]
  bloquesBorrador.value[idx] = bloquesBorrador.value[destino]
  bloquesBorrador.value[destino] = temp
}

function extraerTextoLegibleDePdf(buffer: ArrayBuffer): string {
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

async function cargarArchivoEnBloque(bloque: BloqueContenidoInteractivo, evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return
  bloque.nombre_archivo = archivo.name
  const nombreSinExt = archivo.name.replace(/\.[^/.]+$/, '')
  if (!bloque.subtitulo.trim() || bloque.subtitulo === 'Documento PDF de estudio' || bloque.subtitulo === 'Infografía o guía visual') {
    bloque.subtitulo = nombreSinExt
  }
  if (!nuevoTitulo.value.trim()) {
    nuevoTitulo.value = nombreSinExt
  }
  if (!nuevoTema.value.trim()) {
    nuevoTema.value = `Protocolo ${nombreSinExt}`
  }

  const base64 = await new Promise<string>((resolver) => {
    const lector = new FileReader()
    lector.onload = () => resolver(String(lector.result || ''))
    lector.readAsDataURL(archivo)
  })
  bloque.archivo_base64 = base64

  if (bloque.tipo === 'pdf') {
    const buffer = await archivo.arrayBuffer()
    const extraido = extraerTextoLegibleDePdf(buffer)
    if (extraido.length >= 25 && !(bloque.contenido || '').trim()) {
      bloque.contenido = `[Contenido extraído del PDF "${archivo.name}" para retroalimentar IA]: ${extraido}`
    } else if (!(bloque.contenido || '').trim()) {
      bloque.contenido = `[Documento PDF "${archivo.name}"]: Protocolo operativo sobre ${bloque.subtitulo} para retroalimentación de la IA.`
    }
  } else if (bloque.tipo === 'imagen' && !(bloque.contenido || '').trim()) {
    bloque.contenido = `[Guía Visual / Imagen "${archivo.name}"]: Procedimiento sobre ${bloque.subtitulo} para retroalimentación de la IA.`
  }
}

async function guardarModuloPorBloques(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  if (!nuevoTema.value.trim() || !nuevoTitulo.value.trim()) {
    mensajeError.value = 'Completa el tema y el título del contenido.'
    return
  }
  guardandoModulo.value = true
  try {
    const areaObj = areasFuente.value.find((a) => a.id === nuevaAreaId.value) || areasFuente.value[0]
    const creado = await clienteApi.crearContenidoBloques({
      area_id: areaObj ? areaObj.id : 1,
      nombre_area: areaObj ? areaObj.nombre_area : 'General',
      dia_organigrama: nuevoDia.value,
      tema: nuevoTema.value.trim(),
      titulo: nuevoTitulo.value.trim(),
      creado_por: usuarioActual.value?.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Formador',
      retroalimentar_ia: retroalimentarIaConBloques.value,
      audiencia_roles: [...rolesNotifBloques.value],
      bloques: bloquesBorrador.value,
    })
    modulosBloques.value.unshift(creado)
    areasLocales.value = await clienteApi.listarAreas().catch(() => areasLocales.value)
    emitir('actualizado')
    mensajeExito.value = retroalimentarIaConBloques.value
      ? `Contenido por bloques «${creado.titulo}» subido: la IA ya se retroalimentó de él y está disponible para los aprendices.`
      : `Contenido por bloques «${creado.titulo}» publicado para los aprendices.`
    nuevoTema.value = ''
    nuevoTitulo.value = ''
    mostrarConstructorBloques.value = false
    abrirModuloParaJugar(creado)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar contenido por bloques.'
  } finally {
    guardandoModulo.value = false
  }
}

async function eliminarModuloPublicado(id: number): Promise<void> {
  if (id >= 100000) {
    await clienteApi.eliminarMaterialEstudio(id - 100000)
    areasLocales.value = await clienteApi.listarAreas().catch(() => areasLocales.value)
    emitir('actualizado')
    return
  }
  await clienteApi.eliminarContenidoBloques(id)
  modulosBloques.value = modulosBloques.value.filter((m) => m.id !== id)
  areasLocales.value = await clienteApi.listarAreas().catch(() => areasLocales.value)
  emitir('actualizado')
  if (moduloActivo.value?.id === id) {
    moduloActivo.value = todosLosModulosUnificados.value[0] || null
  }
}

// ============================================================================
// FUNCIONES DE LOS JUEGOS INTERACTIVOS POR BLOQUES (PARA EL APRENDIZ)
// ============================================================================
function abrirModuloParaJugar(modulo: ModuloContenidoBloques): void {
  moduloActivo.value = modulo
  for (const b of modulo.bloques) {
    if (b.tipo === 'juego_ordenar' && b.pasos_orden_correcto?.length) {
      const desordenados = [...b.pasos_orden_correcto]
      // Rotamos los pasos para que el aprendiz los ordene
      if (desordenados.length > 1) {
        desordenados.push(desordenados.shift()!)
      }
      estadoJuegosOrdenar[b.id] = {
        pasos: desordenados,
        verificado: false,
        esCorrecto: false,
      }
    } else if (b.tipo === 'juego_emparejar' && b.pares?.length) {
      const defs = b.pares.map((p, idx) => ({
        texto: p.definicion,
        indiceOriginal: idx,
      }))
      if (defs.length > 1) {
        defs.reverse()
      }
      estadoJuegosEmparejar[b.id] = {
        conceptoElegido: null,
        definicionesDesordenadas: defs,
        emparejados: [],
        errorTemporal: false,
      }
    } else if (b.tipo === 'juego_reto') {
      estadoJuegosReto[b.id] = {
        opcionElegida: null,
        respondido: false,
      }
    } else if (b.tipo === 'juego_cartas') {
      inicializarJuegoCartas(b)
    } else if (b.tipo === 'juego_culebrita') {
      inicializarJuegoCulebrita(b)
    }
  }
}

// ----------------------------------------------------------------------------
// FUNCIONES JUEGO DE MEMORIA DE CARTAS
// ----------------------------------------------------------------------------
function inicializarJuegoCartas(bloque: BloqueContenidoInteractivo): void {
  const pares = bloque.pares || []
  const cartas: CartaMemoria[] = []
  pares.forEach((p, idx) => {
    cartas.push({
      id: `${bloque.id}_c_${idx}`,
      parIndice: idx,
      tipo: 'concepto',
      texto: p.concepto,
      volteada: false,
      emparejada: false,
    })
    cartas.push({
      id: `${bloque.id}_d_${idx}`,
      parIndice: idx,
      tipo: 'definicion',
      texto: p.definicion,
      volteada: false,
      emparejada: false,
    })
  })
  // Barajado aleatorio
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = cartas[i]
    cartas[i] = cartas[j]
    cartas[j] = temp
  }
  estadoJuegosCartas[bloque.id] = {
    cartas,
    indicesVolteados: [],
    movimientos: 0,
    parejasEncontradas: 0,
    bloqueado: false,
    completado: false,
  }
}

function voltearCartaMemoria(bloqueId: string, indiceCarta: number): void {
  const est = estadoJuegosCartas[bloqueId]
  if (!est || est.bloqueado) return
  const carta = est.cartas[indiceCarta]
  if (!carta || carta.volteada || carta.emparejada) return

  carta.volteada = true
  est.indicesVolteados.push(indiceCarta)

  if (est.indicesVolteados.length === 2) {
    est.movimientos++
    est.bloqueado = true
    const [idx1, idx2] = est.indicesVolteados
    const c1 = est.cartas[idx1]
    const c2 = est.cartas[idx2]

    if (c1.parIndice === c2.parIndice) {
      c1.emparejada = true
      c2.emparejada = true
      est.parejasEncontradas++
      est.indicesVolteados = []
      est.bloqueado = false
      if (est.parejasEncontradas * 2 === est.cartas.length) {
        est.completado = true
      }
    } else {
      setTimeout(() => {
        c1.volteada = false
        c2.volteada = false
        est.indicesVolteados = []
        est.bloqueado = false
      }, 950)
    }
  }
}

// ----------------------------------------------------------------------------
// FUNCIONES JUEGO CULEBRITA OPERATIVA
// ----------------------------------------------------------------------------
function inicializarJuegoCulebrita(bloque: BloqueContenidoInteractivo): void {
  const tamano = 14
  if (estadoJuegosCulebrita[bloque.id]?.intervaloId) {
    clearInterval(estadoJuegosCulebrita[bloque.id].intervaloId!)
  }

  const opciones = (bloque.opciones && bloque.opciones.length > 0)
    ? bloque.opciones
    : ['Opción A', 'Opción B', 'Opción C']
  const indiceCorrecto = Number(bloque.indice_correcto || 0)

  const comidas: ComidaCulebrita[] = []
  const posicionesOcupadas = new Set<string>(['7,7', '6,7', '5,7'])

  opciones.forEach((texto, idx) => {
    let px = 0
    let py = 0
    let intentos = 0
    do {
      px = Math.floor(Math.random() * (tamano - 2)) + 1
      py = Math.floor(Math.random() * (tamano - 2)) + 1
      intentos++
    } while (posicionesOcupadas.has(`${px},${py}`) && intentos < 60)
    posicionesOcupadas.add(`${px},${py}`)
    comidas.push({
      id: idx + 1,
      x: px,
      y: py,
      opcionIndice: idx,
      texto,
      esCorrecta: idx === indiceCorrecto,
    })
  })

  estadoJuegosCulebrita[bloque.id] = {
    tamano,
    serpiente: [
      { x: 7, y: 7 },
      { x: 6, y: 7 },
      { x: 5, y: 7 },
    ],
    direccion: { x: 1, y: 0 },
    siguienteDireccion: { x: 1, y: 0 },
    comidas,
    puntaje: 0,
    vidas: 3,
    estado: 'listo',
    mensajeFeedback: 'Usa las flechas o los botones para conducir la culebrita hacia la respuesta correcta.',
    intervaloId: null,
  }
}

function iniciarJuegoCulebrita(bloqueId: string): void {
  const est = estadoJuegosCulebrita[bloqueId]
  if (!est || est.estado === 'jugando') return
  est.estado = 'jugando'
  est.mensajeFeedback = '¡En marcha! Captura la comida con el número de la respuesta correcta.'

  if (est.intervaloId) clearInterval(est.intervaloId)
  est.intervaloId = window.setInterval(() => {
    tickCulebrita(bloqueId)
  }, 190)
}

function pausarJuegoCulebrita(bloqueId: string): void {
  const est = estadoJuegosCulebrita[bloqueId]
  if (!est || est.estado !== 'jugando') return
  est.estado = 'pausado'
  if (est.intervaloId) {
    clearInterval(est.intervaloId)
    est.intervaloId = null
  }
}

function cambiarDireccionCulebrita(bloqueId: string, nx: number, ny: number): void {
  const est = estadoJuegosCulebrita[bloqueId]
  if (!est) return
  if (est.direccion.x + nx === 0 && est.direccion.y + ny === 0) return
  est.siguienteDireccion = { x: nx, y: ny }
  if (est.estado === 'listo' || est.estado === 'pausado') {
    iniciarJuegoCulebrita(bloqueId)
  }
}

function tickCulebrita(bloqueId: string): void {
  const est = estadoJuegosCulebrita[bloqueId]
  if (!est || est.estado !== 'jugando') return

  est.direccion = { ...est.siguienteDireccion }
  const cabeza = est.serpiente[0]
  const nuevoX = (cabeza.x + est.direccion.x + est.tamano) % est.tamano
  const nuevoY = (cabeza.y + est.direccion.y + est.tamano) % est.tamano

  // Colisión con propio cuerpo
  const colisionCuerpo = est.serpiente.slice(1).some((s) => s.x === nuevoX && s.y === nuevoY)
  if (colisionCuerpo) {
    est.vidas--
    est.mensajeFeedback = '¡Cuidado! Chocaste con el cuerpo de la culebrita.'
    if (est.vidas <= 0) {
      est.estado = 'gameover'
      est.mensajeFeedback = 'Fin de la partida. Pierdes todas las vidas. Presiona Reintentar.'
      if (est.intervaloId) clearInterval(est.intervaloId)
      return
    }
  }

  const comidaIdx = est.comidas.findIndex((c) => c.x === nuevoX && c.y === nuevoY)
  const nuevaCabeza = { x: nuevoX, y: nuevoY }

  if (comidaIdx >= 0) {
    const comida = est.comidas[comidaIdx]
    if (comida.esCorrecta) {
      est.puntaje += 100
      est.serpiente.unshift(nuevaCabeza)
      est.comidas.splice(comidaIdx, 1)
      est.estado = 'victoria'
      est.mensajeFeedback = `¡CORRECTO! Has capturado la respuesta adecuada: «${comida.texto}».`
      if (est.intervaloId) clearInterval(est.intervaloId)
      return
    } else {
      est.vidas--
      est.comidas.splice(comidaIdx, 1)
      est.mensajeFeedback = `¡Opción incorrecta! «${comida.texto}» no corresponde. Te quedan ${est.vidas} vidas.`
      if (est.vidas <= 0) {
        est.estado = 'gameover'
        est.mensajeFeedback = 'Fin de la partida. Pierdes todas las vidas. Presiona Reintentar.'
        if (est.intervaloId) clearInterval(est.intervaloId)
        return
      }
      est.serpiente.unshift(nuevaCabeza)
      est.serpiente.pop()
    }
  } else {
    est.serpiente.unshift(nuevaCabeza)
    est.serpiente.pop()
  }
}

function manejarTeclasCulebrita(e: KeyboardEvent): void {
  const bloqueCulebrita = moduloActivo.value?.bloques.find((b) => b.tipo === 'juego_culebrita')
  if (!bloqueCulebrita) return
  const est = estadoJuegosCulebrita[bloqueCulebrita.id]
  if (!est) return

  if (['ArrowUp', 'KeyW'].includes(e.code)) {
    e.preventDefault()
    cambiarDireccionCulebrita(bloqueCulebrita.id, 0, -1)
  } else if (['ArrowDown', 'KeyS'].includes(e.code)) {
    e.preventDefault()
    cambiarDireccionCulebrita(bloqueCulebrita.id, 0, 1)
  } else if (['ArrowLeft', 'KeyA'].includes(e.code)) {
    e.preventDefault()
    cambiarDireccionCulebrita(bloqueCulebrita.id, -1, 0)
  } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
    e.preventDefault()
    cambiarDireccionCulebrita(bloqueCulebrita.id, 1, 0)
  } else if (e.code === 'Space') {
    e.preventDefault()
    if (est.estado === 'jugando') {
      pausarJuegoCulebrita(bloqueCulebrita.id)
    } else if (est.estado === 'listo' || est.estado === 'pausado') {
      iniciarJuegoCulebrita(bloqueCulebrita.id)
    }
  }
}

function moverPasoJuego(bloqueId: string, idx: number, dir: -1 | 1): void {
  const est = estadoJuegosOrdenar[bloqueId]
  if (!est) return
  const dest = idx + dir
  if (dest < 0 || dest >= est.pasos.length) return
  const temp = est.pasos[idx]
  est.pasos[idx] = est.pasos[dest]
  est.pasos[dest] = temp
  est.verificado = false
}

function verificarOrdenJuego(bloque: BloqueContenidoInteractivo): void {
  const est = estadoJuegosOrdenar[bloque.id]
  if (!est || !bloque.pasos_orden_correcto) return
  est.verificado = true
  est.esCorrecto = est.pasos.every((p, i) => p === bloque.pasos_orden_correcto![i])
}

function seleccionarConceptoEmparejar(bloqueId: string, idxConcepto: number): void {
  const est = estadoJuegosEmparejar[bloqueId]
  if (!est || est.emparejados.includes(idxConcepto)) return
  est.conceptoElegido = idxConcepto
  est.errorTemporal = false
}

function seleccionarDefinicionEmparejar(bloqueId: string, indiceOriginalDef: number): void {
  const est = estadoJuegosEmparejar[bloqueId]
  if (!est || est.conceptoElegido === null) return
  if (est.conceptoElegido === indiceOriginalDef) {
    if (!est.emparejados.includes(indiceOriginalDef)) {
      est.emparejados.push(indiceOriginalDef)
    }
    est.conceptoElegido = null
    est.errorTemporal = false
  } else {
    est.errorTemporal = true
  }
}

onMounted(() => {
  cargarDatosBloques()
  window.addEventListener('keydown', manejarTeclasCulebrita)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', manejarTeclasCulebrita)
  Object.values(estadoJuegosCulebrita).forEach((est) => {
    if (est.intervaloId) clearInterval(est.intervaloId)
  })
})
</script>

<template>
  <section class="space-y-6">
    <!-- Bloqueo automático si el Aprendiz tiene un Quiz en curso -->
    <div
      v-if="quizEnCurso && rolActivo === 'aprendiz'"
      class="flex flex-col items-center justify-center rounded-[2.25rem] border-2 border-rose-500 bg-rose-50 p-10 text-center text-rose-950 shadow-md"
    >
      <div class="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow">
        <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h3 class="mt-3 text-base font-black">CONTENIDO BLOQUEADO DURANTE EL QUIZ</h3>
    </div>

    <template v-else>
      <!-- Barra Superior de Contenido: Selector Principal (Documentos vs Juegos) + Filtros + Botón Crear (Formador) -->
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                <path d="m2 17 10 5 10-5" />
                <path d="m2 12 10 5 10-5" />
              </svg>
            </div>
            <div>
              <h3 class="text-base font-black text-slate-900">
                {{
                  seccionActiva === 'muro_publicaciones'
                    ? 'Contenido Estructurado'
                    : seccionActiva === 'documentos_estudio'
                      ? '1. Material de Retroalimentación y Enlaces'
                      : seccionActiva === 'publicaciones_video'
                        ? '2. Videos y Cápsulas Explicativas'
                        : seccionActiva === 'juegos_interactivos'
                          ? '3. Actividades Interactivas y Juegos'
                          : seccionActiva === 'evaluaciones'
                            ? '4. Evaluaciones (Diarias y Final)'
                            : 'Crear Contenido y Juegos con IA'
                }}
              </h3>
              <p class="text-xs text-slate-500">
                {{
                  seccionActiva === 'muro_publicaciones'
                    ? 'Visualización organizada de materiales, videos y juegos publicados por día, área y tema'
                    : seccionActiva === 'documentos_estudio'
                      ? `${modulosSoloDocumentos.length} material(es) y enlaces disponibles`
                      : seccionActiva === 'publicaciones_video'
                        ? `${publicacionesVideoFiltradas.length} video(s) explicativos publicados`
                        : seccionActiva === 'juegos_interactivos'
                          ? `${modulosSoloJuegos.length} actividad(es) interactivas listas para jugar`
                          : seccionActiva === 'evaluaciones'
                            ? 'Evaluaciones diarias opcionales por día o tema específico y Evaluación Final siempre disponible'
                            : 'Generador de videos explicativos y 7 plantillas clásicas de juegos con vista previa obligatoria'
                }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <select
              v-if="seccionActiva !== 'crear_contenido' && seccionActiva !== 'evaluaciones'"
              v-model="areaFiltro"
              class="rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800"
            >
              <option value="">Todas las áreas</option>
              <option v-for="a in areasFuente" :key="a.id" :value="a.nombre_area">
                {{ a.nombre_area }}
              </option>
            </select>

            <div v-if="seccionActiva !== 'crear_contenido' && seccionActiva !== 'evaluaciones'" class="relative">
              <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                v-model="busquedaTema"
                type="search"
                placeholder="Buscar tema..."
                class="w-48 rounded-full border border-slate-300 bg-slate-50 py-2 pr-4 pl-9 text-xs font-semibold text-slate-800 sm:w-56"
              />
            </div>

            <!-- Botón Constructor Manual Rápido (Formador) -->
            <button
              v-if="esFormador && seccionActiva !== 'crear_contenido'"
              type="button"
              @click="mostrarConstructorBloques = !mostrarConstructorBloques"
              class="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-slate-800 shadow-xs hover:bg-slate-50"
            >
              <span>{{ mostrarConstructorBloques ? 'Cerrar Editor Manual' : '+ Subir Bloque Manual' }}</span>
            </button>
          </div>
        </div>

        <!-- 4 CATEGORÍAS INDEPENDIENTES + PESTAÑA "CREAR CONTENIDO" (FORMADOR) -->
        <div
          v-if="!ocultarPestanasInternas"
          class="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4"
        >
          <div class="flex flex-wrap items-center gap-2">
            <!-- NUEVO APARTADO: Muro de Publicaciones (Estilo Facebook) -->
            <button
              type="button"
              @click="seccionActiva = 'muro_publicaciones'"
              class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'muro_publicaciones'
                  ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-900'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
              <span>Contenido Estructurado</span>
            </button>

            <!-- 1. Material de retroalimentación y enlaces -->
            <button
              type="button"
              @click="seccionActiva = 'documentos_estudio'"
              class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'documentos_estudio'
                  ? 'bg-[#26287A] text-white shadow-md ring-2 ring-indigo-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              <span>1. Material y Enlaces</span>
              <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ modulosSoloDocumentos.length }}</span>
            </button>

            <!-- 2. Publicaciones de contenido (Videos / Multimedia) -->
            <button
              type="button"
              @click="seccionActiva = 'publicaciones_video'"
              class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'publicaciones_video'
                  ? 'bg-sky-600 text-white shadow-md ring-2 ring-sky-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-sky-50 hover:text-sky-900'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
              <span>2. Publicaciones (Videos)</span>
              <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ publicacionesVideo.length }}</span>
            </button>

            <!-- 3. Actividades interactivas y Juegos -->
            <button
              type="button"
              @click="seccionActiva = 'juegos_interactivos'"
              class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'juegos_interactivos'
                  ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200'
                  : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/></svg>
              <span>3. Juegos Interactivos</span>
              <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ modulosSoloJuegos.length }}</span>
            </button>

            <!-- 4. Evaluaciones (Diarias y Final) -->
            <button
              type="button"
              @click="seccionActiva = 'evaluaciones'"
              class="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'evaluaciones'
                  ? 'bg-slate-900 text-white shadow-md ring-2 ring-slate-300'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
              <span>4. Evaluaciones</span>
            </button>

            <!-- 5. Crear Contenido (Solo Formador / Supervisor) -->
            <button
              v-if="esFormador"
              type="button"
              @click="seccionActiva = 'crear_contenido'; mostrarConstructorBloques = false"
              class="flex items-center gap-2 rounded-full px-5 py-2 text-xs font-black transition-all"
              :class="
                seccionActiva === 'crear_contenido'
                  ? 'bg-gradient-to-r from-emerald-600 to-[#26287A] text-white shadow-md ring-2 ring-emerald-200'
                  : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
              "
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
              <span>Crear Contenido (IA)</span>
            </button>
          </div>
        </div>

        <!-- Medallones Circulares de los 12 Días -->
        <div class="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7 xl:grid-cols-13">
          <button
            type="button"
            @click="diaFiltro = 0"
            class="flex h-10 items-center justify-center rounded-full border text-xs font-black transition"
            :class="
              diaFiltro === 0
                ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            "
          >
            Todos
          </button>
          <button
            v-for="d in 12"
            :key="d"
            type="button"
            @click="diaFiltro = d"
            class="flex h-10 items-center justify-center gap-1 rounded-full border text-xs font-black transition"
            :class="
              diaFiltro === d
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                : conteoPorDia(d) > 0
                  ? 'border-indigo-300 bg-indigo-50/80 text-[#26287A]'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
            "
          >
            <span>D{{ d }}</span>
            <span v-if="conteoPorDia(d) > 0" class="text-[10px] opacity-80">({{ conteoPorDia(d) }})</span>
          </button>
        </div>
      </div>

      <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">{{ mensajeExito }}</p>
      <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ mensajeError }}</p>

      <!-- =====================================================================
           CONSTRUCTOR DE CONTENIDO POR BLOQUES (PARA EL FORMADOR)
      ====================================================================== -->
      <div
        v-if="esFormador && mostrarConstructorBloques"
        class="rounded-[2.25rem] border-2 border-emerald-300 bg-white p-6 shadow-xl sm:p-8"
      >
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-4 ring-emerald-100">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>
            </span>
            <h3 class="text-base font-black text-slate-900">
              Constructor de Contenido por Bloques (PDF, Texto, Imagen y Juegos)
            </h3>
          </div>

          <!-- Botones con Iconos SVG para Agregar Bloques -->
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="agregarNuevoBloque('texto')"
              class="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
            >
              <svg class="h-3.5 w-3.5 text-[#26287A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              <span>+ Bloque Texto</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('pdf')"
              class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-extrabold text-rose-800 hover:bg-rose-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              <span>+ Bloque PDF</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('imagen')"
              class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              <span>+ Bloque Imagen</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('juego_ordenar')"
              class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-extrabold text-[#26287A] hover:bg-indigo-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
              <span>+ Juego Ordenar Pasos</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('juego_emparejar')"
              class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>+ Juego Emparejar</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('juego_reto')"
              class="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3.5 py-1.5 text-xs font-extrabold text-purple-900 hover:bg-purple-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span>+ Juego Reto</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('juego_cartas')"
              class="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-extrabold text-teal-900 hover:bg-teal-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="9" rx="1.5"/><rect x="14" y="14" width="7" height="9" rx="1.5"/></svg>
              <span>+ Juego Cartas</span>
            </button>

            <button
              type="button"
              @click="agregarNuevoBloque('juego_culebrita')"
              class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100/70 px-3.5 py-1.5 text-xs font-black text-emerald-950 hover:bg-emerald-200/70"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 12c0-4 4-4 4-8s4-4 4 0 4 4 4 8-4 4-4 8-4 4-4 0"/><circle cx="12" cy="4" r="1"/></svg>
              <span>+ Juego Culebrita</span>
            </button>
          </div>
        </div>

        <!-- Generador IA de Juegos: el Formador describe el tema y la IA crea lectura + simulador + juegos -->
        <div class="mt-5 rounded-[1.85rem] border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-5">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 17v4M17 19h4"/></svg>
            </span>
            <div>
              <p class="text-sm font-black text-slate-900">Crear juego con IA</p>
              <p class="text-[11px] font-semibold text-slate-500">Describe el tema y la IA arma una lectura, un simulador de decisiones y juegos de ordenar y relacionar.</p>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2.5">
            <input
              v-model="instruccionJuegoIa"
              type="text"
              placeholder="Ej: Créame un juego para enseñar cómo gestionar una incidencia de entrega demorada en Alina..."
              @keydown.enter.prevent="generarJuegoConIa"
              class="min-w-[260px] flex-1 rounded-full border border-indigo-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-900"
            />
            <button
              type="button"
              :disabled="generandoJuegoIa"
              @click="generarJuegoConIa"
              class="inline-flex items-center gap-2 rounded-full bg-[#26287A] px-5 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1e2270] disabled:opacity-50"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>
              <span>{{ generandoJuegoIa ? 'Generando...' : 'Generar juego' }}</span>
            </button>
          </div>

          <!-- Recursos externos: video, link y lectura -->
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Agregar recurso:</span>
            <button
              type="button"
              @click="agregarNuevoBloque('video')"
              class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-extrabold text-sky-900 hover:bg-sky-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
              <span>+ Video (link)</span>
            </button>
            <button
              type="button"
              @click="agregarNuevoBloque('link_externo')"
              class="inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3.5 py-1.5 text-xs font-extrabold text-cyan-900 hover:bg-cyan-100"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              <span>+ Link externo / Lectura web</span>
            </button>
          </div>
        </div>

        <!-- Datos Generales del Módulo (Área, Día, Tema y Título) -->
        <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Área</label>
            <select v-model.number="nuevaAreaId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-900">
              <option v-for="a in areasFuente" :key="a.id" :value="a.id">{{ a.nombre_area }}</option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Día (1 al 12)</label>
            <select v-model.number="nuevoDia" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-[#26287A]">
              <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
            </select>
          </div>

          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Tema Específico</label>
            <input v-model="nuevoTema" type="text" placeholder="Ej: Gestión de Incidencias XS..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-bold text-slate-600">Título de la Lección</label>
            <input v-model="nuevoTitulo" type="text" placeholder="Ej: Guía PDF + Juego Interactivo..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
          </div>
        </div>

        <!-- Lista de Bloques en Construcción -->
        <div class="mt-6 space-y-4">
          <div
            v-for="(bloque, idx) in bloquesBorrador"
            :key="bloque.id"
            class="rounded-[1.85rem] border border-slate-200 bg-slate-50/80 p-5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3">
              <div class="flex items-center gap-2">
                <span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
                  {{ idx + 1 }}
                </span>
                <span class="rounded-full bg-white px-3 py-0.5 text-[11px] font-black uppercase text-[#26287A] shadow-sm">
                  {{
                    bloque.tipo === 'texto'
                      ? 'Bloque de Texto'
                      : bloque.tipo === 'pdf'
                        ? 'Bloque PDF'
                        : bloque.tipo === 'imagen'
                          ? 'Bloque Imagen'
                          : bloque.tipo === 'video'
                            ? 'Bloque Video'
                            : bloque.tipo === 'link_externo'
                              ? 'Link Externo'
                          : bloque.tipo === 'juego_ordenar'
                            ? 'Juego: Ordenar Pasos'
                            : bloque.tipo === 'juego_emparejar'
                              ? 'Juego: Emparejar Conceptos'
                              : 'Juego: Reto Rápido'
                  }}
                </span>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  :disabled="idx === 0"
                  @click="moverBloqueBorrador(idx, -1)"
                  title="Subir bloque"
                  class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
                </button>
                <button
                  type="button"
                  :disabled="idx === bloquesBorrador.length - 1"
                  @click="moverBloqueBorrador(idx, 1)"
                  title="Bajar bloque"
                  class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 disabled:opacity-40"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <button
                  v-if="bloquesBorrador.length > 1"
                  type="button"
                  @click="eliminarBloqueBorrador(idx)"
                  title="Eliminar bloque"
                  class="flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              </div>
            </div>

            <div class="mt-3 space-y-3">
              <input
                v-model="bloque.subtitulo"
                type="text"
                placeholder="Título o instrucción de este bloque..."
                class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900"
              />

              <!-- Editor Bloque Texto -->
              <textarea
                v-if="bloque.tipo === 'texto'"
                v-model="bloque.contenido"
                rows="3"
                placeholder="Escribe el contenido o protocolo de este bloque..."
                class="w-full rounded-3xl border border-slate-300 bg-white p-3.5 text-xs"
              ></textarea>

              <!-- Editor Bloque PDF o Imagen -->
              <div v-else-if="bloque.tipo === 'pdf' || bloque.tipo === 'imagen'" class="space-y-2.5">
                <input
                  type="file"
                  :accept="bloque.tipo === 'pdf' ? '.pdf' : 'image/*'"
                  @change="cargarArchivoEnBloque(bloque, $event)"
                  class="block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-1.5 file:text-xs file:font-extrabold file:text-white"
                />
                <p v-if="bloque.nombre_archivo" class="text-xs font-bold text-emerald-800">
                  Archivo cargado: {{ bloque.nombre_archivo }}
                </p>
                <textarea
                  v-model="bloque.contenido"
                  rows="2"
                  placeholder="Notas o indicaciones sobre este archivo..."
                  class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
                ></textarea>
              </div>

              <!-- Editor Bloque Video / Link externo -->
              <div v-else-if="bloque.tipo === 'video' || bloque.tipo === 'link_externo'" class="space-y-2.5">
                <input
                  v-model="bloque.url_recurso"
                  type="url"
                  :placeholder="bloque.tipo === 'video' ? 'Pega el link del video (YouTube, Vimeo, Google Drive o .mp4)...' : 'Pega el link del artículo, documento o sitio externo...'"
                  class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900"
                />
                <textarea
                  v-model="bloque.contenido"
                  rows="2"
                  placeholder="Qué debe observar o leer el aprendiz (también alimenta a la IA)..."
                  class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
                ></textarea>
              </div>

              <!-- Editor Bloque Juego: Ordenar Pasos -->
              <div v-else-if="bloque.tipo === 'juego_ordenar'" class="space-y-2">
                <p class="text-[11px] font-bold text-slate-500">
                  Define los pasos en el orden correcto (al Aprendiz le aparecerán desordenados para que juegue a ordenarlos):
                </p>
                <div
                  v-for="(_, pIdx) in bloque.pasos_orden_correcto"
                  :key="pIdx"
                  class="flex items-center gap-2"
                >
                  <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">
                    {{ pIdx + 1 }}
                  </span>
                  <input
                    v-model="bloque.pasos_orden_correcto![pIdx]"
                    type="text"
                    class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
                  />
                  <button
                    v-if="bloque.pasos_orden_correcto!.length > 2"
                    type="button"
                    @click="bloque.pasos_orden_correcto!.splice(pIdx, 1)"
                    class="flex h-6 w-6 items-center justify-center rounded-full bg-rose-50 text-rose-600"
                  >
                    ✕
                  </button>
                </div>
                <button
                  type="button"
                  @click="bloque.pasos_orden_correcto!.push(`Paso ${bloque.pasos_orden_correcto!.length + 1}`)"
                  class="rounded-full border border-indigo-200 bg-white px-3.5 py-1 text-xs font-extrabold text-[#26287A]"
                >
                  + Agregar paso
                </button>
              </div>

              <!-- Editor Bloque Juego: Emparejar Conceptos -->
              <div v-else-if="bloque.tipo === 'juego_emparejar'" class="space-y-2">
                <p class="text-[11px] font-bold text-slate-500">
                  Define las parejas Concepto ↔ Acción correcta para el juego de relacionar:
                </p>
                <div
                  v-for="(par, parIdx) in bloque.pares"
                  :key="parIdx"
                  class="grid gap-2 sm:grid-cols-12"
                >
                  <input
                    v-model="par.concepto"
                    type="text"
                    placeholder="Concepto / Aplicativo..."
                    class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold sm:col-span-5"
                  />
                  <input
                    v-model="par.definicion"
                    type="text"
                    placeholder="Acción o definición correspondiente..."
                    class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs sm:col-span-6"
                  />
                  <button
                    v-if="bloque.pares!.length > 2"
                    type="button"
                    @click="bloque.pares!.splice(parIdx, 1)"
                    class="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 sm:col-span-1"
                  >
                    ✕
                  </button>
                </div>
                <button
                  type="button"
                  @click="bloque.pares!.push({ concepto: '', definicion: '' })"
                  class="rounded-full border border-emerald-200 bg-white px-3.5 py-1 text-xs font-extrabold text-emerald-800"
                >
                  + Agregar pareja
                </button>
              </div>

              <!-- Editor Bloque Juego: Reto Rápido -->
              <div v-else-if="bloque.tipo === 'juego_reto'" class="space-y-2">
                <textarea
                  v-model="bloque.contenido"
                  rows="2"
                  placeholder="Escenario o caso que enfrenta el aprendiz (opcional)..."
                  class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
                ></textarea>
                <div
                  v-for="(_, opIdx) in bloque.opciones"
                  :key="opIdx"
                  class="flex items-center gap-2"
                >
                  <button
                    type="button"
                    @click="bloque.indice_correcto = opIdx"
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black"
                    :class="bloque.indice_correcto === opIdx ? 'border-emerald-600 bg-emerald-500 text-white' : 'border-slate-300 bg-white text-slate-600'"
                    title="Marcar como respuesta correcta"
                  >
                    {{ ['A', 'B', 'C', 'D'][opIdx] }}
                  </button>
                  <input
                    v-model="bloque.opciones![opIdx]"
                    type="text"
                    class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
                  />
                </div>
                <input
                  v-model="bloque.explicacion"
                  type="text"
                  placeholder="Retroalimentación cuando el aprendiz responda..."
                  class="w-full rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
                />
              </div>

              <!-- Editor Bloque Juego: Memoria de Cartas -->
              <div v-else-if="bloque.tipo === 'juego_cartas'" class="space-y-2.5">
                <p class="text-[11px] font-bold text-slate-500">
                  Define las parejas para el juego de memoria (Concepto ↔ Definición / Acción). Al jugar se mezclarán boca abajo:
                </p>
                <div
                  v-for="(par, parIdx) in bloque.pares"
                  :key="parIdx"
                  class="grid gap-2 sm:grid-cols-12"
                >
                  <input
                    v-model="par.concepto"
                    type="text"
                    placeholder="Concepto o término (Carta A)..."
                    class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold sm:col-span-5"
                  />
                  <input
                    v-model="par.definicion"
                    type="text"
                    placeholder="Definición o acción (Carta B)..."
                    class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs sm:col-span-6"
                  />
                  <button
                    v-if="bloque.pares!.length > 2"
                    type="button"
                    @click="bloque.pares!.splice(parIdx, 1)"
                    class="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 sm:col-span-1"
                  >
                    ✕
                  </button>
                </div>
                <button
                  type="button"
                  @click="bloque.pares!.push({ concepto: '', definicion: '' })"
                  class="rounded-full border border-teal-300 bg-white px-3.5 py-1 text-xs font-extrabold text-teal-800"
                >
                  + Agregar pareja de cartas
                </button>
              </div>

              <!-- Editor Bloque Juego: Culebrita Operativa -->
              <div v-else-if="bloque.tipo === 'juego_culebrita'" class="space-y-2.5">
                <p class="text-[11px] font-bold text-slate-500">
                  Define la pregunta u objetivo y las 3 opciones de respuesta en el tablero:
                </p>
                <textarea
                  v-model="bloque.contenido"
                  rows="2"
                  placeholder="Pregunta o reto operativo (ej: ¿Qué documento acredita la entrega conforme?)..."
                  class="w-full rounded-3xl border border-slate-300 bg-white p-3 text-xs"
                ></textarea>
                <div
                  v-for="(_, opIdx) in bloque.opciones"
                  :key="opIdx"
                  class="flex items-center gap-2"
                >
                  <button
                    type="button"
                    @click="bloque.indice_correcto = opIdx"
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black"
                    :class="bloque.indice_correcto === opIdx ? 'border-emerald-600 bg-emerald-500 text-white' : 'border-slate-300 bg-white text-slate-600'"
                    title="Marcar como respuesta correcta"
                  >
                    {{ opIdx + 1 }}
                  </button>
                  <input
                    v-model="bloque.opciones![opIdx]"
                    type="text"
                    placeholder="Opción de respuesta..."
                    class="flex-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
                  />
                </div>
                <input
                  v-model="bloque.explicacion"
                  type="text"
                  placeholder="Explicación al capturar la respuesta correcta..."
                  class="w-full rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="mt-5">
          <SelectorDestinatariosNotificacion
            v-model="rolesNotifBloques"
            titulo="¿A quiénes les llega la notificación de esta actividad/módulo?"
            descripcion="Elige qué roles deben recibir y confirmar esta actividad antes de publicarla."
          />
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <!-- Interruptor para Retroalimentar IA automáticamente con estos bloques -->
          <div class="flex items-center gap-3 rounded-full border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs">
            <button
              type="button"
              @click="retroalimentarIaConBloques = !retroalimentarIaConBloques"
              class="flex h-6 w-11 items-center rounded-full p-0.5 transition"
              :class="retroalimentarIaConBloques ? 'justify-end bg-emerald-600' : 'justify-start bg-slate-300'"
            >
              <span class="h-5 w-5 rounded-full bg-white shadow"></span>
            </button>
            <span class="font-extrabold text-emerald-950">
              {{
                retroalimentarIaConBloques
                  ? 'Retroalimentar IA con este contenido por bloques (Quices y Chat IA)'
                  : 'Publicar solo para aprendices (Sin retroalimentar IA)'
              }}
            </span>
          </div>

          <button
            type="button"
            :disabled="guardandoModulo"
            @click="guardarModuloPorBloques"
            class="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-3 text-xs font-black text-white shadow-lg hover:bg-emerald-700 disabled:opacity-50"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
            <span>
              {{
                guardandoModulo
                  ? 'Subiendo...'
                  : retroalimentarIaConBloques
                    ? 'Subir Bloques y Retroalimentar IA'
                    : 'Publicar Contenido por Bloques'
              }}
            </span>
          </button>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 1: DOCUMENTOS Y CONTENIDO DE ESTUDIO (TARJETAS CON BOTÓN ABAJO + LECTOR)
      ====================================================================== -->
      <div v-if="seccionActiva === 'documentos_estudio'" class="space-y-6">
        <!-- Lector Dedicado cuando el Aprendiz hace clic en el botón de una tarjeta de contenido -->
        <div
          v-if="moduloEnLectura"
          class="space-y-6 rounded-[2.25rem] border border-indigo-200 bg-white p-6 shadow-lg sm:p-8"
        >
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div class="flex items-center gap-3.5">
              <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white shadow-md ring-4 ring-indigo-100">
                D{{ moduloEnLectura.dia_organigrama }}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[11px] font-black text-[#26287A]">
                    {{ moduloEnLectura.nombre_area }}
                  </span>
                  <span
                    v-if="moduloEnLectura.es_transversal"
                    class="rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-black text-amber-900"
                  >
                    Transversal (Todas las áreas)
                  </span>
                  <span
                    v-if="moduloEnLectura.tipo_documento_objetivo"
                    class="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-extrabold text-slate-700"
                  >
                    {{ moduloEnLectura.tipo_documento_objetivo }}
                  </span>
                  <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-black text-emerald-900">
                    Tema: {{ moduloEnLectura.tema }}
                  </span>
                </div>
                <h2 class="mt-1 text-lg font-black text-slate-900">
                  {{ moduloEnLectura.titulo }}
                </h2>
                <p v-if="moduloEnLectura.subtema" class="text-xs font-semibold text-slate-500">
                  Subtema / Proceso: {{ moduloEnLectura.subtema }}
                </p>
              </div>
            </div>

            <button
              type="button"
              @click="cerrarVisorDocumento"
              class="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-xs font-black text-slate-800 shadow-sm transition hover:bg-slate-100"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
              <span>Volver a todos los contenidos</span>
            </button>
          </div>

          <!-- Renderizado Exclusivo de Bloques de Estudio (Texto, PDF, Imagen, Video, Link Externo) -->
          <div class="space-y-5">
            <div
              v-for="(bloque, bIdx) in obtenerBloquesEstudio(moduloEnLectura)"
              :key="bloque.id"
              class="rounded-[2rem] border border-slate-200/90 bg-slate-50/70 p-6 shadow-sm"
            >
              <div class="mb-3 flex items-center gap-2.5">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
                  {{ bIdx + 1 }}
                </span>
                <h4 class="text-sm font-black text-slate-900">
                  {{ bloque.subtitulo }}
                </h4>
              </div>

              <!-- 1. BLOQUE DE TEXTO / LECTURA -->
              <div
                v-if="bloque.tipo === 'texto' || bloque.tipo === 'lectura'"
                class="whitespace-pre-line rounded-2xl border border-slate-200/80 bg-white p-5 text-xs leading-relaxed text-slate-700"
              >
                {{ bloque.contenido }}
              </div>

              <!-- 2. BLOQUE DE PDF -->
              <div v-else-if="bloque.tipo === 'pdf'" class="space-y-3">
                <div v-if="bloque.archivo_base64" class="flex flex-wrap items-center justify-between gap-2 rounded-full border border-rose-200 bg-rose-50/70 px-4 py-2.5">
                  <span class="text-xs font-extrabold text-rose-950">
                    {{ bloque.nombre_archivo || 'documento.pdf' }}
                  </span>
                  <a
                    :href="bloque.archivo_base64"
                    :download="bloque.nombre_archivo || `${bloque.subtitulo}.pdf`"
                    class="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-4 py-1.5 text-xs font-black text-white shadow-sm hover:bg-rose-700"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    <span>Descargar PDF</span>
                  </a>
                </div>
                <iframe
                  v-if="bloque.archivo_base64 && bloque.archivo_base64.startsWith('data:application/pdf')"
                  :src="urlVisiblePdf(bloque.archivo_base64)"
                  class="h-[520px] w-full rounded-2xl border border-slate-200 bg-white"
                ></iframe>
                <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  {{ bloque.contenido }}
                </p>
              </div>

              <!-- 3. BLOQUE DE IMAGEN -->
              <div v-else-if="bloque.tipo === 'imagen'" class="space-y-3">
                <img
                  v-if="bloque.archivo_base64"
                  :src="bloque.archivo_base64"
                  :alt="bloque.subtitulo"
                  class="max-h-[460px] w-full rounded-2xl border border-slate-200 bg-white object-contain p-2"
                />
                <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  {{ bloque.contenido }}
                </p>
              </div>

              <!-- 4. BLOQUE DE VIDEO / DIAPOSITIVA / FOTO ANIMADA -->
              <div v-else-if="bloque.tipo === 'video'" class="space-y-3">
                <ReproductorVideoCapsula
                  v-if="bloque.escenas_video && bloque.escenas_video.length > 0"
                  :titulo="bloque.subtitulo"
                  :url-video="bloque.url_recurso"
                  :formato-salida="bloque.formato_salida"
                  :escenas="bloque.escenas_video"
                  :pregunta-pausa-mitad="bloque.pregunta_pausa_mitad"
                />
                <div v-else-if="urlEmbebidaVideo(bloque.url_recurso).tipo === 'iframe'" class="aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-black">
                  <iframe
                    :src="urlEmbebidaVideo(bloque.url_recurso).src"
                    class="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowfullscreen
                  ></iframe>
                </div>
                <video
                  v-else-if="urlEmbebidaVideo(bloque.url_recurso).tipo === 'video'"
                  :src="urlEmbebidaVideo(bloque.url_recurso).src"
                  controls
                  class="w-full rounded-2xl border border-slate-200 bg-black"
                ></video>
                <a
                  v-if="!bloque.escenas_video?.length && bloque.url_recurso"
                  :href="normalizarUrl(bloque.url_recurso)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-extrabold text-sky-900 hover:bg-sky-100"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                  <span>Abrir video en una pestaña nueva ({{ dominioDe(bloque.url_recurso) }})</span>
                </a>
                <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  {{ bloque.contenido }}
                </p>
              </div>

              <!-- 5. BLOQUE DE LINK EXTERNO -->
              <div v-else-if="bloque.tipo === 'link_externo'" class="space-y-3">
                <a
                  v-if="!bloque.escenas_video?.length && bloque.url_recurso"
                  :href="normalizarUrl(bloque.url_recurso)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex items-center justify-between gap-3 rounded-full border border-cyan-200 bg-cyan-50/70 px-5 py-3 transition hover:bg-cyan-100"
                >
                  <span class="flex items-center gap-2.5 text-xs font-extrabold text-cyan-950">
                    <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                    <span>{{ dominioDe(bloque.url_recurso) }}</span>
                  </span>
                  <span class="inline-flex items-center gap-1.5 text-xs font-black text-cyan-900">
                    <span>Abrir enlace externo</span>
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                  </span>
                </a>
                <p v-if="bloque.contenido" class="whitespace-pre-line rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700">
                  {{ bloque.contenido }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Cuadrícula de Tarjetas de Contenido con Botón de Acceso Abajo -->
        <div v-else>
          <div
            v-if="modulosSoloDocumentos.length === 0"
            class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"
          >
            <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
              <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
            </div>
            <h4 class="mt-3 text-sm font-black text-slate-800">Sin contenido de estudio en este filtro</h4>
            <p class="mt-1 text-xs text-slate-500">
              Cambia el filtro de área o día, o pide al Formador que suba material para este tema.
            </p>
          </div>

          <div v-else class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <article
              v-for="mod in modulosSoloDocumentos"
              :key="mod.id"
              class="flex flex-col justify-between rounded-[2rem] border border-slate-200/90 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg"
            >
              <div>
                <!-- Cabecera de Badges: Día, Área, Transversalidad y Borrar -->
                <div class="flex items-start justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-[11px] font-black text-white shadow-xs">
                      D{{ mod.dia_organigrama }}
                    </span>
                    <span class="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-black uppercase text-[#26287A]">
                      {{ mod.nombre_area }}
                    </span>
                    <span
                      v-if="mod.es_transversal"
                      class="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900"
                    >
                      Transversal
                    </span>
                    <span
                      v-if="mod.tipo_documento_objetivo"
                      class="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-600"
                    >
                      {{ mod.tipo_documento_objetivo }}
                    </span>
                  </div>

                  <button
                    v-if="esFormador"
                    type="button"
                    @click.stop="eliminarModuloPublicado(mod.id)"
                    title="Eliminar contenido"
                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
                  </button>
                </div>

                <!-- Etiqueta explícita del Tema -->
                <p class="mt-4 text-[11px] font-black uppercase tracking-wider text-emerald-700">
                  Contenido de: {{ mod.tema }}
                </p>
                <h4 class="mt-1 text-base font-black leading-snug text-slate-900">
                  {{ mod.titulo }}
                </h4>
                <p v-if="mod.subtema" class="mt-1 text-xs font-bold text-[#26287A]">
                  Subtema: {{ mod.subtema }}
                </p>

                <!-- Extracto legible -->
                <p class="mt-2.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                  {{ resumenExtractoDocumento(mod) }}
                </p>

                <!-- Chips de recursos incluidos en este documento -->
                <div class="mt-4 flex flex-wrap gap-1.5">
                  <span
                    v-for="b in obtenerBloquesEstudio(mod)"
                    :key="b.id"
                    class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-700"
                  >
                    <svg v-if="b.tipo === 'pdf'" class="h-3 w-3 text-rose-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>
                    <svg v-else-if="b.tipo === 'imagen'" class="h-3 w-3 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>
                    <svg v-else-if="b.tipo === 'video'" class="h-3 w-3 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    <svg v-else-if="b.tipo === 'link_externo'" class="h-3 w-3 text-cyan-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/></svg>
                    <svg v-else class="h-3 w-3 text-[#26287A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                    <span>
                      {{
                        b.tipo === 'pdf'
                          ? 'Documento PDF'
                          : b.tipo === 'imagen'
                            ? 'Infografía'
                            : b.tipo === 'video'
                              ? 'Video'
                              : b.tipo === 'link_externo'
                                ? 'Enlace Web'
                                : 'Guía de Lectura'
                      }}
                    </span>
                  </span>
                </div>

                <!-- Etiquetas / Palabras clave -->
                <div v-if="mod.palabras_clave" class="mt-2.5 flex flex-wrap gap-1">
                  <span
                    v-for="tag in mod.palabras_clave.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 4)"
                    :key="tag"
                    class="rounded-full bg-indigo-50/70 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
                  >
                    #{{ tag }}
                  </span>
                </div>
              </div>

              <!-- BOTÓN ACCESIBLE ABAJO DE LA TARJETA (Tipo link-botón claro) -->
              <div class="mt-5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  @click="abrirVisorDocumento(mod)"
                  class="flex w-full items-center justify-between gap-2 rounded-full bg-[#26287A] px-5 py-3 text-left text-xs font-black text-white shadow-md transition hover:bg-[#1b1f63] active:scale-[0.99]"
                >
                  <span class="truncate">{{ etiquetaBotonAccionDocumento(mod) }}</span>
                  <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 2: ACTIVIDADES INTERACTIVAS Y JUEGOS (3 ACTIVIDADES IDENTIFICADAS)
      ====================================================================== -->
      <div v-else-if="seccionActiva === 'juegos_interactivos'" class="space-y-6">
        <!-- Selector Visual de las 7 Plantillas Clásicas + Cartas/Secuencias -->
        <div class="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Catálogo de Juegos Educativos (Ejecución ligera en navegador)
              </p>
              <h4 class="text-sm font-black text-slate-900">
                Filtra por mecánica clásica: Mario, Pac-Man, Culebrita, Tetris, Sopa de Letras, Crucigrama o Ahorcado
              </h4>
            </div>
            <button
              v-if="esFormador"
              type="button"
              @click="seccionActiva = 'crear_contenido'"
              class="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-black text-white hover:bg-emerald-700"
            >
              + Crear Nuevo Juego con IA
            </button>
          </div>

          <div class="mt-3.5 flex flex-wrap gap-2">
            <button
              v-for="flt in FILTROS_JUEGOS_CLASICOS"
              :key="flt.id"
              type="button"
              @click="filtroTipoActividad = flt.id"
              class="rounded-full px-4 py-1.5 text-xs font-black transition"
              :class="
                filtroTipoActividad === flt.id
                  ? 'bg-[#26287A] text-white shadow-sm ring-2 ring-indigo-200'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-[#26287A]'
              "
            >
              {{ flt.etiqueta }}
            </button>
          </div>
        </div>

        <div class="grid gap-7 xl:grid-cols-12">
          <!-- Columna Izquierda (4 cols): Tarjetas de Juegos Disponibles -->
          <aside class="space-y-3.5 xl:col-span-4">
            <div
              v-for="mod in juegosFiltradosPorActividad"
              :key="mod.id"
              @click="abrirModuloParaJugar(mod)"
              class="cursor-pointer rounded-[2rem] border p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
              :class="
                moduloActivo?.id === mod.id
                  ? 'border-emerald-600 bg-gradient-to-br from-emerald-50/80 to-white ring-2 ring-emerald-200 shadow-md'
                  : 'border-slate-200/90 bg-white shadow-sm'
              "
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">
                    D{{ mod.dia_organigrama }}
                  </span>
                  <span class="rounded-full bg-indigo-50 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
                    {{ mod.nombre_area }}
                  </span>
                </div>

                <div class="flex items-center gap-1.5">
                  <span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-900">
                    {{ obtenerBloquesJuego(mod).length }} {{ obtenerBloquesJuego(mod).length === 1 ? 'juego' : 'juegos' }}
                  </span>
                  <button
                    v-if="esFormador"
                    type="button"
                    @click.stop="eliminarModuloPublicado(mod.id)"
                    title="Eliminar juego"
                    class="flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
                  </button>
                </div>
              </div>

              <p class="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                Tema: {{ mod.tema }}
              </p>
              <h4 class="mt-0.5 text-sm font-black text-slate-900">
                {{ mod.titulo }}
              </h4>

              <!-- Etiquetas de las 3 actividades que contiene este módulo -->
              <div class="mt-3 flex flex-wrap gap-1.5">
                <span
                  v-for="cat in categoriaJuegoDeModulo(mod)"
                  :key="cat.id"
                  class="rounded-full border px-2.5 py-0.5 text-[10px] font-black"
                  :class="cat.clase"
                >
                  {{ cat.etiqueta }}
                </span>
              </div>

              <button
                type="button"
                @click.stop="abrirModuloParaJugar(mod)"
                class="mt-4 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
                :class="
                  moduloActivo?.id === mod.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-white hover:bg-[#26287A]'
                "
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                <span>{{ moduloActivo?.id === mod.id ? 'Jugando ahora' : 'Iniciar Actividad' }}</span>
              </button>
            </div>

            <div
              v-if="juegosFiltradosPorActividad.length === 0"
              class="rounded-[2rem] border-2 border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500"
            >
              No hay actividades interactivas creadas para este filtro todavía.
            </div>
          </aside>

          <!-- Columna Derecha (8 cols): Arena Interactiva Exclusiva de Juegos -->
          <div class="xl:col-span-8">
            <div
              v-if="moduloActivo && obtenerBloquesJuego(moduloActivo).length > 0"
              class="space-y-6 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-lg sm:p-8"
            >
              <!-- Cabecera del Juego Activo -->
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
                <div class="flex items-center gap-3.5">
                  <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-black text-white shadow-md ring-4 ring-emerald-100">
                    D{{ moduloActivo.dia_organigrama }}
                  </div>
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[11px] font-black text-[#26287A]">
                        {{ moduloActivo.nombre_area }}
                      </span>
                      <span class="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-black text-emerald-900">
                        Tema: {{ moduloActivo.tema }}
                      </span>
                    </div>
                    <h2 class="mt-1 text-lg font-black text-slate-900">
                      {{ moduloActivo.titulo }}
                    </h2>
                  </div>
                </div>
              </div>

              <!-- Renderizado Exclusivo de Bloques Interactivos de Juego -->
              <div class="space-y-6">
                <div
                  v-for="(bloque, bIdx) in obtenerBloquesJuego(moduloActivo)"
                  :key="bloque.id"
                  class="rounded-[2rem] border border-slate-200/90 bg-slate-50/70 p-6 shadow-sm"
                >
                  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                      <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
                        {{ bIdx + 1 }}
                      </span>
                      <h4 class="text-sm font-black text-slate-900">
                        {{ bloque.subtitulo }}
                      </h4>
                    </div>
                    <span class="rounded-full bg-indigo-100 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
                      {{ nombreCortoJuego(bloque.tipo) }}
                    </span>
                  </div>

                  <!-- MOTOR DE 7 JUEGOS CLÁSICOS (MARIO, PAC-MAN, CULEBRITA, TETRIS, SOPA, CRUCIGRAMA, AHORCADO) -->
                  <MotorJuegosClasicos
                    v-if="esJuegoMotorClasico(bloque.tipo)"
                    :bloque="bloque"
                  />

                  <!-- Escenario del reto / simulador de decisiones -->
                  <p
                    v-else-if="bloque.tipo === 'juego_reto' && bloque.contenido"
                    class="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs font-semibold leading-relaxed text-slate-800"
                  >
                    {{ bloque.contenido }}
                  </p>

                  <!-- BLOQUE DE JUEGO INTERACTIVO: ORDENAR PASOS -->
                  <div
                    v-if="!esJuegoMotorClasico(bloque.tipo) && bloque.tipo === 'juego_ordenar' && estadoJuegosOrdenar[bloque.id]"
                    class="space-y-3"
                  >
                  <div class="space-y-2">
                    <div
                      v-for="(paso, pIdx) in estadoJuegosOrdenar[bloque.id].pasos"
                      :key="pIdx"
                      class="flex items-center justify-between gap-3 rounded-full border bg-white px-4 py-2.5 text-xs font-semibold shadow-sm transition"
                      :class="
                        estadoJuegosOrdenar[bloque.id].verificado
                          ? paso === bloque.pasos_orden_correcto?.[pIdx]
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                            : 'border-rose-400 bg-rose-50 text-rose-950'
                          : 'border-slate-200 text-slate-800'
                      "
                    >
                      <div class="flex items-center gap-2.5">
                        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-black text-[#26287A]">
                          {{ pIdx + 1 }}
                        </span>
                        <span>{{ paso }}</span>
                      </div>

                      <div class="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          :disabled="pIdx === 0"
                          @click="moverPasoJuego(bloque.id, pIdx, -1)"
                          title="Subir paso"
                          class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 disabled:opacity-30"
                        >
                          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m18 15-6-6-6 6"/></svg>
                        </button>
                        <button
                          type="button"
                          :disabled="pIdx === estadoJuegosOrdenar[bloque.id].pasos.length - 1"
                          @click="moverPasoJuego(bloque.id, pIdx, 1)"
                          title="Bajar paso"
                          class="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 disabled:opacity-30"
                        >
                          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      @click="verificarOrdenJuego(bloque)"
                      class="inline-flex items-center gap-1.5 rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
                      <span>Comprobar Orden</span>
                    </button>

                    <span
                      v-if="estadoJuegosOrdenar[bloque.id].verificado"
                      class="rounded-full px-4 py-1 text-xs font-black"
                      :class="
                        estadoJuegosOrdenar[bloque.id].esCorrecto
                          ? 'bg-emerald-500 text-white'
                          : 'bg-rose-100 text-rose-800'
                      "
                    >
                      {{
                        estadoJuegosOrdenar[bloque.id].esCorrecto
                          ? 'Orden Correcto Completado'
                          : 'Algunos pasos no están en la posición correcta, intenta de nuevo'
                      }}
                    </span>
                  </div>
                </div>

                <!-- 5. BLOQUE DE JUEGO INTERACTIVO: EMPAREJAR CONCEPTOS -->
                <div
                  v-else-if="bloque.tipo === 'juego_emparejar' && estadoJuegosEmparejar[bloque.id]"
                  class="space-y-3"
                >
                  <p class="text-xs font-semibold text-slate-500">
                    Selecciona primero un concepto a la izquierda y luego su pareja correcta a la derecha:
                  </p>

                  <div class="grid gap-3 md:grid-cols-2">
                    <!-- Columna de Conceptos -->
                    <div class="space-y-2">
                      <button
                        v-for="(par, cIdx) in bloque.pares"
                        :key="cIdx"
                        type="button"
                        @click="seleccionarConceptoEmparejar(bloque.id, cIdx)"
                        class="flex w-full items-center justify-between rounded-full border px-4 py-2.5 text-left text-xs font-extrabold transition"
                        :class="
                          estadoJuegosEmparejar[bloque.id].emparejados.includes(cIdx)
                            ? 'border-emerald-400 bg-emerald-500 text-white'
                            : estadoJuegosEmparejar[bloque.id].conceptoElegido === cIdx
                              ? 'border-[#26287A] bg-[#26287A] text-white ring-4 ring-indigo-100'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
                        "
                      >
                        <span>{{ par.concepto }}</span>
                        <svg v-if="estadoJuegosEmparejar[bloque.id].emparejados.includes(cIdx)" class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                      </button>
                    </div>

                    <!-- Columna de Definiciones / Acciones -->
                    <div class="space-y-2">
                      <button
                        v-for="(def, dIdx) in estadoJuegosEmparejar[bloque.id].definicionesDesordenadas"
                        :key="dIdx"
                        type="button"
                        @click="seleccionarDefinicionEmparejar(bloque.id, def.indiceOriginal)"
                        class="flex w-full items-center justify-between rounded-full border px-4 py-2.5 text-left text-xs font-semibold transition"
                        :class="
                          estadoJuegosEmparejar[bloque.id].emparejados.includes(def.indiceOriginal)
                            ? 'border-emerald-400 bg-emerald-100 text-emerald-950 font-extrabold'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                        "
                      >
                        <span>{{ def.texto }}</span>
                      </button>
                    </div>
                  </div>

                  <p
                    v-if="estadoJuegosEmparejar[bloque.id].errorTemporal"
                    class="rounded-full bg-rose-50 px-4 py-1.5 text-xs font-extrabold text-rose-700"
                  >
                    Esa pareja no coincide, intenta con otra opción.
                  </p>
                  <p
                    v-if="bloque.pares && estadoJuegosEmparejar[bloque.id].emparejados.length === bloque.pares.length"
                    class="rounded-full bg-emerald-500 px-4 py-1.5 text-center text-xs font-black text-white"
                  >
                    Juego Completado: Todas las parejas fueron relacionadas correctamente
                  </p>
                </div>

                <!-- 6. BLOQUE DE JUEGO INTERACTIVO: RETO RÁPIDO -->
                <div
                  v-else-if="bloque.tipo === 'juego_reto' && estadoJuegosReto[bloque.id]"
                  class="space-y-2.5"
                >
                  <button
                    v-for="(op, opIdx) in bloque.opciones"
                    :key="opIdx"
                    type="button"
                    @click="estadoJuegosReto[bloque.id].opcionElegida = opIdx; estadoJuegosReto[bloque.id].respondido = true"
                    class="flex w-full items-center gap-3 rounded-full border px-4 py-2.5 text-left text-xs font-bold transition"
                    :class="
                      estadoJuegosReto[bloque.id].respondido
                        ? opIdx === bloque.indice_correcto
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                          : estadoJuegosReto[bloque.id].opcionElegida === opIdx
                            ? 'border-rose-400 bg-rose-50 text-rose-900'
                            : 'border-slate-200 bg-white text-slate-500'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
                    "
                  >
                    <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-black text-[#26287A]">
                      {{ ['A', 'B', 'C', 'D'][opIdx] }}
                    </span>
                    <span>{{ op }}</span>
                  </button>

                  <p
                    v-if="estadoJuegosReto[bloque.id].respondido && bloque.explicacion"
                    class="rounded-2xl border border-indigo-200 bg-white p-3.5 text-xs font-semibold text-slate-700"
                  >
                    {{ bloque.explicacion }}
                  </p>
                </div>

                <!-- 7. BLOQUE DE JUEGO INTERACTIVO: MEMORIA DE CARTAS -->
                <div
                  v-else-if="bloque.tipo === 'juego_cartas' && estadoJuegosCartas[bloque.id]"
                  class="space-y-4"
                >
                  <!-- Barra de Estado del Juego de Cartas -->
                  <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <div class="flex items-center gap-4 text-xs font-bold text-slate-700">
                      <div class="flex items-center gap-1.5">
                        <svg class="h-4 w-4 text-[#26287A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="9" rx="1.5"/><rect x="14" y="14" width="7" height="9" rx="1.5"/></svg>
                        <span>Movimientos: <strong class="text-slate-900">{{ estadoJuegosCartas[bloque.id].movimientos }}</strong></span>
                      </div>
                      <div class="flex items-center gap-1.5">
                        <svg class="h-4 w-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                        <span>Parejas: <strong class="text-emerald-700">{{ estadoJuegosCartas[bloque.id].parejasEncontradas }}</strong> / {{ (bloque.pares || []).length }}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      @click="inicializarJuegoCartas(bloque)"
                      class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                    >
                      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                      <span>Barajar y Reiniciar</span>
                    </button>
                  </div>

                  <p class="text-xs font-semibold text-slate-500">
                    Haz clic sobre dos cartas para voltearlas y encontrar la correspondencia entre Concepto y Definición / Acción:
                  </p>

                  <!-- Tablero de Cartas (Grid) -->
                  <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    <div
                      v-for="(carta, cIdx) in estadoJuegosCartas[bloque.id].cartas"
                      :key="carta.id"
                      @click="voltearCartaMemoria(bloque.id, cIdx)"
                      class="group relative flex min-h-[115px] cursor-pointer items-center justify-center rounded-2xl border-2 p-3 text-center transition-all duration-300 select-none shadow-sm"
                      :class="
                        carta.emparejada
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950 scale-95 shadow-none'
                          : carta.volteada
                            ? 'border-[#26287A] bg-white text-slate-900 shadow-md ring-2 ring-indigo-200'
                            : 'border-slate-200 bg-gradient-to-br from-[#26287A] to-indigo-900 text-white hover:border-indigo-400 hover:shadow-md'
                      "
                    >
                      <!-- Carta Boca Arriba -->
                      <div v-if="carta.volteada || carta.emparejada" class="flex flex-col items-center justify-between h-full w-full gap-2">
                        <span
                          class="rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider"
                          :class="
                            carta.emparejada
                              ? 'bg-emerald-200 text-emerald-900'
                              : carta.tipo === 'concepto'
                                ? 'bg-indigo-100 text-[#26287A]'
                                : 'bg-amber-100 text-amber-900'
                          "
                        >
                          {{ carta.tipo === 'concepto' ? 'Concepto' : 'Definición' }}
                        </span>
                        <p class="text-xs font-black leading-snug line-clamp-4">
                          {{ carta.texto }}
                        </p>
                        <span v-if="carta.emparejada" class="text-emerald-600">
                          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                        </span>
                        <span v-else class="h-4"></span>
                      </div>

                      <!-- Carta Boca Abajo (Reverso Ontime) -->
                      <div v-else class="flex flex-col items-center justify-center gap-1.5 text-indigo-100 group-hover:scale-105 transition-transform">
                        <div class="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/20">
                          <svg class="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><rect x="3" y="14" width="7" height="9" rx="1.5"/><rect x="14" y="14" width="7" height="9" rx="1.5"/></svg>
                        </div>
                        <span class="text-[10px] font-black uppercase tracking-wider text-indigo-200">ONTIME</span>
                      </div>
                    </div>
                  </div>

                  <!-- Banner de Victoria de Cartas -->
                  <div
                    v-if="estadoJuegosCartas[bloque.id].completado"
                    class="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 shadow-md"
                  >
                    <div class="flex items-center gap-3">
                      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                      </div>
                      <div>
                        <h5 class="text-xs font-black text-emerald-950">¡MEMORIA COMPLETADA CON ÉXITO!</h5>
                        <p class="text-[11px] font-semibold text-emerald-800">
                          Lograste emparejar todos los conceptos en {{ estadoJuegosCartas[bloque.id].movimientos }} movimientos.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      @click="inicializarJuegoCartas(bloque)"
                      class="rounded-full bg-emerald-600 px-5 py-2 text-xs font-black text-white hover:bg-emerald-700 shadow-sm"
                    >
                      Jugar de Nuevo
                    </button>
                  </div>
                </div>

                <!-- 8. BLOQUE DE JUEGO INTERACTIVO: CULEBRITA OPERATIVA (gestionado por MotorJuegosClasicos) -->
                <div
                  v-else-if="false && bloque.tipo === 'juego_culebrita' && estadoJuegosCulebrita[bloque.id]"
                  class="space-y-4"
                >
                  <!-- Barra Arcade: Vidas, Puntaje, Estado y Botones -->
                  <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-md">
                    <div class="flex items-center gap-4">
                      <div class="flex items-center gap-1.5">
                        <span class="text-xs font-bold text-slate-400">Puntaje:</span>
                        <span class="text-sm font-black text-emerald-400">{{ estadoJuegosCulebrita[bloque.id].puntaje }} pts</span>
                      </div>

                      <div class="flex items-center gap-1.5">
                        <span class="text-xs font-bold text-slate-400">Vidas:</span>
                        <div class="flex items-center gap-1">
                          <svg
                            v-for="v in 3"
                            :key="v"
                            class="h-4 w-4"
                            :class="v <= estadoJuegosCulebrita[bloque.id].vidas ? 'text-rose-500 fill-rose-500' : 'text-slate-600 fill-transparent'"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            stroke-width="2"
                          >
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                          </svg>
                        </div>
                      </div>
                    </div>

                    <!-- Controles Start / Pause / Reset -->
                    <div class="flex items-center gap-2">
                      <button
                        v-if="estadoJuegosCulebrita[bloque.id].estado === 'listo' || estadoJuegosCulebrita[bloque.id].estado === 'pausado'"
                        type="button"
                        @click="iniciarJuegoCulebrita(bloque.id)"
                        class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950 shadow hover:bg-emerald-400"
                      >
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                        <span>{{ estadoJuegosCulebrita[bloque.id].estado === 'pausado' ? 'Reanudar' : 'Iniciar Culebrita' }}</span>
                      </button>

                      <button
                        v-else-if="estadoJuegosCulebrita[bloque.id].estado === 'jugando'"
                        type="button"
                        @click="pausarJuegoCulebrita(bloque.id)"
                        class="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-1.5 text-xs font-black text-slate-950 shadow hover:bg-amber-400"
                      >
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                        <span>Pausar</span>
                      </button>

                      <button
                        type="button"
                        @click="inicializarJuegoCulebrita(bloque)"
                        class="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
                      >
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                        <span>Reiniciar</span>
                      </button>
                    </div>
                  </div>

                  <!-- Reto Operativo a Capturar -->
                  <div class="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4">
                    <div class="flex items-center gap-2 text-xs font-black uppercase text-[#26287A]">
                      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                      <span>Misión de la Culebrita: Conduce hacia la respuesta correcta</span>
                    </div>
                    <p class="mt-1 text-sm font-extrabold text-slate-900">
                      {{ bloque.contenido || '¿Cuál es la opción correcta?' }}
                    </p>

                    <!-- Leyenda de las opciones en el tablero con sus números [1], [2], [3] -->
                    <div class="mt-3 grid gap-2 sm:grid-cols-3">
                      <div
                        v-for="com in estadoJuegosCulebrita[bloque.id].comidas"
                        :key="com.id"
                        class="flex items-center gap-2 rounded-xl border bg-white p-2.5 text-xs font-bold shadow-sm"
                        :class="
                          estadoJuegosCulebrita[bloque.id].estado === 'victoria' && com.esCorrecta
                            ? 'border-emerald-400 bg-emerald-50 ring-1 ring-emerald-200'
                            : 'border-slate-200'
                        "
                      >
                        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-amber-300">
                          {{ com.id }}
                        </span>
                        <span class="text-slate-800 line-clamp-2">{{ com.texto }}</span>
                      </div>
                    </div>
                  </div>

                  <!-- Contenedor del Tablero SVG y Controles Direccionales -->
                  <div class="flex flex-col items-center gap-4">
                    <!-- Tablero SVG -->
                    <div class="relative w-full max-w-[420px] aspect-square overflow-hidden rounded-2xl border-4 border-slate-800 bg-slate-950 shadow-2xl">
                      <svg viewBox="0 0 420 420" class="h-full w-full">
                        <!-- Rejilla tenue de fondo -->
                        <defs>
                          <pattern :id="`patronRejilla_${bloque.id}`" width="30" height="30" patternUnits="userSpaceOnUse">
                            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
                          </pattern>
                        </defs>
                        <rect width="420" height="420" :fill="`url(#patronRejilla_${bloque.id})`"/>

                        <!-- Comidas / Opciones en el tablero -->
                        <g v-for="com in estadoJuegosCulebrita[bloque.id].comidas" :key="com.id">
                          <circle
                            :cx="com.x * 30 + 15"
                            :cy="com.y * 30 + 15"
                            r="12"
                            fill="#F59E0B"
                            stroke="#FEF3C7"
                            stroke-width="2"
                          />
                          <text
                            :x="com.x * 30 + 15"
                            :y="com.y * 30 + 19"
                            text-anchor="middle"
                            font-size="11"
                            font-weight="900"
                            fill="#0F172A"
                          >
                            {{ com.id }}
                          </text>
                        </g>

                        <!-- Cuerpo de la serpiente -->
                        <rect
                          v-for="(seg, sIdx) in estadoJuegosCulebrita[bloque.id].serpiente.slice(1)"
                          :key="sIdx"
                          :x="seg.x * 30 + 2"
                          :y="seg.y * 30 + 2"
                          width="26"
                          height="26"
                          rx="7"
                          fill="#10B981"
                          stroke="#059669"
                          stroke-width="1.5"
                        />

                        <!-- Cabeza de la serpiente -->
                        <g v-if="estadoJuegosCulebrita[bloque.id].serpiente[0]">
                          <rect
                            :x="estadoJuegosCulebrita[bloque.id].serpiente[0].x * 30 + 1"
                            :y="estadoJuegosCulebrita[bloque.id].serpiente[0].y * 30 + 1"
                            width="28"
                            height="28"
                            rx="8"
                            fill="#4F46E5"
                            stroke="#818CF8"
                            stroke-width="2"
                          />
                          <!-- Ojos -->
                          <circle
                            :cx="estadoJuegosCulebrita[bloque.id].serpiente[0].x * 30 + 10"
                            :cy="estadoJuegosCulebrita[bloque.id].serpiente[0].y * 30 + 10"
                            r="2.5"
                            fill="#FFFFFF"
                          />
                          <circle
                            :cx="estadoJuegosCulebrita[bloque.id].serpiente[0].x * 30 + 20"
                            :cy="estadoJuegosCulebrita[bloque.id].serpiente[0].y * 30 + 10"
                            r="2.5"
                            fill="#FFFFFF"
                          />
                        </g>
                      </svg>

                      <!-- Overlay de Estado (Pausa, Victoria o Game Over) -->
                      <div
                        v-if="estadoJuegosCulebrita[bloque.id].estado !== 'jugando'"
                        class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-6 text-center text-white backdrop-blur-sm"
                      >
                        <template v-if="estadoJuegosCulebrita[bloque.id].estado === 'listo'">
                          <div class="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-lg">
                            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                          </div>
                          <h4 class="mt-3 text-base font-black tracking-wide">CULEBRITA OPERATIVA</h4>
                          <p class="mt-1 text-xs text-slate-300">Presiona Iniciar y conduce la culebra hacia la comida con el número de la respuesta correcta.</p>
                          <button
                            type="button"
                            @click="iniciarJuegoCulebrita(bloque.id)"
                            class="mt-4 rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
                          >
                            Comenzar Partida
                          </button>
                        </template>

                        <template v-else-if="estadoJuegosCulebrita[bloque.id].estado === 'pausado'">
                          <h4 class="text-base font-black tracking-wide text-amber-400">PARTIDA EN PAUSA</h4>
                          <p class="mt-1 text-xs text-slate-300">Presiona Reanudar o la barra espaciadora para continuar.</p>
                          <button
                            type="button"
                            @click="iniciarJuegoCulebrita(bloque.id)"
                            class="mt-4 rounded-full bg-amber-400 px-6 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:bg-amber-300"
                          >
                            Reanudar
                          </button>
                        </template>

                        <template v-else-if="estadoJuegosCulebrita[bloque.id].estado === 'victoria'">
                          <div class="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
                            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M20 6 9 17l-5-5"/></svg>
                          </div>
                          <h4 class="mt-3 text-base font-black text-emerald-400">¡MISIÓN CUMPLIDA!</h4>
                          <p class="mt-1 text-xs text-slate-200">{{ estadoJuegosCulebrita[bloque.id].mensajeFeedback }}</p>
                          <p v-if="bloque.explicacion" class="mt-2 max-w-xs rounded-xl bg-slate-900/90 p-2.5 text-[11px] font-semibold text-emerald-300 border border-emerald-500/30">
                            {{ bloque.explicacion }}
                          </p>
                          <button
                            type="button"
                            @click="inicializarJuegoCulebrita(bloque); iniciarJuegoCulebrita(bloque.id)"
                            class="mt-4 rounded-full bg-emerald-500 px-6 py-2.5 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
                          >
                            Jugar de Nuevo
                          </button>
                        </template>

                        <template v-else-if="estadoJuegosCulebrita[bloque.id].estado === 'gameover'">
                          <div class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg">
                            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M18 6 6 18M6 6l12 12"/></svg>
                          </div>
                          <h4 class="mt-3 text-base font-black text-rose-400">FIN DE LA PARTIDA</h4>
                          <p class="mt-1 text-xs text-slate-300">{{ estadoJuegosCulebrita[bloque.id].mensajeFeedback }}</p>
                          <button
                            type="button"
                            @click="inicializarJuegoCulebrita(bloque); iniciarJuegoCulebrita(bloque.id)"
                            class="mt-4 rounded-full bg-rose-600 px-6 py-2.5 text-xs font-black text-white shadow-lg hover:bg-rose-700"
                          >
                            Reintentar
                          </button>
                        </template>
                      </div>
                    </div>

                    <!-- Controles D-PAD táctiles y con ratón -->
                    <div class="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        @click="cambiarDireccionCulebrita(bloque.id, 0, -1)"
                        class="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white shadow-sm hover:bg-slate-100 active:scale-95 text-slate-800"
                        title="Arriba (Tecla Arriba o W)"
                      >
                        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m18 15-6-6-6 6"/></svg>
                      </button>

                      <div class="flex items-center gap-3">
                        <button
                          type="button"
                          @click="cambiarDireccionCulebrita(bloque.id, -1, 0)"
                          class="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white shadow-sm hover:bg-slate-100 active:scale-95 text-slate-800"
                          title="Izquierda (Tecla Izquierda o A)"
                        >
                          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m15 18-6-6 6-6"/></svg>
                        </button>

                        <div class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-[10px] font-black text-slate-400">
                          PAD
                        </div>

                        <button
                          type="button"
                          @click="cambiarDireccionCulebrita(bloque.id, 1, 0)"
                          class="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white shadow-sm hover:bg-slate-100 active:scale-95 text-slate-800"
                          title="Derecha (Tecla Derecha o D)"
                        >
                          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m9 18 6-6-6-6"/></svg>
                        </button>
                      </div>

                      <button
                        type="button"
                        @click="cambiarDireccionCulebrita(bloque.id, 0, 1)"
                        class="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white shadow-sm hover:bg-slate-100 active:scale-95 text-slate-800"
                        title="Abajo (Tecla Abajo o S)"
                      >
                        <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m6 9 6 6 6-6"/></svg>
                      </button>

                      <p class="mt-1 text-[11px] font-semibold text-slate-400">
                        Usa flechas del teclado / WASD o los botones táctiles arriba/abajo/izq/der.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            </div>

            <div
              v-else
              class="flex min-h-[340px] flex-col items-center justify-center rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-10 text-center"
            >
              <div class="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              </div>
              <h4 class="mt-3 text-sm font-black text-slate-900">Selecciona una actividad interactiva</h4>
              <p class="mt-1 max-w-sm text-xs text-slate-500">
                Elige uno de los juegos publicados en la columna izquierda para comenzar a jugar directamente en tu navegador.
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 2: PUBLICACIONES DE CONTENIDO (MURO / FEED DE VIDEOS EXPLICATIVOS)
      ====================================================================== -->
      <div v-else-if="seccionActiva === 'publicaciones_video'" class="space-y-5">
        <div v-if="publicacionesVideoFiltradas.length === 0" class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center">
          <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-50 text-sky-700">
            <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
          </div>
          <h4 class="mt-3 text-sm font-black text-slate-900">Aún no hay publicaciones de video en este filtro</h4>
          <p class="mt-1 text-xs text-slate-500">
            {{ esFormador ? 'Usa la pestaña "Crear Contenido (IA)" para generar, previsualizar y publicar un video explicativo en 1 clic.' : 'Aquí aparecerán los videos y cápsulas explicativas que publique tu Formador.' }}
          </p>
          <button
            v-if="esFormador"
            type="button"
            @click="seccionActiva = 'crear_contenido'"
            class="mt-4 rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1d2068]"
          >
            + Crear Primer Video con IA
          </button>
        </div>

        <div v-else class="mx-auto max-w-4xl space-y-6">
          <article
            v-for="pub in publicacionesVideoFiltradas"
            :key="pub.id"
            class="space-y-4 rounded-[2.25rem] border border-slate-200 bg-white p-6 shadow-md"
          >
            <!-- Cabecera Estilo Publicación (Feed) -->
            <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div class="flex items-center gap-3">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-black text-white shadow-sm">
                  {{ pub.dia_organigrama > 0 ? `D${pub.dia_organigrama}` : 'PUB' }}
                </span>
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="rounded-full bg-indigo-50 px-3 py-0.5 text-[10px] font-black uppercase text-[#26287A]">
                      {{ pub.nombre_area }}
                    </span>
                    <span class="rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-900">
                      {{ pub.origen_video === 'capsula_ia' ? 'Video Animado IA' : 'Video Multimedia' }}
                    </span>
                    <span class="text-[11px] font-semibold text-slate-400">
                      Publicado por {{ pub.creado_por }}
                    </span>
                  </div>
                  <h3 class="mt-1 text-base font-black text-slate-900">{{ pub.titulo }}</h3>
                </div>
              </div>

              <button
                v-if="esFormador"
                type="button"
                @click="eliminarPublicacionVideo(pub.id)"
                title="Eliminar publicación"
                class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <!-- Descripción clara de qué trata la actividad -->
            <p class="text-xs leading-relaxed text-slate-700">
              {{ pub.descripcion }}
            </p>

            <!-- Reproductor Inline (con pregunta en segundo exacto) -->
            <ReproductorVideoCapsula
              :titulo="pub.titulo"
              :url-video="pub.url_video"
              :formato-salida="pub.formato_salida"
              :escenas="pub.escenas_video"
              :pregunta-pausa-mitad="pub.pregunta_pausa_mitad"
            />
          </article>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 4: EVALUACIONES (DIARIAS OPCIONALES + QUIZ FINAL SIEMPRE ACTIVO)
      ====================================================================== -->
      <div v-else-if="seccionActiva === 'evaluaciones'" class="grid gap-6 lg:grid-cols-12">
        <!-- Bloque A: Evaluaciones Diarias (Opcionales según avance) -->
        <div class="space-y-5 rounded-[2.25rem] border border-slate-200 bg-white p-6 shadow-md lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span class="rounded-full bg-teal-100 px-3 py-0.5 text-[10px] font-black uppercase text-teal-900">
                Opcionales según el avance del grupo
              </span>
              <h3 class="mt-1 text-base font-black text-slate-900">Evaluaciones Diarias (D1 a D12)</h3>
            </div>

            <!-- Interruptor para Formador -->
            <button
              v-if="esFormador"
              type="button"
              @click="configEvaluaciones.evaluaciones_diarias_activas = !configEvaluaciones.evaluaciones_diarias_activas"
              class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black transition"
              :class="configEvaluaciones.evaluaciones_diarias_activas ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'"
            >
              <span>{{ configEvaluaciones.evaluaciones_diarias_activas ? 'Diarias Habilitadas' : 'Diarias Pausadas' }}</span>
            </button>
          </div>

          <template v-if="esFormador">
            <div class="space-y-3 text-xs">
              <p class="font-semibold text-slate-600">
                Activa o desactiva qué días del plan tienen evaluación diaria disponible para los aprendices:
              </p>
              <div class="grid grid-cols-4 gap-2 sm:grid-cols-6">
                <button
                  v-for="d in 12"
                  :key="d"
                  type="button"
                  @click="alternarDiaEvaluacionHabilitado(d)"
                  class="rounded-full border py-2 text-xs font-black transition"
                  :class="
                    configEvaluaciones.dias_habilitados.includes(d)
                      ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  "
                >
                  D{{ d }} {{ configEvaluaciones.dias_habilitados.includes(d) ? '✓' : '' }}
                </button>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label class="font-extrabold text-slate-800">Preguntas por cada Quiz Diario:</label>
                <input
                  v-model.number="configEvaluaciones.preguntas_por_quiz_diario"
                  type="number"
                  min="3"
                  max="20"
                  class="w-24 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-center font-black text-[#26287A]"
                />
              </div>

              <!-- Alcance del Quiz Diario: Todos los temas del día vs Tarjeta específica subida -->
              <div class="space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
                  ¿Qué evalúa el Quiz Diario?
                </p>
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    @click="configEvaluaciones.modo_quiz_diario = 'todos_temas_dia'; configEvaluaciones.material_diario_id = null"
                    class="rounded-full px-4 py-1.5 text-xs font-black transition"
                    :class="
                      (configEvaluaciones.modo_quiz_diario || 'todos_temas_dia') === 'todos_temas_dia'
                        ? 'bg-[#26287A] text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-700'
                    "
                  >
                    Todos los temas subidos del Día
                  </button>
                  <button
                    type="button"
                    @click="configEvaluaciones.modo_quiz_diario = 'tema_especifico'"
                    class="rounded-full px-4 py-1.5 text-xs font-black transition"
                    :class="
                      configEvaluaciones.modo_quiz_diario === 'tema_especifico'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-700'
                    "
                  >
                    Un tema / tarjeta específica subida
                  </button>
                </div>

                <select
                  v-if="configEvaluaciones.modo_quiz_diario === 'tema_especifico'"
                  v-model.number="configEvaluaciones.material_diario_id"
                  class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold"
                >
                  <option :value="null">Selecciona la tarjeta de tema específico...</option>
                  <option v-for="mat in todosMaterialesTarjetas" :key="mat.id" :value="mat.id">
                    [Día {{ mat.dia_organigrama }} · {{ mat.nombre_area }}] {{ mat.tema_especifico }} — {{ mat.titulo_documento }}
                  </option>
                </select>
              </div>

              <button
                type="button"
                :disabled="guardandoConfigEval"
                @click="guardarConfiguracionEvaluacionesFormador"
                class="w-full rounded-full bg-[#26287A] py-3 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
              >
                {{ guardandoConfigEval ? 'Guardando...' : 'Guardar Configuración de Evaluaciones' }}
              </button>
            </div>
          </template>

          <template v-else>
            <p class="text-xs text-slate-600">
              {{
                configEvaluaciones.evaluaciones_diarias_activas
                  ? `Tienes ${configEvaluaciones.dias_habilitados.length} día(s) habilitados por tu Formador (${configEvaluaciones.preguntas_por_quiz_diario} preguntas por quiz).`
                  : 'Las evaluaciones diarias están pausadas temporalmente por el Formador.'
              }}
            </p>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="d in configEvaluaciones.dias_habilitados"
                :key="d"
                class="rounded-full bg-teal-50 px-3 py-1 text-xs font-black text-teal-900 border border-teal-200"
              >
                Día {{ d }} activo
              </span>
            </div>
            <button
              v-if="configEvaluaciones.evaluaciones_diarias_activas"
              type="button"
              @click="emitir('irAQuicesDiarios')"
              class="rounded-full bg-teal-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-teal-700"
            >
              Ir a Quices Diarios →
            </button>
          </template>
        </div>

        <!-- Bloque B: Evaluación Final Oficial (Siempre Disponible) -->
        <div class="flex flex-col justify-between rounded-[2.25rem] border-2 border-[#26287A]/20 bg-gradient-to-br from-[#26287A] to-slate-900 p-6 text-white shadow-xl lg:col-span-5">
          <div class="space-y-3">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-[10px] font-black uppercase text-emerald-200">
              Siempre disponible como opción de cierre
            </span>
            <h3 class="text-lg font-black">Quiz / Evaluación Final Oficial</h3>
            <p class="text-xs leading-relaxed text-indigo-100/90">
              La Evaluación Final permanece habilitada en todo momento para certificar el dominio del aprendiz (nota mínima 85% y supervisión por cámara anti-fraude).
            </p>
          </div>

          <div class="mt-6">
            <button
              v-if="!esFormador"
              type="button"
              @click="emitir('irAEvaluacionFinal')"
              class="w-full rounded-full bg-emerald-500 py-3 text-xs font-black text-slate-950 shadow-lg hover:bg-emerald-400"
            >
              Presentar Evaluación Final Oficial →
            </button>
            <p v-else class="rounded-2xl border border-white/15 bg-white/10 p-3 text-center text-[11px] font-bold text-indigo-100">
              Estado: Activa permanentemente para cierre de formación
            </p>
          </div>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 0: VISUALIZACIÓN DEL CONTENIDO ESTRUCTURADO (POR DÍA, ÁREA Y TEMA)
      ====================================================================== -->
      <div v-else-if="seccionActiva === 'muro_publicaciones'" class="space-y-5">
        <!-- Resumen de estructura -->
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="flex items-center gap-3 rounded-[1.75rem] border border-indigo-200 bg-white p-4 shadow-xs">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-black text-[#26287A]">
              {{ modulosSoloDocumentos.length }}
            </span>
            <div>
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Materiales y Enlaces</p>
              <p class="text-xs font-bold text-slate-700">Guías, lecturas y recursos</p>
            </div>
          </div>
          <div class="flex items-center gap-3 rounded-[1.75rem] border border-sky-200 bg-white p-4 shadow-xs">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sm font-black text-sky-700">
              {{ publicacionesVideoFiltradas.length }}
            </span>
            <div>
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Videos y Multimedia</p>
              <p class="text-xs font-bold text-slate-700">Cápsulas explicativas</p>
            </div>
          </div>
          <div class="flex items-center gap-3 rounded-[1.75rem] border border-emerald-200 bg-white p-4 shadow-xs">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-black text-emerald-700">
              {{ modulosSoloJuegos.length }}
            </span>
            <div>
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-400">Juegos Interactivos</p>
              <p class="text-xs font-bold text-slate-700">Prácticas y retos activos</p>
            </div>
          </div>
        </div>

        <div
          v-if="contenidoEstructuradoPorDia.length === 0"
          class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center"
        >
          <p class="text-sm font-black text-slate-700">No hay contenido estructurado para este filtro.</p>
          <p class="mt-1 text-xs text-slate-500">
            Prueba cambiando el día, el área o el buscador superior, o crea un nuevo material, video o juego.
          </p>
        </div>

        <div v-else class="space-y-5">
          <div
            v-for="grupo in contenidoEstructuradoPorDia"
            :key="grupo.dia"
            class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md"
          >
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div class="flex items-center gap-3">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white shadow-sm">
                  {{ grupo.dia > 0 ? `D${grupo.dia}` : 'GEN' }}
                </span>
                <div>
                  <h3 class="text-base font-black text-slate-900">{{ grupo.etiqueta }}</h3>
                  <p class="text-[11px] font-semibold text-slate-500">
                    {{ grupo.documentos.length }} material(es) · {{ grupo.videos.length }} video(s) · {{ grupo.juegos.length }} juego(s)
                  </p>
                </div>
              </div>
              <span class="rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-black text-[#26287A]">
                {{ grupo.total }} elemento(s) estructurado(s)
              </span>
            </div>

            <div class="mt-5 space-y-5">
              <!-- Paso 1: Materiales / Enlaces del día -->
              <div v-if="grupo.documentos.length > 0" class="space-y-2.5">
                <div class="flex items-center gap-2">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-[#26287A] text-[10px] font-black text-white">1</span>
                  <h4 class="text-xs font-black uppercase tracking-wider text-[#26287A]">
                    Material de Estudio y Enlaces ({{ grupo.documentos.length }})
                  </h4>
                </div>
                <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  <div
                    v-for="doc in grupo.documentos"
                    :key="`est_doc_${doc.id}`"
                    class="flex flex-col justify-between rounded-[1.5rem] border border-indigo-100 bg-indigo-50/35 p-4 transition hover:border-indigo-300 hover:bg-white hover:shadow-sm"
                  >
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                          Material
                        </span>
                        <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {{ doc.nombre_area || 'General' }}
                        </span>
                      </div>
                      <h4 class="mt-2 text-xs font-black text-slate-900">{{ doc.titulo }}</h4>
                      <p class="mt-0.5 text-[11px] font-semibold text-[#26287A]">{{ doc.tema }}</p>
                      <p class="mt-1.5 line-clamp-2 text-[11px] text-slate-600">
                        {{ resumenExtractoDocumento(doc) }}
                      </p>
                    </div>
                    <button
                      type="button"
                      @click="abrirDocumentoEnPantalla(doc); seccionActiva = 'documentos_estudio'"
                      class="mt-3 w-full rounded-full bg-[#26287A] py-2 text-[11px] font-black text-white transition hover:bg-[#1d2063]"
                    >
                      Ver material →
                    </button>
                  </div>
                </div>
              </div>

              <!-- Paso 2: Videos del día -->
              <div v-if="grupo.videos.length > 0" class="space-y-2.5">
                <div class="flex items-center gap-2">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[10px] font-black text-white">2</span>
                  <h4 class="text-xs font-black uppercase tracking-wider text-sky-800">
                    Videos Explicativos ({{ grupo.videos.length }})
                  </h4>
                </div>
                <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  <div
                    v-for="vid in grupo.videos"
                    :key="`est_vid_${vid.id}`"
                    class="flex flex-col justify-between rounded-[1.5rem] border border-sky-100 bg-sky-50/40 p-4 transition hover:border-sky-300 hover:bg-white hover:shadow-sm"
                  >
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                          Video
                        </span>
                        <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {{ vid.nombre_area || 'General' }}
                        </span>
                      </div>
                      <h4 class="mt-2 text-xs font-black text-slate-900">{{ vid.titulo }}</h4>
                      <p class="mt-1.5 line-clamp-2 text-[11px] text-slate-600">
                        {{ vid.descripcion || 'Recurso audiovisual explicativo.' }}
                      </p>
                    </div>
                    <button
                      type="button"
                      @click="seccionActiva = 'publicaciones_video'"
                      class="mt-3 w-full rounded-full bg-sky-600 py-2 text-[11px] font-black text-white transition hover:bg-sky-700"
                    >
                      Ver video →
                    </button>
                  </div>
                </div>
              </div>

              <!-- Paso 3: Juegos y prácticas del día -->
              <div v-if="grupo.juegos.length > 0" class="space-y-2.5">
                <div class="flex items-center gap-2">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">3</span>
                  <h4 class="text-xs font-black uppercase tracking-wider text-emerald-800">
                    Actividades y Juegos Interactivos ({{ grupo.juegos.length }})
                  </h4>
                </div>
                <div class="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  <div
                    v-for="juego in grupo.juegos"
                    :key="`est_jue_${juego.id}`"
                    class="flex flex-col justify-between rounded-[1.5rem] border border-emerald-100 bg-emerald-50/40 p-4 transition hover:border-emerald-300 hover:bg-white hover:shadow-sm"
                  >
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                          Juego
                        </span>
                        <span class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {{ juego.nombre_area || 'General' }}
                        </span>
                      </div>
                      <h4 class="mt-2 text-xs font-black text-slate-900">{{ juego.titulo }}</h4>
                      <p class="mt-0.5 text-[11px] font-semibold text-emerald-800">{{ juego.tema }}</p>
                      <div class="mt-1.5 flex flex-wrap gap-1">
                        <span
                          v-for="cat in categoriaJuegoDeModulo(juego)"
                          :key="cat.id"
                          class="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                          :class="cat.clase"
                        >
                          {{ cat.etiqueta }}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      @click="abrirModuloParaJugar(juego); seccionActiva = 'juegos_interactivos'"
                      class="mt-3 w-full rounded-full bg-emerald-600 py-2 text-[11px] font-black text-white transition hover:bg-emerald-700"
                    >
                      Abrir juego →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- =====================================================================
           SECCIÓN 5: CREAR CONTENIDO CON IA (SOLO FORMADOR / SUPERVISOR)
      ====================================================================== -->
      <CreadorContenidoIa
        v-else-if="seccionActiva === 'crear_contenido' && esFormador"
        :areas="areasFuente"
        @video-publicado="cargarDatosBloques(); seccionActiva = 'publicaciones_video'"
        @juego-publicado="cargarDatosBloques(); seccionActiva = 'juegos_interactivos'"
      />
    </template>
  </section>
</template>
