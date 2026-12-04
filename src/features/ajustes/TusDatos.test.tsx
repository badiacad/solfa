// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import * as moduloImportar from '../../data/importar.ts'
import { TAMANO_MAXIMO_IMPORTACION } from '../../data/importar.ts'
import { TusDatos } from './TusDatos.tsx'

const pedirSincronizacion = vi.fn()
vi.mock('../../sync/usePedirSincronizacion.ts', () => ({ usePedirSincronizacion: () => pedirSincronizacion }))
// `importar` espiable: por defecto llama al real.
const { importarEspia } = vi.hoisted(() => ({ importarEspia: vi.fn() }))
vi.mock('../../data/importar.ts', async (original) => ({ ...(await original<typeof moduloImportar>()), importar: importarEspia }))

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

beforeEach(async () => {
  const real = await vi.importActual<typeof moduloImportar>('../../data/importar.ts')
  importarEspia.mockReset()
  importarEspia.mockImplementation(real.importar)
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  pedirSincronizacion.mockReset()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

function montar(base: BaseSolfa, descargar: () => void) {
  render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <TusDatos ahora={() => new Date(2026, 11, 4)} descargar={descargar} />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-tus-datos-${contador}`)
  abiertas.push(base)
  return base
}

describe('TusDatos', () => {
  it('al pulsar exporta con el nombre del día y vuelve a activar el botón', async () => {
    const descargar = vi.fn()
    montar(baseDePrueba(), descargar)

    const boton = screen.getByRole('button', { name: 'Descargar' })
    fireEvent.click(boton)
    expect((boton as HTMLButtonElement).disabled).toBe(true)

    await waitFor(() => expect(descargar).toHaveBeenCalledWith('solfa-2026-12-04.json', expect.any(String)))
    await waitFor(() => expect((boton as HTMLButtonElement).disabled).toBe(false))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('si falla, avisa sin registrar datos y deja volver a intentarlo', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const descargar = vi.fn(() => {
      throw new Error('contenido-secreto')
    })
    montar(baseDePrueba(), descargar)

    fireEvent.click(screen.getByRole('button', { name: 'Descargar' }))

    expect((await screen.findByRole('alert')).textContent).toBe('No se ha podido exportar. Inténtalo de nuevo.')
    expect((screen.getByRole('button', { name: 'Descargar' }) as HTMLButtonElement).disabled).toBe(false)
    expect(JSON.stringify(error.mock.calls)).not.toContain('contenido-secreto')
  })

  it('dos clics seguidos lanzan una sola exportación', async () => {
    const descargar = vi.fn()
    montar(baseDePrueba(), descargar)

    const boton = screen.getByRole('button', { name: 'Descargar' })
    fireEvent.click(boton)
    fireEvent.click(boton)

    await waitFor(() => expect((boton as HTMLButtonElement).disabled).toBe(false))
    expect(descargar).toHaveBeenCalledTimes(1)
  })
})

const FECHA = '2026-12-03T10:00:00.000Z'
const DISPOSITIVO = '11111111-1111-4111-8111-111111111111'
const INTENTO = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function archivoExportado(cambios: Record<string, unknown> = {}): File {
  const contenido = {
    formato: 'solfa-exportacion',
    version: 1,
    exportado: FECHA,
    dispositivo: DISPOSITIVO,
    ajustes: [],
    calibraciones: [],
    progresoElementos: [],
    progresoLecciones: [{ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' }],
    estadisticasDia: [],
    puntosDebiles: [],
    intentos: [{ id: INTENTO, elemento: 'gtr.g1.e01', instrumento: 'gtr', modo: 'practica', inicio: FECHA, duracionMs: 1000, tempoPorcentaje: 100, dispositivo: DISPOSITIVO }],
    detalleIntentos: [],
    ...cambios,
  }
  return new File([JSON.stringify(contenido)], 'solfa-2026-12-03.json', { type: 'application/json' })
}

function elegirArchivo(archivo: File) {
  const entrada = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(entrada, { target: { files: [archivo] } })
}

describe('TusDatos · importar', () => {
  it('la entrada solo acepta JSON', () => {
    montar(baseDePrueba(), vi.fn())

    expect(document.querySelector('input[type="file"]')?.getAttribute('accept')).toBe('application/json,.json')
  })

  it('un archivo mayor que el tope se rechaza sin leerlo', async () => {
    montar(baseDePrueba(), vi.fn())
    const archivo = archivoExportado()
    Object.defineProperty(archivo, 'size', { value: TAMANO_MAXIMO_IMPORTACION + 1 })
    const leer = vi.spyOn(archivo, 'text')

    elegirArchivo(archivo)

    expect((await screen.findByRole('alert')).textContent).toBe('El archivo pasa de 64 MB. Elige una exportación de Solfa.')
    expect(leer).not.toHaveBeenCalled()
  })

  it('enseña el resumen y, al cancelar, no cambia nada', async () => {
    const base = baseDePrueba()
    montar(base, vi.fn())

    elegirArchivo(archivoExportado())

    expect(await screen.findByText(/lecciones superadas: 1 · elementos con progreso: 0 · días con estadística: 0 · intentos: 1\./)).toBeTruthy()
    expect(screen.getByText(/3 de diciembre de 2026/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
    expect(await base.intentos.count()).toBe(0)
    expect(await base.progresoLecciones.count()).toBe(0)
    expect(await base.sincronizacion.count()).toBe(0)
    expect(pedirSincronizacion).not.toHaveBeenCalled()
  })

  it('al confirmar fusiona, dice lo añadido y pide sincronizar', async () => {
    const base = baseDePrueba()
    montar(base, vi.fn())

    elegirArchivo(archivoExportado())
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))

    expect((await screen.findByRole('status')).textContent).toBe('Progreso importado: 1 intento nuevo.')
    expect(await base.intentos.count()).toBe(1)
    expect(await base.progresoLecciones.get('gtr.g1.l01')).toMatchObject({ superada: true })
    expect(pedirSincronizacion).toHaveBeenCalledTimes(1)
  })

  it('si la importación no cambia nada, no pide sincronizar', async () => {
    const base = baseDePrueba()
    montar(base, vi.fn())

    elegirArchivo(archivoExportado())
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))
    expect((await screen.findByRole('status')).textContent).toBe('Progreso importado: 1 intento nuevo.')
    elegirArchivo(archivoExportado())
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))

    expect((await screen.findByRole('status')).textContent).toBe('Progreso importado: 0 intentos nuevos.')
    expect(pedirSincronizacion).toHaveBeenCalledTimes(1)
  })

  it('si solo trae intentos (no se suben), importa sin pedir sincronizar', async () => {
    const base = baseDePrueba()
    montar(base, vi.fn())

    elegirArchivo(archivoExportado({ progresoLecciones: [] }))
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))

    expect((await screen.findByRole('status')).textContent).toBe('Progreso importado: 1 intento nuevo.')
    expect(await base.intentos.count()).toBe(1)
    expect(await base.sincronizacion.count()).toBe(0)
    expect(pedirSincronizacion).not.toHaveBeenCalled()
  })

  it('dos clics en «Importar» antes de repintar lanzan una sola importación', async () => {
    importarEspia.mockReturnValue(new Promise(() => {}))
    montar(baseDePrueba(), vi.fn())

    elegirArchivo(archivoExportado())
    const boton = await screen.findByRole('button', { name: 'Importar' })
    // Dentro de un mismo `act` React no repinta entre los dos clics: el segundo ve aún la fase `confirmar`.
    act(() => {
      boton.click()
      boton.click()
    })

    expect(importarEspia).toHaveBeenCalledTimes(1)
  })

  it('si leer el archivo falla, lo dice sin registrar el error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    montar(baseDePrueba(), vi.fn())
    const archivo = archivoExportado()
    vi.spyOn(archivo, 'text').mockRejectedValue(new Error('secreto'))

    elegirArchivo(archivo)

    expect((await screen.findByRole('alert')).textContent).toBe('No se ha podido importar y no se ha cambiado nada. Inténtalo de nuevo.')
    expect(JSON.stringify(error.mock.calls)).not.toContain('secreto')
    expect(importarEspia).not.toHaveBeenCalled()
  })

  it('tras cancelar se puede volver a elegir el mismo archivo', async () => {
    montar(baseDePrueba(), vi.fn())
    const archivo = archivoExportado()

    elegirArchivo(archivo)
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).value).toBe('')
    elegirArchivo(archivo)

    expect(await screen.findByRole('button', { name: 'Importar' })).toBeTruthy()
  })

  it('si lo importado no cabría en la nube, lo dice y no pide sincronizar', async () => {
    importarEspia.mockResolvedValue({ ok: false, codigo: 'noCabe' })
    montar(baseDePrueba(), vi.fn())

    elegirArchivo(archivoExportado())
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Con este archivo tu progreso no cabría en la nube y dejaría de sincronizarse. No se ha cambiado nada.',
    )
    expect(pedirSincronizacion).not.toHaveBeenCalled()
  })

  it('si todas las filas son inválidas, dice cuántas', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    montar(baseDePrueba(), vi.fn())

    elegirArchivo(archivoExportado({ ajustes: [{ clave: 'x' }], progresoLecciones: [{ leccion: 'y' }], intentos: [] }))

    expect((await screen.findByRole('alert')).textContent).toBe('El archivo no trae progreso que importar: 2 filas no son válidas.')
  })

  it('avisa del número de filas que se descartarán', async () => {
    montar(baseDePrueba(), vi.fn())

    elegirArchivo(archivoExportado({ ajustes: [{ clave: 'x' }, { clave: 'y' }] }))

    expect(await screen.findByText('Se descartarán 2 filas no válidas o repetidas.')).toBeTruthy()
  })

  it.each([
    ['no es JSON', new File(['{ secreto'], 'a.json'), 'El archivo no es una exportación de Solfa. Elige el archivo .json que descargaste.'],
    ['otra versión', archivoExportado({ version: 2 }), 'Esta versión de Solfa no entiende el archivo. Elige una exportación de Solfa.'],
    ['vacío', new File([''], 'a.json'), 'El archivo no trae progreso que importar.'],
  ])('%s: error traducido, sin enseñar ni registrar el contenido', async (_caso, archivo, texto) => {
    const consola = vi.spyOn(console, 'warn').mockImplementation(() => {})
    montar(baseDePrueba(), vi.fn())

    elegirArchivo(archivo)

    expect((await screen.findByRole('alert')).textContent).toBe(texto)
    expect(JSON.stringify(consola.mock.calls)).not.toContain('secreto')
  })

  it('si la importación falla, lo dice y no pide sincronizar', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const base = baseDePrueba()
    vi.spyOn(base.intentos, 'bulkAdd').mockRejectedValue(new Error('secreto'))
    montar(base, vi.fn())

    elegirArchivo(archivoExportado())
    fireEvent.click(await screen.findByRole('button', { name: 'Importar' }))

    expect((await screen.findByRole('alert')).textContent).toBe('No se ha podido importar y no se ha cambiado nada. Inténtalo de nuevo.')
    expect(await base.progresoLecciones.count()).toBe(0)
    expect(pedirSincronizacion).not.toHaveBeenCalled()
    expect(JSON.stringify(error.mock.calls)).not.toContain('secreto')
  })
})
