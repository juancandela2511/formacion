<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaFormador.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el panel del **Formador (`kmrodriguez@ontime.es`)** sincronizado
  con el **menú desplegable hacia los lados** de la barra superior
  (`BarraNavegacion.vue`):
  1. `home`: Vista general de bienvenida del Formador con accesos directos a
     los 4 módulos y resumen rápido.
  2. `registrar_personal`: Registrar personal (practicantes, formadores,
     coordinadores, supervisores) y asignar permisos (`GestorUsuariosPermisos.vue`).
  3. `contenido_ia`: Ver el contenido subido y subir nueva información por área
     y día para que la IA (Ollama) aprenda y se retroalimente de ella.
  4. `quices_evaluaciones`: Configurar de a cuántas preguntas es cada quiz
     diario y generar/probar los quices diarios y la evaluación final
     (`ModuloQuicesFormador.vue`).
  5. `metricas_general`: Ver las métricas de cada persona en general y a fondo,
     registrar observaciones diarias y cerrar el ciclo con el Informe para España.

¿Con qué otros archivos se conecta?
  - Importa `usarSesionUsuario` desde: `frontend/src/estados/sesion_usuario.ts`.
  - Importa `GestorUsuariosPermisos`, `ModuloQuicesFormador`, `SeccionInformeEspana`
    y `TarjetaAfinidad`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BibliotecaContenidoAprendiz from '../componentes/BibliotecaContenidoAprendiz.vue'
import GestorUsuariosPermisos from '../componentes/GestorUsuariosPermisos.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import ModuloQuicesFormador from '../componentes/ModuloQuicesFormador.vue'
import ModuloVisualizacionPublicaciones from '../componentes/ModuloVisualizacionPublicaciones.vue'
import PanelAnaliticaSenior from '../componentes/PanelAnaliticaSenior.vue'
import SeccionInformeEspana from '../componentes/SeccionInformeEspana.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import { extraerTextoPdfCompletoConPdfJs } from '../servicios/extractor_pdf_web'
import type {
  AlertaColectivaFormador,
  AnaliticaSeniorCompleta,
  AreaCapacitacion,
  DatosCrearUsuario,
  InformeCierreEspana,
  MaterialEstudio,
  ReporteMetricasAprendiz,
  TipoRecursoEstudio,
  UsuarioAutenticado,
} from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí leemos la sección activa elegida en el menú superior desplegable y los datos.
const { usuarioActual, seccionFormadorActiva, quizEnCurso, cambiarSeccionFormador } = usarSesionUsuario()

const areasDemanda = ref<AreaCapacitacion[]>([])
const reportesAprendices = ref<ReporteMetricasAprendiz[]>([])
const alertasColectivas = ref<AlertaColectivaFormador[]>([])
const analiticaSenior = ref<AnaliticaSeniorCompleta | null>(null)
const informesEspana = ref<InformeCierreEspana[]>([])
const listaUsuarios = ref<UsuarioAutenticado[]>([])
const filtroBusqueda = ref('')
const incluirDiariosDashboard = ref(true)
const cargandoMetricas = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

const preguntasPorQuizDiario = ref(5)
const areaSeleccionadaId = ref(0)
const diaSeleccionado = ref(0)
const tituloDocumentoDia = ref('')
const temaEspecificoDia = ref('')
const subtemaEspecifico = ref('')
const palabrasClave = ref('')
const tipoDocumentoObjetivo = ref('Base de Conocimiento IA')
const alcanceContenido = ref<'especifico' | 'varias_areas' | 'transversal'>('transversal')
const otrasAreasSeleccionadas = ref<string[]>([])
const contenidoTextoIa = ref('')
const tipoRecursoSeleccionado = ref<TipoRecursoEstudio>('texto')
const nombreArchivoAdjunto = ref('')
const archivoBase64Adjunto = ref('')
const procesandoArchivo = ref(false)
const mostrarTodoElContenidoArea = ref(true)
const modoVistaAprendizContenido = ref(false)
const materialDetalleAbierto = ref<(MaterialEstudio & { nombre_area?: string }) | null>(null)

function alternarOtraArea(nombreArea: string): void {
  const idx = otrasAreasSeleccionadas.value.indexOf(nombreArea)
  if (idx >= 0) {
    otrasAreasSeleccionadas.value.splice(idx, 1)
  } else {
    otrasAreasSeleccionadas.value.push(nombreArea)
  }
}

const aprendizObsId = ref(0)
const diaObs = ref(1)
const fortalezas = ref('')
const aReforzar = ref('')
const areaSugerida = ref('')
const observacionTexto = ref('')
const cerrandoCiclo = ref(false)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí sincronizamos contenido con Ollama, quices, observaciones, usuarios e Informe España.
async function cargarTodoFormador(): Promise<void> {
  cargandoMetricas.value = true
  try {
    const incluir = incluirDiariosDashboard.value
    const resultados = await Promise.allSettled([
      clienteApi.listarAreas(),
      clienteApi.listarMetricasTodosLosAprendices(incluir),
      clienteApi.listarAlertasColectivasFormador(incluir),
      clienteApi.listarUsuarios(true),
      clienteApi.obtenerConfiguracionQuiz(),
      clienteApi.listarInformesEspana(),
      clienteApi.obtenerAnaliticaSenior(incluir),
    ])

    const [resAreas, resReportes, resAlertas, resUsuarios, resCfg, resInformes, resAnalitica] = resultados

    if (resAreas.status === 'fulfilled') areasDemanda.value = resAreas.value
    if (resReportes.status === 'fulfilled') reportesAprendices.value = resReportes.value
    if (resAlertas.status === 'fulfilled') alertasColectivas.value = resAlertas.value
    if (resUsuarios.status === 'fulfilled') listaUsuarios.value = resUsuarios.value
    if (resCfg.status === 'fulfilled') preguntasPorQuizDiario.value = resCfg.value.preguntas_por_quiz_diario
    if (resInformes.status === 'fulfilled') informesEspana.value = resInformes.value
    if (resAnalitica.status === 'fulfilled') analiticaSenior.value = resAnalitica.value

    const primerFallo = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
    if (primerFallo) {
      mensajeError.value = primerFallo.reason instanceof Error ? primerFallo.reason.message : 'Error parcial al cargar métricas.'
    }

    if (areasDemanda.value.length > 0 && !areaSugerida.value) {
      areaSugerida.value = areasDemanda.value[0].nombre_area
    }
    if (reportesAprendices.value.length > 0 && aprendizObsId.value === 0) {
      aprendizObsId.value = reportesAprendices.value[0].aprendiz_id
    }
  } finally {
    cargandoMetricas.value = false
  }
}

