import { describe, expect, it } from 'vitest'
import type { ResultadoNota } from './nota.ts'
import { estrellasDe, puntuar } from './puntuacion.ts'

const acierto: ResultadoNota = { tono: 'correcta', ritmo: 'aTiempo' }
const atrasada: ResultadoNota = { tono: 'correcta', ritmo: 'atrasada' }
const equivocadaATiempo: ResultadoNota = { tono: 'equivocada', ritmo: 'aTiempo' }
const noTocada: ResultadoNota = { tono: 'noTocada', ritmo: 'noTocada' }

function repetir(veces: number, nota: ResultadoNota): ResultadoNota[] {
  return Array.from({ length: veces }, () => nota)
}

describe('puntuar (R-PUNT-1 a R-PUNT-4)', () => {
  it('todo acertado y a tiempo es 100, ★★★', () => {
    expect(puntuar(repetir(10, acierto), true)).toEqual({ total: 100, notas: 100, ritmo: 100, ritmoPuntuado: true, estrellas: 3 })
  })

  it('reproduce la maqueta P8: notas 88 y ritmo 76 dan 83, ★★', () => {
    // 25 notas: 22 correctas (88 %); de ellas 16 a tiempo y 6 desviadas → ritmo (16 + 3) / 25 = 76 %.
    const resultados = [...repetir(16, acierto), ...repetir(6, atrasada), ...repetir(2, equivocadaATiempo), noTocada]

    expect(puntuar(resultados, true)).toMatchObject({ total: 83, notas: 88, ritmo: 76, estrellas: 2 })
  })

  it('una nota equivocada a tiempo no suma ritmo (R-PUNT-4)', () => {
    expect(puntuar([equivocadaATiempo], true)).toMatchObject({ notas: 0, ritmo: 0, total: 0 })
  })

  it.each(['adelantada', 'atrasada'] as const)('%s vale medio punto de ritmo', (ritmo) => {
    expect(puntuar([{ tono: 'correcta', ritmo }], true)).toMatchObject({ notas: 100, ritmo: 50, total: 80 })
  })

  it('un ritmo desconocido (dato corrupto) vale 0 y no da NaN', () => {
    const corrupta = { tono: 'correcta', ritmo: 'constructor' } as unknown as ResultadoNota

    expect(puntuar([corrupta], true)).toMatchObject({ notas: 100, ritmo: 0, total: 60 })
  })

  it('sin calibración válida el ritmo no cuenta y su peso pasa a las notas (R-CAL-4)', () => {
    expect(puntuar([atrasada, atrasada], false)).toEqual({ total: 100, notas: 100, ritmo: 50, ritmoPuntuado: false, estrellas: 3 })
  })

  it('sin notas da 0 sin dividir por cero', () => {
    expect(puntuar([], true)).toMatchObject({ total: 0, estrellas: 0 })
  })
})

describe('estrellasDe (R-EST-1)', () => {
  it.each([
    [0, 0],
    [59, 0],
    [60, 1],
    [79, 1],
    [80, 2],
    [94, 2],
    [95, 3],
    [100, 3],
  ])('%s puntos dan %s estrellas', (total, estrellas) => {
    expect(estrellasDe(total)).toBe(estrellas)
  })
})
