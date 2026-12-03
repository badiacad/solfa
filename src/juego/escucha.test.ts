import { describe, expect, it } from 'vitest'
import { hzDeMidi } from '../audio/sintetico.ts'
import { crearEscucha, ESPERA_ALTURA_S, SUBIDA_REPETICION_DB, type Escucha, type NotaOida } from './escucha.ts'

/** Ventana de prueba de 100 ms: una lectura solo vale si su ventana empieza tras el ataque. */
const VENTANA_S = 0.1
const MI = 64
const FA = 65

const BLOQUE_S = 0.005
const FUERTE_DB = -15

/** Volumen constante en bloques de 5 ms desde `desdeS` hasta `hastaS`. */
function sonar(escucha: Escucha, db: number, desdeS: number, hastaS: number) {
  for (let finS = desdeS + BLOQUE_S; finS <= hastaS + 1e-9; finS += BLOQUE_S) escucha.nivel(db, finS)
}

/** Ataque en `instanteS` y dos lecturas estables de `midi` después de la ventana. */
function pulsar(escucha: Escucha, instanteS: number, midi: number) {
  escucha.ataque(instanteS)
  escucha.altura(hzDeMidi(midi), instanteS + VENTANA_S + 0.02)
  escucha.altura(hzDeMidi(midi), instanteS + VENTANA_S + 0.04)
}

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

  it('sin datos de volumen: una nota que sigue sonando no cuenta otra vez; dos notas iguales con su ataque, sí', () => {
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

  describe('nota repetida mientras la anterior sigue sonando (V1.31)', () => {
    it('un ataque falso de una cuerda que vibra fuerte (sin subida de volumen) no cuenta otra nota', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 0.9, 1)
      pulsar(escucha, 1, MI)
      sonar(escucha, FUERTE_DB, 1, 1.5)
      sonar(escucha, FUERTE_DB + 2, 1.5, 1.7)
      pulsar(escucha, 1.5, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1])
    })

    it('una pulsación nueva de la misma nota, con su subida de volumen, sí cuenta', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 0.9, 1.5)
      pulsar(escucha, 1, MI)
      sonar(escucha, FUERTE_DB + SUBIDA_REPETICION_DB, 1.5, 1.7)
      pulsar(escucha, 1.5, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1, 1.5])
    })

    it.each([
      ['0,1 s', 0.1],
      ['0,3 s', 0.3],
    ])('aubio avisa %s tarde: el volumen de antes y de después del ataque se toma del historial', (_texto, retrasoS) => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 0.9, 1)
      pulsar(escucha, 1, MI)
      // Altibajo en 1,5: sube 3 dB (menos de la subida pedida); aubio lo avisa cuando ya han llegado esos bloques.
      sonar(escucha, FUERTE_DB, 1, 1.5)
      sonar(escucha, FUERTE_DB + 3, 1.5, 1.5 + retrasoS)
      pulsar(escucha, 1.5, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1])
    })

    it('una subida justo por debajo del umbral no cuenta otra nota', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 0.9, 1.5)
      pulsar(escucha, 1, MI)
      sonar(escucha, FUERTE_DB + SUBIDA_REPETICION_DB - 0.1, 1.5, 1.7)
      pulsar(escucha, 1.5, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1])
    })

    it('si el reloj retrocede, se empieza de nuevo y una pulsación con subida cuenta', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 4.9, 5.2)
      pulsar(escucha, 5, MI)
      sonar(escucha, -30, 0.9, 1)
      sonar(escucha, FUERTE_DB, 1, 1.2)
      pulsar(escucha, 1, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([5, 1])
    })

    it('tras un silencio, la misma nota cuenta aunque suene igual de fuerte', () => {
      const { oidas, escucha } = escuchar()
      pulsar(escucha, 1, MI)
      sonar(escucha, FUERTE_DB, 1, 1.3)
      sonar(escucha, -Infinity, 1.3, 1.4)
      sonar(escucha, FUERTE_DB, 1.4, 1.7)
      pulsar(escucha, 1.5, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1, 1.5])
    })

    it('otra nota cuenta aunque el volumen no suba', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, FUERTE_DB, 0.9, 1.7)
      pulsar(escucha, 1, MI)
      pulsar(escucha, 1.5, FA)

      expect(oidas).toEqual([
        { midi: MI, instanteS: 1 },
        { midi: FA, instanteS: 1.5 },
      ])
    })

    it('un altibajo descartado no impide contar la siguiente pulsación de verdad', () => {
      const { oidas, escucha } = escuchar()
      sonar(escucha, -30, 0.9, 1.2)
      pulsar(escucha, 1, MI)
      sonar(escucha, -30, 1.2, 1.7)
      pulsar(escucha, 1.5, MI)
      sonar(escucha, -30, 1.7, 2)
      sonar(escucha, FUERTE_DB, 2, 2.2)
      pulsar(escucha, 2, MI)

      expect(oidas.map((nota) => nota.instanteS)).toEqual([1, 2])
    })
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
