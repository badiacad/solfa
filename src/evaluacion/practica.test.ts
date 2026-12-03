import { describe, expect, it } from 'vitest'
import { compasesMasFallados, errorMasRepetido, resumirPractica, sentidoTempo, tempoSugerido, type FalloPractica } from './practica.ts'

const MI = 64
const FA = 65
const SOL = 67

function fallo(i: number, compas: number, tipo: FalloPractica['tipo'] = 'equivocada', midiOido = FA, midiEsperado = SOL): FalloPractica {
  return { i, compas, tipo, midiEsperado, midiOido }
}

describe('compasesMasFallados (R-PRAC-4)', () => {
  it('devuelve los 3 compases con más fallos, de más a menos', () => {
    const fallos = [fallo(0, 5), fallo(1, 5), fallo(2, 5), fallo(3, 9), fallo(4, 9), fallo(5, 12), fallo(6, 2)]

    expect(compasesMasFallados(fallos)).toEqual([
      { compas: 5, fallos: 3 },
      { compas: 9, fallos: 2 },
      { compas: 2, fallos: 1 },
    ])
  })

  it('a igualdad de fallos, va primero el compás anterior', () => {
    expect(compasesMasFallados([fallo(0, 7), fallo(1, 3)])).toEqual([
      { compas: 3, fallos: 1 },
      { compas: 7, fallos: 1 },
    ])
  })

  it('sin fallos no destaca ningún compás', () => {
    expect(compasesMasFallados([])).toEqual([])
  })
})

describe('tempoSugerido (R-PRAC-4)', () => {
  it.each([
    [80, 0.24, 72, 'más del 20 % de fallos: baja un 10 %'],
    [80, 0.2, 80, 'justo el 20 %: se queda'],
    [80, 0.05, 80, 'justo el 5 %: se queda'],
    [80, 0.04, 84, 'menos del 5 %: sube un 5 %'],
    [100, 0, 100, 'nunca pasa del 100 %'],
    [98, 0, 100, 'subir desde 98 se queda en 100'],
    [100, 0.5, 90, 'desde 100 con muchos fallos baja a 90'],
    [1, 0.5, 1, 'nunca baja del 1 %'],
  ])('a %s %% con %s fallado queda en %s %% (%s)', (actual, fraccion, esperado) => {
    expect(tempoSugerido(actual, fraccion)).toBe(esperado)
  })
})

describe('tempoSugerido con valores no válidos', () => {
  it.each([0, 101, Number.NaN, Number.POSITIVE_INFINITY])('rechaza un tempo actual de %s %%', (tempo) => {
    expect(() => tempoSugerido(tempo, 0)).toThrow(RangeError)
  })
})

describe('compasesMasFallados con cuántos', () => {
  it('con 0 no devuelve ninguno', () => {
    expect(compasesMasFallados([fallo(0, 1)], 0)).toEqual([])
  })

  it('rechaza un número negativo', () => {
    expect(() => compasesMasFallados([], -1)).toThrow(RangeError)
  })
})

describe('resumirPractica', () => {
  it('6 de 25 notas falladas a 80 % sugiere 72 % (la maqueta P8 redondea a "baja al 70 %")', () => {
    const fallos = [fallo(10, 5), fallo(11, 5), fallo(12, 5), fallo(20, 9), fallo(21, 9), fallo(24, 12)]

    const resumen = resumirPractica(fallos, 25, 80)

    expect(resumen.fraccionFallada).toBeCloseTo(0.24)
    expect(resumen.tempoSugeridoPorcentaje).toBe(72)
    expect(resumen.compasesMasFallados.map((c) => c.compas)).toEqual([5, 9, 12])
  })

  it('una nota fallada varias veces cuenta una vez en la fracción', () => {
    const resumen = resumirPractica([fallo(3, 1), fallo(3, 1), fallo(3, 1)], 10, 100)

    expect(resumen.fraccionFallada).toBeCloseTo(0.1)
    expect(resumen.compasesMasFallados).toEqual([{ compas: 1, fallos: 3 }])
  })

  it('con cero notas no divide por cero y no cambia el tempo', () => {
    expect(resumirPractica([], 0, 90)).toMatchObject({ fraccionFallada: 0, tempoSugeridoPorcentaje: 90 })
  })

  it('ignora fallos de notas que no existen', () => {
    expect(resumirPractica([fallo(50, 1)], 10, 100).fraccionFallada).toBe(0)
  })

  it.each([-1, 1.5, Number.NaN])('rechaza un total de notas no válido (%s)', (total) => {
    expect(() => resumirPractica([], total, 100)).toThrow(RangeError)
  })
})

describe('errorMasRepetido (P8)', () => {
  it('devuelve la pareja esperada → oída más repetida', () => {
    const fallos = [fallo(0, 1, 'equivocada', FA), fallo(1, 1, 'equivocada', MI), fallo(2, 2, 'equivocada', MI), fallo(3, 2, 'equivocada', FA), fallo(4, 3, 'equivocada', MI)]

    expect(errorMasRepetido(fallos)).toEqual({ midiEsperado: SOL, midiOido: MI, veces: 3 })
  })

  it('a igualdad gana la que pasó antes', () => {
    expect(errorMasRepetido([fallo(0, 1, 'equivocada', FA), fallo(1, 1, 'equivocada', MI), fallo(2, 1, 'equivocada', MI), fallo(3, 1, 'equivocada', FA)])).toMatchObject({ midiOido: FA, veces: 2 })
  })

  it('sin fallos o sin ninguno repetido no hay error repetido', () => {
    expect(errorMasRepetido([])).toBeNull()
    expect(errorMasRepetido([fallo(0, 1, 'equivocada', FA), fallo(1, 1, 'equivocada', MI)])).toBeNull()
  })
})

describe('resumirPractica · notas falladas', () => {
  it('cuenta notas distintas dentro de la lista', () => {
    expect(resumirPractica([fallo(0, 1), fallo(0, 1), fallo(2, 1), fallo(9, 3)], 4, 100).notasFalladas).toBe(2)
  })

  it('el error repetido conserva el traste de la nota esperada', () => {
    const conTraste = { ...fallo(0, 1), trasteEsperado: 3 }
    expect(errorMasRepetido([conTraste, conTraste])?.trasteEsperado).toBe(3)
  })
})

describe('sentidoTempo (R-PRAC-4)', () => {
  it.each([
    [100, 90, 'baja'],
    [90, 95, 'sube'],
    [100, 100, 'mantiene'],
  ] as const)('de %i %% a %i %% → %s', (actual, sugerido, sentido) => {
    expect(sentidoTempo(actual, sugerido)).toBe(sentido)
  })
})
