/**
 * Lo que este proyecto usa del ámbito de un AudioWorklet, que la librería `DOM` de TypeScript no declara.
 * https://webaudio.github.io/web-audio-api/#AudioWorkletGlobalScope
 */
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort
  abstract process(entradas: Float32Array[][], salidas: Float32Array[][], parametros: Record<string, Float32Array>): boolean
}

declare function registerProcessor(nombre: string, procesador: new () => AudioWorkletProcessor): void
