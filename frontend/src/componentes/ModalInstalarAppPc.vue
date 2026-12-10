<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ModalInstalarAppPc.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Modal limpio para descargar e instalar únicamente la aplicación local de
  notificaciones para Windows (`Contigo_Notificaciones_PC.hta`, v1.0), que
  corre silenciosamente en segundo plano sin instalar la plataforma web.

¿Con qué otros archivos se conecta?
  - Importa estado desde: `../estados/instalador_app_pc.ts`.
  - Importa URL de descarga desde: `../servicios/cliente_api.ts`.
============================================================================= -->

<script setup lang="ts">
import { ref } from 'vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { clienteApi } from '../servicios/cliente_api'

const { mostrarModalGuiaPc, mensajeEstadoInstalacion } = usarInstaladorAppPc()

const urlDescargaArchivo = clienteApi.obtenerUrlDescargaAppPc()
const copiadoOk = ref(false)

/** Copia el enlace directo de descarga del archivo local de notificaciones. */
async function copiarArchivoEnlace(): Promise<void> {
  try {
    await navigator.clipboard.writeText(urlDescargaArchivo)
    copiadoOk.value = true
    setTimeout(() => {
      copiadoOk.value = false
    }, 2600)
  } catch {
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
      <div class="flex items-center justify-between bg-gradient-to-br from-[#1e2478] to-[#3138a8] px-6 py-4 text-white">
        <div>
          <span class="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black uppercase text-sky-100">
            Versión 1.0 · Solo Notificaciones Locales
          </span>
          <h3 class="mt-1 text-lg font-black">Instalar o Actualizar App de Notificaciones</h3>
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
          Esta descarga instala <strong>únicamente el servicio nativo local de notificaciones</strong> (<code>Contigo_Notificaciones_PC.cmd</code>, v1.0). No instala el resto de la plataforma web y queda funcionando silenciosamente en segundo plano.
        </p>

        <div class="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="font-black text-slate-900">Cómo instalarlo (1 sola vez):</p>
          <ol class="list-decimal space-y-1.5 pl-4 leading-relaxed">
            <li>
              Pulsa <strong>«Descargar App de Notificaciones»</strong> y abre <code>Contigo_Notificaciones_PC.cmd</code> con doble clic (si Windows muestra aviso de seguridad, pulsa <em>Más información → Ejecutar de todas formas</em>).
            </li>
            <li>
              Inicia sesión una sola vez: el servicio nativo queda activo en segundo plano e inicia automáticamente al encender el PC.
            </li>
            <li>
              Cuando llegue una publicación o incidencia, aparecerá <strong>fija y superpuesta sobre todas las pestañas y aplicaciones</strong> sin opción de cerrar ni minimizar hasta confirmar lectura.
            </li>
          </ol>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            @click="copiarArchivoEnlace"
            class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-black text-slate-700 transition hover:bg-slate-200"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>{{ copiadoOk ? '✓ Enlace copiado' : 'Copiar enlace' }}</span>
          </button>

          <a
            :href="urlDescargaArchivo"
            download="Contigo_Notificaciones_PC.exe"
            class="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#282D8C] to-[#3b42b8] px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:opacity-95"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Descargar App de Notificaciones (v1.0)</span>
          </a>
        </div>

        <div class="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] leading-relaxed text-amber-950">
          <p class="font-black">¿El Control Inteligente de Aplicaciones de Windows 11 bloqueó el .exe?</p>
          <p class="mt-0.5">
            En equipos con Smart App Control activo solo se permiten ejecutables con firma digital corporativa (Authenticode). Como alternativa oficial inmediata en esos PCs, puedes abrir las notificaciones en Chrome/Edge:
          </p>
          <a
            href="/?modo=app_pc"
            target="_blank"
            rel="noopener"
            class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-700 px-3.5 py-1.5 text-[11px] font-black text-white hover:bg-amber-800"
          >
            Abrir Notificaciones Web (Chrome / Edge)
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
