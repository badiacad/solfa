/**
 * Junta los trozos que da el AudioWorklet (128 muestras cada uno) en bloques del tamaño que piden los detectores
 * (S4, S5). Cada bloque entregado es una copia nueva, así que se puede transferir a otro hilo.
 */
export interface Acumulador {
  /** Añade un trozo de audio; entrega cada bloque que se complete. */
  anadir(trozo: Float32Array): void
}

export function crearAcumulador(tamano: number, entregar: (bloque: Float32Array) => void): Acumulador {
  if (!Number.isInteger(tamano) || tamano <= 0) throw new RangeError(`Tamaño de bloque no válido: ${tamano}`)
  let bloque = new Float32Array(tamano)
  let lleno = 0
  return {
    anadir(trozo) {
      let desde = 0
      while (desde < trozo.length) {
        const cuantas = Math.min(tamano - lleno, trozo.length - desde)
        bloque.set(trozo.subarray(desde, desde + cuantas), lleno)
        lleno += cuantas
        desde += cuantas
        if (lleno === tamano) {
          // Bloque nuevo antes de entregar: el entregado se transfiere a otro hilo y deja de ser usable aquí.
          const listo = bloque
          bloque = new Float32Array(tamano)
          lleno = 0
          entregar(listo)
        }
      }
    },
  }
}
