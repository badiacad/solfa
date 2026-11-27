import { describe, expect, it } from 'vitest'
import { crearAcumulador } from './acumulador.ts'

const TROZO_WORKLET = 128

function recoger(tamano: number) {
  const bloques: Float32Array[] = []
  return { bloques, acumulador: crearAcumulador(tamano, (bloque) => bloques.push(bloque)) }
}

function rampa(desde: number, cuantas: number): Float32Array {
  return Float32Array.from({ length: cuantas }, (_, i) => desde + i)
}

describe('crearAcumulador', () => {
  it('con trozos de 128 entrega un bloque de 256 cada dos trozos, en orden', () => {
    const { bloques, acumulador } = recoger(256)

    acumulador.anadir(rampa(0, TROZO_WORKLET))
    expect(bloques).toHaveLength(0)
    acumulador.anadir(rampa(TROZO_WORKLET, TROZO_WORKLET))

    expect(bloques).toHaveLength(1)
    expect(Array.from(bloques[0]!)).toEqual(Array.from(rampa(0, 256)))
  })

  it('parte un trozo que completa un bloque y guarda el resto para el siguiente', () => {
    const { bloques, acumulador } = recoger(100)

    acumulador.anadir(rampa(0, 250))

    expect(bloques.map((bloque) => bloque[0])).toEqual([0, 100])
    acumulador.anadir(rampa(250, 50))
    expect(bloques.map((bloque) => bloque[0])).toEqual([0, 100, 200])
    expect(bloques[2]![99]).toBe(299)
  })

  it('cada bloque es una copia nueva: ni lo cambian los trozos siguientes ni comparte memoria con ellos', () => {
    const { bloques, acumulador } = recoger(4)
    const trozo = rampa(0, 4)

    acumulador.anadir(trozo)
    trozo.fill(9)
    acumulador.anadir(trozo)

    expect(Array.from(bloques[0]!)).toEqual([0, 1, 2, 3])
    expect(Array.from(bloques[1]!)).toEqual([9, 9, 9, 9])
    expect(bloques[0]!.buffer).not.toBe(bloques[1]!.buffer)
  })

  it('un trozo vacío no entrega nada', () => {
    const { bloques, acumulador } = recoger(4)

    acumulador.anadir(new Float32Array(0))

    expect(bloques).toHaveLength(0)
  })

  it.each([0, -1, 1.5, Number.NaN])('rechaza un tamaño de bloque de %s', (tamano) => {
    expect(() => crearAcumulador(tamano, () => {})).toThrow(RangeError)
  })
})
