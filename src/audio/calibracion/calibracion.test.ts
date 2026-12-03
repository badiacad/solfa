import { describe, expect, it } from 'vitest'
import { detectarAtaques } from '../onset/ataques.ts'
import { FRECUENCIA_MUESTREO, generarSenal } from '../sintetico.ts'
import { calcularCalibracion, emparejar, instantesDeClics, PARES_MINIMOS } from './calibracion.ts'

const CLICS = instantesDeClics(1, 60)

describe('instantesDeClics', () => {
  it('pone 8 clics, uno por pulso, a 60 ppm', () => {
    expect(CLICS).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it.each([0, -60, Number.NaN])('rechaza un tempo de %s', (ppm) => {
    expect(() => instantesDeClics(0, ppm)).toThrow(RangeError)
  })
})

describe('emparejar', () => {
  it('cada clic con la primera palmada que llega después', () => {
    expect(emparejar([1, 2], [1.12, 2.15]).map(Math.round)).toEqual([120, 150])
  })

  it('ignora palmadas antes del clic o demasiado tarde', () => {
    expect(emparejar([1, 2], [0.9, 1.7, 2.1]).map(Math.round)).toEqual([100])
  })

  it('acepta hasta 500 ms de retardo y no más', () => {
    expect(emparejar([1, 2], [1.499, 2.501]).map(Math.round)).toEqual([499])
  })

  it('ordena los clics y descarta los ataques dobles e inválidos', () => {
    expect(emparejar([2, 1], [Number.NaN, 1.1, 1.12, 2.1]).map(Math.round)).toEqual([100, 100])
  })

  it('no usa la misma palmada para dos clics', () => {
    expect(emparejar([1, 1.05], [1.2])).toHaveLength(1)
  })
})

describe('calcularCalibracion (R-CAL-3)', () => {
  it('retardo constante de 150 ms: válida, con dispersión 0', () => {
    const resultado = calcularCalibracion(CLICS, CLICS.map((clic) => clic + 0.15))

    expect(resultado.valida).toBe(true)
    expect(resultado.retardoMs).toBeCloseTo(150)
    expect(resultado.dispersionMs).toBeCloseTo(0)
  })

  it('una palmada suelta no cambia la mediana', () => {
    const ataques = CLICS.map((clic, i) => clic + (i === 3 ? 0.4 : 0.15))

    expect(calcularCalibracion(CLICS, ataques)).toMatchObject({ valida: true })
    expect(calcularCalibracion(CLICS, ataques).retardoMs).toBeCloseTo(150)
  })

  it('palmadas muy irregulares: hay que repetir', () => {
    const ataques = CLICS.map((clic, i) => clic + [0.05, 0.2, 0.1, 0.3, 0.06, 0.25, 0.12, 0.35][i]!)

    expect(calcularCalibracion(CLICS, ataques)).toMatchObject({ valida: false, motivo: 'irregular' })
  })

  it('con menos palmadas que el mínimo: hay que repetir', () => {
    const ataques = CLICS.slice(0, PARES_MINIMOS - 1).map((clic) => clic + 0.15)

    expect(calcularCalibracion(CLICS, ataques)).toMatchObject({ valida: false, motivo: 'pocasPalmadas' })
  })

  it('sin clics ni palmadas: hay que repetir', () => {
    expect(calcularCalibracion([], [])).toMatchObject({ valida: false, motivo: 'pocasPalmadas', pares: 0 })
  })

  it('con justo el mínimo de palmadas vale', () => {
    const ataques = CLICS.slice(0, PARES_MINIMOS).map((clic) => clic + 0.15)

    expect(calcularCalibracion(CLICS, ataques)).toMatchObject({ valida: true, pares: PARES_MINIMOS })
  })

  it('con un número par de retardos, la mediana es la media de los dos centrales', () => {
    const ataques = CLICS.map((clic, i) => clic + (i < 4 ? 0.1 : 0.12))

    expect(calcularCalibracion(CLICS, ataques).retardoMs).toBeCloseTo(110)
  })

  it.each([
    [30, true],
    [31, false],
  ])('dispersión de %s ms: válida = %s', (dispersionMs, valida) => {
    const ataques = CLICS.map((clic, i) => clic + 0.15 + (i % 2 ? 1 : -1) * (dispersionMs / 1000))

    expect(calcularCalibracion(CLICS, ataques)).toMatchObject({ valida })
  })

  it('de punta a punta con aubio: palmadas generadas con 180 ms de retardo', async () => {
    const RETARDO_S = 0.18
    const senal = generarSenal({
      duracionS: 10,
      palmadas: CLICS.map((clic) => ({ inicioS: clic + RETARDO_S })),
      ruido: 0.002,
    })

    const resultado = calcularCalibracion(CLICS, await detectarAtaques(senal, FRECUENCIA_MUESTREO))

    expect(resultado.valida).toBe(true)
    expect(Math.abs(resultado.retardoMs - RETARDO_S * 1000)).toBeLessThan(15)
  })
})
