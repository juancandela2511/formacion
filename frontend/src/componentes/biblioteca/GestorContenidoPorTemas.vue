<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/GestorContenidoPorTemas.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Interfaz limpia y directa de **Crear Contenido** y **Contenido Publicado**
  organizada por **Temas** (sin días D1..D12 ni pestañas redundantes):
  - Crear Contenido: selecciona Tema -> Tipo (Link, Archivo, Video o Juego) ->
    Origen (Contenido Externo con URL o Contenido Local) -> Publicar.
  - Contenido Publicado: muestra todo lo publicado filtrado por Tema con acceso
    directo a abrir enlaces, ver archivos/videos o jugar.
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { clienteApi } from '../../servicios/cliente_api'
import type {
  ModuloContenidoBloques,
  PublicacionVideo,
} from '../../tipos/modelos'

const props = defineProps<{
  esFormador: boolean
  nombreCreador: string
  modulos: ModuloContenidoBloques[]
  videos: PublicacionVideo[]
}>()

const emitir = defineEmits<{
  (e: 'actualizado'): void
  (e: 'abrirModulo', modulo: ModuloContenidoBloques): void
  (e: 'eliminarModulo', id: number): void
  (e: 'eliminarVideo', id: number): void
  (e: 'notificarExito', msg: string): void
  (e: 'notificarError', msg: string): void
}>()

type TipoContenidoSimple = 'link' | 'archivo' | 'video' | 'juego'
type OrigenContenido = 'externo' | 'local'

const temasCreados = ref<Array<{ id: number; nombre: string }>>([])
const temaFiltro = ref<string>('__TODOS__')
const publicando = ref(false)
const nombreArchivoLocal = ref('')
const archivoBase64Local = ref('')
const mimeArchivoLocal = ref('')

const form = reactive<{
  tema: string
  tipo: TipoContenidoSimple
  origen: OrigenContenido
  titulo: string
  descripcion: string
  urlExterna: string
  plantillaJuegoLocal: 'juego_mario' | 'juego_pacman' | 'juego_ahorcado' | 'juego_crucigrama'
}>({
  tema: '',
  tipo: 'link',
  origen: 'externo',
  titulo: '',
  descripcion: '',
  urlExterna: '',
  plantillaJuegoLocal: 'juego_mario',
})

interface ItemPublicadoUnificado {
  clave: string
  id: number
  origenModelo: 'modulo' | 'video'
  tipo: TipoContenidoSimple
  origen: OrigenContenido
  tema: string
  titulo: string
  descripcion: string
  urlExterna: string
  moduloRef?: ModuloContenidoBloques
  videoRef?: PublicacionVideo
}

