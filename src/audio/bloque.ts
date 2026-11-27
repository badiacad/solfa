/**
 * Tamaño de los bloques de audio que la captura entrega y los detectores procesan (256 muestras, ~5 ms a 48 kHz).
 * Va aparte, sin dependencias, porque lo importa el AudioWorklet y su ámbito no tiene DOM ni puede cargar aubio.
 */
export const TAMANO_BLOQUE = 256
