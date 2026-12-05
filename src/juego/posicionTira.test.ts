import { describe, expect, it } from 'vitest'
import { posicionTira, type MarcaTira } from './posicionTira.ts'

/** Negra, negra, silencio de negra y negra: la 3.ª nota empieza en el pulso 3. */
const MARCAS: MarcaTira[] = [
  { inicio: 0, fin: 1, x: 100, izquierda: 90, ancho: 20 },
  { inicio: 1, fin: 2, x: 200, izquierda: 190, ancho: 20 },
  { inicio: 3, fin: 4, x: 400, izquierda: 390, ancho: 20 },
]

describe('posicionTira', () => {
  it('sin marcas no hay nota y se queda al principio', () => {
    expect(posicionTira([], 2)).toEqual({ indice: null, x: 0 })
  })

  it('antes del pulso 0 (preparación) o sin pulso no resalta nada y muestra el principio', () => {
    expect(posicionTira(MARCAS, -3)).toEqual({ indice: null, x: 100 })
    expect(posicionTira(MARCAS, null)).toEqual({ indice: null, x: 100 })
    expect(posicionTira(MARCAS, Number.NaN)).toEqual({ indice: null, x: 100 })
  })

  it('en el inicio de una nota la resalta, aunque el pulso llegue con un resto de coma flotante', () => {
    expect(posicionTira(MARCAS, 0)).toEqual({ indice: 0, x: 100 })
    expect(posicionTira(MARCAS, 1 - 1e-9)).toMatchObject({ indice: 1 })
  })

  it('entre dos notas resalta la actual y avanza la posición hacia la siguiente', () => {
    expect(posicionTira(MARCAS, 0.5)).toEqual({ indice: 0, x: 150 })
    expect(posicionTira(MARCAS, 1.75)).toEqual({ indice: 1, x: 275 })
  })

  it('en un silencio no resalta ninguna nota y sigue avanzando hacia la siguiente', () => {
    expect(posicionTira(MARCAS, 2)).toEqual({ indice: null, x: 300 })
    expect(posicionTira(MARCAS, 2.5)).toEqual({ indice: null, x: 350 })
    expect(posicionTira(MARCAS, 3)).toEqual({ indice: 2, x: 400 })
  })

  it('en la última nota la resalta y después de ella se queda en su sitio sin resaltar', () => {
    expect(posicionTira(MARCAS, 3.9)).toEqual({ indice: 2, x: 400 })
    expect(posicionTira(MARCAS, 4)).toEqual({ indice: null, x: 400 })
    expect(posicionTira(MARCAS, 99)).toEqual({ indice: null, x: 400 })
  })
})
