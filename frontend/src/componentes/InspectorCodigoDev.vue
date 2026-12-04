<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/InspectorCodigoDev.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Es la herramienta de inspección visual de código en Vue 3 (tipo
  `vite-plugin-vue-inspector` / Vue DevTools Inspector) que se carga
  **únicamente en modo desarrollo (`import.meta.env.DEV`)**:
  - Permite activar el modo **"🎯 Inspeccionar Código"** con un botón flotante
    o con el atajo de teclado `Alt + Shift + C` (o `Ctrl + Shift + C`).
  - Al pasar el mouse por cualquier parte de la aplicación, resalta el elemento
    y muestra un tooltip con el nombre del archivo `.vue` y la línea exacta
    (`VistaFormador.vue:145:10`).
  - Al hacer clic sobre cualquier elemento, llama al servidor Vite
    (`/__abrir-en-editor?file=...`) para **abrir automáticamente el editor en
    esa línea exacta de código** y copia también la ubicación al portapapeles.
============================================================================= -->

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const esModoDesarrollo = Boolean(
  (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV ?? true,
)

const inspectorActivo = ref<boolean>(false)
const infoElementoActual = ref<{
  etiqueta: string
  rutaCompleta: string
  archivoCorto: string
  linea: string
  columna: string
  rect: { top: number; left: number; width: number; height: number }
} | null>(null)
const ultimoAbierto = ref<string>('')

function alternarInspector(): void {
  inspectorActivo.value = !inspectorActivo.value
  if (!inspectorActivo.value) {
    infoElementoActual.value = null
  }
}

function extraerDatosInspector(el: HTMLElement | null) {
  let nodo: HTMLElement | null = el
  while (nodo && nodo !== document.body) {
    if (nodo.dataset && nodo.dataset.vInspectorIgnorar === 'true') {
      return null
    }
    const atributo = nodo.getAttribute('data-v-inspector')
    if (atributo) {
      const coincidencia = atributo.match(/^(.*):(\d+):(\d+)$/)
      if (coincidencia) {
        const [, rutaCompleta, linea, columna] = coincidencia
        const partesRuta = rutaCompleta.split('/')
        const archivoCorto = partesRuta.slice(-2).join('/')
        const rect = nodo.getBoundingClientRect()
        return {
          etiqueta: nodo.tagName.toLowerCase(),
          rutaCompleta: atributo,
          archivoCorto,
          linea,
          columna,
          rect: {
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          },
        }
      }
    }
    nodo = nodo.parentElement
  }
  return null
}

function alMoverMouse(e: MouseEvent): void {
  if (!inspectorActivo.value) return
  const objetivo = e.target as HTMLElement | null
  infoElementoActual.value = extraerDatosInspector(objetivo)
}

async function alHacerClic(e: MouseEvent): Promise<void> {
  if (!inspectorActivo.value) return
  const objetivo = e.target as HTMLElement | null
  const datos = extraerDatosInspector(objetivo)
  if (!datos) return

  e.preventDefault()
  e.stopPropagation()

  inspectorActivo.value = false
  infoElementoActual.value = null
  ultimoAbierto.value = `${datos.archivoCorto}:${datos.linea}:${datos.columna}`

  try {
    await navigator.clipboard?.writeText(datos.rutaCompleta).catch(() => {})
    await fetch(
      `/__abrir-en-editor?file=${encodeURIComponent(datos.rutaCompleta)}`,
    )
  } catch {
    // Si falla la petición local, igual mostramos la ruta exacta en pantalla
  }

  setTimeout(() => {
    ultimoAbierto.value = ''
  }, 4200)
}

function alPresionarTecla(e: KeyboardEvent): void {
  // Atajo Alt + Shift + C o Escape para cancelar
  if (e.altKey && e.shiftKey && e.code === 'KeyC') {
    e.preventDefault()
    alternarInspector()
  } else if (e.key === 'Escape' && inspectorActivo.value) {
    inspectorActivo.value = false
    infoElementoActual.value = null
  }
}

onMounted(() => {
  if (!esModoDesarrollo) return
  window.addEventListener('mousemove', alMoverMouse, true)
  window.addEventListener('click', alHacerClic, true)
  window.addEventListener('keydown', alPresionarTecla)
})

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', alMoverMouse, true)
  window.removeEventListener('click', alHacerClic, true)
  window.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div v-if="esModoDesarrollo" data-v-inspector-ignorar="true">
    <!-- Recuadro iluminado sobre el elemento que estás apuntando -->
    <div
      v-if="inspectorActivo && infoElementoActual"
      data-v-inspector-ignorar="true"
      class="pointer-events-none fixed z-[9998] rounded-lg border-2 border-[#252882] bg-[#252882]/15 transition-all duration-75"
      :style="{
        top: `${infoElementoActual.rect.top}px`,
        left: `${infoElementoActual.rect.left}px`,
        width: `${infoElementoActual.rect.width}px`,
        height: `${infoElementoActual.rect.height}px`,
      }"
    >
      <div
        class="absolute -top-7 left-0 flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1e2270] px-2.5 py-1 font-mono text-[11px] font-bold text-white shadow-lg"
      >
        <span class="text-sky-300">&lt;{{ infoElementoActual.etiqueta }}&gt;</span>
        <span>{{ infoElementoActual.archivoCorto }}</span>
        <span class="rounded bg-white/20 px-1 text-amber-300">
          Línea {{ infoElementoActual.linea }}:{{ infoElementoActual.columna }}
        </span>
      </div>
    </div>

    <div
      v-if="ultimoAbierto"
      data-v-inspector-ignorar="true"
      class="fixed bottom-16 right-4 z-[9999] flex items-center gap-2 rounded-xl border border-indigo-400 bg-[#1e2270] px-4 py-2.5 text-xs font-bold text-white shadow-2xl"
    >
      <svg class="h-3.5 w-3.5 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16" /></svg>
      <span>Abriendo en editor: <span class="font-mono text-amber-300">{{ ultimoAbierto }}</span></span>
    </div>

    <button
      type="button"
      data-v-inspector-ignorar="true"
      @click="alternarInspector"
      title="Escoge cualquier parte de la app para ir a su archivo y línea de código (Alt + Shift + C)"
      class="fixed bottom-4 right-4 z-[9999] flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-extrabold shadow-xl transition"
      :class="
        inspectorActivo
          ? 'border-amber-300 bg-amber-400 text-slate-950 ring-4 ring-amber-400/30 animate-pulse'
          : 'border-white/20 bg-[#1e2270] text-white hover:bg-[#282d8c]'
      "
    >
      <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></svg>
      <span>
        {{
          inspectorActivo
            ? 'Haz clic en cualquier elemento → Ir al código (Esc salir)'
            : 'Inspector Vue → Ir al Código'
        }}
      </span>
    </button>
  </div>
</template>
