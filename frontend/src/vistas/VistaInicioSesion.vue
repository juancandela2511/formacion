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
import { usarSesionUsuario } from '../estados/sesion_usuario'
import { clienteApi } from '../servicios/cliente_api'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí controlamos los modales de Iniciar Sesión y Registrarse (Aprendices).
const { guardarSesionUsuario } = usarSesionUsuario()
const mostrarModalLogin = ref(false)
const identificadorAcceso = ref('')
const claveAcceso = ref('')
const cargando = ref(false)
const mensajeError = ref('')

const mostrarModalRegistro = ref(false)
const cedulaNuevoAprendiz = ref('')
const nombreNuevoAprendiz = ref('')
const claveNuevoAprendiz = ref('')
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
    guardarSesionUsuario(res.usuario)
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
    guardarSesionUsuario(sesion.usuario)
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
          <input v-model="claveAcceso" type="password" required class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none" />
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
        <span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-[#282D8C]">Registro de Aprendices</span>
        <button type="button" @click="mostrarModalRegistro = false" class="rounded-full p-1.5 text-slate-400 hover:bg-slate-100">✕</button>
      </div>
      <h2 class="mt-3 text-2xl font-extrabold text-slate-900">Registrarse</h2>
      <p class="mt-1 text-xs text-slate-500">Crea tu cuenta de aprendiz con tu número de cédula o usuario.</p>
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
          <input v-model="claveNuevoAprendiz" type="password" required placeholder="Crea tu contraseña" class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#282D8C] focus:outline-none" />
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
.hero-61 .hero { position: relative; min-height: 100vh; overflow: hidden; padding: 0 10vw; background: #fbfbfd; }
.hero-61 .hero-grid { position: absolute; inset: 0; -webkit-mask-image: linear-gradient(100deg, transparent 22%, #000 55%); mask-image: linear-gradient(100deg, transparent 22%, #000 55%); }
.hero-61 .nav, .hero-61 .copy { position: relative; pointer-events: none; }
.hero-61 .nav a, .hero-61 .copy * { pointer-events: auto; }
.hero-61 .nav { display: flex; align-items: center; justify-content: space-between; padding-top: 44px; }
.hero-61 .brand { display: inline-flex; align-items: center; transition: transform 0.2s; }
.hero-61 .brand:hover { transform: scale(1.04); }
.hero-61 .copy { margin-top: 18vh; max-width: 50vw; }
.hero-61 .copy p { margin-top: 1.1em; max-width: 23em; font-size: clamp(16px, 1.4vw, 21px); color: #282d8c; font-weight: 500; text-shadow: 0 0 10px #fbfbfd; }
.hero-61 .ctas { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 2em; }
.hero-61 .btn { font-size: clamp(16px, 0.95vw, 20px); font-weight: 500; padding: 0.85em 1.65em; border-radius: 999px; text-decoration: none; transition: all 0.2s; }
.hero-61 .btn-primary { background: #282d8c; color: #fff; }
.hero-61 .btn-primary:hover { background: #1e2270; }
.hero-61 .btn-secondary { background: rgba(255, 255, 255, 0.92); color: #16161a; border: 1px solid #cbd5e1; }
.hero-61 .btn-secondary:hover { border-color: #282d8c; color: #282d8c; }
</style>
