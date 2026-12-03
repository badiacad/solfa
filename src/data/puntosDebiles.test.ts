import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { crearBase, type BaseSolfa } from './base.ts'
import type { Instrumento, Intento, ResultadoDeNota } from './esquema.ts'
import { actualizarPuntosDebiles, puntosDebilesDe, type Fallo } from './puntosDebiles.ts'

describe('puntosDebilesDe (R-STAT-3)', () => {
  const f = (tipo: Fallo['tipo'], elemento = 'c1t1'): Fallo => ({ tipo, elemento })
  const sesion = (dia: number, ...fallos: Fallo[]) => ({ fecha: `2026-12-0${dia}T10:00:00.000Z`, fallos })

  it('menos de 3 veces no es punto débil', () => {
    expect(puntosDebilesDe([sesion(1, f('nota')), sesion(2, f('nota'))])).toEqual([])
  })

  it('3 veces cuenta, con sus veces y la última vez', () => {
    const r = puntosDebilesDe([sesion(1, f('nota')), sesion(2, f('nota')), sesion(3, f('nota'))])
    expect(r).toEqual([{ tipo: 'nota', elemento: 'c1t1', veces: 3, ultimaVez: '2026-12-03T10:00:00.000Z' }])
  })

  it('dos tipos en la misma nota son dos puntos, y otra nota no se mezcla', () => {
    const r = puntosDebilesDe([sesion(1, f('nota'), f('ritmo'), f('nota', 'c2t0')), sesion(2, f('nota'), f('ritmo')), sesion(3, f('nota'), f('ritmo'))])
    expect(r.map((p) => `${p.tipo}.${p.elemento}`).sort()).toEqual(['nota.c1t1', 'ritmo.c1t1'])
  })

  it('una sesión con 3 fallos iguales cuenta una vez (V2-D6)', () => {
    expect(puntosDebilesDe([sesion(1, f('nota'), f('nota'), f('nota'))])).toEqual([])
    expect(puntosDebilesDe([sesion(1, f('nota'), f('nota'), f('nota'))], 1)).toEqual([
      { tipo: 'nota', elemento: 'c1t1', veces: 1, ultimaVez: '2026-12-01T10:00:00.000Z' },
    ])
  })

  it('el umbral es configurable', () => {
    expect(puntosDebilesDe([sesion(1, f('nota'))], 1)).toHaveLength(1)
  })
})

let contador = 0
const abiertas: BaseSolfa[] = []
afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