const listaUnificada = computed<ItemPublicadoUnificado[]>(() => {
  const salida: ItemPublicadoUnificado[] = []

  for (const v of props.videos || []) {
    const esExterno = Boolean(v.url_video && /^https?:\/\//i.test(v.url_video))
    salida.push({
      clave: `vid-${v.id}`,
      id: v.id,
      origenModelo: 'video',
      tipo: 'video',
      origen: esExterno ? 'externo' : 'local',
      tema: String(v.nombre_area || 'General').trim(),
      titulo: v.titulo,
      descripcion: v.descripcion || '',
      urlExterna: v.url_video || '',
      videoRef: v,
    })
  }

  for (const m of props.modulos || []) {
    const bloques = Array.isArray(m.bloques) ? m.bloques : []
    const bloqueEnlace = bloques.find((b) => b.tipo === 'enlace_web' || b.tipo === 'video_url')
    const bloqueArchivo = bloques.find((b) => b.tipo === 'pdf_adjunto' || b.tipo === 'imagen_url')
    const bloqueJuego = bloques.find((b) => String(b.tipo || '').startsWith('juego_'))

    let tipo: TipoContenidoSimple = 'archivo'
    let origen: OrigenContenido = 'local'
    let urlExterna = ''

    if (bloqueJuego) {
      tipo = 'juego'
      origen = 'local'
    } else if (bloqueEnlace) {
      tipo = bloqueEnlace.tipo === 'video_url' ? 'video' : 'link'
      origen = 'externo'
      urlExterna = String(bloqueEnlace.url_recurso || '')
    } else if (bloqueArchivo) {
      tipo = 'archivo'
      origen = bloqueArchivo.url_recurso && /^https?:\/\//i.test(bloqueArchivo.url_recurso) ? 'externo' : 'local'
      urlExterna = String(bloqueArchivo.url_recurso || '')
    }

    // Si es un juego externo publicado como link con marca [Juego]
    const subtipoTexto = String(bloques[0]?.titulo || '')
    if (bloqueEnlace && subtipoTexto.toLowerCase().includes('juego')) {
      tipo = 'juego'
      origen = 'externo'
    }

    salida.push({
      clave: `mod-${m.id}`,
      id: m.id,
      origenModelo: 'modulo',
      tipo,
      origen,
      tema: String(m.tema || 'General').trim(),
      titulo: m.titulo,
      descripcion: String(bloques[0]?.contenido || ''),
      urlExterna,
      moduloRef: m,
    })
  }

  return salida
})

const temasDisponibles = computed(() => {
  const nombres = new Set<string>()
  for (const t of temasCreados.value) {
    if (t.nombre.trim()) nombres.add(t.nombre.trim())
  }
  for (const item of listaUnificada.value) {
    if (item.tema && item.tema !== 'General') nombres.add(item.tema)
  }
  return Array.from(nombres).sort((a, b) => a.localeCompare(b))
})

const itemsFiltrados = computed(() => {
  if (temaFiltro.value === '__TODOS__') return listaUnificada.value
  const objetivo = temaFiltro.value.toLowerCase()
  return listaUnificada.value.filter((i) => i.tema.toLowerCase() === objetivo)
})

const gruposPorTema = computed(() => {
  const mapa = new Map<string, ItemPublicadoUnificado[]>()
  for (const item of itemsFiltrados.value) {
    const clave = item.tema || 'General'
    if (!mapa.has(clave)) mapa.set(clave, [])
    mapa.get(clave)!.push(item)
  }
  return Array.from(mapa.entries())
    .map(([tema, items]) => ({ tema, items }))
    .sort((a, b) => a.tema.localeCompare(b.tema))
})

function contarPorTema(nombreTema: string): number {
  const objetivo = nombreTema.toLowerCase()
  return listaUnificada.value.filter((i) => i.tema.toLowerCase() === objetivo).length
}

function seleccionarTipo(nuevoTipo: TipoContenidoSimple): void {
  form.tipo = nuevoTipo
  if (nuevoTipo === 'link') form.origen = 'externo'
  else if (nuevoTipo === 'archivo') form.origen = 'local'
}

async function manejarArchivoLocal(ev: Event): Promise<void> {
  const input = ev.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return
  nombreArchivoLocal.value = archivo.name
  mimeArchivoLocal.value = archivo.type || ''
  if (!form.titulo.trim()) {
    form.titulo = archivo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  }
  archivoBase64Local.value = await new Promise<string>((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(String(reader.result || ''))
    reader.onerror = () => rej(new Error('No se pudo leer el archivo.'))
    reader.readAsDataURL(archivo)
  })
  input.value = ''
}

function limpiarFormulario(): void {
  form.titulo = ''
  form.descripcion = ''
  form.urlExterna = ''
  nombreArchivoLocal.value = ''
  archivoBase64Local.value = ''
  mimeArchivoLocal.value = ''
}

async function publicarContenido(): Promise<void> {
  const temaElegido = form.tema.trim()
  const titulo = form.titulo.trim()
  if (!temaElegido) {
    emitir('notificarError', 'Selecciona el Tema al que pertenece este contenido.')
    return
  }
  if (titulo.length < 2) {
    emitir('notificarError', 'Escribe un título para el contenido.')
    return
  }

  publicando.value = true
  try {
    // 1. CONTENIDO EXTERNO (Link, Video externo, Archivo externo, Juego externo)
    if (form.origen === 'externo') {
      const url = form.urlExterna.trim()
      if (!/^https?:\/\//i.test(url)) {
        throw new Error('Pega un enlace válido que comience con https:// o http://')
      }

      if (form.tipo === 'video') {
        await clienteApi.crearPublicacionVideo({
          area_id: 0,
          nombre_area: temaElegido,
          dia_organigrama: 1,
          titulo,
          descripcion: form.descripcion.trim() || `Video externo del tema ${temaElegido}`,
          url_video: url,
          origen_video: 'url_formador',
          creado_por: props.nombreCreador,
          audiencia_tipo: 'todos',
        })
      } else {
        await clienteApi.crearModuloContenidoBloques({
          area_id: 0,
          nombre_area: temaElegido,
          dia_organigrama: 1,
          tema: temaElegido,
          titulo,
          creado_por: props.nombreCreador,
          retroalimenta_ia: false,
          audiencia_tipo: 'todos',
          bloques: [
            {
              id: `ext-${Date.now()}`,
              tipo: 'enlace_web',
              titulo:
                form.tipo === 'juego'
                  ? `Juego externo: ${titulo}`
                  : form.tipo === 'archivo'
                    ? `Archivo externo: ${titulo}`
                    : `Enlace: ${titulo}`,
              contenido: form.descripcion.trim() || `Recurso externo vinculado al tema ${temaElegido}.`,
              url_recurso: url,
            },
          ],
        })
      }
    } else {
      // 2. CONTENIDO LOCAL (Archivo local, Video local o Juego local)
      if (form.tipo === 'juego') {
        const resJuego = await clienteApi.generarJuegoClasicoIa({
          tipo_juego: form.plantillaJuegoLocal,
          prompt_usuario: `${titulo}. ${form.descripcion.trim() || temaElegido}`,
          nombre_area: temaElegido,
          dia_organigrama: 1,
          niveles_cantidad: 1,
        })
        await clienteApi.crearModuloContenidoBloques({
          area_id: 0,
          nombre_area: temaElegido,
          dia_organigrama: 1,
          tema: temaElegido,
          titulo,
          creado_por: props.nombreCreador,
          retroalimenta_ia: false,
          audiencia_tipo: 'todos',
          bloques: [resJuego.bloque],
        })
      } else {
        if (!archivoBase64Local.value) {
          throw new Error('Adjunta un archivo local antes de publicar.')
        }
        const esImagen = mimeArchivoLocal.value.startsWith('image/')
        await clienteApi.crearModuloContenidoBloques({
          area_id: 0,
          nombre_area: temaElegido,
          dia_organigrama: 1,
          tema: temaElegido,
          titulo,
          creado_por: props.nombreCreador,
          retroalimenta_ia: false,
          audiencia_tipo: 'todos',
          bloques: [
            {
              id: `loc-${Date.now()}`,
              tipo: esImagen ? 'imagen_url' : 'pdf_adjunto',
              titulo: nombreArchivoLocal.value || titulo,
              contenido: form.descripcion.trim() || `Archivo local del tema ${temaElegido}.`,
              url_recurso: archivoBase64Local.value,
              nombre_archivo: nombreArchivoLocal.value,
            },
          ],
        })
      }
    }

    emitir('notificarExito', `Contenido «${titulo}» publicado en el tema ${temaElegido}.`)
    temaFiltro.value = temaElegido
    limpiarFormulario()
    emitir('actualizado')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'No se pudo publicar el contenido.')
  } finally {
    publicando.value = false
  }
}

