import { describe, expect, it } from 'vitest'
import { EJERCICIOS, LECCIONES, PAQUETE } from '../../content/gtr/g1/paquete.ts'
import { generarListaNotas, pulsosPorCompas } from './generar.ts'
import { paqueteDe, revisarIds } from './ids.ts'
import { revisarListaNotas } from './listaNotas.ts'

const MIDI_MI4 = 64
const MIDI_FA4 = 65
const MIDI_SOL4 = 67

describe('catálogo de guitarra · grado 1', () => {
  const ids = [...LECCIONES.map((leccion) => leccion.id), ...EJERCICIOS.map((ejercicio) => ejercicio.id)]

  it('tiene identificadores válidos y sin repetir (M1)', () => {
    expect(revisarIds(ids)).toEqual([])
  })

  it('todo pertenece al paquete gtr.g1', () => {
    expect(ids.every((id) => paqueteDe(id) === PAQUETE)).toBe(true)
  })

  it('las lecciones van en orden 1 a 9 con objetivo ★★ (R-PROG-2)', () => {
    expect(LECCIONES.map((leccion) => leccion.orden)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(LECCIONES.every((leccion) => leccion.objetivoEstrellas === 2)).toBe(true)
  })

  it('cada ejercicio está en una sola lección y cada lección usa ejercicios que existen', () => {
    const usados = LECCIONES.flatMap((leccion) => leccion.elementos)

    expect([...usados].sort()).toEqual(EJERCICIOS.map((ejercicio) => ejercicio.id).sort())
  })

  it.each(EJERCICIOS.map((ejercicio) => [ejercicio.id, ejercicio] as const))(
    '%s genera una lista de notas válida, en compases completos y sin notas que crucen la barra',
    (_id, ejercicio) => {
      const lista = generarListaNotas(ejercicio, 'gtr')
      const pulsos = pulsosPorCompas(ejercicio.compas)
      const total = lista.notas.reduce((suma, nota) => suma + nota.duracion, 0)
      const cruzan = lista.notas.filter((nota) => Math.floor((nota.inicio + nota.duracion - 1) / pulsos) + 1 !== nota.compas)

      expect(revisarListaNotas(lista, 'gtr')).toEqual([])
      expect(total % pulsos).toBe(0)
      expect(cruzan).toEqual([])
    },
  )

  it('la lección 3 solo usa Mi, Fa y Sol en la 1.ª cuerda', () => {
    const leccion3 = LECCIONES.find((leccion) => leccion.id === 'gtr.g1.l03')
    const notas = EJERCICIOS.filter((ejercicio) => leccion3?.elementos.includes(ejercicio.id)).flatMap(
      (ejercicio) => generarListaNotas(ejercicio, 'gtr').notas,
    )

    expect(new Set(notas.map((nota) => nota.midi))).toEqual(new Set([MIDI_MI4, MIDI_FA4, MIDI_SOL4]))
    expect(notas.every((nota) => nota.cuerda === 1)).toBe(true)
  })
})

/** Lo que fija cada ejercicio de las lecciones 4 a 9: tempo y alturas MIDI en orden. */
const MELODIA_E14 = [64, 65, 67, 65, 59, 60, 62, 60, 64, 59]
const ESPERADO: Record<string, { ppm: number; midi: readonly number[] }> = {
  // Lección 4 · Si, Do y Re
  'gtr.g1.e10': { ppm: 60, midi: [59, 60, 62, 60, 59, 60, 62, 60] },
  'gtr.g1.e11': { ppm: 66, midi: [59, 60, 62, 60, 59, 60, 62, 59, 60, 62, 60, 59, 60, 62] },
  'gtr.g1.e12': { ppm: 72, midi: [59, 60, 62, 60, 59, 60, 62, 60, 59, 60, 62, 60, 59, 60, 62, 60] },
  // Lección 5 · La redonda
  'gtr.g1.e13': { ppm: 60, midi: [64, 59, 64, 59, 64, 59, 64, 59] },
  'gtr.g1.e14': { ppm: 66, midi: MELODIA_E14 },
  'gtr.g1.e15': { ppm: 72, midi: MELODIA_E14 },
  // Lección 6 · Sol y La
  'gtr.g1.e16': { ppm: 60, midi: [55, 57, 55, 57, 55, 57, 55, 57] },
  'gtr.g1.e17': { ppm: 66, midi: [55, 57, 59, 57, 55, 59, 55, 57, 59, 57, 55, 59] },
  'gtr.g1.e18': { ppm: 72, midi: [55, 59, 64, 59, 55, 59, 64, 55, 59, 64, 59, 55, 59, 64] },
  // Lección 7 · tres cuerdas agudas
  'gtr.g1.e19': { ppm: 60, midi: [55, 57, 59, 60, 62, 64, 65, 67] },
  'gtr.g1.e20': { ppm: 60, midi: [67, 65, 64, 62, 60, 59, 57, 55] },
  'gtr.g1.e21': { ppm: 72, midi: [55, 57, 59, 60, 62, 64, 65, 67, 65, 64, 62, 60, 59, 55] },
  // Lección 8 · 3/4
  'gtr.g1.e22': { ppm: 60, midi: [64, 64, 64, 64] },
  'gtr.g1.e23': { ppm: 66, midi: [64, 59, 55, 59, 64, 59, 55, 59] },
  'gtr.g1.e24': { ppm: 72, midi: [55, 57, 59, 60, 62, 64, 62, 60, 59, 55] },
  // Lección 9 · 4.ª cuerda
  'gtr.g1.e25': { ppm: 60, midi: [50, 52, 53, 52, 50, 52, 53, 52] },
  'gtr.g1.e26': { ppm: 66, midi: [50, 52, 53, 52, 50, 52, 53, 50, 52, 53, 52, 50, 52, 53] },
  'gtr.g1.e27': { ppm: 72, midi: [50, 52, 53, 55, 57, 55, 53, 52, 50, 52, 53, 55, 55, 50] },
}

function ejerciciosDe(idLeccion: string) {
  const leccion = LECCIONES.find((candidata) => candidata.id === idLeccion)
  return EJERCICIOS.filter((ejercicio) => leccion?.elementos.includes(ejercicio.id))
}

describe('lecciones 4 a 9 · notas y tempo', () => {
  it.each([4, 5, 6, 7, 8, 9])('la lección %i fija las alturas y el tempo de sus tres ejercicios, en orden', (orden) => {
    const ejercicios = ejerciciosDe(`gtr.g1.l0${orden}`)

    expect(ejercicios.map((ejercicio) => ejercicio.ppm)).toEqual(ejercicios.map((ejercicio) => ESPERADO[ejercicio.id]?.ppm))
    expect(ejercicios.map((ejercicio) => generarListaNotas(ejercicio, 'gtr').notas.map((nota) => nota.midi))).toEqual(
      ejercicios.map((ejercicio) => ESPERADO[ejercicio.id]?.midi),
    )
  })

  it('los ppm de cada lección van en orden 60, 66 y 72 salvo en la 7, que es 60, 60 y 72', () => {
    const ppm = (orden: number) => ejerciciosDe(`gtr.g1.l0${orden}`).map((ejercicio) => ejercicio.ppm)

    expect([4, 5, 6, 8, 9].map(ppm)).toEqual(Array(5).fill([60, 66, 72]))
    expect(ppm(7)).toEqual([60, 60, 72])
  })

  it('e15 toca la misma melodía que e14, con otras figuras', () => {
    const duraciones = (id: string) => generarListaNotas(EJERCICIOS.find((e) => e.id === id)!, 'gtr').notas.map((n) => n.duracion)

    expect(duraciones('gtr.g1.e14')).not.toEqual(duraciones('gtr.g1.e15'))
  })

  it('la lección 5 introduce la redonda (4 pulsos)', () => {
    const duraciones = ejerciciosDe('gtr.g1.l05').flatMap((e) => generarListaNotas(e, 'gtr').notas.map((n) => n.duracion))

    expect(duraciones).toContain(4)
  })

  it('la lección 8 va en 3/4 y usa la blanca con puntillo (3 pulsos)', () => {
    const ejercicios = ejerciciosDe('gtr.g1.l08')
    const duraciones = ejercicios.flatMap((e) => generarListaNotas(e, 'gtr').notas.map((n) => n.duracion))

    expect(ejercicios.every((e) => e.compas.numerador === 3 && e.compas.denominador === 4)).toBe(true)
    expect(duraciones).toContain(3)
  })

  it('las demás lecciones (4 a 7 y 9) van en 4/4', () => {
    const ejercicios = [4, 5, 6, 7, 9].flatMap((orden) => ejerciciosDe(`gtr.g1.l0${orden}`))

    expect(ejercicios.every((e) => e.compas.numerador === 4 && e.compas.denominador === 4)).toBe(true)
  })

  it('todo el catálogo usa solo negra, blanca, blanca con puntillo y redonda, y entre 4 y 8 compases', () => {
    const permitidas = new Set([1, 2, 3, 4])

    for (const ejercicio of EJERCICIOS) {
      const notas = generarListaNotas(ejercicio, 'gtr').notas
      const compases = notas.reduce((suma, nota) => suma + nota.duracion, 0) / pulsosPorCompas(ejercicio.compas)

      expect(notas.filter((nota) => !permitidas.has(nota.duracion)), ejercicio.id).toEqual([])
      expect(compases, ejercicio.id).toBeGreaterThanOrEqual(4)
      expect(compases, ejercicio.id).toBeLessThanOrEqual(8)
    }
  })
})
