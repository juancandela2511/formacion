<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/MuroPublicaciones.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el **Muro de Publicaciones estilo red social (Facebook)** para la
  plataforma de formación:
  - El Formador puede publicar:
      * Solo texto / anuncio
      * Imagen (subida o arrastrada)
      * Contenido / Material ya subido
      * Juego / Actividad interactiva ya creada
      * Video explicativo ya generado
  - Y definir exactamente a qué público va dirigida cada publicación:
      * Para todos
      * Para un Día específico (D1–D12)
      * Para un Área específica
      * Para un Tema específico subido
      * Para personas específicas (practicantes)
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type {
  AdjuntoPublicacionTipo,
  AreaCapacitacion,
  AudienciaPublicacionTipo,
  CategoriaNotificacionPc,
  MaterialEstudio,
  ModuloContenidoBloques,
  PublicacionMuro,
  PublicacionVideo,
  UsuarioAutenticado,
} from '../tipos/modelos'
import ReproductorVideoCapsula from './ReproductorVideoCapsula.vue'
import SelectorDestinatariosNotificacion from './SelectorDestinatariosNotificacion.vue'

const props = defineProps<{
  areas: AreaCapacitacion[]
  modulosJuegos: ModuloContenidoBloques[]
  videosPublicados: PublicacionVideo[]
}>()

const emit = defineEmits<{
  (e: 'abrirMaterial', materialId: number): void
  (e: 'abrirJuego', moduloId: number): void
}>()

const { usuarioActual, rolActivo } = usarSesionUsuario()
const esFormador = computed(() => rolActivo.value === 'formador' || rolActivo.value === 'supervisor')

const publicaciones = ref<PublicacionMuro[]>([])
const aprendicesLista = ref<UsuarioAutenticado[]>([])
const filtroAudiencia = ref<'todas' | AudienciaPublicacionTipo>('todas')

// Estado del Compositor estilo Facebook (Formador)
const titulo = ref('')
const texto = ref('')
const categoriaNotificacion = ref<CategoriaNotificacionPc>('publicacion')
const audienciaRolesNotificacion = ref<string[]>(['aprendiz', 'colaborador', 'coordinador', 'supervisor'])
const tipoAdjunto = ref<AdjuntoPublicacionTipo>('solo_texto')
const confirmadasWeb = ref<Record<number, boolean>>({})
const referenciaId = ref<number>(0)
const imagenBase64 = ref('')
const nombreImagen = ref('')
const arrastrandoImagen = ref(false)

const audienciaTipo = ref<AudienciaPublicacionTipo>('todos')
const audienciaDia = ref<number>(1)
const audienciaArea = ref<string>('')
const audienciaTema = ref<string>('')
const audienciaPersonas = ref<string[]>([])

const publicando = ref(false)
const mensajeExito = ref('')
const mensajeError = ref('')

const todosMaterialesPlanos = computed<Array<MaterialEstudio & { nombre_area: string }>>(() => {
  const res: Array<MaterialEstudio & { nombre_area: string }> = []
  for (const a of props.areas || []) {
    for (const m of a.materiales || []) {
      res.push({ ...m, nombre_area: a.nombre_area })
    }
  }
  return res.sort((a, b) => Number(b.id) - Number(a.id))
})

const temasDisponibles = computed<string[]>(() =>
  Array.from(new Set(todosMaterialesPlanos.value.map((m) => m.tema_especifico).filter(Boolean))),
)

const publicacionesVisibles = computed<PublicacionMuro[]>(() => {
  const nombreActual = String(usuarioActual.value?.nombre_completo || '').toLowerCase()
  const idActual = String(usuarioActual.value?.identificador_acceso || '').toLowerCase()

  return publicaciones.value.filter((pub) => {
    // Si es aprendiz y la publicación es para personas específicas, solo mostrar si está incluido
    if (!esFormador.value && pub.audiencia_tipo === 'personas' && pub.audiencia_personas?.length) {
      const incluido = pub.audiencia_personas.some((p) => {
        const low = p.toLowerCase()
        return low === nombreActual || low === idActual || nombreActual.includes(low)
      })
      if (!incluido) return false
    }

    if (filtroAudiencia.value !== 'todas' && pub.audiencia_tipo !== filtroAudiencia.value) {
      return false
    }
    return true
  })
})

function obtenerVideoPorId(id?: number | null): PublicacionVideo | null {
  if (!id) return null
  return props.videosPublicados.find((v) => Number(v.id) === Number(id)) || null
}

