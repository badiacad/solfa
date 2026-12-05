// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { resumirPractica } from '../../evaluacion/practica.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { ResumenPractica } from './ResumenPractica.tsx'
import type { DatosObra } from './useEjercicio.ts'
import type { FinalPractica } from './usePractica.ts'

let idiomas: i18n

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(cleanup)

const OBRA: DatosObra = {
  tipo: 'obra',
  grado: 1,
  id: 'obra.oda-a-la-alegria.gtr',
  titulo: 'Oda a la alegría',
  estrellas: 0,
  lista: { id: 'obra.oda-a-la-alegria.gtr', tempo: [{ pulso: 0, ppm: 90 }], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: [] },
}

const FINAL: FinalPractica = {
  resumen: resumirPractica([], 8, 100),
  totalNotas: 8,
  repetido: null,
  duracionMs: 90_000,
  tempoPorcentaje: 100,
  guardado: true,
}

describe('ResumenPractica de una obra', () => {
  it('titula con la obra y su cierre vuelve a la ficha, no a una lección', () => {
    render(
      <I18nextProvider i18n={idiomas}>
        <ResumenPractica datos={OBRA} final={FINAL} alPracticar={vi.fn()} alPasarActuacion={vi.fn()} />
      </I18nextProvider>,
    )

    expect(screen.getByText('Oda a la alegría')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Volver a la obra' }).getAttribute('href')).toBe('#/obra/obra.oda-a-la-alegria.gtr')
    expect(screen.queryByRole('link', { name: /lección/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Pasar a actuación' })).toBeTruthy()
  })
})
