// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/creador_ia/usar_subir_contenido.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Composable que encapsula la carga de archivos ya hechos, la vista previa
//   en vivo, el análisis pedagógico con IA en 1 clic (resumen, reglas, niveles
//   y preguntas prácticas) y la publicación directa en la biblioteca.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `clienteApi` desde `../../servicios/cliente_api`.
//   - Consumido por: `./EstudioSubirContenidoDirecto.vue`.
// ==============================================================================

import { computed, onBeforeUnmount, ref } from 'vue'
import type { ResultadoAnalisisDocumentoIa } from '../../servicios/api/api_progreso_lms'
import { clienteApi } from '../../servicios/cliente_api'
import type { AreaCapacitacion, BloqueContenidoInteractivo } from '../../tipos/modelos'

/** Gestiona estado, vista previa, análisis IA y publicación directa de contenido. */
export function usarSubirContenido(
  obtenerAreas: () => AreaCapacitacion[],
  onPublicado: (msg: string) => void,
  onError: (msg: string) => void,
) {
  const titulo = ref('')
  const tema = ref('')
  const areaId = ref<number>(obtenerAreas()[0]?.id || 0)
  const dia = ref<number>(1)
  const modoEntrada = ref<'archivo' | 'texto'>('archivo')
  const archivoActual = ref<File | null>(null)
  const tipoDetectado = ref<'pdf' | 'imagen' | 'video' | 'documento' | 'texto'>('pdf')
  const urlPrevia = ref('')
  const base64Archivo = ref('')
  const textoManual = ref('')
  const publicando = ref(false)
  const analizandoIa = ref(false)
  const analisisIa = ref<ResultadoAnalisisDocumentoIa | null>(null)
  const audienciaTipo = ref('todos')
  const audienciaArea = ref('')
  const audienciaPersonas = ref<string[]>([])
  const audienciaRoles = ref<string[]>([])

  const nivelesTextoPreview = computed<string[]>(() => {
    const limpio = textoManual.value.trim()
    if (!limpio) return []
    if (limpio.length <= 800) return [limpio]
    const parrafos = limpio.split(/\n{2,}/).filter((p) => p.trim().length > 0)
    const niveles: string[] = []
    let actual = ''
    for (const p of parrafos) {
      if ((actual + '\n\n' + p).length > 850 && actual.trim()) {
        niveles.push(actual.trim())
        actual = p
      } else {
        actual = actual ? `${actual}\n\n${p}` : p
      }
    }
    if (actual.trim()) niveles.push(actual.trim())
    return niveles.length > 0 ? niveles : [limpio]
  })

  function limpiarUrlPrevia(): void {
    if (urlPrevia.value) { URL.revokeObjectURL(urlPrevia.value); urlPrevia.value = '' }
  }

  function alSeleccionarArchivo(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0]
    if (!file) return
    limpiarUrlPrevia()
    archivoActual.value = file
    analisisIa.value = null
    if (!titulo.value.trim()) titulo.value = file.name.replace(/\.[^.]+$/, '')

    const mime = file.type.toLowerCase(), nom = file.name.toLowerCase()
    tipoDetectado.value = mime.includes('pdf') || nom.endsWith('.pdf') ? 'pdf'
      : mime.startsWith('image/') ? 'imagen'
      : mime.startsWith('video/') ? 'video' : 'documento'

    urlPrevia.value = URL.createObjectURL(file)
    const reader = new FileReader()
    reader.onload = () => {
      base64Archivo.value = String(reader.result || '')
      if (nom.endsWith('.txt') || nom.endsWith('.md')) file.text().then((t) => { textoManual.value = t }).catch(() => {})
    }
    reader.readAsDataURL(file)
  }

  /** Envía el documento o texto a la IA para extraer resumen, reglas, niveles y preguntas. */
  async function analizarConIa(): Promise<void> {
    const b64 = base64Archivo.value.split(',')[1] || ''
    if (!textoManual.value.trim() && !b64) {
      onError('Sube un PDF/texto o escribe contenido antes de analizar con IA.')
      return
    }
    analizandoIa.value = true
    try {
      analisisIa.value = await clienteApi.analizarDocumentoIa({
        titulo: titulo.value.trim() || archivoActual.value?.name || 'Documento de Formación',
        contenido_texto: textoManual.value.trim(),
        archivo_base64: tipoDetectado.value === 'pdf' ? b64 : '',
      })
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo analizar el documento con IA.')
    } finally {
      analizandoIa.value = false
    }
  }

  /** Publica los niveles y preguntas generados por el analizador IA en 1 clic. */
  async function publicarAnalisisIa(): Promise<void> {
    if (!analisisIa.value) return
    const areaObjetivo = areaId.value || obtenerAreas()[0]?.id || 0
    const bloques: BloqueContenidoInteractivo[] = analisisIa.value.niveles_sugeridos.map((n, i) => ({
      id: `ia_niv_${Date.now()}_${i + 1}`,
      tipo: 'lectura_clave',
      subtitulo: n.titulo,
      contenido: n.contenido,
    }))
    if (analisisIa.value.preguntas_practica.length > 0) {
      const p0 = analisisIa.value.preguntas_practica[0]
      bloques.push({
        id: `ia_juego_${Date.now()}`,
        tipo: 'juego_mario',
        subtitulo: `Reto Práctico IA · ${titulo.value.trim() || 'Evaluación'}`,
        contenido: p0.pregunta,
        opciones: p0.opciones,
        indice_correcto: p0.indice_correcto,
        explicacion: p0.explicacion,
        preguntas_juego: analisisIa.value.preguntas_practica,
      })
    }
    publicando.value = true
    try {
      await clienteApi.crearContenidoBloques({
        area_id: areaObjetivo,
        dia_organigrama: dia.value,
        tema: tema.value.trim() || titulo.value.trim() || 'Módulo IA',
        titulo: titulo.value.trim() || 'Módulo Analizado con IA',
        bloques,
        audiencia_tipo: audienciaTipo.value,
        audiencia_area: audienciaArea.value,
        audiencia_personas: audienciaPersonas.value,
        audiencia_roles: audienciaRoles.value,
      })
      onPublicado(`Niveles y juego generados por IA publicados correctamente.`)
      analisisIa.value = null
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo publicar el módulo IA.')
    } finally {
      publicando.value = false
    }
  }

  /** Publica el archivo o texto original directamente sin modificarlo. */
  async function publicarContenidoDirecto(): Promise<void> {
    const areaObjetivo = areaId.value || obtenerAreas()[0]?.id || 0
    if (!titulo.value.trim()) { onError('Escribe un título antes de publicar.'); return }
    if (modoEntrada.value === 'archivo' && !archivoActual.value) { onError('Selecciona un archivo primero.'); return }
    if (modoEntrada.value === 'texto' && textoManual.value.trim().length < 15) { onError('Escribe o pega el contenido primero.'); return }

    publicando.value = true
    try {
      if (modoEntrada.value === 'archivo' && archivoActual.value && (tipoDetectado.value === 'pdf' || tipoDetectado.value === 'documento')) {
        await clienteApi.subirArchivoMaterialEstudio({
          area_id: areaObjetivo, dia_organigrama: dia.value, titulo_documento: titulo.value.trim(),
          tema_especifico: tema.value.trim() || titulo.value.trim(), nombre_archivo: archivoActual.value.name,
          tipo_recurso: tipoDetectado.value === 'pdf' ? 'pdf' : 'documento',
          archivo_base64: base64Archivo.value.split(',')[1] || base64Archivo.value,
          contenido_texto: textoManual.value.trim(), audiencia_tipo: audienciaTipo.value,
          audiencia_area: audienciaArea.value, audiencia_personas: audienciaPersonas.value, audiencia_roles: audienciaRoles.value,
        })
      } else {
        const bloques: BloqueContenidoInteractivo[] = []
        if (modoEntrada.value === 'archivo' && tipoDetectado.value === 'imagen') {
          bloques.push({ id: `img_${Date.now()}`, tipo: 'imagen_comentada', subtitulo: titulo.value.trim(), contenido: tema.value.trim() || 'Recurso visual.', url_media: base64Archivo.value })
        } else if (modoEntrada.value === 'archivo' && tipoDetectado.value === 'video') {
          bloques.push({ id: `vid_${Date.now()}`, tipo: 'video_guia', subtitulo: titulo.value.trim(), contenido: tema.value.trim() || 'Video cargado.', url_media: base64Archivo.value })
        } else {
          nivelesTextoPreview.value.forEach((frag, idx) => {
            bloques.push({ id: `niv_${Date.now()}_${idx + 1}`, tipo: 'lectura_clave', subtitulo: nivelesTextoPreview.value.length > 1 ? `Nivel ${idx + 1} de ${nivelesTextoPreview.value.length}` : titulo.value.trim(), contenido: frag })
          })
        }
        await clienteApi.crearContenidoBloques({
          area_id: areaObjetivo, dia_organigrama: dia.value, tema: tema.value.trim() || titulo.value.trim(),
          titulo: titulo.value.trim(), bloques, audiencia_tipo: audienciaTipo.value,
          audiencia_area: audienciaArea.value, audiencia_personas: audienciaPersonas.value, audiencia_roles: audienciaRoles.value,
        })
      }
      onPublicado(`Contenido "${titulo.value.trim()}" publicado correctamente.`)
      titulo.value = ''; tema.value = ''; textoManual.value = ''; archivoActual.value = null; base64Archivo.value = ''; analisisIa.value = null
      limpiarUrlPrevia()
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo publicar el contenido.')
    } finally {
      publicando.value = false
    }
  }

  onBeforeUnmount(limpiarUrlPrevia)
  return {
    titulo, tema, areaId, dia, modoEntrada, archivoActual, tipoDetectado, urlPrevia,
    textoManual, publicando, analizandoIa, analisisIa, audienciaTipo, audienciaArea,
    audienciaPersonas, audienciaRoles, nivelesTextoPreview, alSeleccionarArchivo,
    analizarConIa, publicarAnalisisIa, publicarContenidoDirecto,
  }
}
