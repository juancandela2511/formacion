<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/BibliotecaContenidoAprendiz.vue
---------------------------------------------------------------------------------
Orquestador principal del módulo Biblioteca de Contenido (`contenido_bloques`):
  - Protege el contenido cuando el aprendiz tiene un Quiz en curso
  - Coordina filtros, carga de datos (useDatosBiblioteca) y juegos por bloques
    (useJuegosBloques)
  - Delega la interfaz en componentes modulares ubicados en ./biblioteca/
============================================================================= -->

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'
import type { AreaCapacitacion, ModuloContenidoBloques } from '../tipos/modelos'
import CreadorContenidoIa from './CreadorContenidoIa.vue'
import BarraSuperiorBiblioteca from './biblioteca/BarraSuperiorBiblioteca.vue'
import ConstructorBloquesFormador from './biblioteca/ConstructorBloquesFormador.vue'
import GestorContenidoPorTemas from './biblioteca/GestorContenidoPorTemas.vue'
import SeccionContenidoEstructurado from './biblioteca/SeccionContenidoEstructurado.vue'
import SeccionDocumentosEstudio from './biblioteca/SeccionDocumentosEstudio.vue'
import SeccionEvaluaciones from './biblioteca/SeccionEvaluaciones.vue'
import GestorQuicesPublicadosFormador from './quices/GestorQuicesPublicadosFormador.vue'
import SimuladorQuicesEvaluaciones from './quices/SimuladorQuicesEvaluaciones.vue'
import SeccionJuegosInteractivos from './biblioteca/SeccionJuegosInteractivos.vue'
import SeccionPublicacionesVideo from './biblioteca/SeccionPublicacionesVideo.vue'
import type { SeccionBiblioteca } from './biblioteca/tiposBiblioteca'
import { useDatosBiblioteca } from './biblioteca/useDatosBiblioteca'
import { useJuegosBloques } from './biblioteca/useJuegosBloques'

const propiedades = withDefaults(
  defineProps<{
    areasPrecargadas?: AreaCapacitacion[]
    seccionInicial?: SeccionBiblioteca
    ocultarPestanasInternas?: boolean
  }>(),
  { seccionInicial: 'documentos_estudio', ocultarPestanasInternas: false },
)

const emitir = defineEmits<{
  (evento: 'actualizado'): void
  (evento: 'irAQuicesDiarios'): void
  (evento: 'irAEvaluacionFinal'): void
}>()

const { usuarioActual, rolActivo, quizEnCurso } = usarSesionUsuario()
const esFormador = computed(() => rolActivo.value === 'formador' || rolActivo.value === 'supervisor')
const nombreCreador = computed(
  () => usuarioActual.value?.nombre_completo.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Formador',
)

const seccionActiva = ref<SeccionBiblioteca>(propiedades.seccionInicial)
const mostrarConstructorBloques = ref<boolean>(false)
const moduloActivo = ref<ModuloContenidoBloques | null>(null)
const moduloEnLectura = ref<ModuloContenidoBloques | null>(null)
let preservarLecturaAlCambiarSeccion = false

const datos = useDatosBiblioteca(() => propiedades.areasPrecargadas, seccionActiva)
const juegos = useJuegosBloques()

watch(() => propiedades.seccionInicial, (val) => {
  if (val) seccionActiva.value = val
})

watch(seccionActiva, (nueva) => {
  if (nueva === 'documentos_estudio') {
    if (preservarLecturaAlCambiarSeccion) preservarLecturaAlCambiarSeccion = false
    else moduloEnLectura.value = null
  } else if (nueva === 'juegos_interactivos') {
    if (!moduloActivo.value || !datos.juegosFiltradosPorActividad.value.some((m) => m.id === moduloActivo.value?.id)) {
      const primero = datos.juegosFiltradosPorActividad.value[0] || null
      if (primero) abrirModuloParaJugar(primero)
      else moduloActivo.value = null
    }
  }
})

/** Activa un módulo en la arena de juegos e inicializa sus bloques interactivos. */
function abrirModuloParaJugar(modulo: ModuloContenidoBloques): void {
  moduloActivo.value = modulo
  juegos.inicializarJuegosModulo(modulo)
}

