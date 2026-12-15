<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/SeccionInformeEspana.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Permite al **Formador** (y al **Supervisor**) cerrar el ciclo de un grupo
  capacitado —liberando la memoria de preguntas y sesiones detalladas— y
  visualizar el **Informe Oficial para España** con el resumen del porcentaje
  que aprobó cada persona, a qué Coordinador de Ontime se entrega y la
  certificación de calidad solicitada.

¿Con qué otros archivos se conecta?
  - Importa `InformeCierreEspana` desde: `frontend/src/tipos/modelos.ts`.
  - Es utilizado por: `VistaFormador.vue` y `VistaSupervisor.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { ref } from 'vue'`) importa la reactividad de Vue 3.
import { onMounted, ref } from 'vue'
import { clienteApi } from '../servicios/cliente_api'
import type { InformeCierreEspana } from '../tipos/modelos'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí recibimos la lista de informes cerrados y controlamos el formulario de cierre.
defineProps<{
  informes: InformeCierreEspana[]
  permitirCerrar?: boolean
  cerrando?: boolean
}>()

const emitir = defineEmits<{
  (
    evento: 'cerrarCiclo',
    datos: { nombreGrupo: string; observacionCalidad: string },
  ): void
  (evento: 'informeEliminado', id: number): void
}>()

const eliminandoId = ref<number | null>(null)
const firmaFormadorBase64 = ref<string>('')
const nombreFormadorFirma = ref<string>('')
const observacionesWord = ref<Record<number, string>>({})

onMounted(async () => {
  try {
    const cfg = await clienteApi.obtenerConfiguracionEvaluaciones()
    firmaFormadorBase64.value = cfg.firma_formador_base64 || ''
    nombreFormadorFirma.value = cfg.nombre_formador_firma || ''
  } catch {
    // Silencioso
  }
})

