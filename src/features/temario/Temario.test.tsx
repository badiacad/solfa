// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { Temario } from './Temario.tsx'

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  await Promise.all(
    abiertas.splice(0).map(async (base) => {
      base.close()
      await base.delete()
    }),
  )
})

const ENLACE_PRUEBA = /¿Ya sabes\?\s*Prueba de nivel/

/** Un grado de dos lecciones; `superadas` dice cuántas (de las dos) están superadas. */
async function baseConGrado(superadas: number): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-temario-${contador}`)
  abiertas.push(base)
  const ids = ['gtr.g1.l01', 'gtr.g1.l02']
  await base.lecciones.bulkPut(
    ids.map((id, i) => ({
      id,
      paquete: 'gtr.g1',
      instrumento: 'gtr' as const,
      grado: 1,
      orden: i + 1,
      claveTitulo: `l0${i + 1}.titulo`,
      objetivoEstrellas: 2,
      elementos: [`gtr.g1.e0${i + 1}`],
    })),
  )
  await base.progresoLecciones.bulkPut(
    ids.slice(0, superadas).map((leccion) => ({ leccion, instrumento: 'gtr' as const, superada: true })),
  )
  return base
}

function pintar(base: BaseSolfa) {
  return render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <Temario />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

describe('Temario y el enlace a la prueba de nivel', () => {
  it('aparece con el grado a medias', async () => {
    pintar(await baseConGrado(1))

    expect(await screen.findByRole('link', { name: ENLACE_PRUEBA })).toBeTruthy()
  })

  it('aparece sin ninguna lección superada', async () => {
    pintar(await baseConGrado(0))

    expect(await screen.findByRole('link', { name: ENLACE_PRUEBA })).toBeTruthy()
  })

  it('no aparece con el grado superado entero', async () => {
    pintar(await baseConGrado(2))

    await screen.findByText('2 de 2 lecciones superadas')
    expect(screen.queryByRole('link', { name: ENLACE_PRUEBA })).toBeNull()
  })
})
