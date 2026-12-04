/**
 * Agrupa peticiones seguidas (V3.8): la primera sale al momento y las que llegan antes de cumplirse el intervalo
 * mínimo se unen en una sola que sale al cumplirse. Todos los que piden esa agrupada ven la misma promesa.
 */

export interface DependenciasAgrupador<T> {
  /** Intervalo mínimo entre dos salidas. */
  intervaloMs: number
  ahora: () => number
  /** Programa `alCumplir` dentro de `ms` y devuelve cómo cancelarlo. */
  temporizar: (alCumplir: () => void, ms: number) => () => void
  /** Lo que sale de verdad; el agrupador no controla su duración. */
  ejecutar: () => Promise<T>
}

export interface Agrupador<T> {
  /** Sale ya o queda agrupada. Se resuelve con `undefined` si se cancela antes de salir. */
  pedir: () => Promise<T | undefined>
  /** Descarta la petición agrupada que espera (si la hay): quienes la pidieron reciben `undefined`. */
  cancelar: () => void
}

interface Diferida<T> {
  promesa: Promise<T>
  resolver: (valor: T | PromiseLike<T>) => void
}

function crearDiferida<T>(): Diferida<T> {
  const diferida = {} as Diferida<T>
  diferida.promesa = new Promise<T>((resolver) => {
    diferida.resolver = resolver
  })
  return diferida
}

/** La petición agrupada que espera al intervalo: cómo cortar su temporizador y la promesa que ven todos. */
interface PeticionAgrupada<T> {
  cancelarTemporizador: () => void
  diferida: Diferida<T | undefined>
}

export function crearAgrupador<T>({ intervaloMs, ahora, temporizar, ejecutar }: DependenciasAgrupador<T>): Agrupador<T> {
  /** Cuándo salió la última (`null` si aún ninguna). */
  let ultimaSalida: number | null = null
  let agrupada: PeticionAgrupada<T> | null = null

  function salir(): Promise<T> {
    ultimaSalida = ahora()
    return ejecutar()
  }

  return {
    pedir() {
      if (agrupada) return agrupada.diferida.promesa
      // Acotada: si el reloj retrocede, la espera no pasa de un intervalo.
      const espera = ultimaSalida === null ? 0 : Math.min(Math.max(ultimaSalida + intervaloMs - ahora(), 0), intervaloMs)
      if (espera <= 0) return salir()
      const diferida = crearDiferida<T | undefined>()
      const cancelarTemporizador = temporizar(() => {
        agrupada = null
        diferida.resolver(salir())
      }, espera)
      agrupada = { cancelarTemporizador, diferida }
      return diferida.promesa
    },
    cancelar() {
      const peticion = agrupada
      if (!peticion) return
      agrupada = null
      peticion.cancelarTemporizador()
      peticion.diferida.resolver(undefined)
    },
  }
}