/** Abre el lector dedicado de un módulo de documento de estudio. */
function abrirVisorDocumento(modulo: ModuloContenidoBloques): void {
  moduloEnLectura.value = modulo
  abrirModuloParaJugar(modulo)
}

/** Abre un documento desde la vista estructurada cambiando a la pestaña de documentos. */
function abrirDocumentoDesdeEstructurado(modulo: ModuloContenidoBloques): void {
  preservarLecturaAlCambiarSeccion = true
  abrirVisorDocumento(modulo)
  seccionActiva.value = 'documentos_estudio'
}

/** Abre un juego desde la vista estructurada cambiando a la pestaña de juegos. */
function abrirJuegoDesdeEstructurado(modulo: ModuloContenidoBloques): void {
  abrirModuloParaJugar(modulo)
  seccionActiva.value = 'juegos_interactivos'
}

/** Maneja la publicación de un nuevo módulo creado desde el constructor manual. */
async function manejarModuloPublicado(payload: { modulo: ModuloContenidoBloques; mensaje: string }): Promise<void> {
  datos.modulosBloques.value.unshift(payload.modulo)
  datos.areasLocales.value = await clienteApi.listarAreas().catch(() => datos.areasLocales.value)
  emitir('actualizado')
  datos.mensajeExito.value = payload.mensaje
  mostrarConstructorBloques.value = false
  abrirModuloParaJugar(payload.modulo)
}

/** Elimina un módulo publicado y ajusta la selección activa si correspondía al eliminado. */
async function manejarEliminarModulo(id: number): Promise<void> {
  await datos.eliminarModuloPublicado(id, () => emitir('actualizado'))
  if (moduloActivo.value?.id === id) moduloActivo.value = datos.todosLosModulosUnificados.value[0] || null
  if (moduloEnLectura.value?.id === id) moduloEnLectura.value = null
}

/** Recarga datos tras publicar un video o juego desde el Creador IA y navega a su pestaña. */
function manejarContenidoIaPublicado(destino: 'publicaciones_video' | 'juegos_interactivos'): void {
  datos.cargarDatosBloques()
  seccionActiva.value = destino
}

onMounted(() => {
  datos.cargarDatosBloques((primero) => {
    if (!moduloActivo.value) abrirModuloParaJugar(primero)
  })
})
</script>

