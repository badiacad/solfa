/// <reference path="./worklet.d.ts" />
import { TAMANO_BLOQUE } from '../bloque.ts'
import { crearAcumulador } from './acumulador.ts'
import { NOMBRE_PROCESADOR } from './nombre.ts'

/**
 * Procesador del AudioWorklet (hilo de audio): junta el primer canal del micrófono en bloques de `TAMANO_BLOQUE`
 * muestras y los manda a la app, transfiriendo su memoria para no copiarla.
 */
class ProcesadorCaptura extends AudioWorkletProcessor {
  private readonly acumulador = crearAcumulador(TAMANO_BLOQUE, (bloque) => this.port.postMessage(bloque, [bloque.buffer]))

  process(entradas: Float32Array[][]): boolean {
    const canal = entradas[0]?.[0]
    if (canal) this.acumulador.anadir(canal)
    return true
  }
}

registerProcessor(NOMBRE_PROCESADOR, ProcesadorCaptura)