function cambiarModoDiariosDashboard(valor: boolean): void {
  incluirDiariosDashboard.value = valor
  cargarTodoFormador()
}

const areaActiva = computed(() =>
  areaSeleccionadaId.value > 0
    ? areasDemanda.value.find((a) => a.id === areaSeleccionadaId.value) || null
    : null,
)
function materialesDelDia(d: number): MaterialEstudio[] {
  const fuente = areaActiva.value ? areaActiva.value.materiales || [] : todosLosMaterialesSubidosGlobal.value
  return fuente.filter((m) => Number(m.dia_organigrama || 0) === d)
}

const STOPWORDS_ES = new Set([
  'para', 'como', 'esta', 'este', 'esto', 'estos', 'estas', 'sobre', 'entre', 'desde', 'hasta',
  'cuando', 'donde', 'quien', 'cual', 'todo', 'toda', 'todos', 'todas', 'pero', 'sino', 'porque',
  'tambien', 'puede', 'deben', 'debe', 'cada', 'solo', 'unos', 'unas', 'tiene', 'tienen', 'hace',
  'hacer', 'forma', 'parte', 'caso', 'casos', 'cualquier', 'archivo', 'documento', 'manual',
])

function extraerPalabrasClaveTexto(texto: string, nombreBase = ''): string[] {
  const combinado = `${nombreBase} ${texto}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
  const conteo = new Map<string, number>()
  for (const token of combinado.split(/\s+/)) {
    if (token.length < 4 || /^\d+$/.test(token) || STOPWORDS_ES.has(token)) continue
    conteo.set(token, (conteo.get(token) || 0) + 1)
  }
  return Array.from(conteo.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([palabra]) => palabra)
}

function autocompletarCamposDesdeArchivo(
  nombreArchivo: string,
  textoExtraido: string,
  tipo: TipoRecursoEstudio,
): void {
  const nombreLimpio = nombreArchivo
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const lineas = textoExtraido
    .split(/[\r\n]+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 4)

  const primeraLinea = lineas[0] || ''
  const segundaLinea = lineas[1] || ''

  if (nombreLimpio) {
    tituloDocumentoDia.value = nombreLimpio.slice(0, 120)
  } else if (primeraLinea) {
    tituloDocumentoDia.value = primeraLinea.slice(0, 120)
  }

  temaEspecificoDia.value = (
    primeraLinea && primeraLinea.length <= 120 ? primeraLinea : nombreLimpio || 'Conocimiento general IA'
  ).slice(0, 140)

  subtemaEspecifico.value = (
    segundaLinea && segundaLinea.length <= 140
      ? segundaLinea
      : tipo === 'pdf'
        ? `Documento PDF: ${nombreLimpio}`
        : tipo === 'imagen'
          ? `Referencia visual: ${nombreLimpio}`
          : `Detalle operativo de ${nombreLimpio}`
  ).slice(0, 140)

  const claves = extraerPalabrasClaveTexto(textoExtraido, nombreLimpio)
  if (claves.length > 0) {
    palabrasClave.value = claves.join(', ')
  }

  if (textoExtraido.trim().length >= 5) {
    contenidoTextoIa.value = textoExtraido.trim().slice(0, 80000)
  } else if (!contenidoTextoIa.value.trim()) {
    contenidoTextoIa.value =
      tipo === 'imagen'
        ? `Recurso visual "${nombreLimpio}" cargado como referencia para la IA de chat y creación de juegos.`
        : `Documento "${nombreLimpio}" cargado como base de conocimiento para la IA de chat y creación de juegos.`
  }
}

const blobUrlPdfActivo = ref<string>('')

function limpiarBlobUrlPdf(): void {
  if (blobUrlPdfActivo.value) {
    URL.revokeObjectURL(blobUrlPdfActivo.value)
    blobUrlPdfActivo.value = ''
  }
}

function crearBlobUrlDesdeBase64Pdf(dataUrl: string): string {
  try {
    const soloBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
    const binario = atob(soloBase64)
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i += 1) {
      bytes[i] = binario.charCodeAt(i)
    }
    const blob = new Blob([bytes], { type: 'application/pdf' })
    return URL.createObjectURL(blob)
  } catch {
    return dataUrl
  }
}

function abrirDetalleMaterialIa(material: MaterialEstudio & { nombre_area?: string }): void {
  limpiarBlobUrlPdf()
  materialDetalleAbierto.value = material
  if (material.tipo_recurso === 'pdf' && material.archivo_base64) {
    blobUrlPdfActivo.value = crearBlobUrlDesdeBase64Pdf(material.archivo_base64)
  }
}

function cerrarDetalleMaterialIa(): void {
  limpiarBlobUrlPdf()
  materialDetalleAbierto.value = null
}

onBeforeUnmount(() => {
  limpiarBlobUrlPdf()
})

const analisisIaMaterialAbierto = computed(() => {
  const mat = materialDetalleAbierto.value
  if (!mat) return null
  const texto = String(mat.contenido_texto || '').trim()
  const palabras = texto ? texto.split(/\s+/).filter(Boolean).length : 0
  const puntosClave = texto
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 22)
    .slice(0, 6)
  const clavesExplic = String(mat.palabras_clave || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
  const clavesDetectadas =
    clavesExplic.length > 0 ? clavesExplic : extraerPalabrasClaveTexto(texto, mat.titulo_documento)
  return {
    palabras,
    puntosClave,
    clavesDetectadas,
  }
})

const todosLosMaterialesSubidosGlobal = computed(() => {
  const lista: Array<MaterialEstudio & { nombre_area: string }> = []
  for (const area of areasDemanda.value) {
    for (const mat of area.materiales || []) {
      lista.push({
        ...mat,
        nombre_area: area.nombre_area,
      })
    }
  }
  return lista.sort((a, b) => b.id - a.id)
})

function extraerTextoLegibleDePdf(buffer: ArrayBuffer): string {
  // Limitamos el escaneo a los primeros 350 KB para evitar congelamiento del navegador
  const limiteBytes = Math.min(buffer.byteLength, 350_000)
  const textoLatin = new TextDecoder('latin1').decode(new Uint8Array(buffer, 0, limiteBytes))
  const fragmentos: string[] = []

  const regexParentesis = /\(([^()\\]{3,160})\)/g
  let match: RegExpExecArray | null = regexParentesis.exec(textoLatin)
  let iteraciones = 0
  while (match !== null && iteraciones < 250 && fragmentos.length < 80) {
    iteraciones += 1
    const limpio = match[1].replace(/[^\x20-\x7EÁÉÍÓÚáéíóúÑñ]/g, ' ').trim()
    if (
      limpio.length >= 4 &&
      !/^(Type|Font|Page|Catalog|MediaBox|Resources|Filter|Length|FlateDecode|Obj)/i.test(limpio)
    ) {
      fragmentos.push(limpio)
    }
    match = regexParentesis.exec(textoLatin)
  }

  return fragmentos.join(' ').replace(/\s+/g, ' ').trim().slice(0, 3000)
}

const MAX_BYTES_BASE64 = 8 * 1024 * 1024 // 8 MB máximo para incrustar en navegador sin congelar

async function manejarSeleccionArchivoIa(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return

  procesandoArchivo.value = true
  mensajeError.value = ''
  mensajeExito.value = ''
  nombreArchivoAdjunto.value = archivo.name

  const nombreSinExtension = archivo.name.replace(/\.[^/.]+$/, '')
  if (!tituloDocumentoDia.value.trim()) {
    tituloDocumentoDia.value = nombreSinExtension
  }
  if (!temaEspecificoDia.value.trim()) {
    temaEspecificoDia.value = `Protocolo ${areaActiva.value?.nombre_area || 'Operativo'} - ${nombreSinExtension}`
  }

  try {
    const nombreLower = archivo.name.toLowerCase()
    const esPdf = archivo.type === 'application/pdf' || nombreLower.endsWith('.pdf')
    const esImagen =
      archivo.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp)$/i.test(nombreLower)
    const esTextoPlano =
      archivo.type.startsWith('text/') ||
      /\.(txt|md|csv|json|xml|html?)$/i.test(nombreLower)
    const esOfficeModerno = /\.(docx|pptx|xlsx)$/i.test(nombreLower)

    const LIMITE_BYTES = 15 * 1024 * 1024
    let base64Archivo = ''
    if (archivo.size > LIMITE_BYTES) {
      archivoBase64Adjunto.value = ''
      mensajeError.value = `El archivo «${archivo.name}» pesa ${(archivo.size / (1024 * 1024)).toFixed(1)} MB (máximo 15 MB).`
    } else {
      base64Archivo = await new Promise<string>((resolver, rechazar) => {
        const lector = new FileReader()
        lector.onload = () => resolver(String(lector.result || ''))
        lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'))
        lector.readAsDataURL(archivo)
      })
      archivoBase64Adjunto.value = esPdf || esImagen ? base64Archivo : ''
    }

    tipoRecursoSeleccionado.value = esPdf ? 'pdf' : esImagen ? 'imagen' : 'texto'

    // Extracción y transcripción universal:
    // 1. Para PDFs, usar primero el motor oficial PDF.js de Mozilla (extrae 100% del texto de todas las páginas)
    let textoDetectado = ''
    let avisoBackend = ''
    let totalPaginasPdf = 0
    if (esPdf) {
      try {
        const bufferPdf = await archivo.arrayBuffer()
        const resPdfJs = await extraerTextoPdfCompletoConPdfJs(bufferPdf)
        if (resPdfJs.texto.length >= 10) {
          textoDetectado = resPdfJs.texto
          totalPaginasPdf = resPdfJs.paginas
        }
      } catch {
        // Si no hay acceso a PDF.js, el backend toma el relevo
      }
    }

    // 2. Para Word (.docx), PowerPoint (.pptx), Excel (.xlsx), Imágenes (Ollama Visión), TXT o respaldo de PDF
    if (textoDetectado.length < 15 && base64Archivo) {
      try {
        const resp = await clienteApi.extraerTextoArchivo({
          archivo_base64: base64Archivo,
          nombre_archivo: archivo.name,
          tipo_mime: archivo.type || '',
        })
        if (resp?.texto) textoDetectado = resp.texto.trim()
        if (resp?.aviso) avisoBackend = resp.aviso
      } catch {
        // Respaldo local para texto plano
      }
    }

    if (textoDetectado.length < 15 && esTextoPlano) {
      const sliceTxt = archivo.slice(0, 250_000)
      textoDetectado = (await sliceTxt.text()).replace(/\u0000/g, '').trim()
    }

    autocompletarCamposDesdeArchivo(archivo.name, textoDetectado, tipoRecursoSeleccionado.value)

    if (textoDetectado.length >= 20) {
      const etiquetaFormato = esPdf
        ? `PDF (${totalPaginasPdf > 0 ? `${totalPaginasPdf} pág.` : 'completo'})`
        : esOfficeModerno
          ? nombreLower.endsWith('.pptx')
            ? 'PowerPoint'
            : nombreLower.endsWith('.xlsx')
              ? 'Excel'
              : 'Word'
          : esImagen
            ? 'Imagen (transcrita por IA Visión)'
            : 'Archivo'
      mensajeExito.value = `${etiquetaFormato} transcrito por completo (${textoDetectado.length} caracteres): toda la información se cargó en la tarjeta.`
    } else if (avisoBackend) {
      mensajeError.value = avisoBackend
    } else {
      mensajeExito.value = 'Archivo adjuntado y campos base completados. Puedes ajustar el texto si deseas.'
    }
  } catch (e) {
    mensajeError.value =
      e instanceof Error ? e.message : 'Error al procesar el archivo seleccionado.'
  } finally {
    procesandoArchivo.value = false
    input.value = ''
  }
}

function limpiarArchivoAdjunto(): void {
  nombreArchivoAdjunto.value = ''
  archivoBase64Adjunto.value = ''
  tipoRecursoSeleccionado.value = 'texto'
}

async function guardarPreguntasQuiz(n: number): Promise<void> {
  const res = await clienteApi.actualizarConfiguracionQuiz(n)
  preguntasPorQuizDiario.value = res.preguntas_por_quiz_diario
  mensajeExito.value = `Configuradas ${res.preguntas_por_quiz_diario} preguntas por cada quiz diario.`
}

async function subirInformacionIa(): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  try {
    const esGeneral = areaSeleccionadaId.value === 0 || alcanceContenido.value === 'transversal'
    const areaPrincipalNombre = areaActiva.value?.nombre_area || ''
    const areasAplicacion = esGeneral
      ? areasDemanda.value.map((a) => a.nombre_area)
      : alcanceContenido.value === 'varias_areas'
        ? Array.from(new Set([areaPrincipalNombre, ...otrasAreasSeleccionadas.value].filter(Boolean)))
        : areaPrincipalNombre
          ? [areaPrincipalNombre]
          : []

    await clienteApi.cargarMaterialEstudio({
      area_id: areaSeleccionadaId.value,
      dia_organigrama: diaSeleccionado.value,
      titulo_documento: tituloDocumentoDia.value.trim(),
      tema_especifico: temaEspecificoDia.value.trim() || tituloDocumentoDia.value.trim(),
      contenido_texto: contenidoTextoIa.value.trim(),
      tipo_recurso: tipoRecursoSeleccionado.value,
      nombre_archivo: nombreArchivoAdjunto.value,
      archivo_base64: archivoBase64Adjunto.value,
      es_transversal: esGeneral,
      areas_aplicacion: areasAplicacion,
      subtema: subtemaEspecifico.value.trim(),
      palabras_clave: palabrasClave.value.trim(),
      tipo_documento_objetivo: tipoDocumentoObjetivo.value,
      creado_por: usuarioActual.value?.nombre_completo || 'Formador',
    })
    const etiquetaDia = diaSeleccionado.value > 0 ? `Día ${diaSeleccionado.value}` : 'Sin día específico (General)'
    mensajeExito.value = `Información cargada a la IA (${etiquetaDia} · ${esGeneral ? 'General / Todas las áreas' : areasAplicacion.join(', ')}). Ya está lista para el Chat IA y Creador de Juegos.`
    tituloDocumentoDia.value = ''
    temaEspecificoDia.value = ''
    subtemaEspecifico.value = ''
    palabrasClave.value = ''
    otrasAreasSeleccionadas.value = []
    contenidoTextoIa.value = ''
    limpiarArchivoAdjunto()
    await cargarTodoFormador()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al subir contenido.'
  }
}

async function eliminarInformacionIa(material: MaterialEstudio): Promise<void> {
  mensajeExito.value = ''
  mensajeError.value = ''
  try {
    const res = await clienteApi.eliminarMaterialEstudio(material.id)
    mensajeExito.value = `${res.mensaje} («${material.titulo_documento}» eliminado).`
    await cargarTodoFormador()
  } catch (e) {
    mensajeError.value =
      e instanceof Error ? e.message : 'No fue posible eliminar el documento.'
  }
}

async function guardarObservacion(): Promise<void> {
  mensajeExito.value = ''
  try {
    await clienteApi.registrarObservacionDiaria({
      aprendiz_id: aprendizObsId.value,
      formador_nombre: usuarioActual.value?.nombre_completo || 'Formador',
      dia_organigrama: diaObs.value,
      fortalezas_detectadas: fortalezas.value.trim(),
      habilidades_a_reforzar: aReforzar.value.trim(),
      area_sugerida: areaSugerida.value.trim(),
      observacion_detallada: observacionTexto.value.trim(),
    })
    mensajeExito.value = 'Observación y área sugerida registradas.'
    fortalezas.value = ''
    aReforzar.value = ''
    observacionTexto.value = ''
    await cargarTodoFormador()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al guardar observación.'
  }
}

async function ejecutarCierre(datos: { nombreGrupo: string; observacionCalidad: string }): Promise<void> {
  cerrandoCiclo.value = true
  try {
    const inf = await clienteApi.cerrarCicloFormacionEspana({
      nombre_grupo: datos.nombreGrupo,
      formador_responsable: usuarioActual.value?.nombre_completo || 'Formador',
      observacion_calidad_espana: datos.observacionCalidad,
    })
    mensajeExito.value = `Ciclo «${inf.nombre_grupo}» cerrado. Memoria liberada e Informe España emitido.`
    await cargarTodoFormador()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cerrar ciclo.'
  } finally {
    cerrandoCiclo.value = false
  }
}

async function crearUsuario(datos: DatosCrearUsuario): Promise<void> {
  try {
    const u = await clienteApi.crearUsuario(datos)
    mensajeExito.value = `Personal registrado: ${u.nombre_completo} (${u.rol}).`
    await cargarTodoFormador()
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al registrar personal.'
  }
}

async function alternarEstadoUsuario(u: UsuarioAutenticado): Promise<void> {
  await clienteApi.actualizarPermisosUsuario(u.id, { activo: !u.activo })
  await cargarTodoFormador()
}

const aprendicesFiltrados = computed(() => {
  const q = filtroBusqueda.value.trim().toLowerCase()
  if (!q) return reportesAprendices.value
  return reportesAprendices.value.filter((r) => r.cedula.toLowerCase().includes(q) || r.nombre_completo.toLowerCase().includes(q) || r.area_mayor_afinidad.toLowerCase().includes(q))
})

onMounted(() => cargarTodoFormador())
watch(seccionFormadorActiva, (nuevaSeccion) => {
  if (nuevaSeccion === 'metricas_general' || nuevaSeccion === 'contenido_ia') {
    cargarTodoFormador()
  }
})
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el apartado correspondiente a la opción elegida en el menú superior con diseño circular limpio y sin repetir nombres ni roles. -->
<template>
  <main v-if="seccionFormadorActiva !== 'home'" class="mx-auto w-full max-w-[1840px] space-y-6 px-4 py-6 sm:px-8 lg:px-12">
    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ mensajeError }}</p>

    <!-- 2. SECCIÓN REGISTRAR PERSONAL -->
    <ModuloVisualizacionPublicaciones v-if="seccionFormadorActiva === 'visualizacion_publicaciones'" :areas="areasDemanda" />

    <GestorUsuariosPermisos v-else-if="seccionFormadorActiva === 'registrar_personal'" :usuarios="listaUsuarios" rol-creador="formador" @crear-usuario="crearUsuario" @alternar-estado="alternarEstadoUsuario" />

    <!-- 3. SECCIÓN SUBIR CONTENIDO PARA RETROALIMENTAR IA OLLAMA -->
    <div v-else-if="seccionFormadorActiva === 'contenido_ia'" class="grid gap-7 xl:grid-cols-12">
      <form @submit.prevent="subirInformacionIa" class="space-y-4 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
        <div class="flex items-center gap-3.5 border-b border-slate-100 pb-4">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-lg font-black text-white shadow-sm ring-4 ring-emerald-100">
            {{ diaSeleccionado > 0 ? `D${diaSeleccionado}` : 'IA' }}
          </div>
          <div>
            <h3 class="text-lg font-black text-slate-900">
              Subir Material para la IA
            </h3>
            <p class="text-[11px] font-semibold text-slate-500">
              Solo alimenta el Chat IA y el Creador de Juegos/Videos (no visible para practicantes).
            </p>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Área Principal (Opcional)</label>
          <select v-model.number="areaSeleccionadaId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900">
            <option :value="0">Sin área específica (General / Opcional)</option>
            <option v-for="a in areasDemanda" :key="a.id" :value="a.id">{{ a.nombre_area }} ({{ a.materiales?.length || 0 }} docs)</option>
          </select>
        </div>

        <!-- Alcance del Contenido: Solo esta área vs Varias áreas vs Transversal -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
          <label class="block text-[11px] font-black uppercase tracking-wider text-slate-600">
            ¿A qué áreas aplica este contenido?
          </label>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              @click="alcanceContenido = 'especifico'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition"
              :class="alcanceContenido === 'especifico' ? 'bg-[#26287A] text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'"
            >
              Solo esta área
            </button>
            <button
              type="button"
              @click="alcanceContenido = 'varias_areas'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition"
              :class="alcanceContenido === 'varias_areas' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'"
            >
              También a otras
            </button>
            <button
              type="button"
              @click="alcanceContenido = 'transversal'"
              class="rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition"
              :class="alcanceContenido === 'transversal' ? 'bg-amber-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'"
            >
              Todas (General)
            </button>
          </div>

          <div v-if="alcanceContenido === 'varias_areas'" class="pt-1">
            <p class="mb-1.5 text-[11px] font-semibold text-slate-500">Marca las otras áreas donde aplica este tema:</p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="a in areasDemanda.filter((item) => item.id !== areaSeleccionadaId)"
                :key="a.id"
                type="button"
                @click="alternarOtraArea(a.nombre_area)"
                class="rounded-full border px-2.5 py-1 text-[11px] font-bold transition"
                :class="
                  otrasAreasSeleccionadas.includes(a.nombre_area)
                    ? 'border-indigo-500 bg-indigo-100 text-[#26287A]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                "
              >
                {{ otrasAreasSeleccionadas.includes(a.nombre_area) ? '✓ ' : '+ ' }}{{ a.nombre_area }}
              </button>
            </div>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan (Opcional)</label>
          <select v-model.number="diaSeleccionado" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-extrabold text-[#26287A]">
            <option :value="0">Sin día específico (General / Opcional)</option>
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
        </div>

        <!-- Selector de Archivo Universal -->
        <div class="rounded-[1.85rem] border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-center">
          <label class="block cursor-pointer">
            <span class="inline-flex items-center justify-center gap-1.5 text-xs font-black text-[#26287A]">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
              <span>Adjuntar PDF, Word, PowerPoint, Excel, Imagen o TXT (transcribe todo)</span>
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.json,image/*"
              @change="manejarSeleccionArchivoIa"
              class="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-1.5 file:text-xs file:font-extrabold file:text-white hover:file:bg-[#1e2270]"
            />
          </label>

          <div v-if="nombreArchivoAdjunto" class="mt-2.5 flex items-center justify-between rounded-full border border-indigo-100 bg-white px-4 py-1.5 text-xs shadow-sm">
            <span class="truncate font-bold text-slate-800">{{ nombreArchivoAdjunto }}</span>
            <button type="button" @click="limpiarArchivoAdjunto" class="ml-2 rounded-full bg-rose-50 px-2.5 py-0.5 font-extrabold text-rose-600">
              Quitar
            </button>
          </div>

          <img
            v-if="tipoRecursoSeleccionado === 'imagen' && archivoBase64Adjunto"
            :src="archivoBase64Adjunto"
            alt="Vista previa"
            class="mt-2.5 max-h-32 w-full rounded-2xl border border-slate-200 bg-white object-contain p-1"
          />
        </div>

        <input v-model="tituloDocumentoDia" type="text" required placeholder="Título de la tarjeta (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
        <input v-model="temaEspecificoDia" type="text" placeholder="Tema principal (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
        <input v-model="subtemaEspecifico" type="text" placeholder="Subtema o proceso exacto (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
        <input v-model="palabrasClave" type="text" placeholder="Palabras clave separadas por coma (se llena solo al subir archivo)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
        <textarea v-model="contenidoTextoIa" rows="4" required placeholder="Contenido extraído o protocolo verificado para la IA de chat y creador de juegos..." class="w-full rounded-3xl border border-slate-300 p-4 text-xs"></textarea>

        <button type="submit" :disabled="procesandoArchivo" class="w-full rounded-full bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50">
          {{ procesandoArchivo ? 'Procesando...' : '+ Alimentar IA (Chat y Juegos)' }}
        </button>
      </form>

      <section class="space-y-6 xl:col-span-8">
        <!-- Selector Circular de los 12 Días -->
        <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </span>
              <h3 class="text-base font-black text-slate-900">
                {{ areaActiva?.nombre_area }} {{ areaActiva?.materiales?.length || 0 }}
              </h3>
            </div>
            <button
              type="button"
              @click="mostrarTodoElContenidoArea = !mostrarTodoElContenidoArea"
              :title="mostrarTodoElContenidoArea ? `Filtrar solo Día ${diaSeleccionado}` : 'Ver todos los documentos'"
              class="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-indigo-100"
            >
              <svg v-if="mostrarTodoElContenidoArea" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            </button>
          </div>

          <div class="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-6 xl:grid-cols-12">
            <button
              v-for="d in 12"
              :key="d"
              type="button"
              @click="diaSeleccionado = d; mostrarTodoElContenidoArea = false"
              class="flex flex-col items-center justify-center rounded-full border py-2.5 px-2 text-center transition-all"
              :class="
                diaSeleccionado === d && !mostrarTodoElContenidoArea
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100'
                  : (materialesDelDia(d).length > 0 ? 'border-indigo-300 bg-indigo-50/80 text-[#26287A] font-extrabold' : 'border-slate-200 bg-slate-50 text-slate-500')
              "
            >
              <span class="text-xs font-black">D{{ d }}</span>
              <span class="text-[10px] font-bold opacity-80">{{ materialesDelDia(d).length }}</span>
            </button>
          </div>
        </div>

        <!-- Lista de documentos activos -->
        <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
          <div class="flex items-center justify-between border-b border-slate-100 pb-4">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-black text-emerald-800 ring-4 ring-emerald-100">
                {{ (mostrarTodoElContenidoArea ? todosLosMaterialesSubidosGlobal : materialesDelDia(diaSeleccionado)).length }}
              </div>
              <h4 class="text-base font-black text-slate-900">
                Base Activa IA
              </h4>
              <span class="hidden rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-[#26287A] sm:inline-block">
                Haz doble clic en cualquier tarjeta para ver el detalle y análisis IA
              </span>
            </div>
          </div>

          <div
            v-if="(mostrarTodoElContenidoArea ? todosLosMaterialesSubidosGlobal : materialesDelDia(diaSeleccionado)).length > 0"
            class="mt-5 grid gap-4 md:grid-cols-2"
          >
            <div
              v-for="m in (mostrarTodoElContenidoArea ? todosLosMaterialesSubidosGlobal : materialesDelDia(diaSeleccionado))"
              :key="m.id"
              @dblclick="abrirDetalleMaterialIa(m)"
              title="Haz doble clic para ver el contenido completo y lo que analizó la IA"
              class="flex cursor-pointer flex-col justify-between rounded-[1.85rem] border border-slate-200/90 bg-slate-50/70 p-5 text-xs shadow-sm transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
            >
              <div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase"
                      :class="
                        m.tipo_recurso === 'pdf'
                          ? 'bg-rose-100 text-rose-800'
                          : m.tipo_recurso === 'imagen'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      "
                    >
                      {{ m.tipo_recurso || 'texto' }}
                    </span>
                    <span class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                      {{ m.es_transversal ? 'General' : ((m as any).nombre_area || areaActiva?.nombre_area || 'General') }} · {{ Number(m.dia_organigrama || 0) > 0 ? `D${m.dia_organigrama}` : 'Sin día' }}
                    </span>
                    <span
                      v-if="m.es_transversal"
                      class="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900"
                    >
                      Todas las áreas
                    </span>
                    <span
                      v-else-if="m.areas_aplicacion && m.areas_aplicacion.length > 1"
                      class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-[#26287A]"
                    >
                      +{{ m.areas_aplicacion.length - 1 }} área(s) más
                    </span>
                    <span
                      v-if="m.tipo_documento_objetivo"
                      class="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600"
                    >
                      {{ m.tipo_documento_objetivo }}
                    </span>
                  </div>

                  <button
                    type="button"
                    @click="eliminarInformacionIa(m)"
                    title="Eliminar de la IA"
                    class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>

                <h5 class="mt-2.5 text-sm font-black text-slate-900">{{ m.titulo_documento }}</h5>
                <p class="text-xs font-semibold text-[#26287A]">Tema: {{ m.tema_especifico }}</p>
                <p v-if="m.subtema" class="text-[11px] font-bold text-slate-600">Subtema: {{ m.subtema }}</p>
                <div v-if="m.palabras_clave" class="mt-1.5 flex flex-wrap gap-1">
                  <span
                    v-for="tag in m.palabras_clave.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 5)"
                    :key="tag"
                    class="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
                  >
                    #{{ tag }}
                  </span>
                </div>

                <div v-if="m.tipo_recurso === 'imagen' && m.archivo_base64" class="mt-2.5">
                  <img :src="m.archivo_base64" :alt="m.titulo_documento" class="max-h-40 w-full rounded-2xl border border-slate-200 bg-white object-contain p-1" />
                </div>

                <div v-if="m.tipo_recurso === 'pdf' && m.archivo_base64" class="mt-2.5">
                  <button
                    type="button"
                    @click.stop="abrirDetalleMaterialIa(m)"
                    class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-extrabold text-[#26287A] transition hover:bg-[#26287A] hover:text-white"
                  >
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    <span>Ver PDF</span>
                  </button>
                </div>

                <p class="mt-2.5 line-clamp-4 whitespace-pre-line rounded-2xl border border-slate-200/80 bg-white p-3 text-slate-700">
                  {{ m.contenido_texto }}
                </p>
              </div>
            </div>
          </div>

          <div v-else class="mt-4 rounded-[1.85rem] border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
            Sin documentos en este filtro.
          </div>
        </div>
      </section>
    </div>

    <!-- 3B. NUEVO ICONO DE MENÚ: CONTENIDO POR BLOQUES (PDF, TEXTO, IMAGEN Y JUEGOS + RETROALIMENTACIÓN IA) -->
    <BibliotecaContenidoAprendiz
      v-else-if="seccionFormadorActiva === 'contenido_bloques'"
      :areas-precargadas="areasDemanda"
      @actualizado="cargarTodoFormador"
    />

    <!-- 4. SECCIÓN QUIZ DIARIO Y EVALUACIÓN FINAL -->
    <ModuloQuicesFormador v-else-if="seccionFormadorActiva === 'quices_evaluaciones'" :preguntas-por-quiz-diario="preguntasPorQuizDiario" @actualizar-cantidad="guardarPreguntasQuiz" />

    <!-- 5. SECCIÓN CHAT CON TUTOR IA -->
    <ModuloChatTutorIa v-else-if="seccionFormadorActiva === 'chat_ia'" />

    <!-- 6. SECCIÓN MÉTRICAS, OBSERVACIONES Y CIERRE ESPAÑA -->
    <div v-else-if="seccionFormadorActiva === 'metricas_general'" class="space-y-7">
      <PanelAnaliticaSenior
        :analitica="analiticaSenior"
        :incluir-diarios="incluirDiariosDashboard"
        :cargando="cargandoMetricas"
        @cambiar-modo-diarios="cambiarModoDiariosDashboard"
        @actualizar="cargarTodoFormador"
      />

      <div class="grid gap-7 xl:grid-cols-12">
        <form @submit.prevent="guardarObservacion" class="space-y-3.5 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
          <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-4 ring-emerald-100">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </div>
            <h3 class="text-base font-black text-slate-900">Observación Diaria</h3>
          </div>

          <select v-model.number="aprendizObsId" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-900">
            <option v-for="r in reportesAprendices" :key="r.aprendiz_id" :value="r.aprendiz_id">{{ r.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '') }}</option>
          </select>

          <select v-model.number="diaObs" class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm font-bold text-[#26287A]">
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>

          <input v-model="fortalezas" type="text" required placeholder="Fortalezas..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />
          <input v-model="aReforzar" type="text" required placeholder="A reforzar..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-sm" />

          <select v-model="areaSugerida" class="w-full rounded-full border border-indigo-300 bg-indigo-50/40 px-4 py-2.5 text-sm font-extrabold text-[#26287A]">
            <option v-for="a in areasDemanda" :key="a.id" :value="a.nombre_area">Sugerir: {{ a.nombre_area }}</option>
          </select>

          <textarea v-model="observacionTexto" rows="3" required placeholder="Observación..." class="w-full rounded-3xl border border-slate-300 p-3.5 text-sm"></textarea>

          <button type="submit" class="w-full rounded-full bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700">
            Guardar Observación
          </button>
        </form>

        <section class="space-y-5 rounded-[2.25rem] border border-slate-200/90 bg-white/95 p-6 shadow-md sm:p-7 xl:col-span-8">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white ring-4 ring-indigo-100">
                {{ aprendicesFiltrados.length }}
              </div>
              <h3 class="text-base font-black text-slate-900">Métricas por Persona</h3>
            </div>
            <div class="relative min-w-[220px]">
              <svg class="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input v-model="filtroBusqueda" type="search" placeholder="Buscar..." class="w-full rounded-full border border-slate-300 bg-white py-2 pr-4 pl-9 text-xs font-semibold" />
            </div>
          </div>

          <div class="grid gap-5 2xl:grid-cols-2">
            <TarjetaAfinidad
              v-for="rep in aprendicesFiltrados"
              :key="rep.aprendiz_id"
              :reporte="rep"
              :mostrar-profundizar-inicial="true"
              @actualizado="cargarTodoFormador"
            />
          </div>
        </section>
      </div>

      <SeccionInformeEspana :informes="informesEspana" :permitir-cerrar="true" :cerrando="cerrandoCiclo" @cerrar-ciclo="ejecutarCierre" />
    </div>

    <!-- MODAL DE VISUALIZACIÓN Y ANÁLISIS IA (DOBLE CLIC EN TARJETA DE MATERIAL IA) -->
    <div
      v-if="materialDetalleAbierto && analisisIaMaterialAbierto"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      @click.self="cerrarDetalleMaterialIa"
    >
      <div class="w-full max-w-3xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
        <div class="flex items-start justify-between gap-3 bg-[#26287A] px-6 py-5 text-white">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
                Base de Conocimiento IA · Chat & Creador de Juegos
              </span>
              <span class="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-100">
                {{ materialDetalleAbierto.es_transversal ? 'General' : (materialDetalleAbierto.nombre_area || 'General') }}
                · {{ Number(materialDetalleAbierto.dia_organigrama || 0) > 0 ? `Día ${materialDetalleAbierto.dia_organigrama}` : 'Sin día' }}
              </span>
            </div>
            <h3 class="mt-2 text-lg font-black leading-snug">
              {{ materialDetalleAbierto.titulo_documento }}
            </h3>
            <p class="mt-0.5 text-xs text-indigo-100">
              Tema: {{ materialDetalleAbierto.tema_especifico }}
              <template v-if="materialDetalleAbierto.subtema"> · Subtema: {{ materialDetalleAbierto.subtema }}</template>
            </p>
          </div>

          <button
            type="button"
            @click="cerrarDetalleMaterialIa"
            title="Cerrar"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="max-h-[75vh] space-y-5 overflow-y-auto p-6 text-xs">
          <!-- Bloque: Qué analizó e indexó la IA -->
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-[11px] font-black uppercase tracking-wider text-emerald-900">
                Análisis que la IA extrajo de este contenido
              </p>
              <span class="rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-black text-white">
                {{ analisisIaMaterialAbierto.palabras }} palabras indexadas
              </span>
            </div>

            <div v-if="analisisIaMaterialAbierto.clavesDetectadas.length > 0">
              <p class="mb-1.5 text-[11px] font-bold text-emerald-950">Conceptos y palabras clave detectadas:</p>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="clave in analisisIaMaterialAbierto.clavesDetectadas"
                  :key="clave"
                  class="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800"
                >
                  #{{ clave }}
                </span>
              </div>
            </div>

            <div v-if="analisisIaMaterialAbierto.puntosClave.length > 0">
              <p class="mb-1.5 text-[11px] font-bold text-emerald-950">Puntos principales que usará la IA (Chat y Juegos):</p>
              <ul class="space-y-1.5 text-[11.5px] text-slate-700">
                <li
                  v-for="(punto, idx) in analisisIaMaterialAbierto.puntosClave"
                  :key="idx"
                  class="flex items-start gap-2 rounded-xl bg-white/90 px-3 py-2 border border-emerald-100"
                >
                  <span class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
                    {{ idx + 1 }}
                  </span>
                  <span>{{ punto }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Vista previa de archivo adjunto (Imagen o PDF) -->
          <div v-if="materialDetalleAbierto.tipo_recurso === 'imagen' && materialDetalleAbierto.archivo_base64" class="space-y-2">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Imagen adjunta</p>
            <img
              :src="materialDetalleAbierto.archivo_base64"
              :alt="materialDetalleAbierto.titulo_documento"
              class="max-h-72 w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain p-2"
            />
          </div>

          <div v-else-if="materialDetalleAbierto.tipo_recurso === 'pdf' && materialDetalleAbierto.archivo_base64" class="space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Documento PDF adjunto</p>
              <a
                :href="materialDetalleAbierto.archivo_base64"
                :download="materialDetalleAbierto.nombre_archivo || `${materialDetalleAbierto.titulo_documento}.pdf`"
                class="rounded-full bg-[#26287A] px-3.5 py-1 text-[11px] font-black text-white hover:bg-[#1d2063]"
              >
                Descargar PDF
              </a>
            </div>
            <iframe
              :src="blobUrlPdfActivo || materialDetalleAbierto.archivo_base64"
              class="h-[520px] w-full rounded-2xl border border-slate-200 bg-slate-100"
              title="Vista previa PDF"
            ></iframe>
          </div>

          <!-- Contenido completo leído por la IA -->
          <div class="space-y-1.5">
            <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Contenido completo almacenado para la IA
            </p>
            <div class="max-h-60 overflow-y-auto whitespace-pre-line rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
              {{ materialDetalleAbierto.contenido_texto }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
