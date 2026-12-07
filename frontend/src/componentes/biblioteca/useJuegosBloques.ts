/* ============================================================================
 * MAPA DEL ARCHIVO: frontend/src/componentes/biblioteca/useJuegosBloques.ts
 * ----------------------------------------------------------------------------
 * Composable que gestiona el estado interactivo de los juegos por bloques
 * no clásicos (Ordenar Pasos, Emparejar Conceptos, Reto Rápido y Memoria
 * de Cartas) cuando el aprendiz o formador los juega en vivo.
 * ========================================================================= */

import { reactive } from 'vue'
import type {
  BloqueContenidoInteractivo,
  ModuloContenidoBloques,
} from '../../tipos/modelos'
import type {
  CartaMemoria,
  EstadoJuegoCartas,
  EstadoJuegoEmparejar,
  EstadoJuegoOrdenar,
  EstadoJuegoReto,
} from './tiposBiblioteca'

/** Inicializa y expone los estados y acciones de los juegos interactivos por bloques. */
export function useJuegosBloques() {
  const estadoJuegosOrdenar = reactive<Record<string, EstadoJuegoOrdenar>>({})
  const estadoJuegosEmparejar = reactive<Record<string, EstadoJuegoEmparejar>>({})
  const estadoJuegosReto = reactive<Record<string, EstadoJuegoReto>>({})
  const estadoJuegosCartas = reactive<Record<string, EstadoJuegoCartas>>({})

  /** Baraja y prepara el tablero inicial del juego de Memoria de Cartas. */
  function inicializarJuegoCartas(bloque: BloqueContenidoInteractivo): void {
    const pares = bloque.pares || []
    const cartas: CartaMemoria[] = []
    pares.forEach((p, idx) => {
      cartas.push({
        id: `${bloque.id}_c_${idx}`,
        parIndice: idx,
        tipo: 'concepto',
        texto: p.concepto,
        volteada: false,
        emparejada: false,
      })
      cartas.push({
        id: `${bloque.id}_d_${idx}`,
        parIndice: idx,
        tipo: 'definicion',
        texto: p.definicion,
        volteada: false,
        emparejada: false,
      })
    })
    for (let i = cartas.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      const temp = cartas[i]
      cartas[i] = cartas[j]
      cartas[j] = temp
    }
    estadoJuegosCartas[bloque.id] = {
      cartas,
      indicesVolteados: [],
      movimientos: 0,
      parejasEncontradas: 0,
      bloqueado: false,
      completado: false,
    }
  }

  /** Prepara el estado inicial de todos los bloques de juego de un módulo. */
  function inicializarJuegosModulo(modulo: ModuloContenidoBloques): void {
    for (const b of modulo.bloques) {
      if (b.tipo === 'juego_ordenar' && b.pasos_orden_correcto?.length) {
        const desordenados = [...b.pasos_orden_correcto]
        if (desordenados.length > 1) {
          desordenados.push(desordenados.shift()!)
        }
        estadoJuegosOrdenar[b.id] = {
          pasos: desordenados,
          verificado: false,
          esCorrecto: false,
        }
      } else if (b.tipo === 'juego_emparejar' && b.pares?.length) {
        const defs = b.pares.map((p, idx) => ({
          texto: p.definicion,
          indiceOriginal: idx,
        }))
        if (defs.length > 1) {
          defs.reverse()
        }
        estadoJuegosEmparejar[b.id] = {
          conceptoElegido: null,
          definicionesDesordenadas: defs,
          emparejados: [],
          errorTemporal: false,
        }
      } else if (b.tipo === 'juego_reto') {
        estadoJuegosReto[b.id] = {
          opcionElegida: null,
          respondido: false,
        }
      } else if (b.tipo === 'juego_cartas') {
        inicializarJuegoCartas(b)
      }
    }
  }

  /** Voltea una carta y evalúa coincidencia al completar una pareja. */
  function voltearCartaMemoria(bloqueId: string, indiceCarta: number): void {
    const est = estadoJuegosCartas[bloqueId]
    if (!est || est.bloqueado) return
    const carta = est.cartas[indiceCarta]
    if (!carta || carta.volteada || carta.emparejada) return

    carta.volteada = true
    est.indicesVolteados.push(indiceCarta)

    if (est.indicesVolteados.length === 2) {
      est.movimientos += 1
      est.bloqueado = true
      const [idx1, idx2] = est.indicesVolteados
      const c1 = est.cartas[idx1]
      const c2 = est.cartas[idx2]

      if (c1.parIndice === c2.parIndice) {
        c1.emparejada = true
        c2.emparejada = true
        est.parejasEncontradas += 1
        est.indicesVolteados = []
        est.bloqueado = false
        if (est.parejasEncontradas * 2 === est.cartas.length) {
          est.completado = true
        }
      } else {
        setTimeout(() => {
          c1.volteada = false
          c2.volteada = false
          est.indicesVolteados = []
          est.bloqueado = false
        }, 950)
      }
    }
  }

  /** Reordena un paso hacia arriba (-1) o abajo (+1) en el juego de Ordenar Pasos. */
  function moverPasoJuego(bloqueId: string, idx: number, dir: -1 | 1): void {
    const est = estadoJuegosOrdenar[bloqueId]
    if (!est) return
    const dest = idx + dir
    if (dest < 0 || dest >= est.pasos.length) return
    const temp = est.pasos[idx]
    est.pasos[idx] = est.pasos[dest]
    est.pasos[dest] = temp
    est.verificado = false
  }

  /** Comprueba si el orden actual coincide con la secuencia correcta del bloque. */
  function verificarOrdenJuego(bloque: BloqueContenidoInteractivo): void {
    const est = estadoJuegosOrdenar[bloque.id]
    if (!est || !bloque.pasos_orden_correcto) return
    est.verificado = true
    est.esCorrecto = est.pasos.every((p, i) => p === bloque.pasos_orden_correcto![i])
  }

  /** Selecciona un concepto en la columna izquierda del juego de Emparejar. */
  function seleccionarConceptoEmparejar(bloqueId: string, idxConcepto: number): void {
    const est = estadoJuegosEmparejar[bloqueId]
    if (!est || est.emparejados.includes(idxConcepto)) return
    est.conceptoElegido = idxConcepto
    est.errorTemporal = false
  }

  /** Evalúa la pareja al hacer clic en una definición de la columna derecha. */
  function seleccionarDefinicionEmparejar(bloqueId: string, indiceOriginalDef: number): void {
    const est = estadoJuegosEmparejar[bloqueId]
    if (!est || est.conceptoElegido === null) return
    if (est.conceptoElegido === indiceOriginalDef) {
      if (!est.emparejados.includes(indiceOriginalDef)) {
        est.emparejados.push(indiceOriginalDef)
      }
      est.conceptoElegido = null
      est.errorTemporal = false
    } else {
      est.errorTemporal = true
    }
  }

  /** Registra la opción elegida por el aprendiz en un bloque de Reto Rápido. */
  function responderRetoJuego(bloqueId: string, opcionIdx: number): void {
    const est = estadoJuegosReto[bloqueId]
    if (!est) return
    est.opcionElegida = opcionIdx
    est.respondido = true
  }

  return {
    estadoJuegosOrdenar,
    estadoJuegosEmparejar,
    estadoJuegosReto,
    estadoJuegosCartas,
    inicializarJuegosModulo,
    inicializarJuegoCartas,
    voltearCartaMemoria,
    moverPasoJuego,
    verificarOrdenJuego,
    seleccionarConceptoEmparejar,
    seleccionarDefinicionEmparejar,
    responderRetoJuego,
  }
}
