import { describe, expect, it } from 'vitest'
import { EJERCICIOS, LECCIONES, PAQUETE, PRUEBA } from '../../content/gtr/g1/paquete.ts'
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

  it('las lecciones van en orden 1 a 12 con objetivo ★★ (R-PROG-2)', () => {
    expect(LECCIONES.map((leccion) => leccion.orden)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(LECCIONES.every((leccion) => leccion.objetivoEstrellas === 2)).toBe(true)
  })

  it('cada lección tiene exactamente 3 ejercicios', () => {
    expect(LECCIONES.map((leccion) => leccion.elementos.length)).toEqual(Array(LECCIONES.length).fill(3))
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

/** Posiciones «cuerda:traste» separadas por espacios, para escribir `ESPERADO` en una línea. */
function pos(texto: string): readonly (readonly [number, number])[] {
  return texto.split(' ').map((par) => {
    const [cuerda, traste] = par.split(':').map(Number)
    return [cuerda!, traste!] as const
  })
}

/** Lo que fija cada ejercicio de las lecciones 4 a 12: tempo y alturas MIDI en orden; de la 7 a la 12, también cuerda y traste. */
const MELODIA_E14 = [64, 65, 67, 65, 59, 60, 62, 60, 64, 59]
const ESPERADO: Record<string, { ppm: number; midi: readonly number[]; posiciones?: readonly (readonly [number, number])[] }> = {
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
  'gtr.g1.e19': { ppm: 60, midi: [55, 57, 59, 60, 62, 64, 65, 67], posiciones: pos('3:0 3:2 2:0 2:1 2:3 1:0 1:1 1:3') },
  'gtr.g1.e20': { ppm: 60, midi: [67, 65, 64, 62, 60, 59, 57, 55], posiciones: pos('1:3 1:1 1:0 2:3 2:1 2:0 3:2 3:0') },
  'gtr.g1.e21': {
    ppm: 72,
    midi: [55, 57, 59, 60, 62, 64, 65, 67, 65, 64, 62, 60, 59, 55],
    posiciones: pos('3:0 3:2 2:0 2:1 2:3 1:0 1:1 1:3 1:1 1:0 2:3 2:1 2:0 3:0'),
  },
  // Lección 8 · 3/4
  'gtr.g1.e22': { ppm: 60, midi: [64, 64, 64, 64], posiciones: pos('1:0 1:0 1:0 1:0') },
  'gtr.g1.e23': { ppm: 66, midi: [64, 59, 55, 59, 64, 59, 55, 59], posiciones: pos('1:0 2:0 3:0 2:0 1:0 2:0 3:0 2:0') },
  'gtr.g1.e24': { ppm: 72, midi: [55, 57, 59, 60, 62, 64, 62, 60, 59, 55], posiciones: pos('3:0 3:2 2:0 2:1 2:3 1:0 2:3 2:1 2:0 3:0') },
  // Lección 9 · 4.ª cuerda
  'gtr.g1.e25': { ppm: 60, midi: [50, 52, 53, 52, 50, 52, 53, 52], posiciones: pos('4:0 4:2 4:3 4:2 4:0 4:2 4:3 4:2') },
  'gtr.g1.e26': {
    ppm: 66,
    midi: [50, 52, 53, 52, 50, 52, 53, 50, 52, 53, 52, 50, 52, 53],
    posiciones: pos('4:0 4:2 4:3 4:2 4:0 4:2 4:3 4:0 4:2 4:3 4:2 4:0 4:2 4:3'),
  },
  'gtr.g1.e27': {
    ppm: 72,
    midi: [50, 52, 53, 55, 57, 55, 53, 52, 50, 52, 53, 55, 55, 50],
    posiciones: pos('4:0 4:2 4:3 3:0 3:2 3:0 4:3 4:2 4:0 4:2 4:3 3:0 3:0 4:0'),
  },
  // Lección 10 · 5.ª cuerda
  'gtr.g1.e28': { ppm: 60, midi: [45, 47, 48, 47, 45, 47, 48, 47], posiciones: pos('5:0 5:2 5:3 5:2 5:0 5:2 5:3 5:2') },
  'gtr.g1.e29': {
    ppm: 66,
    midi: [45, 47, 48, 47, 45, 47, 48, 45, 47, 48, 47, 45, 47, 48],
    posiciones: pos('5:0 5:2 5:3 5:2 5:0 5:2 5:3 5:0 5:2 5:3 5:2 5:0 5:2 5:3'),
  },
  'gtr.g1.e30': {
    ppm: 72,
    midi: [45, 47, 48, 50, 52, 53, 52, 50, 48, 47, 45, 47, 48, 45],
    posiciones: pos('5:0 5:2 5:3 4:0 4:2 4:3 4:2 4:0 5:3 5:2 5:0 5:2 5:3 5:0'),
  },
  // Lección 11 · 6.ª cuerda
  'gtr.g1.e31': { ppm: 60, midi: [40, 41, 43, 41, 40, 41, 43, 41], posiciones: pos('6:0 6:1 6:3 6:1 6:0 6:1 6:3 6:1') },
  'gtr.g1.e32': {
    ppm: 66,
    midi: [40, 41, 43, 41, 40, 41, 43, 40, 41, 43, 41, 40, 41, 43],
    posiciones: pos('6:0 6:1 6:3 6:1 6:0 6:1 6:3 6:0 6:1 6:3 6:1 6:0 6:1 6:3'),
  },
  'gtr.g1.e33': {
    ppm: 72,
    midi: [40, 41, 43, 45, 47, 45, 43, 41, 40, 41, 43, 45, 47, 40],
    posiciones: pos('6:0 6:1 6:3 5:0 5:2 5:0 6:3 6:1 6:0 6:1 6:3 5:0 5:2 6:0'),
  },
  // Lección 12 · escala de Do mayor
  'gtr.g1.e34': {
    ppm: 60,
    midi: [48, 50, 52, 53, 55, 57, 59, 60, 59, 57, 55, 53, 52, 50, 48],
    posiciones: pos('5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1 2:0 3:2 3:0 4:3 4:2 4:0 5:3'),
  },
  'gtr.g1.e35': {
    ppm: 66,
    midi: [48, 50, 52, 53, 55, 57, 59, 60, 55, 52, 50, 48],
    posiciones: pos('5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1 3:0 4:2 4:0 5:3'),
  },
  'gtr.g1.e36': {
    ppm: 72,
    midi: [48, 50, 52, 53, 55, 57, 59, 60, 59, 57, 55, 53, 48],
    posiciones: pos('5:3 4:0 4:2 4:3 3:0 3:2 2:0 2:1 2:0 3:2 3:0 4:3 5:3'),
  },
}

/** Los tres ejercicios de una lección; falla si la lección no existe o no tiene 3 (para que los tests no pasen en vacío). */
function ejerciciosDe(idLeccion: string) {
  const leccion = LECCIONES.find((candidata) => candidata.id === idLeccion)
  if (!leccion) throw new Error(`No existe la lección ${idLeccion}`)
  const ejercicios = EJERCICIOS.filter((ejercicio) => leccion.elementos.includes(ejercicio.id))
  if (ejercicios.length !== 3) throw new Error(`La lección ${idLeccion} tiene ${ejercicios.length} ejercicios, no 3`)
  return ejercicios
}

const idLeccion = (orden: number) => `gtr.g1.l${String(orden).padStart(2, '0')}`
const notasDe = (ejercicio: (typeof EJERCICIOS)[number]) => generarListaNotas(ejercicio, 'gtr').notas

describe('lecciones 4 a 12 · notas y tempo', () => {
  it.each([4, 5, 6, 7, 8, 9, 10, 11, 12])('la lección %i fija las alturas y el tempo de sus tres ejercicios, en orden', (orden) => {
    const ejercicios = ejerciciosDe(idLeccion(orden))

    expect(ejercicios.map((ejercicio) => ejercicio.ppm)).toEqual(ejercicios.map((ejercicio) => ESPERADO[ejercicio.id]?.ppm))
    expect(ejercicios.map((ejercicio) => generarListaNotas(ejercicio, 'gtr').notas.map((nota) => nota.midi))).toEqual(
      ejercicios.map((ejercicio) => ESPERADO[ejercicio.id]?.midi),
    )
  })

  it.each([7, 8, 9, 10, 11, 12])('la lección %i fija la cuerda y el traste de cada nota (la misma altura tiene otras posiciones)', (orden) => {
    const ejercicios = ejerciciosDe(idLeccion(orden))

    expect(ejercicios.map((ejercicio) => notasDe(ejercicio).map((nota) => [nota.cuerda, nota.traste]))).toEqual(
      ejercicios.map((ejercicio) => ESPERADO[ejercicio.id]?.posiciones),
    )
  })

  it('los ppm de cada lección van en orden 60, 66 y 72 salvo en la 7, que es 60, 60 y 72', () => {
    const ppm = (orden: number) => ejerciciosDe(idLeccion(orden)).map((ejercicio) => ejercicio.ppm)

    expect([4, 5, 6, 8, 9, 10, 11, 12].map(ppm)).toEqual(Array(8).fill([60, 66, 72]))
    expect(ppm(7)).toEqual([60, 60, 72])
  })

  it('e15 toca la misma melodía que e14 (mismas alturas) y solo usa negras y blancas', () => {
    const notas = (id: string) => notasDe(EJERCICIOS.find((e) => e.id === id)!)

    expect(notas('gtr.g1.e15').map((n) => n.midi)).toEqual(notas('gtr.g1.e14').map((n) => n.midi))
    expect(notas('gtr.g1.e15').every((n) => n.duracion === 1 || n.duracion === 2)).toBe(true)
    expect(notas('gtr.g1.e14').map((n) => n.duracion)).not.toEqual(notas('gtr.g1.e15').map((n) => n.duracion))
  })

  it('la lección 5 introduce la redonda (4 pulsos)', () => {
    const duraciones = ejerciciosDe('gtr.g1.l05').flatMap((e) => notasDe(e).map((n) => n.duracion))

    expect(duraciones).toContain(4)
  })

  it('la lección 8 va en 3/4 y usa la blanca con puntillo (3 pulsos)', () => {
    const ejercicios = ejerciciosDe('gtr.g1.l08')
    const duraciones = ejercicios.flatMap((e) => generarListaNotas(e, 'gtr').notas.map((n) => n.duracion))

    expect(ejercicios.every((e) => e.compas.numerador === 3 && e.compas.denominador === 4)).toBe(true)
    expect(duraciones).toContain(3)
  })

  it('las demás lecciones (4 a 7, 9 a 11) van en 4/4', () => {
    const ejercicios = [4, 5, 6, 7, 9, 10, 11].flatMap((orden) => ejerciciosDe(idLeccion(orden)))

    expect(ejercicios.every((e) => e.compas.numerador === 4 && e.compas.denominador === 4)).toBe(true)
  })

  it('la lección 12 usa la escala de Do mayor: negras en 4/4 y una melodía en 3/4', () => {
    const [escala, melodia44, melodia34] = ejerciciosDe('gtr.g1.l12')
    const escalaMidi = notasDe(escala!).map((n) => n.midi)

    expect(escalaMidi.slice(0, 8)).toEqual([48, 50, 52, 53, 55, 57, 59, 60])
    expect(notasDe(escala!).filter((n) => n.duracion === 1)).toHaveLength(14)
    expect(melodia44!.compas).toEqual({ numerador: 4, denominador: 4 })
    expect(melodia34!.compas).toEqual({ numerador: 3, denominador: 4 })
  })

  it('ejerciciosDe falla si la lección no existe', () => {
    expect(() => ejerciciosDe('gtr.g1.l99')).toThrow()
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

  it('la prueba de nivel usa el último ejercicio de las lecciones 3, 7, 8 y 12 con objetivo ★★ (R-PROG-3)', () => {
    const ultimoDe = (orden: number) => LECCIONES.find((leccion) => leccion.orden === orden)!.elementos.at(-1)
    expect(PRUEBA).toMatchObject({ id: 'gtr.g1.prueba', paquete: PAQUETE, instrumento: 'gtr', grado: 1, objetivoEstrellas: 2 })
    expect(PRUEBA.elementos).toEqual([3, 7, 8, 12].map(ultimoDe))
    expect(PRUEBA.elementos).toEqual(['gtr.g1.e09', 'gtr.g1.e21', 'gtr.g1.e24', 'gtr.g1.e36'])
    expect(revisarIds([PRUEBA.id])).toEqual([])
    expect(PRUEBA.elementos.every((id) => EJERCICIOS.some((ejercicio) => ejercicio.id === id))).toBe(true)
  })
})
