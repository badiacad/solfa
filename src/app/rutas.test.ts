import { describe, expect, it } from 'vitest'
import {
  hashDe,
  hashDeJuego,
  hashDeJuegoPrueba,
  hashDeLeccion,
  hashDeObra,
  hashDePrueba,
  pantallaDeHash,
  PANTALLA_INICIAL,
  PANTALLAS,
  rutaDeHash,
  seccionDe,
} from './rutas.ts'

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

  it.each(PANTALLAS.filter((pantalla) => pantalla !== 'leccion' && pantalla !== 'prueba' && pantalla !== 'juego' && pantalla !== 'obra'))('hashDe y pantallaDeHash son inversas para %s', (pantalla) => {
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

  it('un ejercicio puede abrirse en actuación; otro segmento se ignora', () => {
    expect(rutaDeHash(hashDeJuego('gtr.g1.e02', true))).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e02', actuacion: true })
    expect(rutaDeHash(hashDeJuego('gtr.g1.e02'))).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e02' })
    expect(rutaDeHash('#/juego/gtr.g1.e02/otro')).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e02' })
  })

  it('una obra se abre en la vista de juego, en práctica o en actuación, y no admite la prueba', () => {
    const id = 'obra.oda-a-la-alegria.gtr'
    expect(rutaDeHash(hashDeJuego(id))).toEqual({ pantalla: 'juego', ejercicio: id })
    expect(rutaDeHash(hashDeJuego(id, true))).toEqual({ pantalla: 'juego', ejercicio: id, actuacion: true })
    expect(rutaDeHash(`#/juego/${id}/prueba`)).toEqual({ pantalla: 'juego', ejercicio: id })
    expect(rutaDeHash('#/juego/gtr.g1.e02/prueba')).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e02', actuacion: true, modoPrueba: true })
  })

  it('una obra lleva su id', () => {
    expect(rutaDeHash(hashDeObra('obra.oda-a-la-alegria.gtr'))).toEqual({ pantalla: 'obra', obra: 'obra.oda-a-la-alegria.gtr' })
  })

  it.each(['#/obra', '#/obra/no-es-un-id', '#/obra/gtr.g1.l03', '#/obra/gtr.g1.e01'])('una obra sin id válido (%s) lleva a Repertorio', (hash) => {
    expect(rutaDeHash(hash)).toEqual({ pantalla: 'repertorio' })
  })

  it('una obra se marca en el menú como repertorio', () => {
    expect(seccionDe('obra')).toBe('repertorio')
  })

  it('la prueba de nivel lleva su id', () => {
    expect(rutaDeHash(hashDePrueba('gtr.g1.prueba'))).toEqual({ pantalla: 'prueba', prueba: 'gtr.g1.prueba' })
  })

  it.each(['#/prueba', '#/prueba/no-es-un-id', '#/prueba/gtr.g1.l03', '#/prueba/gtr.g1.e01'])(
    'una prueba sin id válido (%s) lleva al temario',
    (hash) => {
      expect(rutaDeHash(hash)).toEqual({ pantalla: 'temario' })
    },
  )

  it('un ejercicio de la prueba se abre en actuación y en modo prueba', () => {
    expect(rutaDeHash(hashDeJuegoPrueba('gtr.g1.e09'))).toEqual({ pantalla: 'juego', ejercicio: 'gtr.g1.e09', actuacion: true, modoPrueba: true })
    expect(rutaDeHash('#/juego/gtr.g1.l03/prueba')).toEqual({ pantalla: 'temario' })
  })

  it('una lección, la prueba y su juego se marcan en el menú como temario', () => {
    expect(seccionDe('leccion')).toBe('temario')
    expect(seccionDe('prueba')).toBe('temario')
    expect(seccionDe('inicio')).toBe('inicio')
  })

  it('la pantalla inicial es el inicio', () => {
    expect(PANTALLA_INICIAL).toBe('inicio')
  })
})
