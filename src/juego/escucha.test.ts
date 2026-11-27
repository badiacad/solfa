import { describe, expect, it } from 'vitest'
import { hzDeMidi } from '../audio/sintetico.ts'
import { crearEscucha, ESPERA_ALTURA_S, type NotaOida } from './escucha.ts'

/** Ventana de prueba de 100 ms: una lectura solo vale si su ventana empieza tras el ataque. */
const VENTANA_S = 0.1
const MI = 64
const FA = 65

function escuchar() {
  const oidas: NotaOida[] = []
  return { oidas, escucha: crearEscucha(VENTANA_S, (nota) => oidas.push(nota)) }
}

describe('crearEscucha', () => {
  it('un ataque y dos lecturas iguales dan una nota, con el instante del ataque', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.altura(hzDeMidi(MI), 1.12)
    escucha.altura(hzDeMidi(MI) * 1.01, 1.14)

    expect(oidas).toEqual([{ midi: MI, instanteS: 1 }])
  })

  it('un ataque nuevo antes de fijar la altura sustituye al anterior', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.ataque(1.05)
    escucha.altura(hzDeMidi(MI), 1.16)
    escucha.altura(hzDeMidi(MI), 1.18)

    expect(oidas).toEqual([{ midi: MI, instanteS: 1.05 }])
  })

  it('límite conocido: un ataque a menos de ~110 ms del anterior hace perder la nota anterior', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.ataque(1.1)
    ;[1.21, 1.23].forEach((finS) => escucha.altura(hzDeMidi(FA), finS))

    expect(oidas).toEqual([{ midi: FA, instanteS: 1.1 }])
  })

  it('sin ataque no hay nota, aunque la altura siga sonando', () => {
    const { oidas, escucha } = escuchar()

    escucha.altura(hzDeMidi(MI), 1)
    escucha.altura(hzDeMidi(MI), 1.02)

    expect(oidas).toEqual([])
  })

  it('una nota que sigue sonando no cuenta otra vez; dos notas iguales con su ataque, sí', () => {
    const { oidas, escucha } = escuchar()

    for (const ataque of [1, 2]) {
      escucha.ataque(ataque)
      ;[0.12, 0.14, 0.16, 0.18].forEach((desfase) => escucha.altura(hzDeMidi(MI), ataque + desfase))
    }

    expect(oidas.map((nota) => nota.instanteS)).toEqual([1, 2])
  })

  it('ignora las lecturas cuya ventana aún tiene sonido de antes del ataque', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.altura(hzDeMidi(MI), 1.05)
    escucha.altura(hzDeMidi(MI), 1.07)

    expect(oidas).toEqual([])
    escucha.altura(hzDeMidi(FA), 1.11)
    escucha.altura(hzDeMidi(FA), 1.13)
    expect(oidas).toEqual([{ midi: FA, instanteS: 1 }])
  })

  it('dos lecturas distintas no bastan: espera a que se repita una', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.altura(hzDeMidi(MI), 1.12)
    escucha.altura(hzDeMidi(FA), 1.14)
    expect(oidas).toEqual([])
    escucha.altura(hzDeMidi(FA), 1.16)

    expect(oidas).toEqual([{ midi: FA, instanteS: 1 }])
  })

  it('un silencio entre lecturas rompe la racha', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    escucha.altura(hzDeMidi(MI), 1.12)
    escucha.altura(null, 1.14)
    escucha.altura(hzDeMidi(MI), 1.16)
    expect(oidas).toEqual([])
  })

  it('un ataque sin altura clara a tiempo (un golpe) no da nota', () => {
    const { oidas, escucha } = escuchar()

    escucha.ataque(1)
    const tarde = 1 + VENTANA_S + ESPERA_ALTURA_S + 0.05
    escucha.altura(hzDeMidi(MI), tarde)
    escucha.altura(hzDeMidi(MI), tarde + 0.02)

    expect(oidas).toEqual([])
  })
})
