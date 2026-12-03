<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SelectorDestinatariosNotificacion.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Selector reutilizable que aparece ANTES de publicar cualquier actividad, juego,
  material, video o aviso del muro para elegir exactamente qué roles recibirán
  la notificación (por ejemplo, solo Practicantes para no obligar a Colaboradores
  ya capacitados a confirmar juegos o actividades de inducción).
============================================================================= -->

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: string[]
    titulo?: string
    descripcion?: string
    compacto?: boolean
  }>(),
  {
    titulo: '¿A quiénes les llega la notificación?',
    descripcion:
      'Elige los roles que recibirán el aviso y deberán confirmarlo antes de publicar.',
    compacto: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', valor: string[]): void
}>()

const TODOS_ROLES_DESTINO = ['aprendiz', 'colaborador', 'coordinador', 'supervisor']

const opcionesRoles: Array<{ id: string; etiqueta: string; colorActivo: string }> = [
  { id: 'aprendiz', etiqueta: 'Practicantes', colorActivo: 'bg-indigo-600 text-white border-indigo-600' },
  { id: 'colaborador', etiqueta: 'Colaboradores', colorActivo: 'bg-teal-600 text-white border-teal-600' },
  { id: 'coordinador', etiqueta: 'Coordinadores', colorActivo: 'bg-amber-600 text-white border-amber-600' },
  { id: 'supervisor', etiqueta: 'Supervisores', colorActivo: 'bg-purple-600 text-white border-purple-600' },
]

const sinNotificacion = computed(() => props.modelValue.includes('ninguno'))

const todosSeleccionados = computed(
  () =>
    !sinNotificacion.value &&
    (props.modelValue.length === 0 ||
      TODOS_ROLES_DESTINO.every((r) => props.modelValue.includes(r))),
)

function estaSeleccionado(rolId: string): boolean {
  if (sinNotificacion.value) return false
  if (props.modelValue.length === 0) return true
  return props.modelValue.includes(rolId)
}

function seleccionarTodos(): void {
  emit('update:modelValue', [...TODOS_ROLES_DESTINO])
}

function seleccionarSoloPracticantes(): void {
  emit('update:modelValue', ['aprendiz'])
}

function seleccionarSinNotificacion(): void {
  emit('update:modelValue', ['ninguno'])
}

function alternarRol(rolId: string): void {
  let actual = sinNotificacion.value
    ? []
    : props.modelValue.length === 0
      ? [...TODOS_ROLES_DESTINO]
      : [...props.modelValue]

  if (actual.includes(rolId)) {
    actual = actual.filter((r) => r !== rolId)
    if (actual.length === 0) {
      emit('update:modelValue', ['ninguno'])
      return
    }
  } else {
    actual.push(rolId)
  }
  emit('update:modelValue', actual)
}
</script>

<template>
  <div
    class="rounded-2xl border border-indigo-200/80 bg-indigo-50/50"
    :class="compacto ? 'space-y-2 p-3' : 'space-y-2.5 p-4'"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p class="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#26287A]">
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span>{{ titulo }}</span>
        </p>
        <p v-if="!compacto" class="mt-0.5 text-[11px] font-medium text-slate-600">
          {{ descripcion }}
        </p>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          @click="seleccionarTodos"
          class="rounded-full border px-3 py-1 text-[11px] font-extrabold transition"
          :class="
            todosSeleccionados
              ? 'border-[#26287A] bg-[#26287A] text-white shadow-xs'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
          "
        >
          Todos
        </button>
        <button
          type="button"
          @click="seleccionarSoloPracticantes"
          class="rounded-full border px-3 py-1 text-[11px] font-extrabold transition"
          :class="
            !sinNotificacion && modelValue.length === 1 && modelValue[0] === 'aprendiz'
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-indigo-50'
          "
        >
          Solo Practicantes
        </button>
        <button
          type="button"
          @click="seleccionarSinNotificacion"
          class="rounded-full border px-3 py-1 text-[11px] font-extrabold transition"
          :class="
            sinNotificacion
              ? 'border-slate-700 bg-slate-700 text-white shadow-xs'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
          "
        >
          No notificar
        </button>
      </div>
    </div>

    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="op in opcionesRoles"
        :key="op.id"
        type="button"
        @click="alternarRol(op.id)"
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition"
        :class="
          estaSeleccionado(op.id)
            ? `${op.colorActivo} shadow-xs`
            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
        "
      >
        <span class="text-[10px]">{{ estaSeleccionado(op.id) ? '✓' : '+' }}</span>
        <span>{{ op.etiqueta }}</span>
      </button>
    </div>
  </div>
</template>
