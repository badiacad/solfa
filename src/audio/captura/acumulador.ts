/**
 * Junta los trozos que da el AudioWorklet (128 muestras cada uno) en bloques del tamaño que piden los detectores
 * (S4, S5). Cada bloque entregado es una copia nueva, así que se puede transferir a otro hilo, y va con el instante
 * de su primera muestra en el reloj del AudioContext: así un ataque se compara con los clics del metrónomo.
 */
export interface Acumulador {
  /** Añade un trozo de audio cuya primera muestra suena en `inicioS`; entrega cada bloque que se complete. */
  anadir(trozo: Float32Array, inicioS: number): void
}

/** Tolerancia al comparar instantes: media muestra (el reloj del AudioContext tiene decimales). */
const MEDIA_MUESTRA = 0.5

export type Entregar = (bloque: Float32Array, inicioS: number) => void

export function crearAcumulador(tamano: number, frecuenciaMuestreo: number, entregar: Entregar): Acumulador {
  if (!Number.isInteger(tamano) || tamano <= 0) throw new RangeError(`Tamaño de bloque no válido: ${tamano}`)
  if (!Number.isFinite(frecuenciaMuestreo) || frecuenciaMuestreo <= 0) throw new RangeError(`Frecuencia no válida: ${frecuenciaMuestreo}`)
  let bloque = new Float32Array(tamano)
  let lleno = 0
  let inicioBloqueS = 0
  return {
    anadir(trozo, inicioS) {
      // Si se perdió audio entre trozos, el bloque a medias ya no es continuo: se descarta para no sellarlo mal.
      const esperadoS = inicioBloqueS + lleno / frecuenciaMuestreo
      if (lleno > 0 && Math.abs(inicioS - esperadoS) > MEDIA_MUESTRA / frecuenciaMuestreo) lleno = 0
      let desde = 0
      while (desde < trozo.length) {
        if (lleno === 0) inicioBloqueS = inicioS + desde / frecuenciaMuestreo
        const cuantas = Math.min(tamano - lleno, trozo.length - desde)
        bloque.set(trozo.subarray(desde, desde + cuantas), lleno)
        lleno += cuantas
        desde += cuantas
        if (lleno === tamano) {
          // Bloque nuevo antes de entregar: el entregado se transfiere a otro hilo y deja de ser usable aquí.
          const listo = bloque
          bloque = new Float32Array(tamano)
          lleno = 0
          entregar(listo, inicioBloqueS)
        }
      }
    },
  }
}
