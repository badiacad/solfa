import { describe, expect, it, vi } from 'vitest'

class AlphaTabApiFalsa {}

vi.mock('@coderline/alphatab', () => ({ AlphaTabApi: AlphaTabApiFalsa }))
vi.mock('@coderline/alphatab/font/Bravura.woff2?url', () => ({ default: '/assets/Bravura-hash.woff2' }))

describe('cargarAlphaTab', () => {
  it('devuelve la clase de la API y la URL de la fuente de notación', async () => {
    const { cargarAlphaTab } = await import('./cargar.ts')

    await expect(cargarAlphaTab()).resolves.toEqual({ AlphaTabApi: AlphaTabApiFalsa, fuenteNotacion: '/assets/Bravura-hash.woff2' })
  })
})
