// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { alCambiarTema } from './tema.ts'

const consulta = { addEventListener: vi.fn(), removeEventListener: vi.fn() }

beforeEach(() => {
  consulta.addEventListener.mockClear()
  consulta.removeEventListener.mockClear()
  vi.stubGlobal('matchMedia', () => consulta)
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.tema
})

describe('alCambiarTema', () => {
  it('avisa cuando cambia `data-tema` y deja de avisar al darse de baja', async () => {
    const avisar = vi.fn()
    const baja = alCambiarTema(avisar)

    document.documentElement.dataset.tema = 'oscuro'
    await vi.waitFor(() => expect(avisar).toHaveBeenCalledTimes(1))

    baja()
    document.documentElement.dataset.tema = 'claro'
    await new Promise((resolver) => setTimeout(resolver))
    expect(avisar).toHaveBeenCalledTimes(1)
  })

  it('avisa cuando cambia el esquema del dispositivo y quita ese oyente al darse de baja', () => {
    const avisar = vi.fn()
    const baja = alCambiarTema(avisar)

    expect(consulta.addEventListener).toHaveBeenCalledWith('change', avisar)
    baja()
    expect(consulta.removeEventListener).toHaveBeenCalledWith('change', avisar)
  })
})
