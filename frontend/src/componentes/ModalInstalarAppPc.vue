<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModalInstalarAppPc.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Modal limpio y 100% seguro (cero archivos .cmd/.hta que disparen antivirus)
  para instalar **Contigo Notificaciones PC** como aplicación nativa de Windows
  desde Chrome o Microsoft Edge y activar el inicio automático al encender el PC.
============================================================================= -->

<script setup lang="ts">
import { ref } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { clienteApi } from '../servicios/cliente_api'

const {
  mostrarModalGuiaPc,
  mensajeEstadoInstalacion,
  tienePromptNativo,
  solicitarInstalacionAppPc,
  abrirVentanaCompactaAppPc,
} = usarInstaladorAppPc()

const urlDescargaArchivo = clienteApi.obtenerUrlDescargaAppPc()
const copiadoOk = ref(false)

async function copiarArchivoEnlace(): Promise<void> {
  try {
    await navigator.clipboard.writeText(urlDescargaArchivo)
    copiadoOk.value = true
    setTimeout(() => {
      copiadoOk.value = false
    }, 2600)
  } catch {
    // Fallback para navegadores sin clipboard HTTPS
    const area = document.createElement('textarea')
    area.value = urlDescargaArchivo
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
    copiadoOk.value = true
    setTimeout(() => {
      copiadoOk.value = false
    }, 2600)
  }
}
</script>

<template>
  <div
    v-if="mostrarModalGuiaPc"
    class="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    @click.self="mostrarModalGuiaPc = false"
  >
    <div class="w-full max-w-lg overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl">
      <div class="flex items-center justify-between bg-[#282D8C] px-6 py-4 text-white">
        <div>
          <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase text-sky-200">
            0 KB · 100% Libre de Alertas Antivirus
          </span>
          <h3 class="mt-1 text-lg font-black">Instalar App para PC (Windows)</h3>
        </div>
        <button
          type="button"
          @click="mostrarModalGuiaPc = false"
          class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white hover:bg-white/25"
        >
          ✕
        </button>
      </div>

      <div class="space-y-4 p-6 text-xs text-slate-700">
        <p v-if="mensajeEstadoInstalacion" class="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 font-bold text-emerald-900">
          {{ mensajeEstadoInstalacion }}
        </p>

        <p class="leading-relaxed">
          Para evitar cualquier bloqueo del antivirus corporativo, la App para PC se instala directamente como aplicación oficial de <strong>Chrome / Microsoft Edge</strong> (ultraligera, sin ejecutables bloqueados):
        </p>

        <div class="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="font-black text-slate-900">Cómo instalarla y dejarla al encender el PC:</p>
          <ol class="list-decimal space-y-1.5 pl-4 leading-relaxed">
            <li>
              Haz clic en el icono de <strong>Instalar aplicación</strong> en la barra de direcciones arriba a la derecha (o en <strong>Menú ⋮ → Aplicaciones → Instalar este sitio como aplicación</strong>).
            </li>
            <li>
              Marca la casilla <strong>«Iniciar automáticamente al iniciar sesión en el dispositivo»</strong> para que arranque sola cada vez que prendas el computador.
            </li>
            <li>
              Inicia sesión una sola vez y permite las notificaciones: cualquier publicación, contenido actualizado o incidencia aparecerá fija en la esquina superior derecha hasta confirmar leído.
            </li>
          </ol>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div class="flex flex-wrap items-center gap-2">
            <a
              :href="urlDescargaArchivo"
              download
              class="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-black text-[#282D8C] transition hover:bg-[#282D8C] hover:text-white"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>Descargar archivo</span>
            </a>

            <button
              type="button"
              @click="copiarArchivoEnlace"
              class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-200"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span>{{ copiadoOk ? '✓ Enlace copiado' : 'Copiar archivo' }}</span>
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="tienePromptNativo"
              type="button"
              @click="solicitarInstalacionAppPc"
              class="rounded-full bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow-md hover:bg-emerald-700"
            >
              Instalar en Windows
            </button>
            <button
              type="button"
              @click="abrirVentanaCompactaAppPc"
              class="rounded-full bg-[#282D8C] px-4 py-2 text-xs font-black text-white shadow-md hover:bg-[#1e2270]"
            >
              Abrir App PC
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
