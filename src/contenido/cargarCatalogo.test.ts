import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EJERCICIOS, LECCIONES, OBRAS, PRUEBA, VERSION_CONTENIDO } from '../../content/gtr/g1/paquete.ts'
import { crearBase, type BaseSolfa } from '../data/base.ts'
import { cargarCatalogoIncluido, versionEfectiva } from './cargarCatalogo.ts'
import { LECCION_DE_PRUEBA, obraDePrueba } from './obraDePrueba.ts'

async function sha256(texto: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(resumen)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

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
    expect(await base.elementos.count()).toBe(EJERCICIOS.length + OBRAS.length)
    expect(await base.listasNotas.count()).toBe(EJERCICIOS.length + OBRAS.length)
    expect((await base.paquetes.get('gtr.g1'))?.versionContenido).toBe(await versionEfectiva(OBRAS))
    expect(await versionEfectiva(OBRAS)).toContain(VERSION_CONTENIDO)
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
    expect(await base.elementos.count()).toBe(EJERCICIOS.length + OBRAS.length)
  })

  it('no toca el progreso al recargar el catálogo', async () => {
    const base = baseDePrueba()
    await base.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true })

    await cargarCatalogoIncluido(base)

    expect(await base.progresoLecciones.get('gtr.g1.l01')).toMatchObject({ superada: true })
  })

  describe('obras (V4.4)', () => {
    it('guarda el elemento, el archivo con su huella y la lista de cada obra', async () => {
      const base = baseDePrueba()
      const obra = obraDePrueba()

      await cargarCatalogoIncluido(base, new Date(), [obra])

      expect(await base.elementos.get('obra.prueba.gtr')).toMatchObject({
        paquete: 'gtr.g1',
        instrumento: 'gtr',
        tipo: 'obra',
        archivoOriginal: 'obra.prueba.gtr',
        listaNotas: 'obra.prueba.gtr',
        leccionSugerida: LECCION_DE_PRUEBA,
        fuente: obra.fuente,
        licencia: obra.licencia,
      })
      const archivo = await base.archivos.get('obra.prueba.gtr')
      expect(archivo).toMatchObject({ formato: 'musicxml', huella: await sha256(obra.musicxml) })
      expect(new TextDecoder().decode(archivo?.contenido)).toBe(obra.musicxml)
      expect((await base.listasNotas.get('obra.prueba.gtr'))?.notas.length).toBeGreaterThan(0)
    })

    it('con la misma constante y otro MusicXML recarga y actualiza el archivo y la lista', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])
      const otro = obraDePrueba({ musicxml: `${obraDePrueba().musicxml}
<!-- cambio -->` })

      expect(await cargarCatalogoIncluido(base, new Date(), [otro])).toBe(true)

      expect(new TextDecoder().decode((await base.archivos.get('obra.prueba.gtr'))?.contenido)).toBe(otro.musicxml)
      expect((await base.archivos.get('obra.prueba.gtr'))?.huella).toBe(await sha256(otro.musicxml))
      expect(await base.listasNotas.get('obra.prueba.gtr')).toBeDefined()
    })

    it('al añadir una obra sin cambiar la constante la carga', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date(), [])

      expect(await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])).toBe(true)

      expect(await base.elementos.get('obra.prueba.gtr')).toBeDefined()
    })

    it('una segunda carga idéntica devuelve false y no escribe', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date('2026-12-04T10:00:00.000Z'), [obraDePrueba()])

      expect(await cargarCatalogoIncluido(base, new Date('2026-12-05T10:00:00.000Z'), [obraDePrueba()])).toBe(false)

      expect((await base.paquetes.get('gtr.g1'))?.descargadoEn).toBe('2026-12-04T10:00:00.000Z')
    })

    it('la versión efectiva cambia con cualquier dato de la obra', async () => {
      const base = await versionEfectiva([obraDePrueba()])
      for (const cambio of [{ fuente: 'otra' }, { licencia: 'otra' }, { leccionSugerida: 'gtr.g1.l02' }, { nombre: 'otra' }, { notasJson: '{}' }]) {
        expect(await versionEfectiva([obraDePrueba(cambio)])).not.toBe(base)
      }
    })

    it('no cambia los ejercicios, las lecciones ni la prueba de nivel', async () => {
      const base = baseDePrueba()

      await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])

      expect(await base.lecciones.count()).toBe(LECCIONES.length)
      expect(await base.elementos.where('tipo').equals('ejercicio').count()).toBe(EJERCICIOS.length)
      expect(await base.pruebasNivel.toArray()).toEqual([PRUEBA])
    })

    it('con una lección sugerida que no existe falla, pero las lecciones y ejercicios quedan cargados y el paquete sin marcar', async () => {
      const base = baseDePrueba()

      await expect(cargarCatalogoIncluido(base, new Date(), [obraDePrueba({ leccionSugerida: 'gtr.g1.l99' })])).rejects.toThrow(/l99/)

      expect(await base.lecciones.count()).toBe(LECCIONES.length)
      expect(await base.elementos.count()).toBe(EJERCICIOS.length)
      expect(await base.paquetes.count()).toBe(0)
    })

    it('si una obra falla al guardar, las lecciones y ejercicios se cargan igual y se reintenta después', async () => {
      const base = baseDePrueba()
      const guardar = vi.spyOn(base.archivos, 'bulkPut').mockRejectedValueOnce(new Error('no se puede guardar'))

      await expect(cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])).rejects.toThrow(/no se puede guardar/)

      expect(await base.lecciones.count()).toBe(LECCIONES.length)
      expect(await base.elementos.count()).toBe(EJERCICIOS.length)
      expect(await base.paquetes.count()).toBe(0)
      guardar.mockRestore()
      expect(await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])).toBe(true)
      expect(await base.archivos.get('obra.prueba.gtr')).toBeDefined()
    })

    it('con una obra nueva inválida conserva las obras ya instaladas, carga las lecciones y no marca la versión', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])
      const versionAnterior = (await base.paquetes.get('gtr.g1'))?.versionContenido
      const invalida = obraDePrueba({ nombre: 'invalida', leccionSugerida: 'gtr.g1.l99' })

      await expect(cargarCatalogoIncluido(base, new Date(), [obraDePrueba(), invalida])).rejects.toThrow(/l99/)

      expect(await base.elementos.get('obra.prueba.gtr')).toBeDefined()
      expect(await base.archivos.get('obra.prueba.gtr')).toBeDefined()
      expect(await base.listasNotas.get('obra.prueba.gtr')).toBeDefined()
      expect(await base.lecciones.count()).toBe(LECCIONES.length)
      expect(await base.elementos.where('tipo').equals('ejercicio').count()).toBe(EJERCICIOS.length)
      expect((await base.paquetes.get('gtr.g1'))?.versionContenido).toBe(versionAnterior)
    })

    it('con una obra instalada y un fallo al guardar en la segunda fase carga las lecciones, no marca la versión y al reintentar queda todo bien', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])
      const versionAnterior = (await base.paquetes.get('gtr.g1'))?.versionContenido
      const nueva = obraDePrueba({ nombre: 'nueva' })
      const guardar = vi.spyOn(base.archivos, 'bulkPut').mockRejectedValueOnce(new Error('no se puede guardar'))

      await expect(cargarCatalogoIncluido(base, new Date(), [obraDePrueba(), nueva])).rejects.toThrow(/no se puede guardar/)

      expect(await base.lecciones.count()).toBe(LECCIONES.length)
      expect(await base.elementos.get('obra.prueba.gtr')).toBeDefined()
      expect(await base.elementos.get('obra.nueva.gtr')).toBeUndefined()
      expect((await base.paquetes.get('gtr.g1'))?.versionContenido).toBe(versionAnterior)
      guardar.mockRestore()
      expect(await cargarCatalogoIncluido(base, new Date(), [obraDePrueba(), nueva])).toBe(true)
      expect(await base.elementos.get('obra.nueva.gtr')).toBeDefined()
      expect(await base.archivos.get('obra.nueva.gtr')).toBeDefined()
      expect(await base.elementos.where('tipo').equals('obra').count()).toBe(2)
    })

    it('al retirar una obra borra su elemento, su archivo y su lista, y conserva su progreso', async () => {
      const base = baseDePrueba()
      await cargarCatalogoIncluido(base, new Date(), [obraDePrueba()])
      const progreso = { elemento: 'obra.prueba.gtr', instrumento: 'gtr' as const, mejorPuntuacion: 90, mejoresEstrellas: 3, superado: true, cambiadoEn: '2026-12-04T10:00:00.000Z' }
      await base.progresoElementos.put(progreso)
      await base.paquetes.update('gtr.g1', { versionContenido: 'antigua' })

      await cargarCatalogoIncluido(base, new Date(), [])

      expect(await base.elementos.get('obra.prueba.gtr')).toBeUndefined()
      expect(await base.archivos.get('obra.prueba.gtr')).toBeUndefined()
      expect(await base.listasNotas.get('obra.prueba.gtr')).toBeUndefined()
      expect(await base.progresoElementos.get('obra.prueba.gtr')).toEqual(progreso)
    })
  })
})
