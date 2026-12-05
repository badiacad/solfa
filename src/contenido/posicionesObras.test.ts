import { describe, expect, it } from 'vitest'
import { EJERCICIOS, LECCIONES, OBRAS } from '../../content/gtr/g1/paquete.ts'
import type { NotaEsperada } from '../data/esquema.ts'
import { INSTRUMENTO_ACTUAL } from './catalogoActual.ts'
import type { NotaFuente } from './generar.ts'
import { prepararObras } from './obras.ts'

const clave = (cuerda: number, traste: number) => `${cuerda}.${traste}`

/** Notas de los ejercicios de las lecciones hasta `leccionId` incluida. */
function notasEnseñadas(leccionId: string): readonly NotaFuente[] {
  const leccion = LECCIONES.find((candidata) => candidata.id === leccionId)
  if (!leccion) throw new Error(`La lección sugerida ${leccionId} no existe`)
  const ids = new Set(LECCIONES.filter((candidata) => candidata.orden <= leccion.orden).flatMap((candidata) => candidata.elementos))
  return EJERCICIOS.filter((ejercicio) => ids.has(ejercicio.id)).flatMap((ejercicio) => ejercicio.notas)
}

/** Posiciones y duraciones de `notas` que aún no enseñan los ejercicios hasta `leccionId`. Vacío si todo está enseñado. */
function noEnseñadas(notas: readonly Pick<NotaEsperada, 'cuerda' | 'traste' | 'duracion'>[], leccionId: string): string[] {
  const enseñadas = notasEnseñadas(leccionId)
  const posiciones = new Set(enseñadas.map(([cuerda, traste]) => clave(cuerda, traste)))
  const duraciones = new Set(enseñadas.map(([, , duracion]) => duracion))
  return notas.flatMap(({ cuerda, traste, duracion }, indice) => {
    if (cuerda === undefined || traste === undefined) throw new Error(`La nota ${indice} no tiene cuerda o traste`)
    return [
      ...(posiciones.has(clave(cuerda, traste)) ? [] : [`nota ${indice}: posición ${clave(cuerda, traste)}`]),
      ...(duraciones.has(duracion) ? [] : [`nota ${indice}: duración ${duracion}`]),
    ]
  })
}

describe('posiciones y duraciones de las obras del paquete (V4.5)', () => {
  const preparadas = prepararObras(OBRAS, LECCIONES, INSTRUMENTO_ACTUAL)

  it.each(preparadas.map(({ id, obra, lista }) => [id, obra.leccionSugerida, lista] as const))(
    '%s solo usa posiciones y duraciones ya enseñadas hasta su lección sugerida',
    (_id, leccionSugerida, lista) => {
      expect(notasEnseñadas(leccionSugerida).length).toBeGreaterThan(0)
      expect(noEnseñadas(lista.notas, leccionSugerida)).toEqual([])
    },
  )

  it('detecta una posición no enseñada (cuerda 3, traste 2 con la lección l04)', () => {
    expect(noEnseñadas([{ cuerda: 3, traste: 2, duracion: 1 }], 'gtr.g1.l04')).toEqual(['nota 0: posición 3.2'])
  })

  it('detecta una duración no enseñada (redonda con la lección l04)', () => {
    expect(noEnseñadas([{ cuerda: 1, traste: 0, duracion: 4 }], 'gtr.g1.l04')).toEqual(['nota 0: duración 4'])
  })

  it('falla si una nota no tiene cuerda o traste, con su índice', () => {
    expect(() => noEnseñadas([{ cuerda: 1, traste: 0, duracion: 1 }, { duracion: 1 }], 'gtr.g1.l04')).toThrow(/nota 1/)
  })

  it('falla si la lección sugerida no existe', () => {
    expect(() => noEnseñadas([], 'gtr.g1.l99')).toThrow(/l99/)
  })
})