function abrirItem(item: ItemPublicadoUnificado): void {
  if (item.urlExterna && /^https?:\/\//i.test(item.urlExterna)) {
    window.open(item.urlExterna, '_blank', 'noopener,noreferrer')
    return
  }
  if (item.moduloRef) {
    emitir('abrirModulo', item.moduloRef)
  }
}

function etiquetaTipo(tipo: TipoContenidoSimple): string {
  if (tipo === 'link') return 'Link'
  if (tipo === 'video') return 'Video'
  if (tipo === 'juego') return 'Juego'
  return 'Archivo'
}

function colorTipo(tipo: TipoContenidoSimple): string {
  if (tipo === 'link') return 'bg-sky-100 text-sky-800'
  if (tipo === 'video') return 'bg-purple-100 text-purple-800'
  if (tipo === 'juego') return 'bg-amber-100 text-amber-900'
  return 'bg-emerald-100 text-emerald-800'
}

onMounted(async () => {
  try {
    temasCreados.value = await clienteApi.listarTemasIa()
    if (temasCreados.value.length > 0 && !form.tema) {
      form.tema = temasCreados.value[0].nombre
    }
  } catch {
    // Silencioso
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- 1. CREAR CONTENIDO (SOLO FORMADOR) -->
    <form
      v-if="esFormador"
      @submit.prevent="publicarContenido"
      class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md space-y-5"
    >
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 class="text-base font-black text-slate-900">Crear Contenido</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Elige el tema, el tipo de recurso (Link, Archivo, Video o Juego) y si es local o externo
          </p>
        </div>
        <button
          type="submit"
          :disabled="publicando"
          class="rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {{ publicando ? 'Publicando...' : '+ Publicar Contenido' }}
        </button>
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <!-- PASO 1: TEMA -->
        <div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">1. Tema</p>
          <select
            v-model="form.tema"
            required
            class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-extrabold text-slate-900"
          >
            <option value="" disabled>Selecciona un tema...</option>
            <option v-for="t in temasDisponibles" :key="t" :value="t">{{ t }}</option>
          </select>
          <p v-if="temasDisponibles.length === 0" class="text-[10px] font-semibold text-amber-700">
            Crea tus temas primero en «Subir Material para la IA».
          </p>
        </div>

        <!-- PASO 2: TIPO (LINK / ARCHIVO / VIDEO / JUEGO) -->
        <div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">2. Tipo de contenido</p>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="op in ([
                { id: 'link', label: 'Link / Página' },
                { id: 'archivo', label: 'Archivo' },
                { id: 'video', label: 'Video' },
                { id: 'juego', label: 'Juego' },
              ] as const)"
              :key="op.id"
              type="button"
              @click="seleccionarTipo(op.id)"
              class="rounded-xl border px-3 py-2 text-xs font-black transition"
              :class="
                form.tipo === op.id
                  ? 'border-[#26287A] bg-[#26287A] text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-indigo-50'
              "
            >
              {{ op.label }}
            </button>
          </div>
        </div>

        <!-- PASO 3: ORIGEN (EXTERNO / LOCAL) -->
        <div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">3. Origen</p>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="form.origen = 'externo'"
              class="rounded-xl border px-3 py-2.5 text-xs font-black transition"
              :class="
                form.origen === 'externo'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
              "
            >
              Externo (Link)
            </button>
            <button
              type="button"
              :disabled="form.tipo === 'link'"
              @click="form.origen = 'local'"
              class="rounded-xl border px-3 py-2.5 text-xs font-black transition disabled:opacity-40"
              :class="
                form.origen === 'local'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
              "
            >
              Local
            </button>
          </div>
        </div>
      </div>

      <!-- CAMPOS DE CONTENIDO -->
      <div class="grid gap-3 md:grid-cols-2">
        <input
          v-model="form.titulo"
          type="text"
          required
          placeholder="Título del recurso (ej. Guía rápida Padua, Video inducción...)"
          class="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-900"
        />

        <!-- URL EXTERNA -->
        <input
          v-if="form.origen === 'externo'"
          v-model="form.urlExterna"
          type="url"
          required
          placeholder="Pega el link aquí (https://...)"
          class="rounded-xl border border-indigo-300 bg-indigo-50/30 px-4 py-2.5 text-xs font-semibold text-slate-900"
        />

        <!-- PLANTILLA DE JUEGO LOCAL -->
        <select
          v-else-if="form.tipo === 'juego'"
          v-model="form.plantillaJuegoLocal"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-900"
        >
          <option value="juego_mario">Juego Mario (Preguntas)</option>
          <option value="juego_pacman">Juego Pac-Man (Preguntas)</option>
          <option value="juego_ahorcado">Ahorcado (Conceptos)</option>
          <option value="juego_crucigrama">Crucigrama (Conceptos)</option>
        </select>

        <!-- ARCHIVO / VIDEO LOCAL -->
        <label
          v-else
          class="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-indigo-300 bg-indigo-50/30 px-4 py-2 text-xs font-bold text-[#26287A]"
        >
          <span class="truncate">{{ nombreArchivoLocal || 'Seleccionar archivo local (PDF, imagen, documento)...' }}</span>
          <input type="file" accept=".pdf,.docx,.xlsx,.pptx,image/*,video/*" @change="manejarArchivoLocal" class="hidden" />
          <span class="ml-2 shrink-0 rounded-full bg-[#26287A] px-3 py-1 text-[10px] font-black text-white">Elegir</span>
        </label>

        <input
          v-model="form.descripcion"
          type="text"
          placeholder="Descripción breve (opcional)..."
          class="rounded-xl border border-slate-300 px-4 py-2.5 text-xs text-slate-800 md:col-span-2"
        />
      </div>
    </form>

    <!-- 2. CONTENIDO PUBLICADO ORGANIZADO POR TEMAS -->
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div class="flex items-center gap-3">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-sm font-black text-[#26287A] ring-4 ring-indigo-100">
            {{ itemsFiltrados.length }}
          </span>
          <div>
            <h3 class="text-base font-black text-slate-900">Contenido Publicado</h3>
            <p class="text-[11px] font-semibold text-slate-500">Organizado por tus temas creados</p>
          </div>
        </div>
      </div>

      <!-- PILLS DE TEMAS -->
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          @click="temaFiltro = '__TODOS__'"
          class="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition"
          :class="
            temaFiltro === '__TODOS__'
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          "
        >
          <span>Todos</span>
          <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ listaUnificada.length }}</span>
        </button>

        <button
          v-for="t in temasDisponibles"
          :key="t"
          type="button"
          @click="temaFiltro = t"
          class="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition"
          :class="
            temaFiltro.toLowerCase() === t.toLowerCase()
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
              : 'border-indigo-200 bg-indigo-50/70 text-[#26287A] hover:bg-indigo-100'
          "
        >
          <span>{{ t }}</span>
          <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ contarPorTema(t) }}</span>
        </button>
      </div>

      <!-- TARJETAS DE CONTENIDO PUBLICADO DIVIDIDAS POR TEMA -->
      <div v-if="gruposPorTema.length > 0" class="space-y-6">
        <div
          v-for="grupo in gruposPorTema"
          :key="grupo.tema"
          class="space-y-3 rounded-3xl border border-slate-200/80 bg-slate-50/40 p-4"
        >
          <div class="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
            <div class="flex items-center gap-2">
              <span class="rounded-full bg-[#26287A] px-3 py-1 text-xs font-black text-white">
                {{ grupo.tema }}
              </span>
              <span class="text-[11px] font-bold text-slate-500">
                {{ grupo.items.length }} {{ grupo.items.length === 1 ? 'recurso' : 'recursos' }}
              </span>
            </div>
          </div>

          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <article
              v-for="item in grupo.items"
              :key="item.clave"
              class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-xs transition hover:border-indigo-200 hover:shadow-sm"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase" :class="colorTipo(item.tipo)">
                      {{ etiquetaTipo(item.tipo) }}
                    </span>
                    <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {{ item.origen === 'externo' ? 'Externo' : 'Local' }}
                    </span>
                  </div>

                  <button
                    v-if="esFormador"
                    type="button"
                    title="Eliminar contenido"
                    @click="
                      item.origenModelo === 'video'
                        ? emitir('eliminarVideo', item.id)
                        : emitir('eliminarModulo', item.id)
                    "
                    class="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    ×
                  </button>
                </div>

                <h4 class="mt-2.5 text-sm font-black text-slate-900">{{ item.titulo }}</h4>
                <p v-if="item.descripcion" class="mt-1 line-clamp-2 text-[11px] text-slate-600">
                  {{ item.descripcion }}
                </p>
                <p v-if="item.urlExterna && /^https?:\/\//i.test(item.urlExterna)" class="mt-1.5 truncate text-[10px] font-semibold text-indigo-600">
                  {{ item.urlExterna }}
                </p>
              </div>

              <div class="mt-4 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  @click="abrirItem(item)"
                  class="w-full rounded-full bg-[#26287A] py-2 text-xs font-black text-white transition hover:bg-[#1e2270]"
                >
                  {{
                    item.origen === 'externo'
                      ? 'Abrir enlace externo ↗'
                      : item.tipo === 'juego'
                        ? 'Jugar ahora'
                        : 'Abrir recurso'
                  }}
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>

      <div
        v-else
        class="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs font-semibold text-slate-500"
      >
        Aún no hay contenido publicado{{ temaFiltro !== '__TODOS__' ? ` en el tema «${temaFiltro}»` : '' }}.
      </div>
    </section>
  </div>
</template>
