<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/vistas/VistaInicioSesion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Implementa el Login de **Contigo Call Center** sobre el diseño Wave Grid 3D
  en azul corporativo (`#282D8C`):
  - Arriba a la izquierda: Solo el dibujo circular del logo (`modo="solo-dibujo"`).
  - Centro: Letras iguales al logo (`contıgo CALL CENTER`) + `"El conocimiento es poder."`.
  - Botón Azul: **Iniciar Sesión** | Botón Blanco: **Registrarse** (para aprendices).

¿Con qué otros archivos se conecta?
  - Importa `LienzoCubosHero61` y `LogoContigo` desde: `frontend/src/componentes/`.
  - Importa `clienteApi` y `usarSesionUsuario`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ref } from 'vue'`) importa la reactividad de Vue 3.
import { ref } from 'vue'
import LienzoCubosHero61 from '../componentes/LienzoCubosHero61.vue'
import LogoContigo from '../componentes/LogoContigo.vue'
import { usarInstaladorAppPc } from '../estados/instalador_app_pc'
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí controlamos los modales de Iniciar Sesión y Registrarse (Aprendices).
const { guardarSesionUsuario } = usarSesionUsuario()
const { solicitarInstalacionAppPc } = usarInstaladorAppPc()
const mostrarModalLogin = ref(false)
const identificadorAcceso = ref('')
const claveAcceso = ref('')
const mostrarClaveLogin = ref(false)
const cargando = ref(false)
const mensajeError = ref('')

const mostrarModalRegistro = ref(false)
const cedulaNuevoAprendiz = ref('')
const nombreNuevoAprendiz = ref('')
const claveNuevoAprendiz = ref('')
const mostrarClaveRegistro = ref(false)
const cargandoRegistro = ref(false)
const mensajeErrorRegistro = ref('')

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí autenticamos usuarios existentes o registramos nuevos aprendices en Node.js.
function abrirLogin(): void {
  mensajeError.value = ''
  mostrarModalRegistro.value = false
  mostrarModalLogin.value = true
}

function abrirRegistro(): void {
  mensajeErrorRegistro.value = ''
  mostrarModalLogin.value = false
  mostrarModalRegistro.value = true
}

async function procesarInicioSesion(): Promise<void> {
  mensajeError.value = ''
  cargando.value = true
  try {
    const res = await clienteApi.iniciarSesion(identificadorAcceso.value.trim(), claveAcceso.value)
    guardarSesionUsuario(res.usuario, res.token || res.token_simulado)
  } catch (e) {
    mensajeError.value = e instanceof Error ? e.message : 'No fue posible iniciar sesión.'
  } finally {
    cargando.value = false
  }
}

async function procesarRegistroAprendiz(): Promise<void> {
  mensajeErrorRegistro.value = ''
  cargandoRegistro.value = true
  try {
    await clienteApi.crearUsuario({
      identificador_acceso: cedulaNuevoAprendiz.value.trim(),
      nombre_completo: nombreNuevoAprendiz.value.trim(),
      clave_acceso: claveNuevoAprendiz.value,
      rol: 'aprendiz',
      rol_creador: 'aprendiz',
    })
    const sesion = await clienteApi.iniciarSesion(cedulaNuevoAprendiz.value.trim(), claveNuevoAprendiz.value)
    guardarSesionUsuario(sesion.usuario, sesion.token || sesion.token_simulado)
  } catch (e) {
    mensajeErrorRegistro.value = e instanceof Error ? e.message : 'No fue posible completar el registro.'
  } finally {
    cargandoRegistro.value = false
  }
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el Login con Wave Grid azul, el logo exacto y los dos modales. -->
<template>
  <div class="hero-61">
    <section class="hero">
      <div class="hero-grid">
        <LienzoCubosHero61 base="#FFFFFF" crest="#282D8C" :grid="20" :gap="3" :amplitude="10" :wave-speed="5" :trail="6" :tilt="9" :yaw="-32" :shadows="true" :size-percent="200" />
      </div>

      <header class="nav">
        <a class="brand" href="#" aria-label="Contigo Call Center" @click.prevent="abrirLogin">
          <LogoContigo modo="solo-dibujo" :tamano-dibujo="56" />
        </a>
      </header>

      <div class="copy">
        <LogoContigo modo="hero-grande" />
        <p>El conocimiento es poder.</p>
        <div class="ctas">
          <a class="btn btn-primary" href="#" @click.prevent="abrirLogin">Iniciar Sesión</a>
          <a class="btn btn-secondary" href="#" @click.prevent="abrirRegistro">Registrarse</a>
        </div>
      </div>

      <!-- Botón inferior de descarga de la App Ultraligera para PC -->
      <footer class="barra-app-pc">
        <button
          type="button"
          class="btn-app-pc"
          @click="solicitarInstalacionAppPc"
        >
          <svg class="icono-pc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
            <path d="M12 7v6m0 0-2.5-2.5M12 13l2.5-2.5" />
          </svg>
          <span>Descargar App para PC</span>
          <span class="etiqueta-liviana">Ultraligera · Windows</span>
        </button>
        <span class="etiqueta-version">Versión 1.0</span>
      </footer>
    </section>
  </div>

  <!-- Modal Iniciar Sesión -->
  <div v-if="mostrarModalLogin" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" @click.self="mostrarModalLogin = false">
    <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
      <div class="flex items-center justify-between">
        <span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-[#282D8C]">Acceso a la Plataforma</span>
        <button type="button" @click="mostrarModalLogin = false" class="rounded-full p-1.5 text-slate-400 hover:bg-slate-100">✕</button>
      </div>
      <h2 class="mt-3 text-2xl font-extrabold text-slate-900">Iniciar Sesión</h2>
      <p class="mt-1 text-xs text-slate-500">Ingresa tu correo corporativo Ontime o tu usuario/cédula.</p>
      <form @submit.prevent="procesarInicioSesion" class="mt-5 space-y-3.5">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Correo o Usuario</label>
          <input v-model="identificadorAcceso" type="text" required placeholder="ejemplo@ontime.es o practicante" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Contraseña</label>
          <div class="relative">
            <input
              v-model="claveAcceso"
              :type="mostrarClaveLogin ? 'text' : 'password'"
              required
              class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-11 text-sm focus:border-[#282D8C] focus:outline-none"
            />
            <button
              type="button"
              @click="mostrarClaveLogin = !mostrarClaveLogin"
              :title="mostrarClaveLogin ? 'Ocultar contraseña' : 'Ver contraseña'"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#282D8C]"
            >
              <svg v-if="!mostrarClaveLogin" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
          </div>
        </div>
        <p v-if="mensajeError" class="rounded-xl bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">{{ mensajeError }}</p>
        <button type="submit" :disabled="cargando" class="w-full rounded-full bg-[#282D8C] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1e2270] disabled:opacity-50">
          {{ cargando ? 'Verificando...' : 'Entrar' }}
        </button>
      </form>
    </div>
  </div>

  <!-- Modal Registrarse (Para Aprendices) -->
  <div v-if="mostrarModalRegistro" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" @click.self="mostrarModalRegistro = false">
    <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
      <div class="flex items-center justify-between">
        <span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-[#282D8C]">Registro · En Formación</span>
        <button type="button" @click="mostrarModalRegistro = false" class="rounded-full p-1.5 text-slate-400 hover:bg-slate-100">✕</button>
      </div>
      <h2 class="mt-3 text-2xl font-extrabold text-slate-900">Registrarse</h2>
      <p class="mt-1 text-xs text-slate-500">Crea tu cuenta de ingreso en formación con tu número de cédula o usuario.</p>
      <form @submit.prevent="procesarRegistroAprendiz" class="mt-5 space-y-3.5">
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Número de Cédula / Usuario</label>
          <input v-model="cedulaNuevoAprendiz" type="text" required placeholder="Documento de identidad" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Nombre Completo</label>
          <input v-model="nombreNuevoAprendiz" type="text" required placeholder="Nombre y apellidos" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-slate-600">Contraseña</label>
          <div class="relative">
            <input
              v-model="claveNuevoAprendiz"
              :type="mostrarClaveRegistro ? 'text' : 'password'"
              required
              placeholder="Crea tu contraseña"
              class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-11 text-sm focus:border-[#282D8C] focus:outline-none"
            />
            <button
              type="button"
              @click="mostrarClaveRegistro = !mostrarClaveRegistro"
              :title="mostrarClaveRegistro ? 'Ocultar contraseña' : 'Ver contraseña'"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#282D8C]"
            >
              <svg v-if="!mostrarClaveRegistro" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
              <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
          </div>
        </div>
        <p v-if="mensajeErrorRegistro" class="rounded-xl bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">{{ mensajeErrorRegistro }}</p>
        <button type="submit" :disabled="cargandoRegistro" class="w-full rounded-full bg-[#282D8C] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1e2270] disabled:opacity-50">
          {{ cargandoRegistro ? 'Registrando...' : 'Crear Cuenta y Entrar' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@500;600;700&display=swap');
.hero-61 { font-family: Inter, system-ui, sans-serif; background: #fbfbfd; color: #0d0d0f; position: relative; isolation: isolate; }
.hero-61, .hero-61 * { box-sizing: border-box; margin: 0; }
.hero-61 .hero { position: relative; min-height: 100vh; overflow: hidden; padding: 0 10vw 34px; background: #fbfbfd; display: flex; flex-direction: column; justify-content: space-between; }
.hero-61 .hero-grid { position: absolute; inset: 0; -webkit-mask-image: linear-gradient(100deg, transparent 22%, #000 55%); mask-image: linear-gradient(100deg, transparent 22%, #000 55%); }
.hero-61 .nav, .hero-61 .copy, .hero-61 .barra-app-pc { position: relative; pointer-events: none; }
.hero-61 .nav a, .hero-61 .copy *, .hero-61 .barra-app-pc * { pointer-events: auto; }
.hero-61 .nav { display: flex; align-items: center; justify-content: space-between; padding-top: 44px; }
.hero-61 .brand { display: inline-flex; align-items: center; transition: transform 0.2s; }
.hero-61 .brand:hover { transform: scale(1.04); }
.hero-61 .copy { margin-top: 4vh; max-width: 54vw; }
.hero-61 .copy p { margin-top: 1.1em; max-width: 23em; font-size: clamp(16px, 1.4vw, 21px); color: #282d8c; font-weight: 500; text-shadow: 0 0 10px #fbfbfd; }
.hero-61 .ctas { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 2em; }
.hero-61 .btn { font-size: clamp(16px, 0.95vw, 20px); font-weight: 500; padding: 0.85em 1.65em; border-radius: 999px; text-decoration: none; transition: all 0.2s; }
.hero-61 .btn-primary { background: #282d8c; color: #fff; }
.hero-61 .btn-primary:hover { background: #1e2270; }
.hero-61 .btn-secondary { background: rgba(255, 255, 255, 0.92); color: #16161a; border: 1px solid #cbd5e1; }
.hero-61 .btn-secondary:hover { border-color: #282d8c; color: #282d8c; }
.hero-61 .barra-app-pc { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding-top: 24px; }
.hero-61 .etiqueta-version { font-size: 11px; font-weight: 600; color: #64748b; background: rgba(255, 255, 255, 0.85); padding: 4px 10px; border-radius: 999px; border: 1px solid #e2e8f0; }
.hero-61 .btn-app-pc { display: inline-flex; align-items: center; gap: 10px; padding: 11px 20px; border-radius: 999px; background: rgba(255, 255, 255, 0.95); border: 1.5px solid #c7d2fe; color: #282d8c; font-size: 14px; font-weight: 700; text-decoration: none; box-shadow: 0 8px 24px -8px rgba(40, 45, 140, 0.22); transition: all 0.2s; }
.hero-61 .btn-app-pc:hover { background: #282d8c; color: #ffffff; border-color: #282d8c; transform: translateY(-2px); }
.hero-61 .icono-pc { width: 18px; height: 18px; flex-shrink: 0; }
.hero-61 .etiqueta-liviana { font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px; background: #eef2ff; color: #3730a3; }
.hero-61 .btn-app-pc:hover .etiqueta-liviana { background: rgba(255, 255, 255, 0.2); color: #ffffff; }
@media (max-width: 768px) {
  .hero-61 .copy { max-width: 100%; }
}
</style>