function alternarPersona(nombre: string): void {
  const idx = audienciaPersonas.value.indexOf(nombre)
  if (idx >= 0) audienciaPersonas.value.splice(idx, 1)
  else audienciaPersonas.value.push(nombre)
}

function leerArchivoImagen(archivo: File): void {
  if (!archivo.type.startsWith('image/')) {
    mensajeError.value = 'Selecciona una imagen válida (PNG, JPG, WEBP).'
    return
  }
  nombreImagen.value = archivo.name
  const lector = new FileReader()
  lector.onload = () => {
    imagenBase64.value = String(lector.result || '')
  }
  lector.readAsDataURL(archivo)
}

function alSeleccionarImagen(ev: Event): void {
  const input = ev.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (archivo) leerArchivoImagen(archivo)
}

function alSoltarImagen(ev: DragEvent): void {
  arrastrandoImagen.value = false
  const archivo = ev.dataTransfer?.files?.[0]
  if (archivo) leerArchivoImagen(archivo)
}

function resolverTituloReferencia(): string {
  if (tipoAdjunto.value === 'material') {
    const m = todosMaterialesPlanos.value.find((x) => Number(x.id) === Number(referenciaId.value))
    return m ? `${m.titulo_documento} (Día ${m.dia_organigrama} · ${m.tema_especifico})` : ''
  }
  if (tipoAdjunto.value === 'juego') {
    const j = props.modulosJuegos.find((x) => Number(x.id) === Number(referenciaId.value))
    return j ? `${j.titulo} (Día ${j.dia_organigrama} · ${j.tema})` : ''
  }
  if (tipoAdjunto.value === 'video') {
    const v = props.videosPublicados.find((x) => Number(x.id) === Number(referenciaId.value))
    return v ? `${v.titulo} (Día ${v.dia_organigrama} · ${v.nombre_area})` : ''
  }
  return ''
}

function etiquetaAudiencia(pub: PublicacionMuro): string {
  if (pub.audiencia_tipo === 'todos') return 'Para todos'
  if (pub.audiencia_tipo === 'dia') return `Para Día ${pub.audiencia_dia || 1}`
  if (pub.audiencia_tipo === 'area') return `Área: ${pub.audiencia_area || 'General'}`
  if (pub.audiencia_tipo === 'tema') return `Tema: ${pub.audiencia_tema || 'Específico'}`
  if (pub.audiencia_tipo === 'personas') {
    return `Público específico (${pub.audiencia_personas?.length || 0})`
  }
  return 'Para todos'
}

async function cargarMuro(): Promise<void> {
  try {
    publicaciones.value = await clienteApi.listarPublicacionesMuro()
    if (esFormador.value) {
      const usuarios = await clienteApi.listarUsuarios().catch(() => [])
      aprendicesLista.value = usuarios.filter(
        (u) => u.rol === 'aprendiz' || u.rol === 'colaborador',
      )
    }
  } catch {
    // Silencioso
  }
}

async function publicarEnMuro(): Promise<void> {
  mensajeError.value = ''
  mensajeExito.value = ''
  publicando.value = true
  try {
    const creada = await clienteApi.crearPublicacionMuro({
      titulo: titulo.value.trim(),
      texto: texto.value.trim(),
      categoria_notificacion: categoriaNotificacion.value,
      imagen_base64: tipoAdjunto.value === 'imagen' ? imagenBase64.value : '',
      nombre_imagen: tipoAdjunto.value === 'imagen' ? nombreImagen.value : '',
      tipo_adjunto: tipoAdjunto.value,
      referencia_id:
        ['material', 'juego', 'video'].includes(tipoAdjunto.value) && referenciaId.value
          ? referenciaId.value
          : null,
      referencia_titulo: resolverTituloReferencia(),
      audiencia_tipo: audienciaTipo.value,
      audiencia_dia: audienciaTipo.value === 'dia' ? audienciaDia.value : null,
      audiencia_area: audienciaTipo.value === 'area' ? audienciaArea.value : '',
      audiencia_tema: audienciaTipo.value === 'tema' ? audienciaTema.value : '',
      audiencia_personas: audienciaTipo.value === 'personas' ? [...audienciaPersonas.value] : [],
      audiencia_roles: [...audienciaRolesNotificacion.value],
      creado_por: usuarioActual.value?.nombre_completo || 'Formador',
    })
    publicaciones.value.unshift(creada)
    titulo.value = ''
    texto.value = ''
    tipoAdjunto.value = 'solo_texto'
    referenciaId.value = 0
    imagenBase64.value = ''
    nombreImagen.value = ''
    audienciaTipo.value = 'todos'
    audienciaPersonas.value = []
    audienciaRolesNotificacion.value = ['aprendiz', 'colaborador', 'coordinador', 'supervisor']
    mensajeExito.value = 'Publicación creada y visible en el muro según el público seleccionado.'
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No se pudo publicar en el muro.'
  } finally {
    publicando.value = false
  }
}

