import { describe, expect, it } from 'vitest'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi } from './sintetico.ts'

const FS = FRECUENCIA_MUESTREO

function energia(senal: Float32Array, desdeS: number, hastaS: number): number {
  let suma = 0
  const desde = Math.round(desdeS * FS)
  const hasta = Math.round(hastaS * FS)
  for (let i = desde; i < hasta; i += 1) suma += (senal[i] ?? 0) ** 2
  return suma / (hasta - desde)
}

/** Magnitud de la señal en una frecuencia (una sola componente de Fourier). */
function magnitudEn(senal: Float32Array, hz: number, desdeS: number, hastaS: number): number {
  let real = 0
  let imaginaria = 0
  const desde = Math.round(desdeS * FS)
  const hasta = Math.round(hastaS * FS)
  for (let i = desde; i < hasta; i += 1) {
    const angulo = (2 * Math.PI * hz * i) / FS
    real += (senal[i] ?? 0) * Math.cos(angulo)
    imaginaria += (senal[i] ?? 0) * Math.sin(angulo)
  }
  return Math.hypot(real, imaginaria) / (hasta - desde)
}

describe('generarSenal', () => {
  it('tiene la duración pedida', () => {
    expect(generarSenal({ duracionS: 2 })).toHaveLength(2 * FS)
  })

  it('sin notas ni ruido es silencio', () => {
    expect(energia(generarSenal({ duracionS: 1 }), 0, 1)).toBe(0)
  })

  it('una nota suena desde su inicio y no antes', () => {
    const senal = generarSenal({ duracionS: 2, notas: [{ hz: 329.63, inicioS: 1, duracionS: 0.8 }] })

    expect(energia(senal, 0, 0.99)).toBe(0)
    expect(energia(senal, 1, 1.1)).toBeGreaterThan(0.01)
  })

  it('la fundamental domina frente a un semitono al lado', () => {
    const mi4 = hzDeMidi(64)
    const senal = generarSenal({ duracionS: 1, notas: [{ hz: mi4, inicioS: 0, duracionS: 1 }] })

    expect(magnitudEn(senal, mi4, 0, 0.5)).toBeGreaterThan(10 * magnitudEn(senal, hzDeMidi(65), 0, 0.5))
  })

  it('una palmada es corta', () => {
    const senal = generarSenal({ duracionS: 1, palmadas: [{ inicioS: 0.5 }] })

    expect(energia(senal, 0.5, 0.51)).toBeGreaterThan(0.01)
    expect(energia(senal, 0.52, 0.6)).toBe(0)
  })

  it('con la misma semilla da la misma señal, y con otra, otra distinta', () => {
    const opciones = { duracionS: 0.5, palmadas: [{ inicioS: 0.1 }], ruido: 0.01, semilla: 7 }

    expect(generarSenal(opciones)).toEqual(generarSenal(opciones))
    expect(generarSenal({ ...opciones, semilla: 8 })).not.toEqual(generarSenal(opciones))
  })

  it('tiene armónicos y se apaga con el tiempo', () => {
    const f0 = hzDeMidi(57)
    const senal = generarSenal({ duracionS: 1, notas: [{ hz: f0, inicioS: 0, duracionS: 1 }] })

    expect(magnitudEn(senal, 2 * f0, 0, 0.3)).toBeGreaterThan(0.01)
    expect(energia(senal, 0.6, 1)).toBeLessThan(energia(senal, 0, 0.4))
  })

  it('rechaza un inicio negativo', () => {
    expect(() => generarSenal({ duracionS: 1, notas: [{ hz: 440, inicioS: -0.1, duracionS: 0.5 }] })).toThrow(RangeError)
  })
})

describe('hzDeMidi', () => {
  it.each([
    [69, 440],
    [64, 329.63],
    [40, 82.41],
  ])('MIDI %s son %s Hz', (midi, hz) => {
    expect(hzDeMidi(midi)).toBeCloseTo(hz, 1)
  })
})
