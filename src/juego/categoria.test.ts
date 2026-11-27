import { describe, expect, it } from 'vitest'
import type { ResultadoNota } from '../evaluacion/nota.ts'
import { categoriaDe, ICONO_CATEGORIA, LEYENDA } from './categoria.ts'

describe('categoriaDe (ui.md §4.1)', () => {
  it.each<[ResultadoNota, string]>([
    [{ tono: 'correcta', ritmo: 'aTiempo' }, 'aTiempo'],
    [{ tono: 'correcta', ritmo: 'adelantada' }, 'adelantada'],
    [{ tono: 'correcta', ritmo: 'atrasada' }, 'atrasada'],
    [{ tono: 'equivocada', ritmo: 'aTiempo' }, 'fallo'],
    [{ tono: 'octava', ritmo: 'atrasada' }, 'fallo'],
    [{ tono: 'noTocada', ritmo: 'noTocada' }, 'noTocada'],
    [{ tono: 'correcta', ritmo: 'noTocada' }, 'noTocada'],
    [{ tono: 'noTocada', ritmo: 'aTiempo' }, 'noTocada'],
  ])('%j → %s', (resultado, categoria) => {
    expect(categoriaDe(resultado, true)).toBe(categoria)
  })

  it('sin calibración, una nota correcta es un acierto sin ritmo (R-CAL-4)', () => {
    expect(categoriaDe({ tono: 'correcta', ritmo: 'atrasada' }, false)).toBe('acierto')
    expect(categoriaDe({ tono: 'equivocada', ritmo: 'aTiempo' }, false)).toBe('fallo')
  })

  it('las categorías de la leyenda tienen iconos distintos entre sí', () => {
    const iconos = LEYENDA.map((categoria) => ICONO_CATEGORIA[categoria])

    expect(new Set(iconos).size).toBe(LEYENDA.length)
  })
})