function etiquetaCategoriaNotificacion(cat?: CategoriaNotificacionPc): {
  texto: string
  clase: string
} {
  if (cat === 'incidencia') {
    return { texto: 'Incidencia', clase: 'bg-rose-100 text-rose-800 border-rose-200' }
  }
  if (cat === 'contenido_actualizado') {
    return {
      texto: 'Nuevo Contenido / Actualizado',
      clase: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    }
  }
  return { texto: 'Publicación', clase: 'bg-blue-100 text-[#26287A] border-blue-200' }
}

async function confirmarLecturaDesdeWeb(pubId: number): Promise<void> {
  if (!usuarioActual.value) return
  try {
    await clienteApi.confirmarLecturaNotificacion(`muro_${pubId}`, {
      usuario_id: usuarioActual.value.id,
      identificador_acceso: usuarioActual.value.identificador_acceso,
      nombre_completo: usuarioActual.value.nombre_completo,
      rol: usuarioActual.value.rol,
      origen_confirmacion: 'web',
    })
    confirmadasWeb.value[pubId] = true
  } catch {
    // Silencioso
  }
}

async function eliminarPublicacion(id: number): Promise<void> {
  try {
    await clienteApi.eliminarPublicacionMuro(id)
    publicaciones.value = publicaciones.value.filter((p) => p.id !== id)
  } catch {
    // Silencioso
  }
}

