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
// La primera línea ejecutiva (`import { computed, onMounted, ref } from 'vue'`)
// importa las utilidades reactivas de Vue 3.
import { computed, onMounted, ref } from 'vue'
import GestorUsuariosPermisos from '../componentes/GestorUsuariosPermisos.vue'
import ModuloChatTutorIa from '../componentes/ModuloChatTutorIa.vue'
import ModuloQuicesFormador from '../componentes/ModuloQuicesFormador.vue'
import PanelAnaliticaSenior from '../componentes/PanelAnaliticaSenior.vue'
import SeccionInformeEspana from '../componentes/SeccionInformeEspana.vue'
import TarjetaAfinidad from '../componentes/TarjetaAfinidad.vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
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
const { usuarioActual, seccionFormadorActiva } = usarSesionUsuario()

const areasDemanda = ref<AreaCapacitacion[]>([])
const reportesAprendices = ref<ReporteMetricasAprendiz[]>([])
const alertasColectivas = ref<AlertaColectivaFormador[]>([])
const analiticaSenior = ref<AnaliticaSeniorCompleta | null>(null)
const informesEspana = ref<InformeCierreEspana[]>([])
const listaUsuarios = ref<UsuarioAutenticado[]>([])
const filtroBusqueda = ref('')
const mensajeExito = ref('')
const mensajeError = ref('')

const preguntasPorQuizDiario = ref(5)
const areaSeleccionadaId = ref(0)
const diaSeleccionado = ref(1)
const tituloDocumentoDia = ref('')
const temaEspecificoDia = ref('')
const contenidoTextoIa = ref('')
const tipoRecursoSeleccionado = ref<TipoRecursoEstudio>('texto')
const nombreArchivoAdjunto = ref('')
const archivoBase64Adjunto = ref('')
const procesandoArchivo = ref(false)
const mostrarTodoElContenidoArea = ref(true)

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
  try {
    const [areas, reportes, alertas, usuarios, cfgQuiz, listaInformes, analitica] = await Promise.all([
      clienteApi.listarAreas(),
      clienteApi.listarMetricasTodosLosAprendices(),
      clienteApi.listarAlertasColectivasFormador(),
      clienteApi.listarUsuarios(),
      clienteApi.obtenerConfiguracionQuiz(),
      clienteApi.listarInformesEspana(),
      clienteApi.obtenerAnaliticaSenior(),
    ])
    areasDemanda.value = areas
    reportesAprendices.value = reportes
    alertasColectivas.value = alertas
    listaUsuarios.value = usuarios
    preguntasPorQuizDiario.value = cfgQuiz.preguntas_por_quiz_diario
    informesEspana.value = listaInformes
    analiticaSenior.value = analitica
    if (areas.length > 0 && areaSeleccionadaId.value === 0) {
      areaSeleccionadaId.value = areas[0].id
      areaSugerida.value = areas[0].nombre_area
    }
    if (reportes.length > 0 && aprendizObsId.value === 0) {
      aprendizObsId.value = reportes[0].aprendiz_id
    }
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'Error al cargar datos.'
  }
}

const areaActiva = computed(() => areasDemanda.value.find((a) => a.id === areaSeleccionadaId.value) || areasDemanda.value[0] || null)
function materialesDelDia(d: number): MaterialEstudio[] {
  return (areaActiva.value?.materiales || []).filter((m) => Number(m.dia_organigrama || 1) === d)
}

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
  const textoLatin = new TextDecoder('latin1').decode(new Uint8Array(buffer))
  const fragmentos: string[] = []

  // Extraemos cadenas de texto entre paréntesis en bloques PDF BT...ET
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

  const textoUnido = fragmentos.join(' ').replace(/\s+/g, ' ').trim()
  return textoUnido.slice(0, 3500)
}

