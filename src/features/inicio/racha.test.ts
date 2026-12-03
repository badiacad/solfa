import { describe, expect, it } from 'vitest'
import { minutosPorDia, racha } from './racha.ts'

const dias = (...filas: [string, number][]) => new Map(filas)

describe('minutosPorDia', () => {
  it('agrupa por día', () => {
    const mapa = minutosPorDia([
      { fecha: 'a', minutos: 1 },
      { fecha: 'a', minutos: 2 },
      { fecha: 'b', minutos: 3 },
    ])
    expect(mapa.get('a')).toBe(3)
    expect(mapa.get('b')).toBe(3)
  })
})

describe('minutosPorDia con datos corruptos', () => {
  it('una fila NaN cuenta como 0 y no anula la válida', () => {
    const mapa = minutosPorDia([
      { fecha: 'a', minutos: Number.NaN },
      { fecha: 'a', minutos: 7 },
    ])
    expect(mapa.get('a')).toBe(7)
  })
})

describe('racha (R-STAT-2, V2-D3)', () => {
  it('es 0 sin datos', () => {
    expect(racha(dias(), 15, '2026-12-03')).toBe(0)
  })

  it('cuenta los días seguidos que llegan al objetivo, hoy incluido', () => {
    expect(racha(dias(['2026-12-03', 15], ['2026-12-02', 20], ['2026-12-01', 15]), 15, '2026-12-03')).toBe(3)
  })

  it('un hueco la corta', () => {
    expect(racha(dias(['2026-12-03', 15], ['2026-12-02', 14.9], ['2026-12-01', 30]), 15, '2026-12-03')).toBe(1)
  })

  it('si hoy aún no llega, cuenta hasta ayer y no se rompe', () => {
    expect(racha(dias(['2026-12-03', 3], ['2026-12-02', 15], ['2026-12-01', 15]), 15, '2026-12-03')).toBe(2)
    expect(racha(dias(['2026-12-02', 15]), 15, '2026-12-03')).toBe(1)
  })

  it('si faltan hoy y ayer, es 0', () => {
    expect(racha(dias(['2026-12-01', 15]), 15, '2026-12-03')).toBe(0)
  })

  it('cruza el cambio de mes', () => {
    expect(racha(dias(['2026-03-01', 10], ['2026-02-28', 10], ['2026-02-27', 10]), 10, '2026-03-01')).toBe(3)
  })

  it('cruza el cambio de año y el 29 de febrero', () => {
    expect(racha(dias(['2027-01-01', 5], ['2026-12-31', 5], ['2026-12-30', 5]), 5, '2027-01-01')).toBe(3)
    expect(racha(dias(['2028-03-01', 5], ['2028-02-29', 5], ['2028-02-28', 5]), 5, '2028-03-01')).toBe(3)
  })

  it('con un objetivo no positivo es 0 (y no se cuelga)', () => {
    expect(racha(dias(['2026-12-03', 5]), 0, '2026-12-03')).toBe(0)
    expect(racha(dias(['2026-12-03', 5]), -1, '2026-12-03')).toBe(0)
    expect(racha(dias(['2026-12-03', 5]), Number.NaN, '2026-12-03')).toBe(0)
  })

  it('usa el objetivo actual para todos los días', () => {
    const porDia = dias(['2026-12-03', 10], ['2026-12-02', 10], ['2026-12-01', 30])
    expect(racha(porDia, 10, '2026-12-03')).toBe(3)
    expect(racha(porDia, 30, '2026-12-03')).toBe(0)
  })
})