onMounted(() => {
  if (props.areas.length > 0) audienciaArea.value = props.areas[0].nombre_area
  cargarMuro()
})
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-6">
    <p v-if="mensajeExito" class="rounded-full border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-xs font-extrabold text-emerald-900">
      {{ mensajeExito }}
    </p>
    <p v-if="mensajeError" class="rounded-full border border-rose-300 bg-rose-50 px-5 py-2.5 text-xs font-extrabold text-rose-900">
      {{ mensajeError }}
    </p>

    <!-- COMPOSITOR ESTILO FACEBOOK (SOLO FORMADOR / SUPERVISOR) -->
    <div v-if="esFormador" class="space-y-4 rounded-[2.25rem] border border-indigo-200 bg-white p-6 shadow-md">
      <div class="flex items-center gap-3 border-b border-slate-100 pb-3.5">
        <div class="flex h-11 w-11 items-center justify-center rounded-full bg-[#26287A] text-sm font-black text-white shadow-sm">
          {{ (usuarioActual?.nombre_completo || 'F').charAt(0).toUpperCase() }}
        </div>
        <div>
          <h3 class="text-sm font-black text-slate-900">Crear Nueva Publicación en el Muro</h3>
          <p class="text-[11px] font-semibold text-slate-500">
            Publica texto, una imagen, un material subido, un juego o un video y elige el público exacto.
          </p>
        </div>
      </div>

      <!-- Tipo de Notificación que se enviará a la App de PC -->
      <div class="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5">
        <p class="text-[11px] font-black uppercase tracking-wider text-slate-600">
          Tipo de aviso para App de PC y Muro
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            @click="categoriaNotificacion = 'publicacion'"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="categoriaNotificacion === 'publicacion' ? 'bg-[#26287A] text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700'"
          >
            Publicación
          </button>
          <button
            type="button"
            @click="categoriaNotificacion = 'contenido_actualizado'"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="categoriaNotificacion === 'contenido_actualizado' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700'"
          >
            Nuevo Contenido / Actualizado
          </button>
          <button
            type="button"
            @click="categoriaNotificacion = 'incidencia'"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="categoriaNotificacion === 'incidencia' ? 'bg-rose-600 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-700'"
          >
            Incidencia
          </button>
        </div>
      </div>

      <input
        v-model="titulo"
        type="text"
        placeholder="Título breve de la publicación (opcional)..."
        class="w-full rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-900"
      />

      <textarea
        v-model="texto"
        rows="3"
        placeholder="¿Qué quieres compartir hoy con tus aprendices? Ej: Repasen este protocolo y prueben el juego antes del quiz..."
        class="w-full rounded-2xl border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-800"
      ></textarea>

      <!-- Selector de qué adjuntar (estilo barra inferior de Facebook) -->
      <div class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">
          ¿Qué deseas incluir en esta publicación?
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            @click="tipoAdjunto = 'solo_texto'"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="tipoAdjunto === 'solo_texto' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'"
          >
            Solo texto
          </button>
          <button
            type="button"
            @click="tipoAdjunto = 'imagen'"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="tipoAdjunto === 'imagen' ? 'bg-amber-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-amber-50'"
          >
            Imagen
          </button>
          <button
            type="button"
            @click="tipoAdjunto = 'material'; referenciaId = todosMaterialesPlanos[0]?.id || 0"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="tipoAdjunto === 'material' ? 'bg-[#26287A] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50'"
          >
            Contenido / Material creado
          </button>
          <button
            type="button"
            @click="tipoAdjunto = 'juego'; referenciaId = modulosJuegos[0]?.id || 0"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="tipoAdjunto === 'juego' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'"
          >
            Juego interactivo creado
          </button>
          <button
            type="button"
            @click="tipoAdjunto = 'video'; referenciaId = videosPublicados[0]?.id || 0"
            class="rounded-full px-3.5 py-1.5 text-xs font-black transition"
            :class="tipoAdjunto === 'video' ? 'bg-sky-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-sky-50'"
          >
            Video explicativo creado
          </button>
        </div>

        <!-- Zona Drag & Drop de Imagen -->
        <div
          v-if="tipoAdjunto === 'imagen'"
          @dragover.prevent="arrastrandoImagen = true"
          @dragleave.prevent="arrastrandoImagen = false"
          @drop.prevent="alSoltarImagen"
          class="rounded-2xl border-2 border-dashed p-4 text-center transition"
          :class="arrastrandoImagen ? 'border-amber-500 bg-amber-50' : 'border-slate-300 bg-white'"
        >
          <input type="file" accept="image/*" @change="alSeleccionarImagen" class="text-xs" />
          <p class="mt-1 text-[11px] font-semibold text-slate-500">O arrastra y suelta una imagen aquí</p>
          <img v-if="imagenBase64" :src="imagenBase64" :alt="nombreImagen" class="mx-auto mt-3 max-h-48 rounded-xl border border-slate-200 object-contain" />
        </div>

        <!-- Selector de Material ya creado -->
        <div v-else-if="tipoAdjunto === 'material'">
          <select v-model.number="referenciaId" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold">
            <option :value="0">Selecciona un material subido...</option>
            <option v-for="m in todosMaterialesPlanos" :key="m.id" :value="m.id">
              [Día {{ m.dia_organigrama }} · {{ m.nombre_area }}] {{ m.tema_especifico }} — {{ m.titulo_documento }}
            </option>
          </select>
        </div>

        <!-- Selector de Juego ya creado -->
        <div v-else-if="tipoAdjunto === 'juego'">
          <select v-model.number="referenciaId" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold">
            <option :value="0">Selecciona un juego interactivo...</option>
            <option v-for="j in modulosJuegos" :key="j.id" :value="j.id">
              [Día {{ j.dia_organigrama }} · {{ j.nombre_area }}] {{ j.titulo }} ({{ j.tema }})
            </option>
          </select>
        </div>

        <!-- Selector de Video ya creado -->
        <div v-else-if="tipoAdjunto === 'video'">
          <select v-model.number="referenciaId" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold">
            <option :value="0">Selecciona un video publicado...</option>
            <option v-for="v in videosPublicados" :key="v.id" :value="v.id">
              [Día {{ v.dia_organigrama }} · {{ v.nombre_area }}] {{ v.titulo }}
            </option>
          </select>
        </div>
      </div>

      <!-- Selector de Audiencia / Público Específico -->
      <div class="space-y-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
        <p class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
          ¿A quién va dirigida esta publicación?
        </p>
        <div class="flex flex-wrap gap-2">
          <button type="button" @click="audienciaTipo = 'todos'" class="rounded-full px-3.5 py-1.5 text-xs font-black" :class="audienciaTipo === 'todos' ? 'bg-[#26287A] text-white' : 'bg-white border border-slate-200 text-slate-700'">Para todos</button>
          <button type="button" @click="audienciaTipo = 'dia'" class="rounded-full px-3.5 py-1.5 text-xs font-black" :class="audienciaTipo === 'dia' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Para un Día</button>
          <button type="button" @click="audienciaTipo = 'area'" class="rounded-full px-3.5 py-1.5 text-xs font-black" :class="audienciaTipo === 'area' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Para un Área</button>
          <button type="button" @click="audienciaTipo = 'tema'; audienciaTema = temasDisponibles[0] || ''" class="rounded-full px-3.5 py-1.5 text-xs font-black" :class="audienciaTipo === 'tema' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Para un Tema específico</button>
          <button type="button" @click="audienciaTipo = 'personas'" class="rounded-full px-3.5 py-1.5 text-xs font-black" :class="audienciaTipo === 'personas' ? 'bg-rose-600 text-white' : 'bg-white border border-slate-200 text-slate-700'">Personas específicas</button>
        </div>

        <select v-if="audienciaTipo === 'dia'" v-model.number="audienciaDia" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-[#26287A]">
          <option v-for="d in 12" :key="d" :value="d">Solo para el Día {{ d }}</option>
        </select>

        <select v-else-if="audienciaTipo === 'area'" v-model="audienciaArea" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold">
          <option v-for="a in areas" :key="a.id" :value="a.nombre_area">Solo para el área: {{ a.nombre_area }}</option>
        </select>

        <div v-else-if="audienciaTipo === 'tema'">
          <select v-if="temasDisponibles.length > 0" v-model="audienciaTema" class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold">
            <option v-for="t in temasDisponibles" :key="t" :value="t">Tema: {{ t }}</option>
          </select>
          <input v-else v-model="audienciaTema" type="text" placeholder="Escribe el nombre del tema específico..." class="w-full rounded-full border border-slate-300 bg-white px-4 py-2 text-xs" />
        </div>

        <div v-else-if="audienciaTipo === 'personas'" class="space-y-2">
          <p class="text-[11px] font-semibold text-slate-600">Marca los aprendices que verán esta publicación:</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="ap in aprendicesLista"
              :key="ap.id"
              type="button"
              @click="alternarPersona(ap.nombre_completo)"
              class="rounded-full border px-3 py-1 text-xs font-bold transition"
              :class="audienciaPersonas.includes(ap.nombre_completo) ? 'border-rose-500 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-700'"
            >
              {{ audienciaPersonas.includes(ap.nombre_completo) ? '✓ ' : '+ ' }}{{ ap.nombre_completo }}
            </button>
          </div>
        </div>
      </div>

      <SelectorDestinatariosNotificacion
        v-model="audienciaRolesNotificacion"
        titulo="¿A qué roles les llega la notificación?"
        descripcion="Antes de publicar, elige quiénes recibirán el aviso en su panel de notificaciones (ej: solo Practicantes si es una actividad o juego de inducción)."
      />

      <div class="flex justify-end">
        <button
          type="button"
          :disabled="publicando"
          @click="publicarEnMuro"
          class="rounded-full bg-[#26287A] px-7 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1c1f63] disabled:opacity-50"
        >
          {{ publicando ? 'Publicando...' : 'Publicar en el Muro' }}
        </button>
      </div>
    </div>

    <!-- BARRA DE FILTRO DEL MURO -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 shadow-xs">
      <span class="text-xs font-black text-slate-800">Muro de Publicaciones ({{ publicacionesVisibles.length }})</span>
      <div class="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
        <button type="button" @click="filtroAudiencia = 'todas'" class="rounded-full px-3 py-1" :class="filtroAudiencia === 'todas' ? 'bg-[#26287A] text-white' : 'bg-slate-100 text-slate-600'">Todas</button>
        <button type="button" @click="filtroAudiencia = 'todos'" class="rounded-full px-3 py-1" :class="filtroAudiencia === 'todos' ? 'bg-[#26287A] text-white' : 'bg-slate-100 text-slate-600'">Para todos</button>
        <button type="button" @click="filtroAudiencia = 'dia'" class="rounded-full px-3 py-1" :class="filtroAudiencia === 'dia' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'">Por Día</button>
        <button type="button" @click="filtroAudiencia = 'area'" class="rounded-full px-3 py-1" :class="filtroAudiencia === 'area' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'">Por Área</button>
        <button type="button" @click="filtroAudiencia = 'tema'" class="rounded-full px-3 py-1" :class="filtroAudiencia === 'tema' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'">Por Tema</button>
      </div>
    </div>

    <!-- FEED DE PUBLICACIONES -->
    <div v-if="publicacionesVisibles.length === 0" class="rounded-[2.25rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
      Todavía no hay publicaciones en el muro para este filtro.
    </div>

    <div v-else class="space-y-5">
      <article
        v-for="pub in publicacionesVisibles"
        :key="pub.id"
        class="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-xs font-black text-white">
              {{ (pub.creado_por || 'F').charAt(0).toUpperCase() }}
            </div>
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-black text-slate-900">{{ pub.creado_por }}</span>
                <span
                  class="rounded-full border px-2.5 py-0.5 text-[10px] font-black"
                  :class="etiquetaCategoriaNotificacion(pub.categoria_notificacion).clase"
                >
                  {{ etiquetaCategoriaNotificacion(pub.categoria_notificacion).texto }}
                </span>
                <span class="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-black text-[#26287A]">
                  {{ etiquetaAudiencia(pub) }}
                </span>
              </div>
              <p v-if="pub.audiencia_tipo === 'personas' && pub.audiencia_personas?.length" class="text-[10px] font-semibold text-rose-700">
                Dirigido a: {{ pub.audiencia_personas.join(', ') }}
              </p>
            </div>
          </div>

          <button
            v-if="esFormador"
            type="button"
            @click="eliminarPublicacion(pub.id)"
            title="Eliminar publicación"
            class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <h4 v-if="pub.titulo" class="text-base font-black text-slate-900">{{ pub.titulo }}</h4>
        <p v-if="pub.texto" class="whitespace-pre-line text-xs leading-relaxed text-slate-700">{{ pub.texto }}</p>

        <!-- Adjunto Imagen -->
        <img
          v-if="pub.imagen_base64"
          :src="pub.imagen_base64"
          :alt="pub.titulo || 'Imagen publicada'"
          class="max-h-[440px] w-full rounded-2xl border border-slate-200 bg-slate-50 object-contain"
        />

        <!-- Adjunto Video Inline -->
        <div v-if="pub.tipo_adjunto === 'video' && obtenerVideoPorId(pub.referencia_id)" class="space-y-2">
          <ReproductorVideoCapsula
            :titulo="obtenerVideoPorId(pub.referencia_id)!.titulo"
            :url-video="obtenerVideoPorId(pub.referencia_id)!.url_video"
            :escenas="obtenerVideoPorId(pub.referencia_id)!.escenas_video"
            :pregunta-pausa-mitad="obtenerVideoPorId(pub.referencia_id)!.pregunta_pausa_mitad"
          />
        </div>

        <!-- Adjunto Material -->
        <div
          v-else-if="pub.tipo_adjunto === 'material' && pub.referencia_id"
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4"
        >
          <div>
            <span class="text-[10px] font-black uppercase text-[#26287A]">Material de Estudio Adjunto</span>
            <p class="text-xs font-black text-slate-900">{{ pub.referencia_titulo || 'Material publicado' }}</p>
          </div>
          <button
            type="button"
            @click="emit('abrirMaterial', pub.referencia_id!)"
            class="rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-xs hover:bg-[#1c1f63]"
          >
            Ver material →
          </button>
        </div>

        <!-- Adjunto Juego -->
        <div
          v-else-if="pub.tipo_adjunto === 'juego' && pub.referencia_id"
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4"
        >
          <div>
            <span class="text-[10px] font-black uppercase text-emerald-800">Actividad Interactiva / Juego Adjunto</span>
            <p class="text-xs font-black text-slate-900">{{ pub.referencia_titulo || 'Juego interactivo' }}</p>
          </div>
          <button
            type="button"
            @click="emit('abrirJuego', pub.referencia_id!)"
            class="rounded-full bg-emerald-600 px-5 py-2 text-xs font-black text-white shadow-xs hover:bg-emerald-700"
          >
            Jugar ahora →
          </button>
        </div>
        <!-- Pie de confirmación de lectura desde Web -->
        <div class="flex items-center justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            :disabled="Boolean(confirmadasWeb[pub.id])"
            @click="confirmarLecturaDesdeWeb(pub.id)"
            class="rounded-full px-4 py-1.5 text-xs font-black transition"
            :class="
              confirmadasWeb[pub.id]
                ? 'bg-emerald-100 text-emerald-800 cursor-default'
                : 'border border-indigo-200 bg-indigo-50 text-[#26287A] hover:bg-[#26287A] hover:text-white'
            "
          >
            {{ confirmadasWeb[pub.id] ? '✓ Lectura confirmada' : 'Confirmar Leído' }}
          </button>
        </div>
      </article>
    </div>
  </section>
</template>
