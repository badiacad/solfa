import { describe, expect, it } from 'vitest'
import { hashDe, hashDeLeccion, pantallaDeHash, PANTALLA_INICIAL, PANTALLAS, rutaDeHash, seccionDe } from './rutas.ts'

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

  it.each(PANTALLAS.filter((pantalla) => pantalla !== 'leccion' && pantalla !== 'juego'))('hashDe y pantallaDeHash son inversas para %s', (pantalla) => {
    expect(pantallaDeHash(hashDe(pantalla))).toBe(pantalla)
  })

  it('una lección lleva su id', () => {
    expect(rutaDeHash(hashDeLeccion('gtr.g1.l03'))).toEqual({ pantalla: 'leccion', leccion: 'gtr.g1.l03' })
  })

  it.each(['#/leccion', '#/leccion/no-es-un-id', '#/leccion/gtr.g1.e01'])('una lección sin id válido (%s) lleva al temario', (hash) => {
    expect(rutaDeHash(hash)).toEqual({ pantalla: 'temario' })
  })

  it('un ejercicio lleva su id; uno no válido lleva al temario', () => {
    expect(rutaDeHash('#/juego/gtr.g1.e07')).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e07' })
    expect(rutaDeHash('#/juego/gtr.g1.l03')).toEqual({ pantalla: 'temario' })
  })

  it('una lección se marca en el menú como temario', () => {
    expect(seccionDe('leccion')).toBe('temario')
    expect(seccionDe('inicio')).toBe('inicio')
  })

  it('la pantalla inicial es el inicio', () => {
    expect(PANTALLA_INICIAL).toBe('inicio')
  })
})
