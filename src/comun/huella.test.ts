import { describe, expect, it } from 'vitest'
import { huellaSha256 } from './huella.ts'

describe('huellaSha256', () => {
  it('calcula el SHA-256 en hexadecimal', async () => {
    expect(await huellaSha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
