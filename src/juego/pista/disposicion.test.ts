import { describe, expect, it } from 'vitest'
import type { NotaEsperada } from '../../data/esquema.ts'
import { disponerPista, LINEA_TOQUE, PULSOS_VISIBLES, pulsosPorCompas, RADIO_ESPERADA, RADIO_MAXIMO_ESPERADA_PX, RADIO_MAXIMO_PX, RADIO_NOTA, type DatosPista } from './disposicion.ts'

/** Pista de 1000 × 400: línea de toque en 220, 130 px por pulso, cuerdas cada 57,6 px desde 56. */
const ANCHO = 1000
const ALTO = 400

function nota(i: number, inicio: number, cuerda: number, traste: number): NotaEsperada {
  return { i, midi: 60, inicio, duracion: 1, compas: 1, cuerda, traste }
}

const DATOS: DatosPista = {
  ancho: ANCHO,
  alto: ALTO,
  numeroCuerdas: 6,
  posicion: 0,
  notas: [nota(0, 0, 1, 0), nota(1, 1, 1, 1), nota(2, 2, 1, 3), nota(3, 20, 2, 1)],
  esperada: 1,
  compas: { pulso: 0, numerador: 4, denominador: 4 },
  finPulsos: 24,
}

describe('disponerPista', () => {
  it('pone la línea de toque y las 6 cuerdas, de la 1.ª (arriba) a la 6.ª, más gruesas hacia abajo', () => {
    const { lineaToqueX, cuerdas } = disponerPista(DATOS)

    expect(lineaToqueX).toBe(ANCHO * LINEA_TOQUE)
    expect(cuerdas.map((c) => c.cuerda)).toEqual([1, 2, 3, 4, 5, 6])
    expect(cuerdas[0]!.y).toBeLessThan(cuerdas[5]!.y)
    expect(cuerdas[5]!.grosor).toBeGreaterThan(cuerdas[0]!.grosor)
  })

  it('la nota que toca ahora está en la línea de toque; las siguientes, a la derecha a su distancia', () => {
    const { notas, lineaToqueX } = disponerPista(DATOS)
    const pxPorPulso = (ANCHO - lineaToqueX) / PULSOS_VISIBLES

    expect(notas[0]!.x).toBe(lineaToqueX)
    expect(notas[1]!.x).toBeCloseTo(lineaToqueX + pxPorPulso)
    expect(notas[2]!.traste).toBe(3)
  })

  it('al avanzar la pista, las notas se mueven a la izquierda', () => {
    const quieta = disponerPista(DATOS).notas[1]!.x
    const avanzada = disponerPista({ ...DATOS, posicion: 0.5 }).notas[1]!.x

    expect(avanzada).toBeLessThan(quieta)
  })

  it('marca las notas pasadas, la esperada (más grande) y las futuras', () => {
    const { notas, cuerdas } = disponerPista(DATOS)
    const separacion = cuerdas[1]!.y - cuerdas[0]!.y

    expect(notas.map((n) => n.estado)).toEqual(['pasada', 'esperada', 'futura'])
    expect(notas[1]!.radio).toBeCloseTo(separacion * RADIO_ESPERADA)
    expect(notas[2]!.radio).toBeCloseTo(separacion * RADIO_NOTA)
  })

  it('no incluye lo que queda fuera de la vista', () => {
    expect(disponerPista(DATOS).notas.map((n) => n.i)).not.toContain(3)
  })

  it('sin nota esperada (terminado), todas son pasadas', () => {
    const { notas } = disponerPista({ ...DATOS, esperada: null })

    expect(notas).toHaveLength(3)
    expect(notas.every((n) => n.estado === 'pasada')).toBe(true)
  })

  it('pone una línea por compás visible, con su número', () => {
    const { compases, lineaToqueX } = disponerPista(DATOS)

    expect(compases[0]).toEqual({ numero: 1, x: lineaToqueX })
    expect(compases.map((c) => c.numero)).toEqual([1, 2])
  })

  it('las notas y compases que ya pasaron por la izquierda dejan de dibujarse', () => {
    const { notas, compases } = disponerPista({ ...DATOS, posicion: 6 })

    expect(notas.map((n) => n.i)).toEqual([])
    expect(compases.map((c) => c.numero)).toEqual([3, 4])
  })

  it('no dibuja compases después del final de la pista', () => {
    expect(disponerPista({ ...DATOS, posicion: 20, finPulsos: 24 }).compases.map((c) => c.numero)).toEqual([6, 7])
  })

  it('con medidas o posición no válidas no dibuja nada (y no se queda en bucle)', () => {
    const vacia = { cuerdas: [], notas: [], compases: [] }

    expect(disponerPista({ ...DATOS, finPulsos: Number.POSITIVE_INFINITY })).toMatchObject(vacia)
    expect(disponerPista({ ...DATOS, ancho: Number.NaN })).toMatchObject(vacia)
    expect(disponerPista({ ...DATOS, posicion: Number.NaN })).toMatchObject(vacia)
    expect(disponerPista({ ...DATOS, ancho: 0 })).toMatchObject(vacia)
  })

  it('una nota en una cuerda que no existe no se dibuja', () => {
    expect(disponerPista({ ...DATOS, notas: [nota(0, 0, 7, 1), nota(1, 0, 0, 1)] }).notas).toEqual([])
  })

  it('en una pista muy alta, las notas no pasan del tamaño máximo', () => {
    const { notas } = disponerPista({ ...DATOS, alto: 4000 })

    expect(notas.find((n) => n.estado === 'futura')!.radio).toBe(RADIO_MAXIMO_PX)
    expect(notas.find((n) => n.estado === 'esperada')!.radio).toBe(RADIO_MAXIMO_ESPERADA_PX)
  })

  it('con una sola cuerda, las notas siguen teniendo tamaño', () => {
    const { notas } = disponerPista({ ...DATOS, numeroCuerdas: 1, notas: [nota(0, 0, 1, 2)], esperada: 0 })

    expect(notas[0]!.radio).toBeGreaterThan(0)
  })

  it('el largo del compás depende de la cifra: 3/4 son 3 pulsos y 6/8 también', () => {
    expect(pulsosPorCompas({ pulso: 0, numerador: 3, denominador: 4 })).toBe(3)
    expect(pulsosPorCompas({ pulso: 0, numerador: 6, denominador: 8 })).toBe(3)
  })

  it('en actuación, las notas decididas llevan su resultado y las demás son futuras', () => {
    const { notas } = disponerPista({ ...DATOS, esperada: null, categorias: new Map([[0, 'aTiempo' as const]]) })

    expect(notas.map((n) => [n.estado, n.categoria])).toEqual([
      ['pasada', 'aTiempo'],
      ['futura', undefined],
      ['futura', undefined],
    ])
  })

  it('las notas sin cuerda o traste no se dibujan', () => {
    const sinCuerda: NotaEsperada = { i: 9, midi: 60, inicio: 1, duracion: 1, compas: 1 }

    expect(disponerPista({ ...DATOS, notas: [sinCuerda] }).notas).toEqual([])
  })
})