<template>
  <section class="space-y-6">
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
      <!-- BARRA LIMPIA POR TEMAS (SOLO 2 PESTAÑAS: CONTENIDO + EVALUACIONES) -->
      <div
        v-if="!ocultarPestanasInternas"
        class="flex flex-wrap items-center justify-between gap-3 rounded-[2rem] border border-slate-200/90 bg-white px-5 py-3.5 shadow-sm"
      >
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            @click="seccionActiva = 'documentos_estudio'; moduloActivo = null; moduloEnLectura = null"
            class="rounded-full px-5 py-2 text-xs font-black transition"
            :class="
              seccionActiva !== 'evaluaciones'
                ? 'bg-[#26287A] text-white shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            "
          >
            {{ esFormador ? 'Crear y Contenido Publicado' : 'Contenido por Temas' }}
          </button>

          <button
            type="button"
            @click="seccionActiva = 'evaluaciones'"
            class="rounded-full px-5 py-2 text-xs font-black transition"
            :class="
              seccionActiva === 'evaluaciones'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            "
          >
            Evaluaciones y Prueba de Quices
          </button>
        </div>

        <button
          v-if="moduloActivo || moduloEnLectura"
          type="button"
          @click="moduloActivo = null; moduloEnLectura = null; seccionActiva = 'documentos_estudio'"
          class="rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-black text-[#26287A] hover:bg-indigo-100"
        >
          ← Volver al Contenido por Temas
        </button>
      </div>

      <p v-if="datos.mensajeExito.value" class="rounded-full border border-emerald-300 bg-emerald-50 px-6 py-3 text-xs font-extrabold text-emerald-900 shadow-sm">{{ datos.mensajeExito.value }}</p>
      <p v-if="datos.mensajeError.value" class="rounded-full border border-rose-300 bg-rose-50 px-6 py-3 text-xs font-extrabold text-rose-900 shadow-sm">{{ datos.mensajeError.value }}</p>

      <!-- EVALUACIONES + QUICES PUBLICADOS + PRUEBA DE CALIDAD -->
      <div v-if="seccionActiva === 'evaluaciones'" class="space-y-6">
        <GestorQuicesPublicadosFormador
          v-if="esFormador"
          :todos-materiales-tarjetas="datos.todosMaterialesTarjetas.value"
          :nombre-creador="nombreCreador"
        />
        <SeccionEvaluaciones
          v-else
          :es-formador="esFormador"
          :config-evaluaciones="datos.configEvaluaciones.value"
          :guardando-config-eval="datos.guardandoConfigEval.value"
          :todos-materiales-tarjetas="datos.todosMaterialesTarjetas.value"
          @alternar-dia="datos.alternarDiaEvaluacionHabilitado"
          @guardar-config="datos.guardarConfiguracionEvaluacionesFormador"
          @ir-a-quices-diarios="emitir('irAQuicesDiarios')"
          @ir-a-evaluacion-final="emitir('irAEvaluacionFinal')"
        />
        <SimuladorQuicesEvaluaciones
          v-if="esFormador"
          :preguntas-por-quiz-diario="datos.configEvaluaciones.value.preguntas_por_quiz_diario"
        />
      </div>

      <!-- VISOR DE JUEGO LOCAL -->
      <SeccionJuegosInteractivos
        v-else-if="moduloActivo && seccionActiva === 'juegos_interactivos'"
        v-model:filtro-tipo-actividad="datos.filtroTipoActividad.value"
        :es-formador="esFormador"
        :juegos-filtrados="[moduloActivo]"
        :modulo-activo="moduloActivo"
        :estado-juegos-ordenar="juegos.estadoJuegosOrdenar"
        :estado-juegos-emparejar="juegos.estadoJuegosEmparejar"
        :estado-juegos-reto="juegos.estadoJuegosReto"
        :estado-juegos-cartas="juegos.estadoJuegosCartas"
        @abrir-crear-contenido="seccionActiva = 'documentos_estudio'; moduloActivo = null"
        @abrir-modulo="abrirModuloParaJugar"
        @eliminar-modulo="manejarEliminarModulo"
        @mover-paso="juegos.moverPasoJuego"
        @verificar-orden="juegos.verificarOrdenJuego"
        @seleccionar-concepto="juegos.seleccionarConceptoEmparejar"
        @seleccionar-definicion="juegos.seleccionarDefinicionEmparejar"
        @responder-reto="juegos.responderRetoJuego"
        @voltear-carta="juegos.voltearCartaMemoria"
        @reiniciar-cartas="juegos.inicializarJuegoCartas"
      />

      <!-- VISOR DE DOCUMENTO LOCAL -->
      <SeccionDocumentosEstudio
        v-else-if="moduloEnLectura"
        :modulos-documentos="[moduloEnLectura]"
        :modulo-en-lectura="moduloEnLectura"
        :es-formador="esFormador"
        @abrir-documento="abrirVisorDocumento"
        @cerrar-documento="moduloEnLectura = null"
        @eliminar-modulo="manejarEliminarModulo"
      />

      <!-- CREAR CONTENIDO + CONTENIDO PUBLICADO DIVIDIDO POR TEMAS -->
      <GestorContenidoPorTemas
        v-else
        :es-formador="esFormador"
        :nombre-creador="nombreCreador"
        :modulos="datos.todosLosModulosUnificados.value"
        :videos="datos.publicacionesVideo.value"
        @actualizado="datos.cargarDatosBloques(); emitir('actualizado')"
        @abrir-modulo="(m) => {
          const esJuego = (m.bloques || []).some((b) => String(b.tipo || '').startsWith('juego_'))
          if (esJuego) { abrirModuloParaJugar(m); seccionActiva = 'juegos_interactivos' }
          else { abrirVisorDocumento(m) }
        }"
        @eliminar-modulo="manejarEliminarModulo"
        @eliminar-video="datos.eliminarPublicacionVideo"
        @notificar-exito="(msg) => { datos.mensajeError.value = ''; datos.mensajeExito.value = msg }"
        @notificar-error="(msg) => { datos.mensajeExito.value = ''; datos.mensajeError.value = msg }"
      />
    </template>
  </section>
</template>