function escaparHtmlWord(txt: unknown): string {
  return String(txt || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function clasificarDesempeno(puntaje: number): { texto: string; color: string } {
  if (puntaje >= 85) return { texto: 'Excelente', color: '#047857' }
  if (puntaje >= 70) return { texto: 'Bueno', color: '#26287A' }
  if (puntaje >= 55) return { texto: 'Regular', color: '#b45309' }
  return { texto: 'Bajo', color: '#be123c' }
}

function descargarInformeWord(inf: InformeCierreEspana): void {
  const fechaLegible = new Date(inf.fecha_cierre || Date.now()).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
  const obsFinal = String(
    observacionesWord.value[inf.id] !== undefined
      ? observacionesWord.value[inf.id]
      : inf.observacion_calidad_espana || '',
  ).trim()
  const formadorNombre = escaparHtmlWord(
    nombreFormadorFirma.value || inf.formador_responsable || 'Formador(a) de Capacitación',
  )
  const noAprobados = Math.max(0, Number(inf.total_evaluados || 0) - Number(inf.total_aprobados || 0))

  const filasHtml = (inf.resumen_personal || [])
    .map((p) => {
      const pts = Number(p.porcentaje_aprobacion || 0)
      const desemp = clasificarDesempeno(pts)
      return `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:8px;"><b>${escaparHtmlWord(p.nombre_completo)}</b><br/><span style="color:#64748b;font-size:10pt;">${escaparHtmlWord(p.cedula)}</span></td>
          <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;font-weight:bold;color:#26287A;">${pts} / 100</td>
          <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;font-weight:bold;color:${desemp.color};">${desemp.texto}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;font-weight:bold;color:${p.aprobado ? '#047857' : '#be123c'};">${p.aprobado ? 'APROBADO' : 'NO APROBÓ'}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;">${escaparHtmlWord(p.entregado_a_coordinador || '—')}</td>
        </tr>`
    })
    .join('')

  const bloqueObsHtml = obsFinal
    ? `<div style="margin-top:20px;padding:12px 16px;background:#f8fafc;border:1px solid #cbd5e1;">
         <p style="margin:0 0 6px 0;font-weight:bold;color:#26287A;font-size:11pt;">OBSERVACIONES DEL FORMADOR(A):</p>
         <p style="margin:0;font-size:10.5pt;color:#334155;white-space:pre-line;">${escaparHtmlWord(obsFinal)}</p>
       </div>`
    : ''

  const tieneFirmaImg = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(
    firmaFormadorBase64.value.trim(),
  )
  const bloqueFirmaImg = tieneFirmaImg
    ? `<img src="${firmaFormadorBase64.value.trim()}" width="180" style="max-height:70px;object-fit:contain;display:block;margin:0 auto 6px auto;" />`
    : `<p style="margin:36px 0 6px 0;">____________________________________</p>`

  const htmlWord = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Informe Prueba Final - ${escaparHtmlWord(inf.nombre_grupo)}</title>
</head>
<body style="font-family:Calibri,Arial,sans-serif;color:#0f172a;margin:24px;">
  <div style="border-bottom:3px solid #26287A;padding-bottom:10px;margin-bottom:18px;">
    <p style="margin:0;font-size:10pt;font-weight:bold;color:#047857;letter-spacing:1.5px;text-transform:uppercase;">
      Contigo Call Center · Capacitación e Inducción de Ingreso
    </p>
    <h1 style="margin:4px 0 4px 0;font-size:18pt;color:#26287A;">
      INFORME DE RESULTADOS — PRUEBA FINAL
    </h1>
    <p style="margin:0;font-size:10.5pt;color:#475569;">
      <b>Grupo:</b> ${escaparHtmlWord(inf.nombre_grupo)} &nbsp;|&nbsp;
      <b>Fecha:</b> ${escaparHtmlWord(fechaLegible)} &nbsp;|&nbsp;
      <b>Formador(a):</b> ${formadorNombre}
    </p>
  </div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:10.5pt;">
    <tr>
      <td style="border:1px solid #cbd5e1;background:#f8fafc;padding:10px;text-align:center;">
        <div style="font-size:9pt;color:#64748b;font-weight:bold;">EVALUADOS</div>
        <div style="font-size:16pt;font-weight:bold;color:#0f172a;">${inf.total_evaluados}</div>
      </td>
      <td style="border:1px solid #cbd5e1;background:#ecfdf5;padding:10px;text-align:center;">
        <div style="font-size:9pt;color:#047857;font-weight:bold;">APROBADOS</div>
        <div style="font-size:16pt;font-weight:bold;color:#047857;">${inf.total_aprobados}</div>
      </td>
      <td style="border:1px solid #cbd5e1;background:#fff1f2;padding:10px;text-align:center;">
        <div style="font-size:9pt;color:#be123c;font-weight:bold;">NO APROBARON</div>
        <div style="font-size:16pt;font-weight:bold;color:#be123c;">${noAprobados}</div>
      </td>
      <td style="border:1px solid #cbd5e1;background:#eef2ff;padding:10px;text-align:center;">
        <div style="font-size:9pt;color:#26287A;font-weight:bold;">PROMEDIO FINAL</div>
        <div style="font-size:16pt;font-weight:bold;color:#26287A;">${inf.promedio_general_porcentaje} / 100</div>
      </td>
    </tr>
  </table>

  <h2 style="font-size:12pt;color:#26287A;margin:12px 0 8px 0;">Detalle de Desempeño en Prueba Final por Colaborador</h2>
  <table style="width:100%;border-collapse:collapse;font-size:10.5pt;">
    <thead>
      <tr style="background:#26287A;color:#ffffff;">
        <th style="border:1px solid #26287A;padding:8px;text-align:left;">Colaborador / Cédula</th>
        <th style="border:1px solid #26287A;padding:8px;text-align:center;">Puntaje Final</th>
        <th style="border:1px solid #26287A;padding:8px;text-align:center;">Desempeño</th>
        <th style="border:1px solid #26287A;padding:8px;text-align:center;">Resultado</th>
        <th style="border:1px solid #26287A;padding:8px;text-align:left;">Coordinador Destino</th>
      </tr>
    </thead>
    <tbody>
      ${filasHtml || '<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:10px;text-align:center;color:#64748b;">Sin registros de evaluados.</td></tr>'}
    </tbody>
  </table>

  ${bloqueObsHtml}

  <table style="width:100%;margin-top:42px;border-collapse:collapse;font-size:10.5pt;">
    <tr>
      <td style="width:50%;text-align:center;vertical-align:bottom;padding:8px;">
        ${bloqueFirmaImg}
        <b>${formadorNombre}</b><br/>
        <span style="color:#64748b;font-size:9.5pt;">Firma Formador(a) de Capacitación e Inducción</span>
      </td>
      <td style="width:50%;text-align:center;vertical-align:bottom;padding:8px;">
        <p style="margin:36px 0 6px 0;">____________________________________</p>
        <b>Recibido / Coordinación</b><br/>
        <span style="color:#64748b;font-size:9.5pt;">Fecha: ${escaparHtmlWord(fechaLegible)}</span>
      </td>
    </tr>
  </table>
</body>
</html>`

  const blob = new Blob(['\ufeff', htmlWord], { type: 'application/msword;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  const nombreArchivo = `Informe_Prueba_Final_${String(inf.nombre_grupo || 'Grupo')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 45)}.doc`
  enlace.href = url
  enlace.download = nombreArchivo
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

async function confirmarEliminarInforme(inf: InformeCierreEspana): Promise<void> {
  const ok = window.confirm(`¿Eliminar permanentemente el informe «${inf.nombre_grupo}»?`)
  if (!ok) return
  eliminandoId.value = inf.id
  try {
    await clienteApi.eliminarInformeEspana(inf.id)
    emitir('informeEliminado', inf.id)
  } catch (e) {
    console.error('Error al eliminar informe:', e)
  } finally {
    eliminandoId.value = null
  }
}

const nombreGrupo = ref<string>('')
const observacionCalidad = ref<string>(
  'El personal capacitado cumple con los estándares de calidad y las características solicitadas por cada Coordinador de Ontime.',
)
const confirmandoCierre = ref<boolean>(false)

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Solicitamos confirmación explícita porque cerrar el ciclo archiva y limpia las sesiones activas.
function solicitarConfirmacionCierre(): void {
  if (!nombreGrupo.value.trim()) return
  confirmandoCierre.value = true
}

function enviarCierre(): void {
  emitir('cerrarCiclo', {
    nombreGrupo: nombreGrupo.value.trim(),
    observacionCalidad: observacionCalidad.value.trim(),
  })
  nombreGrupo.value = ''
  confirmandoCierre.value = false
}
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos el generador de cierre y las tarjetas circulares del Informe Oficial para España. -->
<template>
  <div class="grid gap-7" :class="permitirCerrar ? 'xl:grid-cols-12' : 'xl:grid-cols-1'">
    <!-- Formulario de Cierre de Ciclo (Ahorro de Memoria) -->
    <section v-if="permitirCerrar" class="rounded-[2.5rem] border border-indigo-200/90 bg-white p-6 shadow-lg sm:p-7 xl:col-span-4">
      <div class="flex items-center gap-3.5 border-b border-slate-100 pb-4">
        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md ring-4 ring-indigo-100">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">
            Emitir Informe 
          </h3>
        </div>
      </div>

      

      <form @submit.prevent="solicitarConfirmacionCierre" class="mt-5 space-y-4">
        <div>
          <label class="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">Nombre de  Grupo</label>
          <input v-model="nombreGrupo" type="text" required placeholder="Ej: Promoción Ontime Madrid Q4" class="w-full rounded-full border border-slate-300 px-4 py-3 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700">Certificación de Calidad </label>
          <textarea v-model="observacionCalidad" rows="3" required class="w-full rounded-3xl border border-slate-300 p-4 text-sm"></textarea>
        </div>

        <div v-if="confirmandoCierre" class="space-y-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <p class="font-bold">¿Confirmas el cierre de ciclo para «{{ nombreGrupo }}»?</p>
          <p class="text-[11px] text-amber-800">Esta acción genera el informe consolidado y reinicia el historial de quices para el siguiente grupo.</p>
          <div class="flex gap-2">
            <button type="button" :disabled="cerrando" @click="enviarCierre" class="flex-1 rounded-full bg-rose-600 py-2 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50">
              {{ cerrando ? 'Cerrando...' : 'Sí, cerrar ciclo' }}
            </button>
            <button type="button" @click="confirmandoCierre = false" class="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700">
              Cancelar
            </button>
          </div>
        </div>

        <button v-else type="submit" :disabled="cerrando" class="w-full rounded-full bg-gradient-to-r from-[#26287A] to-indigo-600 py-3.5 text-sm font-black text-white shadow-lg hover:from-[#1e2270] hover:to-indigo-700 disabled:opacity-50">
          {{ cerrando ? 'Cerrando ciclo...' : 'Cerrar Ciclo y Emitir Informe ' }}
        </button>
      </form>
    </section>

    <!-- Listado de Informes Oficiales para España -->
    <section class="space-y-5" :class="permitirCerrar ? 'xl:col-span-8' : ''">
      <div class="flex items-center gap-3.5 rounded-[2rem] border border-slate-200/90 bg-white px-6 py-4 shadow-sm">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-base font-black text-[#26287A] ring-4 ring-indigo-100">
          {{ informes.length }}
        </div>
        <div>
          <h3 class="text-lg font-black text-slate-900">
            Informes Oficiales Emitidos

          </h3>
          
        </div>
      </div>

      <div v-if="informes.length === 0" class="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed border-slate-200 bg-white p-12 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-[#26287A]">
          <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        </div>
        <p class="mt-3 text-sm font-black text-slate-800">Aún no se ha cerrado ningún ciclo de formación</p>
      </div>

      <article v-for="inf in informes" :key="inf.id" class="space-y-4 rounded-[2.5rem] border border-slate-200/90 bg-white p-6 shadow-md sm:p-7">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span class="rounded-full bg-indigo-100 px-3.5 py-1 text-[11px] font-black text-[#26287A]">
              INFORME OFICIAL ONTIME 
            </span>
            <h4 class="mt-2 text-lg font-black text-slate-900">{{ inf.nombre_grupo }}</h4>
            <p class="text-xs font-semibold text-slate-500">Formador responsable: {{ inf.formador_responsable }}</p>
          </div>
          <div class="flex flex-wrap gap-3 text-center text-xs">
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-slate-200 bg-slate-50">
              <p class="text-[10px] font-bold text-slate-500">Evaluados</p>
              <p class="text-base font-black text-slate-900">{{ inf.total_evaluados }}</p>
            </div>
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
              <p class="text-[10px] font-bold text-emerald-700">Aprobados</p>
              <p class="text-base font-black text-emerald-900">{{ inf.total_aprobados }}</p>
            </div>
            <div class="flex h-16 w-20 flex-col items-center justify-center rounded-full border border-indigo-200 bg-indigo-50">
              <p class="text-[10px] font-bold text-indigo-700">Promedio</p>
              <p class="text-base font-black text-[#26287A]">{{ inf.promedio_general_porcentaje }}%</p>
            </div>
            <button
              type="button"
              @click="descargarInformeWord(inf)"
              title="Descargar informe en Word (.doc) con firma y observaciones"
              class="self-center rounded-full bg-[#26287A] px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-[#1e2270]"
            >
              Descargar Word (.doc)
            </button>
            <button
              v-if="permitirCerrar"
              type="button"
              :disabled="eliminandoId === inf.id"
              @click="confirmarEliminarInforme(inf)"
              title="Eliminar informe"
              class="self-center rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-black text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
            >
              {{ eliminandoId === inf.id ? 'Eliminando...' : 'Eliminar' }}
            </button>
          </div>
        </div>

        <div class="space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs">
          <label class="block text-[11px] font-black uppercase tracking-wider text-slate-500">
            Observaciones para el Word (Opcional):
          </label>
          <textarea
            :value="observacionesWord[inf.id] !== undefined ? observacionesWord[inf.id] : inf.observacion_calidad_espana"
            @input="observacionesWord[inf.id] = ($event.target as HTMLTextAreaElement).value"
            rows="2"
            placeholder="Escribe observaciones adicionales si deseas incluirlas en el Word..."
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#26287A] focus:outline-none"
          ></textarea>
        </div>

        <!-- Tabla de resumen de porcentaje por persona (sin áreas sugeridas) -->
        <div v-if="inf.resumen_personal?.length" class="overflow-x-auto rounded-[1.75rem] border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-[#26287A] text-white">
              <tr>
                <th class="px-4 py-3 font-extrabold">Personal</th>
                <th class="px-4 py-3 font-extrabold">Puntaje Prueba Final</th>
                <th class="px-4 py-3 font-extrabold">Coordinador Destino</th>
                <th class="px-4 py-3 font-extrabold">Estado de Aprobación</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              <tr v-for="p in inf.resumen_personal" :key="p.aprendiz_id">
                <td class="px-4 py-2.5 font-extrabold text-slate-900">{{ p.nombre_completo }} ({{ p.cedula }})</td>
                <td class="px-4 py-2.5 font-black text-[#26287A]">{{ p.porcentaje_aprobacion }} / 100</td>
                <td class="px-4 py-2.5">{{ p.entregado_a_coordinador }}</td>
                <td class="px-4 py-2.5">
                  <span class="rounded-full px-3 py-1 text-[10px] font-black" :class="p.aprobado ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'">
                    {{ p.cumple_calidad_exigida }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </section>
  </div>
</template>
