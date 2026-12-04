<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/notificaciones/FormularioEmisorAvisoPc.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Formulario rápido para emitir notificaciones directas a escritorio y bandeja
  web (`Publicación`, `Nuevo Contenido / Actualizado`, `Incidencia`) con
  selección granular de roles destinatarios (`SelectorDestinatariosNotificacion`).

¿Con qué otros archivos se conecta?
  - Usa: `../SelectorDestinatariosNotificacion.vue`.
  - Consumido por: `../ModuloVisualizacionPublicaciones.vue`.
============================================================================= -->

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { AreaCapacitacion, CategoriaNotificacionPc } from '../../tipos/modelos'
import SelectorDestinatariosNotificacion from '../SelectorDestinatariosNotificacion.vue'

const props = defineProps<{
  areas?: AreaCapacitacion[]
  enviando: boolean
}>()

const emitir = defineEmits<{
  (
    evento: 'enviar',
    datos: {
      titulo: string
      texto: string
      categoria: CategoriaNotificacionPc
      audienciaTipo: 'todos' | 'area'
      audienciaArea: string
      audienciaRoles: string[]
    },
  ): void
}>()

const categoria = ref<CategoriaNotificacionPc>('publicacion')
const titulo = ref('')
const texto = ref('')
const audienciaTipo = ref<'todos' | 'area'>('todos')
const audienciaArea = ref('')
const audienciaRoles = ref<string[]>(['aprendiz', 'colaborador', 'coordinador', 'supervisor'])

onMounted(() => {
  if (props.areas && props.areas.length > 0) {
    audienciaArea.value = props.areas[0].nombre_area
  }
})

function enviarFormulario(): void {
  emitir('enviar', {
    titulo: titulo.value.trim(),
    texto: texto.value.trim(),
    categoria: categoria.value,
    audienciaTipo: audienciaTipo.value,
    audienciaArea: audienciaTipo.value === 'area' ? audienciaArea.value : '',
    audienciaRoles: [...audienciaRoles.value],
  })
  titulo.value = ''
  texto.value = ''
}
</script>

<template>
  <form @submit.prevent="enviarFormulario" class="space-y-4 rounded-[2rem] border border-indigo-200 bg-white p-6 shadow-md">
    <div class="border-b border-slate-100 pb-3">
      <h3 class="text-sm font-black text-slate-900">Enviar Notificación Directa a Escritorio (PC) y Barra Superior</h3>
      <p class="text-[11px] font-semibold text-slate-500">
        Aparecerá en la bandeja de alertas y en la esquina superior derecha de los equipos conectados hasta confirmar lectura.
      </p>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <div class="space-y-2">
        <label class="block text-xs font-bold text-slate-700">Tipo de Notificación</label>
        <div class="flex flex-wrap gap-2">
          <button type="button" @click="categoria = 'publicacion'" class="rounded-full px-4 py-1.5 text-xs font-black" :class="categoria === 'publicacion' ? 'bg-[#26287A] text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'">Publicación</button>
          <button type="button" @click="categoria = 'contenido_actualizado'" class="rounded-full px-4 py-1.5 text-xs font-black" :class="categoria === 'contenido_actualizado' ? 'bg-emerald-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'">Nuevo Contenido / Actualizado</button>
          <button type="button" @click="categoria = 'incidencia'" class="rounded-full px-4 py-1.5 text-xs font-black" :class="categoria === 'incidencia' ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'">Incidencia</button>
        </div>
      </div>

      <div class="space-y-2">
        <label class="block text-xs font-bold text-slate-700">Filtro Operativo</label>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" @click="audienciaTipo = 'todos'" class="rounded-full px-4 py-1.5 text-xs font-black" :class="audienciaTipo === 'todos' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'">Todos</button>
          <button v-if="areas && areas.length > 0" type="button" @click="audienciaTipo = 'area'" class="rounded-full px-4 py-1.5 text-xs font-black" :class="audienciaTipo === 'area' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'">Por Área</button>
          <select v-if="audienciaTipo === 'area' && areas && areas.length > 0" v-model="audienciaArea" class="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800">
            <option v-for="a in areas" :key="a.id" :value="a.nombre_area">{{ a.nombre_area }}</option>
          </select>
        </div>
      </div>
    </div>

    <input v-model="titulo" type="text" required minlength="3" placeholder="Título de la notificación (Ej: Cambio en protocolo SLA)..." class="w-full rounded-full border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-900" />
    <textarea v-model="texto" rows="2" placeholder="Detalle breve que leerán en la ventana de alerta..." class="w-full rounded-2xl border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-800"></textarea>

    <SelectorDestinatariosNotificacion
      v-model="audienciaRoles"
      titulo="Roles que recibirán esta notificación"
      descripcion="Elige a qué perfiles corporativos llegará el aviso antes de enviarlo."
    />

    <div class="flex justify-end">
      <button type="submit" :disabled="enviando" class="rounded-full bg-[#26287A] px-6 py-2.5 text-xs font-black text-white shadow-md hover:bg-[#1d2063] disabled:opacity-50">
        {{ enviando ? 'Enviando...' : 'Publicar y Notificar Ahora' }}
      </button>
    </div>
  </form>
</template>
