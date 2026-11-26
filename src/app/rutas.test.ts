import { describe, expect, it } from 'vitest'
import { hashDe, pantallaDeHash, PANTALLA_INICIAL, PANTALLAS } from './rutas.ts'

describe('rutas', () => {
  it.each([
    ['', 'inicio'],
    ['#/', 'inicio'],
    ['#/temario', 'temario'],
    ['#/ajustes', 'ajustes'],
    ['#/temario/gtr.g1.l03', 'temario'],
    ['#/no-existe', 'inicio'],
    ['#temario', 'temario'],
    ['#//ajustes', 'inicio'],
  ])('el hash %j abre %s', (hash, pantalla) => {
    expect(pantallaDeHash(hash)).toBe(pantalla)
  })

  it.each(PANTALLAS)('hashDe y pantallaDeHash son inversas para %s', (pantalla) => {
    expect(pantallaDeHash(hashDe(pantalla))).toBe(pantalla)
  })

  it('la pantalla inicial es el inicio', () => {
    expect(PANTALLA_INICIAL).toBe('inicio')
  })
})
