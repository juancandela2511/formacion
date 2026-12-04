<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/PanelAnaliticaSenior.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Orquestador del Centro de Analítica Avanzada (Senior Data Analyst Dashboard)
  sobre el Plan de Formación de 12 Días y la Matriz Eliminatoria.

¿Con qué otros archivos se conecta?
  - Delega vistas a `./analitica/` (`TarjetasResumenAnalitica.vue`,
    `CurvaYMatrizPrincipal.vue`, `GraficosDispersionYCohorte.vue`,
    `AnalisisAreasOperativas.vue`, `PanelFalenciasYTabla12Dias.vue`,
    `RankingTalentoIndividuos.vue`).
  - Consumido por: `../vistas/VistaFormador.vue` y `../vistas/VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES Y CONTRATOS]:
import { computed, ref } from 'vue'
import type { AnaliticaSeniorCompleta } from '../tipos/modelos'
import AnalisisAreasOperativas from './analitica/AnalisisAreasOperativas.vue'
import CurvaYMatrizPrincipal from './analitica/CurvaYMatrizPrincipal.vue'
import GraficosDispersionYCohorte from './analitica/GraficosDispersionYCohorte.vue'
import PanelFalenciasYTabla12Dias from './analitica/PanelFalenciasYTabla12Dias.vue'
import RankingTalentoIndividuos from './analitica/RankingTalentoIndividuos.vue'
import TarjetasResumenAnalitica, {
  type PestanaAnaliticaSenior,
} from './analitica/TarjetasResumenAnalitica.vue'

const propiedades = defineProps<{
  analitica: AnaliticaSeniorCompleta | null
  incluirDiarios?: boolean
  cargando?: boolean
}>()

const emitir = defineEmits<{
  (evento: 'cambiarModoDiarios', incluirDiarios: boolean): void
  (evento: 'actualizar'): void
}>()

// [BLOQUE 2 - ESTADO DE NAVEGACIÓN Y CONTEOS]:
const pestanaActiva = ref<PestanaAnaliticaSenior>('resumen_graficos')

const areasConMaterialCount = computed(
  () =>
    (propiedades.analitica?.analisis_detallado_por_area || []).filter(
      (a) => a.tiene_material_subido,
    ).length,
)

const falenciasMasivasCount = computed(
  () =>
    (propiedades.analitica?.falencias_sistemicas_formador || []).filter(
      (f) => f.porcentaje_personas_afectadas >= 50 || f.tasa_fallo_porcentaje >= 45,
    ).length,
)
</script>

<!-- [BLOQUE 3 - ORQUESTACIÓN DE PESTAÑAS ANALÍTICAS]: -->
<template>
  <section v-if="!analitica" class="rounded-[2.25rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
    <p class="text-sm font-black text-slate-800">
      {{ cargando ? 'Cargando métricas del Dashboard...' : 'No se pudieron cargar las métricas del Dashboard.' }}
    </p>
    <button
      type="button"
      @click="emitir('actualizar')"
      class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#26287A] px-5 py-2 text-xs font-black text-white shadow-sm hover:bg-[#1e2270]"
    >
      Reintentar carga
    </button>
  </section>

  <section v-else class="space-y-6">
    <TarjetasResumenAnalitica
      :analitica="analitica"
      :incluir-diarios="incluirDiarios"
      :pestana-activa="pestanaActiva"
      :areas-con-material-count="areasConMaterialCount"
      :falencias-masivas-count="falenciasMasivasCount"
      @cambiar-modo-diarios="emitir('cambiarModoDiarios', $event)"
      @actualizar="emitir('actualizar')"
      @cambiar-pestana="pestanaActiva = $event"
    />

    <div v-if="pestanaActiva === 'resumen_graficos'" class="space-y-6">
      <CurvaYMatrizPrincipal :analitica="analitica" />
      <GraficosDispersionYCohorte :analitica="analitica" />
    </div>

    <AnalisisAreasOperativas
      v-else-if="pestanaActiva === 'analisis_areas'"
      :analitica="analitica"
      :areas-con-material-count="areasConMaterialCount"
    />

    <PanelFalenciasYTabla12Dias
      v-else-if="pestanaActiva === 'falencias_formador' || pestanaActiva === 'curva_12_dias'"
      :analitica="analitica"
      :modo="pestanaActiva"
    />

    <RankingTalentoIndividuos
      v-else-if="pestanaActiva === 'conclusiones_individuales'"
      :analitica="analitica"
    />
  </section>
</template>
