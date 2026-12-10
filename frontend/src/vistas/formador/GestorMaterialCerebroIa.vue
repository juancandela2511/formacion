<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/formador/GestorMaterialCerebroIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Gestiona el apartado "Subir Material para la IA" del Formador:
  - Los Temas los crea únicamente el Formador (ej. "Padua") de forma
    independiente al contenido.
  - Al subir cualquier archivo o base de preguntas, el Formador elige a qué
    Tema o Temas vincular ese contenido (selección múltiple).
  - Muestra la Base Activa IA filtrable por tema con detalle en doble clic.

¿Con qué otros archivos se conecta?
  - Usa lógica del gestor desde: `./usar_gestor_material_ia.ts`.
  - Es utilizado por `frontend/src/vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
import type { AreaCapacitacion } from '../../tipos/modelos'
import type { MaterialConArea } from './utilidades_material_ia'
import { usarGestorMaterialIa } from './usar_gestor_material_ia'

const props = defineProps<{
  areas: AreaCapacitacion[]
  nombreFormador: string
}>()

const emitir = defineEmits<{
  (e: 'actualizado'): void
  (e: 'abrirDetalle', material: MaterialConArea): void
  (e: 'notificarExito', mensaje: string): void
  (e: 'notificarError', mensaje: string): void
}>()

const {
  temasCreados,
  nuevoTemaNombre,
  creandoTema,
  temaFiltroActivo,
  temasSeleccionadosSubida,
  tituloDocumentoDia,
  subtemaEspecifico,
  palabrasClave,
  contenidoTextoIa,
  tipoRecursoSeleccionado,
  nombreArchivoAdjunto,
  archivoBase64Adjunto,
  procesandoArchivo,
  progresoEscaneo,
  preguntasDetectadasTexto,
  todosLosMaterialesGlobal,
  materialesVisibles,
  contarMaterialesPorTema,
  obtenerTemasDeMaterial,
  alternarTemaSubida,
  estaTemaSeleccionadoSubida,
  crearNuevoTema,
  eliminarTemaPersonalizado,
  seleccionarTemaFiltro,
  limpiarArchivoAdjunto,
  manejarSeleccionArchivoIa,
  subirInformacionIa,
  eliminarInformacionIa,
} = usarGestorMaterialIa(
  () => props.areas,
  () => props.nombreFormador,
  {
    onActualizado: () => emitir('actualizado'),
    onExito: (msg) => emitir('notificarExito', msg),
    onError: (msg) => emitir('notificarError', msg),
  },
)
</script>

<template>
  <div class="grid gap-7 xl:grid-cols-12">
    <!-- FORMULARIO DE CARGA VINCULADO A UNO O VARIOS TEMAS -->
    <form @submit.prevent="subirInformacionIa" class="space-y-4 rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7 xl:col-span-4">
      <div class="flex items-center gap-3.5 border-b border-slate-100 pb-4">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-base font-black text-white shadow-sm ring-4 ring-emerald-100">
          IA
        </div>
        <div>
          <h3 class="text-lg font-black text-slate-900">Subir Contenido a Tema</h3>
          <p class="text-[11px] font-semibold text-slate-500">El contenido se vincula a los temas que selecciones</p>
        </div>
      </div>

      <!-- MULTI-SELECTOR DE TEMAS CREADOS -->
      <div class="space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5">
        <div class="flex items-center justify-between gap-2">
          <label class="text-[11px] font-black uppercase tracking-wider text-[#26287A]">
            Vincular a Tema
          </label>
          <span
            v-if="temasSeleccionadosSubida.length > 0"
            class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
          >
            {{ temasSeleccionadosSubida.length }} seleccionado{{ temasSeleccionadosSubida.length > 1 ? 's' : '' }}
          </span>
        </div>

        <div v-if="temasCreados.length > 0" class="flex flex-wrap gap-1.5">
          <button
            v-for="t in temasCreados"
            :key="t.id"
            type="button"
            @click="alternarTemaSubida(t.nombre)"
            class="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition"
            :class="
              estaTemaSeleccionadoSubida(t.nombre)
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-[#26287A]'
            "
          >
            <span v-if="estaTemaSeleccionadoSubida(t.nombre)">✓</span>
            <span>{{ t.nombre }}</span>
          </button>
        </div>

        <p v-else class="text-[11px] font-semibold text-amber-700">
          Aún no has creado temas. Crea un tema en el panel derecho (ej. «Padua») para vincularle contenido.
        </p>
      </div>

      <!-- ADJUNTAR ARCHIVO -->
      <div class="rounded-[1.85rem] border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-center">
        <label class="block cursor-pointer">
          <span class="inline-flex items-center justify-center gap-1.5 text-xs font-black text-[#26287A]">
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            <span>Adjuntar PDF, Word, PowerPoint, Excel, Imagen o TXT</span>
          </span>
          <input type="file" accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.json,image/*" @change="manejarSeleccionArchivoIa" class="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#26287A] file:px-4 file:py-1.5 file:text-xs file:font-extrabold file:text-white hover:file:bg-[#1e2270]" />
        </label>
        <div v-if="nombreArchivoAdjunto" class="mt-2.5 flex items-center justify-between rounded-full border border-indigo-100 bg-white px-4 py-1.5 text-xs shadow-sm">
          <span class="truncate font-bold text-slate-800">{{ nombreArchivoAdjunto }}</span>
          <button type="button" @click="limpiarArchivoAdjunto" class="ml-2 rounded-full bg-rose-50 px-2.5 py-0.5 font-extrabold text-rose-600">Quitar</button>
        </div>
        <img v-if="tipoRecursoSeleccionado === 'imagen' && archivoBase64Adjunto" :src="archivoBase64Adjunto" alt="Vista previa" class="mt-2.5 max-h-32 w-full rounded-2xl border border-slate-200 bg-white object-contain p-1" />
      </div>

      <input v-model="tituloDocumentoDia" type="text" required placeholder="Título del documento o base de preguntas..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs font-semibold" />
      <input v-model="subtemaEspecifico" type="text" placeholder="Subtema o detalle (opcional)..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />
      <input v-model="palabrasClave" type="text" placeholder="Palabras clave separadas por coma..." class="w-full rounded-full border border-slate-300 px-4 py-2.5 text-xs" />

      <div class="space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <span class="text-[11px] font-black text-slate-600">Texto completo escaneado</span>
          <span
            v-if="contenidoTextoIa.length > 0"
            class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
          >
            {{ contenidoTextoIa.length.toLocaleString('es-CO') }} caracteres
            <template v-if="preguntasDetectadasTexto > 0">
              · {{ preguntasDetectadasTexto }} preguntas detectadas
            </template>
          </span>
        </div>
        <textarea
          v-model="contenidoTextoIa"
          rows="10"
          required
          placeholder="Aquí se cargará todo el texto y todas las preguntas escaneadas del archivo..."
          class="w-full rounded-3xl border border-slate-300 p-4 text-xs leading-relaxed"
        ></textarea>
      </div>

      <button type="submit" :disabled="procesandoArchivo" class="w-full rounded-full bg-emerald-600 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-700 disabled:opacity-50">
        {{ procesandoArchivo ? (progresoEscaneo || 'Escaneando documento completo...') : '+ Subir y Vincular' }}
      </button>
    </form>

    <!-- PANEL DERECHO: MIS TEMAS + BASE ACTIVA IA -->
    <section class="space-y-6 xl:col-span-8">
      <!-- GESTIÓN Y FILTRO POR TEMAS CREADOS -->
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-[#26287A] ring-4 ring-indigo-100">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
            </span>
            <div>
              <h3 class="text-base font-black text-slate-900">Mis Temas ({{ temasCreados.length }})</h3>
              <p class="text-[11px] font-semibold text-slate-500">Crea tus temas (ej. Padua) y vincula el contenido al tema o temas que necesites</p>
            </div>
          </div>

          <form @submit.prevent="crearNuevoTema" class="flex flex-wrap items-center gap-2">
            <input
              v-model="nuevoTemaNombre"
              type="text"
              placeholder="Nombre del tema (ej. Padua)..."
              class="w-56 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:bg-white focus:outline-none sm:w-64"
            />
            <button
              type="submit"
              :disabled="creandoTema"
              class="rounded-full bg-[#26287A] px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270] disabled:opacity-50"
            >
              {{ creandoTema ? 'Creando...' : '+ Crear Tema' }}
            </button>
          </form>
        </div>

        <div class="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            @click="seleccionarTemaFiltro('__TODOS__')"
            class="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition"
            :class="
              temaFiltroActivo === '__TODOS__'
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            "
          >
            <span>Todos</span>
            <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">{{ todosLosMaterialesGlobal.length }}</span>
          </button>

          <div
            v-for="tema in temasCreados"
            :key="tema.id"
            class="inline-flex items-center rounded-full border transition"
            :class="
              temaFiltroActivo.toLowerCase() === tema.nombre.toLowerCase()
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-4 ring-emerald-100'
                : 'border-indigo-200 bg-indigo-50/70 text-[#26287A] hover:bg-indigo-100/80'
            "
          >
            <button
              type="button"
              @click="seleccionarTemaFiltro(tema.nombre)"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold"
            >
              <span>{{ tema.nombre }}</span>
              <span class="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">
                {{ contarMaterialesPorTema(tema.nombre) }}
              </span>
            </button>
            <button
              type="button"
              title="Eliminar tema"
              @click.stop="eliminarTemaPersonalizado(tema)"
              class="mr-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black opacity-70 hover:bg-black/15 hover:opacity-100"
            >
              ×
            </button>
          </div>
        </div>
      </div>

      <!-- TARJETAS DE BASE ACTIVA IA -->
      <div class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-black text-emerald-800 ring-4 ring-emerald-100">{{ materialesVisibles.length }}</div>
            <h4 class="text-base font-black text-slate-900">
              {{ temaFiltroActivo === '__TODOS__' ? 'Base Activa IA (Todo el contenido)' : `Contenido en: ${temaFiltroActivo}` }}
            </h4>
          </div>
          <span class="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-[#26287A]">Doble clic en cualquier tarjeta para ver el análisis IA</span>
        </div>

        <div v-if="materialesVisibles.length > 0" class="mt-5 grid gap-4 md:grid-cols-2">
          <article
            v-for="m in materialesVisibles"
            :key="m.id"
            @dblclick="emitir('abrirDetalle', m)"
            class="flex cursor-pointer flex-col justify-between rounded-[1.85rem] border border-slate-200/90 bg-slate-50/70 p-5 text-xs shadow-sm transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
          >
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase" :class="m.tipo_recurso === 'pdf' ? 'bg-rose-100 text-rose-800' : m.tipo_recurso === 'imagen' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'">{{ m.tipo_recurso || 'texto' }}</span>
                  <span
                    v-for="tVinc in (obtenerTemasDeMaterial(m).length > 0 ? obtenerTemasDeMaterial(m) : [m.tema_especifico || 'Sin tema'])"
                    :key="tVinc"
                    class="rounded-full bg-[#26287A] px-2.5 py-0.5 text-[10px] font-extrabold text-white"
                  >
                    {{ tVinc }}
                  </span>
                </div>
                <button type="button" @click.stop="eliminarInformacionIa(m)" title="Eliminar de la IA" class="flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100">
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              </div>
              <h5 class="mt-3 text-sm font-black text-slate-900">{{ m.titulo_documento }}</h5>
              <p v-if="m.subtema" class="mt-1 text-[11px] font-bold text-[#26287A]">{{ m.subtema }}</p>
              <p class="mt-2 line-clamp-3 text-[11px] leading-relaxed text-slate-600">{{ m.contenido_texto }}</p>
            </div>
            <div class="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-[10px] font-bold text-slate-500">
              <span>{{ String(m.contenido_texto || '').length.toLocaleString('es-CO') }} caracteres</span>
              <span class="text-[#26287A]">Doble clic para ver</span>
            </div>
          </article>
        </div>

        <div v-else class="mt-6 rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs font-semibold text-slate-500">
          {{
            temaFiltroActivo === '__TODOS__'
              ? 'Aún no hay contenido cargado. Crea un tema arriba (ej. Padua) y sube tu primer documento.'
              : `No hay contenido vinculado aún a «${temaFiltroActivo}». Selecciónalo en el formulario izquierdo y sube tu archivo.`
          }}
        </div>
      </div>
    </section>
  </div>
</template>
