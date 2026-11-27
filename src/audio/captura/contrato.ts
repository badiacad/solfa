/** Contrato entre el AudioWorklet y la app: el nombre del procesador y la forma de sus mensajes. */

/** Nombre con que se registra el procesador del AudioWorklet. */
export const NOMBRE_PROCESADOR = 'solfa-captura'

/** Mensaje del worklet a la app: un bloque de audio y el instante de su primera muestra en el reloj del AudioContext. */
export interface MensajeBloque {
  bloque: Float32Array
  inicioS: number
}
