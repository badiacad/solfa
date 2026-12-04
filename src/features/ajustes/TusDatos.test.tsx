// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { TusDatos } from './TusDatos.tsx'

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

function montar(base: BaseSolfa, descargar: () => void) {
  render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <TusDatos ahora={() => new Date(2026, 11, 4)} descargar={descargar} />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-tus-datos-${contador}`)
  abiertas.push(base)
  return base
}

describe('TusDatos', () => {
  it('al pulsar exporta con el nombre del día y vuelve a activar el botón', async () => {
    const descargar = vi.fn()
    montar(baseDePrueba(), descargar)

    const boton = screen.getByRole('button', { name: 'Descargar' })
    fireEvent.click(boton)
    expect((boton as HTMLButtonElement).disabled).toBe(true)

    await waitFor(() => expect(descargar).toHaveBeenCalledWith('solfa-2026-12-04.json', expect.any(String)))
    await waitFor(() => expect((boton as HTMLButtonElement).disabled).toBe(false))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('si falla, avisa sin registrar datos y deja volver a intentarlo', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const descargar = vi.fn(() => {
      throw new Error('contenido-secreto')
    })
    montar(baseDePrueba(), descargar)

    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }))

    expect((await screen.findByRole('alert')).textContent).toBe('No se ha podido exportar. Inténtalo de nuevo.')
    expect((screen.getByRole('button', { name: 'Descargar' }) as HTMLButtonElement).disabled).toBe(false)
    expect(JSON.stringify(error.mock.calls)).not.toContain('contenido-secreto')
  })

  it('dos clics seguidos lanzan una sola exportación', async () => {
    const descargar = vi.fn()
    montar(baseDePrueba(), descargar)

    const boton = screen.getByRole('button', { name: 'Descargar' })
    fireEvent.click(boton)
    fireEvent.click(boton)

    await waitFor(() => expect((boton as HTMLButtonElement).disabled).toBe(false))
    expect(descargar).toHaveBeenCalledTimes(1)
  })
})
