import { describe, expect, it } from 'vitest'
import { decibeliosDe } from './bloque.ts'

describe('decibeliosDe', () => {
  it('da el volumen RMS en dB: una señal constante de 0,1 son −20 dB', () => {
    expect(decibeliosDe(new Float32Array(256).fill(0.1))).toBeCloseTo(-20, 5)
  })

  it('el silencio absoluto da −Infinity', () => {
    expect(decibeliosDe(new Float32Array(256))).toBe(-Infinity)
  })
})
