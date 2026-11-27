import { TAMANO_BLOQUE } from '../bloque.ts'
import { crearAcumulador } from './acumulador.ts'
import { NOMBRE_PROCESADOR, type MensajeBloque } from './contrato.ts'

/*
 * Lo que este fichero usa del ámbito del AudioWorklet, que la librería `DOM` de TypeScript no declara. Se declara
 * aquí, dentro del módulo, para que estos nombres no existan en el resto de la app (en el hilo principal no hay).
 * https://webaudio.github.io/web-audio-api/#AudioWorkletGlobalScope
 */
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort
  abstract process(entradas: Float32Array[][], salidas: Float32Array[][], parametros: Record<string, Float32Array>): boolean
}
declare function registerProcessor(nombre: string, procesador: new () => AudioWorkletProcessor): void
/** Instante (s) de la primera muestra del trozo que se está procesando, en el reloj del AudioContext. */
declare const currentTime: number
declare const sampleRate: number

/**
 * Procesador del AudioWorklet (hilo de audio): junta el primer canal del micrófono en bloques de `TAMANO_BLOQUE`
 * muestras y los manda a la app con el instante de su primera muestra, transfiriendo su memoria para no copiarla.
 */
class ProcesadorCaptura extends AudioWorkletProcessor {
  private readonly acumulador = crearAcumulador(TAMANO_BLOQUE, sampleRate, (bloque, inicioS) => {
    const mensaje: MensajeBloque = { bloque, inicioS }
    this.port.postMessage(mensaje, [bloque.buffer])
  })

  process(entradas: Float32Array[][]): boolean {
    const canal = entradas[0]?.[0]
    if (canal) this.acumulador.anadir(canal, currentTime)
    return true
  }
}

registerProcessor(NOMBRE_PROCESADOR, ProcesadorCaptura)
