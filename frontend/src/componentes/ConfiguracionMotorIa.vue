<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/ConfiguracionMotorIa.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Panel de Configuración de IA Externa (Gemini / Groq / OpenRouter / OpenAI-compatible).
  Ollama local permanece siempre conectado automáticamente en segundo plano;
  aquí el Formador solo configura la IA externa de respaldo o alta capacidad
  (Link/URL, Modelo, API Key, modo híbrido y prueba de conexión en vivo).

¿Con qué otros archivos se conecta?
  - Consume `clienteApi` desde: `../servicios/cliente_api.ts`.
  - Es montado por: `../vistas/VistaFormador.vue`.
============================================================================= -->

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { clienteApi } from '../servicios/cliente_api'
import type {
  ModoMotorIa,
  ProveedorIaExterno,
  ResultadoPruebaConexionIa,
} from '../tipos/modelos'

const emitir = defineEmits<{
  (evento: 'notificarExito', mensaje: string): void
  (evento: 'notificarError', mensaje: string): void
}>()

const cargando = ref(true)
const guardando = ref(false)
const probando = ref(false)
const mostrarApiKey = ref(false)
const tieneApiKeyGuardada = ref(false)
const apiKeyEnmascarada = ref('')
const resultadoPrueba = ref<ResultadoPruebaConexionIa | null>(null)

const nombreFormadorFirma = ref('Formador de Capacitación')
const firmaFormadorBase64 = ref('')
const guardandoFirma = ref(false)

const formulario = reactive<{
  modo_ia: ModoMotorIa
  umbral_caracteres_ollama: number
  proveedor_externo: ProveedorIaExterno
  url_ia_externa: string
  modelo_ia_externa: string
  api_key_externa: string
}>({
  modo_ia: 'hibrido_ollama_respaldo',
  umbral_caracteres_ollama: 3500,
  proveedor_externo: 'gemini',
  url_ia_externa: 'https://generativelanguage.googleapis.com/v1beta',
  modelo_ia_externa: 'gemini-2.5-flash',
  api_key_externa: '',
})

async function cargarConfiguracion(): Promise<void> {
  cargando.value = true
  try {
    const [cfg, cfgEval] = await Promise.all([
      clienteApi.obtenerConfiguracionIa(),
      clienteApi.obtenerConfiguracionEvaluaciones().catch(() => null),
    ])
    formulario.modo_ia = cfg.modo_ia
    formulario.umbral_caracteres_ollama = cfg.umbral_caracteres_ollama
    formulario.proveedor_externo = cfg.proveedor_externo
    formulario.url_ia_externa = cfg.url_ia_externa
    formulario.modelo_ia_externa = cfg.modelo_ia_externa
    formulario.api_key_externa = ''
    tieneApiKeyGuardada.value = cfg.tiene_api_key_externa
    apiKeyEnmascarada.value = cfg.api_key_enmascarada
    if (cfgEval) {
      nombreFormadorFirma.value = cfgEval.nombre_formador_firma || 'Formador de Capacitación'
      firmaFormadorBase64.value = cfgEval.firma_formador_base64 || ''
    }
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'No se pudo cargar la configuración de IA.')
  } finally {
    cargando.value = false
  }
}

async function manejarArchivoFirma(ev: Event): Promise<void> {
  const input = ev.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return
  if (archivo.size > 2 * 1024 * 1024) {
    emitir('notificarError', 'La imagen de firma debe pesar menos de 2 MB.')
    return
  }
  firmaFormadorBase64.value = await new Promise<string>((res, rej) => {
    const reader = new FileReader()
    reader.onload = () => res(String(reader.result || ''))
    reader.onerror = () => rej(new Error('No se pudo leer la imagen de firma.'))
    reader.readAsDataURL(archivo)
  })
  input.value = ''
}

async function guardarFirmaFormador(): Promise<void> {
  guardandoFirma.value = true
  try {
    await clienteApi.actualizarConfiguracionEvaluaciones({
      nombre_formador_firma: nombreFormadorFirma.value.trim() || 'Formador de Capacitación',
      firma_formador_base64: firmaFormadorBase64.value,
    })
    emitir('notificarExito', 'Firma del Formador guardada. Aparecerá en las Constancias de Capacitación e Inducción.')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'No se pudo guardar la firma.')
  } finally {
    guardandoFirma.value = false
  }
}

