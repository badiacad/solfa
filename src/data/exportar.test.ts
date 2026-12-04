import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from './base.ts'
import {
  crearExportacion,
  exportarProgreso,
  FORMATO_EXPORTACION,
  nombreArchivoExportacion,
  VERSION_EXPORTACION,
} from './exportar.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-exportar-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

const AHORA = new Date(2026, 11, 4, 9, 5, 7)
const INICIO = '2026-12-03T10:00:00.000Z'

async function llenar(base: BaseSolfa): Promise<void> {
  await base.dispositivo.add({ id: 'disp-1' })
  await base.ajustes.add({ clave: 'tema', valor: 'oscuro', cambiadoEn: INICIO })
  await base.calibraciones.add({ dispositivo: 'disp-1', equipoAudio: 'eq', retardoMs: 80, dispersionMs: 4, fecha: INICIO })
  await base.progresoElementos.add({ elemento: 'e1', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 3, superado: true, cambiadoEn: INICIO })
  await base.progresoLecciones.add({ leccion: 'l1', instrumento: 'gtr', superada: true })
  await base.estadisticasDia.add({ fecha: '2026-12-03', dispositivo: 'disp-1', minutos: 12 })
  await base.puntosDebiles.add({ id: 'gtr.nota.e1', instrumento: 'gtr', tipo: 'nota', elemento: 'e1', veces: 2, ultimaVez: INICIO })
  await base.intentos.add({ id: 'i1', elemento: 'e1', instrumento: 'gtr', modo: 'practica', inicio: INICIO, duracionMs: 1000, tempoPorcentaje: 100, dispositivo: 'disp-1' })
  await base.detalleIntentos.add({ intento: 'i1', inicio: INICIO, notas: [{ i: 0, tono: 'ok', ritmo: 'ok', compas: 1 }] })
  // Lo que no se exporta (V3-D17).
  await base.puntosDebilesOtros.add({ dispositivo: 'otro', id: 'gtr.nota.e2', instrumento: 'gtr', tipo: 'nota', elemento: 'e2', veces: 1, ultimaVez: INICIO })
  await base.sincronizacion.add({ clave: 'estado', pendiente: true, cambiadoEn: INICIO })
  await base.paquetes.add({ id: 'paq', instrumento: 'gtr' } as never)
}

describe('crearExportacion', () => {
  it('devuelve el formato con la cabecera, la fecha de ahora y todas las tablas del progreso', async () => {
    const base = baseDePrueba()
    await llenar(base)

    const exportacion = await crearExportacion(base, AHORA)

    expect(exportacion.formato).toBe(FORMATO_EXPORTACION)
    expect(exportacion.version).toBe(VERSION_EXPORTACION)
    expect(exportacion.exportado).toBe(AHORA.toISOString())
    expect(exportacion.dispositivo).toBe('disp-1')
    expect(exportacion.ajustes).toEqual([{ clave: 'tema', valor: 'oscuro', cambiadoEn: INICIO }])
    expect(exportacion.calibraciones).toHaveLength(1)
    expect(exportacion.progresoElementos).toHaveLength(1)
    expect(exportacion.progresoLecciones).toHaveLength(1)
    expect(exportacion.estadisticasDia).toHaveLength(1)
    expect(exportacion.puntosDebiles).toHaveLength(1)
    expect(exportacion.intentos).toHaveLength(1)
    expect(exportacion.detalleIntentos).toHaveLength(1)
  })

  it('no incluye puntosDebilesOtros, sincronizacion ni el catálogo', async () => {
    const base = baseDePrueba()
    await llenar(base)

    const claves = Object.keys(await crearExportacion(base, AHORA))

    expect(claves).not.toContain('puntosDebilesOtros')
    expect(claves).not.toContain('sincronizacion')
    expect(claves).not.toContain('paquetes')
    expect(claves).not.toContain('importadas')
  })

  it('con la base vacía devuelve listas vacías', async () => {
    const exportacion = await crearExportacion(baseDePrueba(), AHORA)

    expect(exportacion).toMatchObject({
      formato: FORMATO_EXPORTACION,
      version: 1,
      ajustes: [],
      calibraciones: [],
      progresoElementos: [],
      progresoLecciones: [],
      estadisticasDia: [],
      puntosDebiles: [],
      intentos: [],
      detalleIntentos: [],
    })
  })

  it('con la base vacía crea y exporta el id del dispositivo (UUID)', async () => {
    const base = baseDePrueba()

    const exportacion = await crearExportacion(base, AHORA)

    expect(exportacion.dispositivo).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(await base.dispositivo.toArray()).toEqual([{ id: exportacion.dispositivo }])
  })

  it('no escribe nada más en la base', async () => {
    const base = baseDePrueba()

    await crearExportacion(base, AHORA)

    expect(await base.ajustes.count()).toBe(0)
    expect(await base.intentos.count()).toBe(0)
  })
})

describe('nombreArchivoExportacion', () => {
  it('usa la fecha local con ceros a la izquierda', () => {
    expect(nombreArchivoExportacion(AHORA)).toBe('solfa-2026-12-04.json')
    expect(nombreArchivoExportacion(new Date(2027, 0, 9))).toBe('solfa-2027-01-09.json')
  })
})

describe('exportarProgreso', () => {
  it('entrega al descargador el nombre y un JSON con el formato', async () => {
    const base = baseDePrueba()
    await llenar(base)
    const descargar = vi.fn()

    await exportarProgreso(base, AHORA, descargar)

    expect(descargar).toHaveBeenCalledTimes(1)
    const [nombre, contenido] = descargar.mock.calls[0] as [string, string]
    expect(nombre).toBe('solfa-2026-12-04.json')
    expect(JSON.parse(contenido)).toMatchObject({ formato: 'solfa-exportacion', version: 1, dispositivo: 'disp-1' })
  })

  it('si la lectura falla, rechaza y no descarga', async () => {
    const base = baseDePrueba()
    await base.open()
    base.close()
    const descargar = vi.fn()

    await expect(exportarProgreso(base, AHORA, descargar)).rejects.toMatchObject({ name: 'DatabaseClosedError' })
    expect(descargar).not.toHaveBeenCalled()
  })
})
