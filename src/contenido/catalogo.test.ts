import { describe, expect, it } from 'vitest'
import { EJERCICIOS, LECCIONES, PAQUETE } from '../../content/gtr/g1/paquete.ts'
import textos from '../../content/gtr/g1/textos.es.json'
import { generarListaNotas, pulsosPorCompas } from './generar.ts'
import { paqueteDe, revisarIds } from './ids.ts'
import { revisarListaNotas } from './listaNotas.ts'

interface TextosLeccion {
  titulo: string
  explicacion: string
  ejercicios: Record<string, string>
}

const textosPorLeccion = textos as Record<string, TextosLeccion>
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

  it('las lecciones van en orden 1, 2, 3 con objetivo ★★ (R-PROG-2)', () => {
    expect(LECCIONES.map((leccion) => leccion.orden)).toEqual([1, 2, 3])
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

  it.each(LECCIONES.map((leccion) => [leccion.id, leccion] as const))(
    '%s tiene título, explicación y nombres de ejercicio',
    (id, leccion) => {
      const textosLeccion = textosPorLeccion[id]

      expect(textosLeccion?.titulo.trim()).toBeTruthy()
      expect(textosLeccion?.explicacion.trim()).toBeTruthy()
      expect(Object.keys(textosLeccion?.ejercicios ?? {}).sort()).toEqual([...leccion.elementos].sort())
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
