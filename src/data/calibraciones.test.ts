import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import type { ResultadoCalibracion } from '../audio/calibracion/calibracion.ts'
import { crearBase, type BaseSolfa } from './base.ts'
import { guardarCalibracion, LONGITUD_MAXIMA_ID, leerCalibracion } from './calibraciones.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-calibraciones-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

const VALIDA: ResultadoCalibracion = { retardoMs: 150, dispersionMs: 4, pares: 8, valida: true }
const FECHA = new Date('2026-11-27T10:00:00Z')

describe('calibraciones (R-CAL-2)', () => {
  it('sin calibración guardada no devuelve nada', async () => {
    expect(await leerCalibracion(baseDePrueba(), 'movil', 'altavoz')).toBeUndefined()
  })

  it('guarda y lee la de ese dispositivo y equipo', async () => {
    const base = baseDePrueba()
    await guardarCalibracion(base, 'movil', 'altavoz', VALIDA, FECHA)

    expect(await leerCalibracion(base, 'movil', 'altavoz')).toEqual({
      dispositivo: 'movil',
      equipoAudio: 'altavoz',
      retardoMs: 150,
      dispersionMs: 4,
      fecha: '2026-11-27T10:00:00.000Z',
    })
  })

  it('cada equipo de audio tiene la suya', async () => {
    const base = baseDePrueba()
    await guardarCalibracion(base, 'movil', 'altavoz', VALIDA, FECHA)
    await guardarCalibracion(base, 'movil', 'bluetooth', { ...VALIDA, retardoMs: 280 }, FECHA)

    expect((await leerCalibracion(base, 'movil', 'altavoz'))?.retardoMs).toBe(150)
    expect((await leerCalibracion(base, 'movil', 'bluetooth'))?.retardoMs).toBe(280)
  })

  it('repetir la calibración sustituye la anterior', async () => {
    const base = baseDePrueba()
    await guardarCalibracion(base, 'movil', 'altavoz', VALIDA, FECHA)
    await guardarCalibracion(base, 'movil', 'altavoz', { ...VALIDA, retardoMs: 120 }, FECHA)

    expect((await leerCalibracion(base, 'movil', 'altavoz'))?.retardoMs).toBe(120)
    expect(await base.calibraciones.count()).toBe(1)
  })

  it('no guarda una calibración que hay que repetir', async () => {
    const base = baseDePrueba()

    await expect(guardarCalibracion(base, 'movil', 'altavoz', { ...VALIDA, valida: false, motivo: 'irregular' })).rejects.toThrow(RangeError)
    expect(await base.calibraciones.count()).toBe(0)
  })

  it('no guarda un retardo fuera de rango', async () => {
    await expect(guardarCalibracion(baseDePrueba(), 'movil', 'altavoz', { ...VALIDA, retardoMs: Number.NaN })).rejects.toThrow(RangeError)
  })

  it('no guarda con un identificador vacío o demasiado largo', async () => {
    const base = baseDePrueba()

    await expect(guardarCalibracion(base, '', 'altavoz', VALIDA)).rejects.toThrow(RangeError)
    await expect(guardarCalibracion(base, 'movil', 'x'.repeat(LONGITUD_MAXIMA_ID + 1), VALIDA)).rejects.toThrow(RangeError)
    expect(await base.calibraciones.count()).toBe(0)
  })

  it('devuelve solo los campos del esquema y descarta lo guardado sin fecha', async () => {
    const base = baseDePrueba()
    const guardada = { dispositivo: 'movil', equipoAudio: 'altavoz', retardoMs: 150, dispersionMs: 4, fecha: 'f', extra: 1 }
    await base.calibraciones.put(guardada)
    await base.calibraciones.put({ ...guardada, equipoAudio: 'bt', fecha: undefined as unknown as string })

    expect(await leerCalibracion(base, 'movil', 'altavoz')).not.toHaveProperty('extra')
    expect(await leerCalibracion(base, 'movil', 'bt')).toBeUndefined()
  })

  it('lo guardado que no es válido se ignora', async () => {
    const base = baseDePrueba()
    await base.calibraciones.put({ dispositivo: 'movil', equipoAudio: 'altavoz', retardoMs: -5, dispersionMs: 0, fecha: '' })

    expect(await leerCalibracion(base, 'movil', 'altavoz')).toBeUndefined()
  })
})
