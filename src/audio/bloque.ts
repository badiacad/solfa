/**
 * Tamaño de los bloques de audio que la captura entrega y los detectores procesan (256 muestras, ~5 ms a 48 kHz).
 * Va aparte, sin dependencias, porque lo importa el AudioWorklet y su ámbito no tiene DOM ni puede cargar aubio.
 */
export const TAMANO_BLOQUE = 256
/** Por debajo de este volumen se considera silencio (R-NOTA-6, valor inicial): lo usan el tono y la escucha. */
export const VOLUMEN_MINIMO_DB = -45

/** Volumen de un bloque en dB (RMS); el silencio absoluto da −Infinity. */
export function decibeliosDe(bloque: Float32Array): number {
  let suma = 0
  for (const muestra of bloque) suma += muestra * muestra
  return 10 * Math.log10(suma / bloque.length)
}