async function baseConLista(): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-puntos-debiles-${contador}`)
  abiertas.push(base)
  await base.listasNotas.add({
    id: 'l1',
    tempo: [],
    compas: [],
    notas: [
      { i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 },
      { i: 1, midi: 65, inicio: 1, duracion: 1, compas: 1, cuerda: 1, traste: 1 },
    ],
  })
  await base.elementos.add({ id: 'e1', paquete: 'p', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'l1' })
  return base
}

let n = 0
async function intento(
  base: BaseSolfa,
  notas: ResultadoDeNota[],
  extra: Partial<Intento> = {},
): Promise<void> {
  n += 1
  const id = `i${n}`
  const inicio = new Date(Date.UTC(2026, 11, 1, 10, n)).toISOString()
  await base.intentos.add({ id, elemento: 'e1', instrumento: 'gtr', modo: 'practica', inicio, duracionMs: 1, tempoPorcentaje: 100, dispositivo: 'd', ...extra })
  await base.detalleIntentos.add({ intento: id, inicio, notas })
}

const mala = (i = 1): ResultadoDeNota => ({ i, tono: 'equivocada', ritmo: 'noExigido', compas: 1 })
const ids = async (base: BaseSolfa) => (await base.puntosDebiles.toArray()).map((p) => p.id).sort()

describe('actualizarPuntosDebiles', () => {
  it('3 fallos en las últimas 5 sesiones (práctica y actuación) son un punto débil', async () => {
    const base = await baseConLista()
    await intento(base, [mala()])
    await intento(base, [mala()], { modo: 'actuacion', calibracionMs: 100 })
    const ultimaVez = '2026-12-05T10:00:00.000Z'
    await intento(base, [mala()], { inicio: ultimaVez })
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await base.puntosDebiles.toArray()).toEqual([
      { id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 3, ultimaVez },
    ])
  })

  it('3 fallos iguales en una sola sesión no son punto débil', async () => {
    const base = await baseConLista()
    await intento(base, [mala(), mala(), mala()])
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual([])
  })

  it('un fallo de la 6.ª sesión hacia atrás ya no cuenta', async () => {
    const base = await baseConLista()
    await intento(base, [mala()])
    await intento(base, [mala()])
    await intento(base, [mala(0)])
    await intento(base, [mala(0)])
    await intento(base, [mala(0)])
    await intento(base, [mala(0)])
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual(['gtr.nota.c1t0'])
  })

  it('octava cuenta como octava; correcta, noTocada y noExigido no cuentan', async () => {
    const base = await baseConLista()
    const octava: ResultadoDeNota = { i: 1, tono: 'octava', ritmo: 'noExigido', compas: 1 }
    const ok: ResultadoDeNota = { i: 1, tono: 'correcta', ritmo: 'noTocada', compas: 1 }
    await intento(base, [octava, ok])
    await intento(base, [octava, ok])
    await intento(base, [octava, ok])
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual(['gtr.octava.c1t1'])
  })

  it('el ritmo solo cuenta en actuación con calibración', async () => {
    const base = await baseConLista()
    const tarde: ResultadoDeNota = { i: 1, tono: 'correcta', ritmo: 'atrasada', compas: 1 }
    await intento(base, [tarde], { modo: 'actuacion' })
    await intento(base, [tarde], { modo: 'actuacion' })
    await intento(base, [tarde], { modo: 'actuacion' })
    await actualizarPuntosDebiles(base, 'gtr')
    expect(await ids(base)).toEqual([])

    await intento(base, [tarde], { modo: 'actuacion', calibracionMs: 90 })
    await intento(base, [{ ...tarde, ritmo: 'adelantada' }], { modo: 'actuacion', calibracionMs: 90 })
    await intento(base, [tarde], { modo: 'actuacion', calibracionMs: 90 })
    await actualizarPuntosDebiles(base, 'gtr')
    expect(await ids(base)).toEqual(['gtr.ritmo.c1t1'])
  })

  it('dos tipos en la misma nota son dos puntos', async () => {
    const base = await baseConLista()
    const doble: ResultadoDeNota = { i: 1, tono: 'equivocada', ritmo: 'atrasada', compas: 1 }
    for (let k = 0; k < 3; k++) await intento(base, [doble], { modo: 'actuacion', calibracionMs: 90 })
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual(['gtr.nota.c1t1', 'gtr.ritmo.c1t1'])
  })

  it('otro instrumento no se mezcla', async () => {
    const base = await baseConLista()
    const otro: Instrumento = 'baj'
    await intento(base, [mala()])
    await intento(base, [mala()])
    await intento(base, [mala()], { instrumento: otro })
    await actualizarPuntosDebiles(base, 'gtr')
    expect(await ids(base)).toEqual([])

    await base.puntosDebiles.add({ id: 'baj.nota.x', instrumento: otro, tipo: 'nota', elemento: 'x', veces: 3, ultimaVez: 'z' })
    await actualizarPuntosDebiles(base, 'gtr')
    expect(await ids(base)).toEqual(['baj.nota.x'])
  })

  it('el reemplazo borra los puntos que ya no cumplen', async () => {
    const base = await baseConLista()
    await base.puntosDebiles.add({ id: 'gtr.nota.viejo', instrumento: 'gtr', tipo: 'nota', elemento: 'viejo', veces: 4, ultimaVez: 'z' })
    await intento(base, [mala()])
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual([])
  })

  it('un intento sin ejercicio en el catálogo no da fallos', async () => {
    const base = await baseConLista()
    for (let k = 0; k < 3; k++) await intento(base, [mala()], { elemento: 'sin-catalogo' })
    await actualizarPuntosDebiles(base, 'gtr')

    expect(await ids(base)).toEqual([])
  })
})