function aplicarPreset(preset: 'gemini' | 'groq' | 'openrouter'): void {
  if (preset === 'gemini') {
    formulario.proveedor_externo = 'gemini'
    formulario.url_ia_externa = 'https://generativelanguage.googleapis.com/v1beta'
    formulario.modelo_ia_externa = 'gemini-2.5-flash'
  } else if (preset === 'groq') {
    formulario.proveedor_externo = 'openai_compatible'
    formulario.url_ia_externa = 'https://api.groq.com/openai/v1'
    formulario.modelo_ia_externa = 'llama-3.3-70b-versatile'
  } else {
    formulario.proveedor_externo = 'openai_compatible'
    formulario.url_ia_externa = 'https://openrouter.ai/api/v1'
    formulario.modelo_ia_externa = 'meta-llama/llama-3.3-70b-instruct:free'
  }
}

async function guardarConfiguracion(): Promise<void> {
  guardando.value = true
  try {
    const actualizada = await clienteApi.actualizarConfiguracionIa({
      modo_ia: formulario.modo_ia,
      umbral_caracteres_ollama: Number(formulario.umbral_caracteres_ollama || 3500),
      proveedor_externo: formulario.proveedor_externo,
      url_ia_externa: formulario.url_ia_externa,
      modelo_ia_externa: formulario.modelo_ia_externa,
      ...(formulario.api_key_externa.trim()
        ? { api_key_externa: formulario.api_key_externa.trim() }
        : {}),
    })
    tieneApiKeyGuardada.value = actualizada.tiene_api_key_externa
    apiKeyEnmascarada.value = actualizada.api_key_enmascarada
    formulario.api_key_externa = ''
    emitir('notificarExito', 'Configuración de IA externa guardada y aplicada inmediatamente.')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'Error al guardar la configuración de IA.')
  } finally {
    guardando.value = false
  }
}

async function eliminarApiKeyGuardada(): Promise<void> {
  guardando.value = true
  try {
    const actualizada = await clienteApi.actualizarConfiguracionIa({ limpiar_api_key: true })
    tieneApiKeyGuardada.value = actualizada.tiene_api_key_externa
    apiKeyEnmascarada.value = actualizada.api_key_enmascarada
    formulario.api_key_externa = ''
    emitir('notificarExito', 'API Key externa eliminada. El sistema operará solo con Ollama local.')
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'No se pudo eliminar la API Key.')
  } finally {
    guardando.value = false
  }
}

async function probarConexiones(): Promise<void> {
  probando.value = true
  resultadoPrueba.value = null
  try {
    resultadoPrueba.value = await clienteApi.probarConexionIa({
      proveedor_externo: formulario.proveedor_externo,
      url_ia_externa: formulario.url_ia_externa,
      modelo_ia_externa: formulario.modelo_ia_externa,
      ...(formulario.api_key_externa.trim()
        ? { api_key_externa: formulario.api_key_externa.trim() }
        : {}),
    })
  } catch (e) {
    emitir('notificarError', e instanceof Error ? e.message : 'Error al probar conexión con la IA externa.')
  } finally {
    probando.value = false
  }
}

