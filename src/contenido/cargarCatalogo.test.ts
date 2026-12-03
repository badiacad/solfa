import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { EJERCICIOS, LECCIONES, PRUEBA, VERSION_CONTENIDO } from '../../content/gtr/g1/paquete.ts'
import { crearBase, type BaseSolfa } from '../data/base.ts'
import { cargarCatalogoIncluido } from './cargarCatalogo.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-catalogo-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

describe('cargarCatalogoIncluido (M2)', () => {
  it('carga las lecciones, los ejercicios y sus listas de notas', async () => {
    const base = baseDePrueba()

    expect(await cargarCatalogoIncluido(base)).toBe(true)

    expect(await base.lecciones.count()).toBe(LECCIONES.length)
    expect(await base.elementos.count()).toBe(EJERCICIOS.length)
    expect(await base.listasNotas.count()).toBe(EJERCICIOS.length)
    expect(await base.paquetes.get('gtr.g1')).toMatchObject({ versionContenido: VERSION_CONTENIDO })
    expect((await base.listasNotas.get('gtr.g1.e07'))?.notas[0]).toMatchObject({ midi: 64, cuerda: 1, traste: 0 })
  })

  it('carga la prueba de nivel del grado', async () => {
    const base = baseDePrueba()

    await cargarCatalogoIncluido(base)

    expect(await base.pruebasNivel.toArray()).toEqual([PRUEBA])
  })

  it('al cambiar de versión reemplaza la prueba del paquete en la misma carga', async () => {
    const base = baseDePrueba()
    await cargarCatalogoIncluido(base)
    await base.pruebasNivel.update('gtr.g1.prueba', { elementos: ['gtr.g1.e01'] })
    await base.pruebasNivel.put({ ...PRUEBA, id: 'gtr.g1.otra' })
    await base.paquetes.update('gtr.g1', { versionContenido: 'antigua' })

    await cargarCatalogoIncluido(base)

    expect(await base.pruebasNivel.toArray()).toEqual([PRUEBA])
  })

  it('no vuelve a escribir si la versión es la misma', async () => {
    const base = baseDePrueba()
    await cargarCatalogoIncluido(base)

    expect(await cargarCatalogoIncluido(base)).toBe(false)
  })

  it('vuelve a cargar si cambia la versión del contenido', async () => {
    const base = baseDePrueba()
    await cargarCatalogoIncluido(base)
    await base.paquetes.update('gtr.g1', { versionContenido: 'antigua' })

    expect(await cargarCatalogoIncluido(base)).toBe(true)
  })

  it('al cambiar de versión borra lo que el paquete ya no tiene', async () => {
    const base = baseDePrueba()
    await cargarCatalogoIncluido(base)
    await base.elementos.put({ id: 'gtr.g1.e99', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'gtr.g1.e99' })
    await base.listasNotas.put({ id: 'gtr.g1.e99', tempo: [], compas: [], notas: [] })
    await base.paquetes.update('gtr.g1', { versionContenido: 'antigua' })

    await cargarCatalogoIncluido(base)

    expect(await base.elementos.get('gtr.g1.e99')).toBeUndefined()
    expect(await base.listasNotas.get('gtr.g1.e99')).toBeUndefined()
    expect(await base.elementos.count()).toBe(EJERCICIOS.length)
  })

  it('no toca el progreso al recargar el catálogo', async () => {
    const base = baseDePrueba()
    await base.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true })

    await cargarCatalogoIncluido(base)

    expect(await base.progresoLecciones.get('gtr.g1.l01')).toMatchObject({ superada: true })
  })
})