async function manejarSeleccionArchivoIa(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return

  procesandoArchivo.value = true
  mensajeError.value = ''
  nombreArchivoAdjunto.value = archivo.name

  const nombreSinExtension = archivo.name.replace(/\.[^/.]+$/, '')
  if (!tituloDocumentoDia.value.trim()) {
    tituloDocumentoDia.value = nombreSinExtension
  }
  if (!temaEspecificoDia.value.trim()) {
    temaEspecificoDia.value = `Protocolo ${areaActiva.value?.nombre_area || 'Operativo'} - ${nombreSinExtension}`
  }

  try {
    // 1. Leemos como DataURL Base64 para vista previa y almacenamiento
    const base64 = await new Promise<string>((resolver, rechazar) => {
      const lector = new FileReader()
      lector.onload = () => resolver(String(lector.result || ''))
      lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'))
      lector.readAsDataURL(archivo)
    })
    archivoBase64Adjunto.value = base64

    const esPdf =
      archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf')
    const esImagen =
      archivo.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp)$/i.test(archivo.name)

    if (esPdf) {
      tipoRecursoSeleccionado.value = 'pdf'
      const buffer = await archivo.arrayBuffer()
      const textoExtraido = extraerTextoLegibleDePdf(buffer)
      if (textoExtraido.length >= 25) {
        contenidoTextoIa.value = `[Contenido extraído del PDF "${archivo.name}"]: ${textoExtraido}`
      } else if (!contenidoTextoIa.value.trim()) {
        contenidoTextoIa.value = `[Documento PDF Oficial "${archivo.name}" - ${areaActiva.value?.nombre_area || 'Operación'} Día ${diaSeleccionado.value}]: Protocolo operativo adjunto en PDF sobre ${temaEspecificoDia.value}. Aplicar lineamientos de atención, validación de datos, cumplimiento de SLA y escalamiento según manual "${nombreSinExtension}".`
      }
    } else if (esImagen) {
      tipoRecursoSeleccionado.value = 'imagen'
      if (!contenidoTextoIa.value.trim()) {
        contenidoTextoIa.value = `[Infografía / Imagen Operativa "${archivo.name}" - ${areaActiva.value?.nombre_area || 'Operación'} Día ${diaSeleccionado.value}]: Guía visual sobre ${temaEspecificoDia.value}. Describe aquí o complementa los pasos clave que muestra la imagen para que la IA evalúe y responda dudas sobre ella.`
      }
    } else {
      tipoRecursoSeleccionado.value = 'texto'
      const textoPlano = await archivo.text()
      if (textoPlano.trim()) {
        contenidoTextoIa.value = textoPlano.trim()
      }
    }
  } catch (e) {
    mensajeError.value =
      e instanceof Error ? e.message : 'Error al procesar el archivo seleccionado.'
  } finally {
    procesandoArchivo.value = false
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
    await clienteApi.cargarMaterialEstudio({
      area_id: areaSeleccionadaId.value,
      dia_organigrama: diaSeleccionado.value,
      titulo_documento: tituloDocumentoDia.value.trim(),
      tema_especifico: temaEspecificoDia.value.trim(),
      contenido_texto: contenidoTextoIa.value.trim(),
      tipo_recurso: tipoRecursoSeleccionado.value,
      nombre_archivo: nombreArchivoAdjunto.value,
      archivo_base64: archivoBase64Adjunto.value,
    })
    mensajeExito.value = `Información (${tipoRecursoSeleccionado.value.toUpperCase()}) subida al Día ${diaSeleccionado.value}. La IA ya se retroalimentó y aparece abajo en la base activa.`
    tituloDocumentoDia.value = ''
    temaEspecificoDia.value = ''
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
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el apartado correspondiente a la opción elegida en el menú superior desplegable. -->
<template>
  <main v-if="seccionFormadorActiva !== 'home'" class="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
    <p v-if="mensajeExito" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">✓ {{ mensajeExito }}</p>
    <p v-if="mensajeError" class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{{ mensajeError }}</p>

    <!-- 2. SECCIÓN REGISTRAR PERSONAL -->
    <GestorUsuariosPermisos v-if="seccionFormadorActiva === 'registrar_personal'" :usuarios="listaUsuarios" rol-creador="formador" @crear-usuario="crearUsuario" @alternar-estado="alternarEstadoUsuario" />

    <!-- 3. SECCIÓN VER CONTENIDO SUBIDO Y RETROALIMENTAR IA OLLAMA (TEXTO, PDF, IMÁGENES + ELIMINAR) -->
    <div v-else-if="seccionFormadorActiva === 'contenido_ia'" class="grid gap-6 lg:grid-cols-3">
      <form @submit.prevent="subirInformacionIa" class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <span class="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-900">Retroalimentar IA Ollama</span>
        <h3 class="mt-1 text-base font-bold text-slate-900">Subir Información, PDF o Imagen (Día {{ diaSeleccionado }})</h3>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Área Operativa</label>
          <select v-model.number="areaSeleccionadaId" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option v-for="a in areasDemanda" :key="a.id" :value="a.id">{{ a.nombre_area }} ({{ a.materiales?.length || 0 }} docs · {{ a.cupos_requeridos }} solicitados)</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Día del Plan de Formación (12 Días)</label>
          <select v-model.number="diaSeleccionado" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold">
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
        </div>

        <!-- Selector de Archivo: PDF, Imagen o Documento de Texto -->
        <div class="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-3">
          <label class="block cursor-pointer text-center">
            <span class="block text-xs font-extrabold text-[#26287A]">
              📎 Subir Archivo PDF, Imagen o TXT (Opcional)
            </span>
            <span class="mt-0.5 block text-[11px] text-slate-500">
              Formatos: .pdf, .png, .jpg, .jpeg, .webp, .txt
            </span>
            <input
              type="file"
              accept=".pdf,image/*,.txt"
              @change="manejarSeleccionArchivoIa"
              class="mt-2 block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#26287A] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#1e2270]"
            />
          </label>

          <div v-if="nombreArchivoAdjunto" class="mt-2 flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm">
            <span class="truncate font-bold text-slate-800">
              {{ tipoRecursoSeleccionado === 'pdf' ? '📕 PDF:' : tipoRecursoSeleccionado === 'imagen' ? '🖼️ Imagen:' : '📄 Archivo:' }}
              {{ nombreArchivoAdjunto }}
            </span>
            <button type="button" @click="limpiarArchivoAdjunto" class="ml-2 font-extrabold text-rose-600 hover:underline">
              Quitar
            </button>
          </div>

          <img
            v-if="tipoRecursoSeleccionado === 'imagen' && archivoBase64Adjunto"
            :src="archivoBase64Adjunto"
            alt="Vista previa imagen para IA"
            class="mt-2 max-h-32 w-full rounded-lg border border-slate-200 object-contain bg-white"
          />
        </div>

        <input v-model="tituloDocumentoDia" type="text" required placeholder="Título del documento, PDF o imagen..." class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <input v-model="temaEspecificoDia" type="text" required placeholder="Tema o habilidad específica..." class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        <textarea v-model="contenidoTextoIa" rows="5" required placeholder="Escribe aquí el protocolo o revisa el contenido extraído del PDF / descripción de la imagen con el que se retroalimentará la IA..." class="w-full rounded-xl border border-slate-300 p-3 text-sm"></textarea>
        <button type="submit" :disabled="procesandoArchivo" class="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
          {{ procesandoArchivo ? 'Procesando archivo...' : '+ Subir para que la IA se Retroalimente' }}
        </button>
      </form>

      <section class="space-y-4 lg:col-span-2">
        <!-- Selector de días del área seleccionada -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-base font-bold text-slate-900">
              Contenido Subido por Día — {{ areaActiva?.nombre_area }} ({{ areaActiva?.materiales?.length || 0 }} en esta área)
            </h3>
            <button
              type="button"
              @click="mostrarTodoElContenidoArea = !mostrarTodoElContenidoArea"
              class="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#26287A]"
            >
              {{ mostrarTodoElContenidoArea ? `Ver solo Día ${diaSeleccionado}` : 'Ver todos los documentos subidos' }}
            </button>
          </div>
          <div class="mt-3 grid grid-cols-6 gap-2">
            <button
              v-for="d in 12"
              :key="d"
              type="button"
              @click="diaSeleccionado = d; mostrarTodoElContenidoArea = false"
              class="rounded-xl border p-2 text-xs font-bold transition"
              :class="
                diaSeleccionado === d && !mostrarTodoElContenidoArea
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm'
                  : (materialesDelDia(d).length > 0 ? 'border-indigo-300 bg-indigo-50/60 text-[#26287A]' : 'border-slate-200 bg-slate-50 text-slate-600')
              "
            >
              Día {{ d }} ({{ materialesDelDia(d).length }})
            </button>
          </div>
        </div>

        <!-- Lista de documentos de los que se está alimentando la IA actualmente (Con opción de ELIMINAR) -->
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-extrabold text-slate-900">
                🧠 Información Activa de la que se Alimenta la IA
                <span v-if="!mostrarTodoElContenidoArea">
                  ({{ areaActiva?.nombre_area }} · Día {{ diaSeleccionado }}: {{ materialesDelDia(diaSeleccionado).length }})
                </span>
                <span v-else>
                  (Total Global en el Sistema: {{ todosLosMaterialesSubidosGlobal.length }})
                </span>
              </h4>
              <p class="text-xs text-slate-500">
                Aquí aparece todo lo que has subido (Texto, PDF o Imagen). Si eliminas un recurso, la IA dejará de retroalimentarse de él inmediatamente.
              </p>
            </div>
          </div>

          <div
            v-if="(mostrarTodoElContenidoArea ? todosLosMaterialesSubidosGlobal : materialesDelDia(diaSeleccionado)).length > 0"
            class="mt-4 space-y-3"
          >
            <div
              v-for="m in (mostrarTodoElContenidoArea ? todosLosMaterialesSubidosGlobal : materialesDelDia(diaSeleccionado))"
              :key="m.id"
              class="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs shadow-sm"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                    :class="
                      m.tipo_recurso === 'pdf'
                        ? 'bg-rose-100 text-rose-800'
                        : m.tipo_recurso === 'imagen'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    "
                  >
                    {{ m.tipo_recurso === 'pdf' ? '📕 PDF' : m.tipo_recurso === 'imagen' ? '🖼️ IMAGEN' : '📄 TEXTO' }}
                  </span>
                  <span class="rounded-lg bg-indigo-100 px-2.5 py-0.5 text-[11px] font-extrabold text-[#26287A]">
                    {{ (m as any).nombre_area || areaActiva?.nombre_area }} · Día {{ m.dia_organigrama }}
                  </span>
                  <span class="font-extrabold text-slate-900">{{ m.titulo_documento }}</span>
                  <span class="text-slate-500">({{ m.tema_especifico }})</span>
                </div>

                <!-- Botón Eliminar para que la IA NO se retroalimente más de esta información -->
                <button
                  type="button"
                  @click="eliminarInformacionIa(m)"
                  class="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100"
                >
                  🗑 Eliminar de la IA
                </button>
              </div>

              <p v-if="m.nombre_archivo" class="mt-1.5 text-[11px] font-semibold text-slate-500">
                📎 Archivo adjunto: <span class="text-slate-800">{{ m.nombre_archivo }}</span>
              </p>

              <!-- Vista previa de Imagen subida -->
              <div v-if="m.tipo_recurso === 'imagen' && m.archivo_base64" class="mt-2.5">
                <img
                  :src="m.archivo_base64"
                  :alt="m.titulo_documento"
                  class="max-h-48 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              </div>

              <!-- Enlace para abrir/descargar PDF subido -->
              <div v-if="m.tipo_recurso === 'pdf' && m.archivo_base64" class="mt-2">
                <a
                  :href="m.archivo_base64"
                  :download="m.nombre_archivo || `${m.titulo_documento}.pdf`"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-[#26287A] hover:bg-indigo-50"
                >
                  📕 Descargar / Ver PDF Original ({{ m.nombre_archivo || 'documento.pdf' }})
                </a>
              </div>

              <p class="mt-2 whitespace-pre-line rounded-xl border border-slate-200/80 bg-white p-3 text-slate-700">
                {{ m.contenido_texto }}
              </p>
            </div>
          </div>

          <p v-else class="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Aún no hay contenido subido en este filtro. Usa el formulario de la izquierda para subir texto, un archivo PDF o una imagen para que la IA empiece a alimentarse de ello.
          </p>
        </div>
      </section>
    </div>

    <!-- 4. SECCIÓN QUIZ DIARIO (PREGUNTAS DE A CUÁNTO) Y EVALUACIÓN FINAL -->
    <ModuloQuicesFormador v-else-if="seccionFormadorActiva === 'quices_evaluaciones'" :preguntas-por-quiz-diario="preguntasPorQuizDiario" @actualizar-cantidad="guardarPreguntasQuiz" />

    <!-- 5. SECCIÓN CHAT CON TUTOR IA RETROALIMENTADA -->
    <ModuloChatTutorIa v-else-if="seccionFormadorActiva === 'chat_ia'" />

    <!-- 6. SECCIÓN MÉTRICAS SENIOR DATA, PUNTOS A MEJORAR DEL FORMADOR, OBSERVACIONES Y CIERRE ESPAÑA -->
    <div v-else-if="seccionFormadorActiva === 'metricas_general'" class="space-y-6">
      <!-- Panel Senior Data Analytics con gráficos SVG, conclusiones grupales/individuales y puntos a mejorar del Formador -->
      <PanelAnaliticaSenior :analitica="analiticaSenior" />

      <div class="grid gap-6 lg:grid-cols-3">
        <form @submit.prevent="guardarObservacion" class="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 class="text-base font-bold text-slate-900">Observación Diaria y Área Sugerida</h3>
          <select v-model.number="aprendizObsId" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option v-for="r in reportesAprendices" :key="r.aprendiz_id" :value="r.aprendiz_id">{{ r.nombre_completo }} ({{ r.cedula }})</option>
          </select>
          <select v-model.number="diaObs" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option v-for="d in 12" :key="d" :value="d">Día {{ d }}</option>
          </select>
          <input v-model="fortalezas" type="text" required placeholder="Habilidades buenas..." class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input v-model="aReforzar" type="text" required placeholder="Operación específica a reforzar..." class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <select v-model="areaSugerida" class="w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-3 py-2 text-sm font-semibold">
            <option v-for="a in areasDemanda" :key="a.id" :value="a.nombre_area">Área sugerida: {{ a.nombre_area }}</option>
          </select>
          <textarea v-model="observacionTexto" rows="3" required placeholder="Observación detallada..." class="w-full rounded-xl border border-slate-300 p-2.5 text-sm"></textarea>
          <button type="submit" class="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">Guardar Observación</button>
        </form>

        <section class="space-y-4 lg:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-base font-bold text-slate-900">Métricas Generales y a Fondo por Persona ({{ aprendicesFiltrados.length }})</h3>
            <input v-model="filtroBusqueda" type="search" placeholder="Buscar persona..." class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs" />
          </div>
          <TarjetaAfinidad v-for="rep in aprendicesFiltrados" :key="rep.aprendiz_id" :reporte="rep" :mostrar-profundizar-inicial="true" />
        </section>
      </div>

      <SeccionInformeEspana :informes="informesEspana" :permitir-cerrar="true" :cerrando="cerrandoCiclo" @cerrar-ciclo="ejecutarCierre" />
    </div>
  </main>
</template>