onMounted(() => cargarConfiguracion())
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-8">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div class="flex items-center gap-3.5">
          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#26287A] text-white shadow-sm ring-4 ring-indigo-100">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </div>
          <div>
            <h2 class="text-lg font-black text-slate-900">Conectar IA Externa (Respaldo de Alta Capacidad)</h2>
            <p class="text-xs font-semibold text-slate-500">
              Ollama local siempre permanece activo automáticamente. Aquí conectas Gemini, Groq u otra API para documentos extensos o complejos.
            </p>
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            :disabled="probando || cargando"
            @click="probarConexiones"
            class="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-2.5 text-xs font-black text-[#26287A] transition hover:bg-indigo-100 disabled:opacity-50"
          >
            <span>{{ probando ? 'Probando...' : 'Probar Conexión' }}</span>
          </button>
          <button
            type="button"
            :disabled="guardando || cargando"
            @click="guardarConfiguracion"
            class="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <span>{{ guardando ? 'Guardando...' : 'Guardar Configuración' }}</span>
          </button>
        </div>
      </div>

      <!-- MODO DE OPERACIÓN -->
      <div class="mt-6">
        <p class="text-[11px] font-black uppercase tracking-wider text-slate-500">Cuándo usar la IA Externa</p>
        <div class="mt-3 grid gap-3 md:grid-cols-3">
          <button
            type="button"
            @click="formulario.modo_ia = 'hibrido_ollama_respaldo'"
            class="rounded-2xl border p-4 text-left transition"
            :class="
              formulario.modo_ia === 'hibrido_ollama_respaldo'
                ? 'border-[#26287A] bg-indigo-50/70 ring-2 ring-indigo-200'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
            "
          >
            <p class="text-xs font-black text-[#26287A]">Híbrido Inteligente (Recomendado)</p>
            <p class="mt-1 text-[11px] font-medium text-slate-600">
              Usa Ollama local primero. Si el documento supera el umbral o Ollama no da abasto, escala a la IA externa.
            </p>
          </button>

          <button
            type="button"
            @click="formulario.modo_ia = 'externa_prioritaria'"
            class="rounded-2xl border p-4 text-left transition"
            :class="
              formulario.modo_ia === 'externa_prioritaria'
                ? 'border-amber-600 bg-amber-50/70 ring-2 ring-amber-200'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
            "
          >
            <p class="text-xs font-black text-amber-900">IA Externa Prioritaria</p>
            <p class="mt-1 text-[11px] font-medium text-slate-600">
              Usa primero la IA externa para máxima velocidad y análisis profundo, dejando Ollama como respaldo.
            </p>
          </button>

          <button
            type="button"
            @click="formulario.modo_ia = 'solo_ollama'"
            class="rounded-2xl border p-4 text-left transition"
            :class="
              formulario.modo_ia === 'solo_ollama'
                ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
            "
          >
            <p class="text-xs font-black text-emerald-800">Solo Local (Pausar Externa)</p>
            <p class="mt-1 text-[11px] font-medium text-slate-600">
              Desactiva temporalmente la IA externa y trabaja únicamente con Ollama local.
            </p>
          </button>
        </div>
      </div>

      <!-- CONFIGURACIÓN IA EXTERNA -->
      <div class="mt-6 space-y-4 rounded-3xl border border-indigo-200/80 bg-indigo-50/30 p-6">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/60 pb-3">
          <h3 class="text-sm font-black text-slate-900">Conexión de IA Externa</h3>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              @click="aplicarPreset('gemini')"
              class="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-black text-[#26287A] hover:bg-indigo-50"
            >
              Usar Gemini (Gratis)
            </button>
            <button
              type="button"
              @click="aplicarPreset('groq')"
              class="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-black text-[#26287A] hover:bg-indigo-50"
            >
              Usar Groq (Llama 70B)
            </button>
            <button
              type="button"
              @click="aplicarPreset('openrouter')"
              class="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-black text-[#26287A] hover:bg-indigo-50"
            >
              OpenRouter
            </button>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block">
            <span class="text-xs font-bold text-slate-700">Tipo de Proveedor</span>
            <select
              v-model="formulario.proveedor_externo"
              class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:outline-none"
            >
              <option value="gemini">Google Gemini (API oficial)</option>
              <option value="openai_compatible">Compatible con OpenAI (Groq, OpenRouter, DeepSeek, OpenAI)</option>
            </select>
          </label>

          <label class="block">
            <span class="text-xs font-bold text-slate-700">Modelo de la IA Externa</span>
            <input
              v-model="formulario.modelo_ia_externa"
              type="text"
              placeholder="gemini-2.5-flash"
              class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:outline-none"
            />
          </label>

          <label class="block sm:col-span-2">
            <span class="text-xs font-bold text-slate-700">Link / URL de la IA Externa</span>
            <input
              v-model="formulario.url_ia_externa"
              type="text"
              placeholder="https://generativelanguage.googleapis.com/v1beta"
              class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:outline-none"
            />
          </label>

          <div class="sm:col-span-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700">API Key</span>
              <span
                v-if="tieneApiKeyGuardada"
                class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800"
              >
                Guardada: {{ apiKeyEnmascarada }}
              </span>
            </div>
            <div class="mt-1 flex gap-2">
              <input
                v-model="formulario.api_key_externa"
                :type="mostrarApiKey ? 'text' : 'password'"
                :placeholder="tieneApiKeyGuardada ? 'Dejar vacío para mantener la clave actual' : 'Pega aquí tu API Key (ej. AIza... o gsk_...)'"
                class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:outline-none"
              />
              <button
                type="button"
                @click="mostrarApiKey = !mostrarApiKey"
                class="rounded-xl border border-slate-300 bg-white px-3.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
              >
                {{ mostrarApiKey ? 'Ocultar' : 'Ver' }}
              </button>
              <button
                v-if="tieneApiKeyGuardada"
                type="button"
                @click="eliminarApiKeyGuardada"
                class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
              >
                Quitar
              </button>
            </div>
          </div>

          <label v-if="formulario.modo_ia === 'hibrido_ollama_respaldo'" class="block sm:col-span-2">
            <span class="text-xs font-bold text-slate-700">
              Escalar a IA Externa cuando el documento supere (caracteres)
            </span>
            <input
              v-model.number="formulario.umbral_caracteres_ollama"
              type="number"
              min="500"
              max="50000"
              step="500"
              class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#26287A] focus:outline-none"
            />
          </label>
        </div>
      </div>

      <!-- RESULTADO PRUEBA DE CONEXIÓN -->
      <div
        v-if="resultadoPrueba"
        class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5"
        :class="resultadoPrueba.externa.activo ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'"
      >
        <div>
          <p class="text-xs font-black text-slate-900">Estado de IA Externa</p>
          <p class="text-[11px] font-semibold" :class="resultadoPrueba.externa.activo ? 'text-emerald-800' : 'text-amber-800'">
            {{ resultadoPrueba.externa.mensaje }}
          </p>
        </div>
        <span class="rounded-full px-3 py-1 text-[10px] font-black" :class="resultadoPrueba.externa.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
          {{ resultadoPrueba.externa.configurada ? `${resultadoPrueba.externa.ms} ms` : 'Sin API Key' }}
        </span>
      </div>
    </section>

    <!-- FIRMA DEL FORMADOR PARA CONSTANCIA DE CAPACITACIÓN E INDUCCIÓN -->
    <section class="rounded-[2.25rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-8">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 class="text-base font-black text-slate-900">Firma del Formador (Constancia de Capacitación e Inducción)</h2>
          <p class="text-xs font-semibold text-slate-500">
            Sube la imagen de tu firma (PNG o JPG) para que aparezca automáticamente en la constancia de inducción de cada aprendiz.
          </p>
        </div>
        <button
          type="button"
          :disabled="guardandoFirma"
          @click="guardarFirmaFormador"
          class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-[#1e2270] disabled:opacity-50"
        >
          {{ guardandoFirma ? 'Guardando...' : 'Guardar Firma' }}
        </button>
      </div>

      <div class="mt-5 grid gap-5 sm:grid-cols-2">
        <div class="space-y-3">
          <label class="block">
            <span class="text-xs font-bold text-slate-700">Nombre del Formador en la Constancia</span>
            <input
              v-model="nombreFormadorFirma"
              type="text"
              placeholder="Ej. Juan Sebastián Candela"
              class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-900"
            />
          </label>

          <label class="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 px-4 py-3 text-xs font-bold text-[#26287A]">
            <span>{{ firmaFormadorBase64 ? 'Cambiar imagen de firma...' : 'Subir imagen de firma (PNG / JPG)...' }}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" @change="manejarArchivoFirma" class="hidden" />
            <span class="rounded-full bg-[#26287A] px-3 py-1 text-[10px] font-black text-white">Elegir</span>
          </label>

          <button
            v-if="firmaFormadorBase64"
            type="button"
            @click="firmaFormadorBase64 = ''"
            class="text-[11px] font-bold text-rose-600 hover:underline"
          >
            Quitar firma actual
          </button>
        </div>

        <div class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center">
          <img
            v-if="firmaFormadorBase64"
            :src="firmaFormadorBase64"
            alt="Vista previa firma"
            class="max-h-24 max-w-[220px] object-contain"
          />
          <div v-else class="h-12 w-40 border-b border-slate-300"></div>
          <p class="mt-2 text-xs font-black text-slate-900">{{ nombreFormadorFirma || 'Formador de Capacitación' }}</p>
          <p class="text-[10px] font-semibold text-slate-500">Formador de Capacitación e Inducción</p>
        </div>
      </div>
    </section>
  </div>
</template>
