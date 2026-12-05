import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Puntuacion } from '../evaluacion/puntuacion.ts'
import { validarIntento, validarProgresoElemento } from '../sync/validar.ts'
import { crearBase, type BaseSolfa } from './base.ts'
import { CLAVE_ESTADO_SINCRONIZACION, type Leccion, type ProgresoLeccion } from './esquema.ts'
import { fechaLocal } from './estadisticas.ts'
import { guardarIntento, NOTAS_MAXIMAS_DETALLE, type NuevoIntento } from './intentos.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-intentos-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

const AHORA = new Date('2026-11-27T10:05:00Z')
const INICIO = new Date('2026-11-27T10:04:00Z')

function leccion(id: string, orden: number, elementos: string[], objetivoEstrellas = 2): Leccion {
  return { id, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, orden, claveTitulo: `${id}.titulo`, objetivoEstrellas, elementos }
}

function puntuacion(total: number, estrellas: number, ritmoPuntuado = true): Puntuacion {
  return { total, notas: total, ritmo: total, ritmoPuntuado, estrellas }
}

function actuacion(elemento: string, p: Puntuacion, extra: Partial<NuevoIntento> = {}): NuevoIntento {
  return {
    elemento,
    instrumento: 'gtr',
    modo: 'actuacion',
    inicio: INICIO,
    duracionMs: 60_000,
    tempoPorcentaje: 100,
    puntuacion: p,
    calibracionMs: 120,
    notas: [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }],
    ...extra,
  }
}

function practica(elemento: string, extra: Partial<NuevoIntento> = {}): NuevoIntento {
  return {
    elemento,
    instrumento: 'gtr',
    modo: 'practica',
    inicio: INICIO,
    duracionMs: 240_000,
    tempoPorcentaje: 70,
    calibracionMs: null,
    notas: [{ i: 3, tono: 'equivocada', ritmo: 'noExigido', compas: 2 }],
    ...extra,
  }
}

async function conLecciones(...lecciones: Leccion[]): Promise<BaseSolfa> {
  const base = baseDePrueba()
  await base.lecciones.bulkAdd(lecciones)
  return base
}

let ids = 0
const crearId = () => `intento-${++ids}`

describe('guardarIntento (M4)', () => {
  it('una obra guarda su intento y sus estrellas sin superar ninguna lección (V4-D4)', async () => {
    const id = 'obra.oda-a-la-alegria.gtr'
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    await base.elementos.put({ id, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'obra', listaNotas: id })

    const guardado = await guardarIntento(base, actuacion(id, puntuacion(95, 3)), AHORA, crearId)

    expect(guardado.leccionesSuperadas).toEqual([])
    expect(await base.progresoLecciones.count()).toBe(0)
    expect((await base.progresoElementos.get(id))?.mejoresEstrellas).toBe(3)
    expect(await base.intentos.get(guardado.id)).toMatchObject({ elemento: id, modo: 'actuacion', estrellas: 3 })
  })

  it('la práctica de una obra guarda el intento y sus fallos, y no toca su progreso', async () => {
    const id = 'obra.oda-a-la-alegria.gtr'
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    await base.elementos.put({ id, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'obra', listaNotas: id })

    const guardado = await guardarIntento(base, practica(id), AHORA, crearId)

    expect(guardado).toMatchObject({ estrellasAntes: 0, mejoresEstrellas: 0, leccionesSuperadas: [] })
    expect(await base.progresoElementos.count()).toBe(0)
    expect((await base.detalleIntentos.get(guardado.id))?.notas).toEqual([{ i: 3, tono: 'equivocada', ritmo: 'noExigido', compas: 2 }])
  })

  it('devuelve las mejores estrellas contando este intento y sin bajarlas', async () => {
    const id = 'obra.oda-a-la-alegria.gtr'
    const base = await conLecciones()
    await guardarIntento(base, actuacion(id, puntuacion(95, 3)), AHORA, crearId)

    expect((await guardarIntento(base, actuacion(id, puntuacion(65, 1)), AHORA, crearId)).mejoresEstrellas).toBe(3)
  })

  it('el intento y el progreso de una obra pasan la validación de la sincronización', async () => {
    const id = 'obra.oda-a-la-alegria.gtr'
    const base = await conLecciones()

    const guardado = await guardarIntento(base, actuacion(id, puntuacion(95, 3)), AHORA)

    expect(validarIntento(await base.intentos.get(guardado.id), AHORA)).not.toBeNull()
    expect(validarProgresoElemento(await base.progresoElementos.get(id), AHORA)).not.toBeNull()
  })

  it('guarda el intento de actuación con su detalle y el dispositivo', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(83, 2)), AHORA, crearId)

    const intento = await base.intentos.get(guardado.id)
    expect(intento).toMatchObject({
      elemento: 'e1',
      modo: 'actuacion',
      inicio: INICIO.toISOString(),
      duracionMs: 60_000,
      tempoPorcentaje: 100,
      puntuacion: 83,
      estrellas: 2,
      desglose: { notas: 83, ritmo: 83 },
      calibracionMs: 120,
    })
    expect(intento?.dispositivo).toBe((await base.dispositivo.toCollection().first())?.id)
    expect((await base.detalleIntentos.get(guardado.id))?.notas).toEqual([{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }])
  })

  it('marca la sincronización como pendiente y conserva la última sincronización y el último error', async () => {
    const base = baseDePrueba()
    await base.sincronizacion.put({
      clave: CLAVE_ESTADO_SINCRONIZACION,
      pendiente: false,
      ultimaSincronizacion: '2026-11-01T00:00:00.000Z',
      ultimoError: 'red',
      cambiadoEn: '2026-11-01T00:00:00.000Z',
    })

    await guardarIntento(base, practica('gtr.g1.e01'), AHORA)

    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toEqual({
      clave: CLAVE_ESTADO_SINCRONIZACION,
      pendiente: true,
      ultimaSincronizacion: '2026-11-01T00:00:00.000Z',
      ultimoError: 'red',
      cambiadoEn: AHORA.toISOString(),
    })
  })

  it('sin estado previo lo crea pendiente, y si el guardado falla no lo deja marcado', async () => {
    const base = baseDePrueba()
    await expect(guardarIntento(base, practica('gtr.g1.e01', { tempoPorcentaje: 0 }), AHORA)).rejects.toThrow()
    expect(await base.sincronizacion.count()).toBe(0)

    await guardarIntento(base, practica('gtr.g1.e01'), AHORA)

    expect(await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true })
  })

  it('sin calibración no guarda retardo (R-CAL-4)', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(100, 3, false), { calibracionMs: null }), AHORA, crearId)

    expect((await base.intentos.get(guardado.id))?.calibracionMs).toBeUndefined()
  })

  it('guarda la mejor puntuación y las mejores estrellas, sin bajarlas con un intento peor', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1', 'e2']))
    await guardarIntento(base, actuacion('e1', puntuacion(90, 2)), AHORA, crearId)
    const peor = await guardarIntento(base, actuacion('e1', puntuacion(40, 0)), AHORA, crearId)

    expect(peor.estrellasAntes).toBe(2)
    expect(peor.objetivoConseguido).toBe(false)
    expect(await base.progresoElementos.get('e1')).toMatchObject({
      mejorPuntuacion: 90,
      mejoresEstrellas: 2,
      superado: true,
      superadoEn: AHORA.toISOString(),
    })
    expect(await base.intentos.count()).toBe(2)
  })

  it('el ejercicio no queda superado por debajo del objetivo de su lección (R-PROG-2)', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1'], 3))
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(90, 2)), AHORA, crearId)

    expect(guardado).toMatchObject({ objetivo: 3, objetivoConseguido: false, leccionesSuperadas: [] })
    expect((await base.progresoElementos.get('e1'))?.superado).toBe(false)
  })

  it('supera la lección cuando todos sus ejercicios llegan al objetivo (R-PROG-1)', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1', 'e2']), leccion('l2', 2, ['e3']))

    const primero = await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)
    expect(primero.leccionesSuperadas).toEqual([])
    expect(await base.progresoLecciones.get('l1')).toBeUndefined()

    const segundo = await guardarIntento(base, actuacion('e2', puntuacion(96, 3)), AHORA, crearId)
    expect(segundo).toMatchObject({ objetivoConseguido: true, leccionesSuperadas: ['l1'] })
    expect(await base.progresoLecciones.get('l1')).toEqual({
      leccion: 'l1',
      instrumento: 'gtr',
      superada: true,
      superadaEn: AHORA.toISOString(),
      como: 'leccion',
    })
    expect(await base.progresoLecciones.get('l2')).toBeUndefined()
  })

  describe('prueba de nivel (R-PROG-3)', () => {
    const EJERCICIOS_PRUEBA = ['e1', 'e2', 'e3', 'e4']

    async function conPrueba(...lecciones: Leccion[]): Promise<BaseSolfa> {
      const base = await conLecciones(...lecciones)
      await base.pruebasNivel.put({
        id: 'gtr.g1.prueba',
        paquete: 'gtr.g1',
        instrumento: 'gtr',
        grado: 1,
        elementos: EJERCICIOS_PRUEBA,
        objetivoEstrellas: 2,
      })
      return base
    }
    const grado = () => [leccion('l1', 1, ['a1']), leccion('l2', 2, ['a2']), leccion('l3', 3, ['a3'])]

    it('con 3 de 4 ejercicios no supera nada', async () => {
      const base = await conPrueba(...grado())
      for (const id of EJERCICIOS_PRUEBA.slice(0, 3)) await guardarIntento(base, actuacion(id, puntuacion(85, 2)), AHORA, crearId)

      expect(await base.progresoLecciones.count()).toBe(0)
    })

    it('con los 4 en ★★ supera todas las lecciones del grado como prueba', async () => {
      const base = await conPrueba(...grado())
      for (const id of EJERCICIOS_PRUEBA.slice(0, 3)) await guardarIntento(base, actuacion(id, puntuacion(85, 2)), AHORA, crearId)

      const ultimo = await guardarIntento(base, actuacion('e4', puntuacion(85, 2)), AHORA, crearId)

      expect([...ultimo.leccionesSuperadas].sort()).toEqual(['l1', 'l2', 'l3'])
      expect(await base.progresoLecciones.get('l2')).toEqual({
        leccion: 'l2',
        instrumento: 'gtr',
        superada: true,
        superadaEn: AHORA.toISOString(),
        como: 'prueba',
      })
    })

    it('una lección ya superada por lección conserva su origen y no se repite', async () => {
      const base = await conPrueba(...grado())
      await base.progresoLecciones.put({ leccion: 'l1', instrumento: 'gtr', superada: true, superadaEn: '2026-01-01T00:00:00.000Z', como: 'leccion' })
      for (const id of EJERCICIOS_PRUEBA) await guardarIntento(base, actuacion(id, puntuacion(85, 2)), AHORA, crearId)

      expect((await base.progresoLecciones.get('l1'))?.como).toBe('leccion')
      expect((await base.progresoLecciones.get('l3'))?.como).toBe('prueba')
    })

    it('la práctica no cuenta y la actuación por debajo del objetivo tampoco', async () => {
      const base = await conPrueba(...grado())
      for (const id of EJERCICIOS_PRUEBA.slice(0, 3)) await guardarIntento(base, actuacion(id, puntuacion(85, 2)), AHORA, crearId)

      await guardarIntento(base, practica('e4'), AHORA, crearId)
      await guardarIntento(base, actuacion('e4', puntuacion(60, 1)), AHORA, crearId)

      expect(await base.progresoLecciones.count()).toBe(0)
    })

    it('un ejercicio ajeno a la prueba no la evalúa', async () => {
      const base = await conPrueba(...grado())
      await base.progresoElementos.bulkPut(
        EJERCICIOS_PRUEBA.map((elemento) => ({
          elemento,
          instrumento: 'gtr' as const,
          mejorPuntuacion: 90,
          mejoresEstrellas: 3,
          superado: true,
          cambiadoEn: AHORA.toISOString(),
        })),
      )

      await guardarIntento(base, actuacion('a1', puntuacion(85, 2)), AHORA, crearId)

      expect((await base.progresoLecciones.toArray()).map((p) => p.leccion)).toEqual(['l1'])
    })

    it('si el guardado falla no cambia nada (transacción)', async () => {
      const base = await conPrueba(...grado())
      for (const id of EJERCICIOS_PRUEBA.slice(0, 3)) await guardarIntento(base, actuacion(id, puntuacion(85, 2)), AHORA, crearId)
      // Falla justo la escritura de las lecciones superadas por la prueba (`como: 'prueba'`).
      const guardarFilas = base.progresoLecciones.bulkPut.bind(base.progresoLecciones) as (filas: ProgresoLeccion[]) => Promise<unknown>
      vi.spyOn(base.progresoLecciones, 'bulkPut').mockImplementation(((filas: ProgresoLeccion[]) =>
        filas.some((fila) => fila.como === 'prueba') ? Promise.reject(new Error('fallo de prueba')) : guardarFilas(filas)) as never)

      await expect(guardarIntento(base, actuacion('e4', puntuacion(85, 2)), AHORA, crearId)).rejects.toThrow('fallo de prueba')

      expect(await base.progresoLecciones.count()).toBe(0)
      expect(await base.progresoElementos.get('e4')).toBeUndefined()
      expect(await base.intentos.count()).toBe(3)
    })
  })

  it('una lección ya superada no se vuelve a superar ni cambia su fecha', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)
    const otra = await guardarIntento(base, actuacion('e1', puntuacion(99, 3)), new Date('2026-11-28T10:00:00Z'), crearId)

    expect(otra.leccionesSuperadas).toEqual([])
    expect((await base.progresoLecciones.get('l1'))?.superadaEn).toBe(AHORA.toISOString())
  })

  it('la práctica guarda el intento y sus fallos, pero no toca el progreso (R-PRAC-2)', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    const guardado = await guardarIntento(base, practica('e1'), AHORA, crearId)

    expect(guardado).toMatchObject({ objetivoConseguido: false, leccionesSuperadas: [] })
    const intento = await base.intentos.get(guardado.id)
    expect(intento).toMatchObject({ modo: 'practica', tempoPorcentaje: 70, duracionMs: 240_000 })
    expect(intento?.puntuacion).toBeUndefined()
    expect((await base.detalleIntentos.get(guardado.id))?.notas).toHaveLength(1)
    expect(await base.progresoElementos.count()).toBe(0)
  })

  it('un ejercicio sin lección usa el objetivo por defecto', async () => {
    const base = baseDePrueba()
    const guardado = await guardarIntento(base, actuacion('suelto', puntuacion(85, 2)), AHORA, crearId)

    expect(guardado).toMatchObject({ objetivo: 2, objetivoConseguido: true, leccionesSuperadas: [] })
  })

  it('una lección con objetivo no válido no se supera, pero el intento se guarda', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1'], 7))
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(99, 3)), AHORA, crearId)

    expect(guardado.leccionesSuperadas).toEqual([])
    expect(await base.intentos.count()).toBe(1)
  })

  it.each<[string, NuevoIntento]>([
    ['sin elemento', actuacion('', puntuacion(80, 2))],
    ['inicio no válido', actuacion('e1', puntuacion(80, 2), { inicio: new Date(Number.NaN) })],
    ['duración negativa', actuacion('e1', puntuacion(80, 2), { duracionMs: -1 })],
    ['tempo fuera de rango', actuacion('e1', puntuacion(80, 2), { tempoPorcentaje: 0 })],
    ['retardo no finito', actuacion('e1', puntuacion(80, 2), { calibracionMs: Number.NaN })],
    ['actuación sin puntuación', actuacion('e1', puntuacion(80, 2), { puntuacion: undefined })],
    ['puntuación fuera de rango', actuacion('e1', puntuacion(120, 3))],
    ['estrellas no enteras', actuacion('e1', puntuacion(80, 1.5))],
    ['estrellas que no cuadran con el total', actuacion('e1', puntuacion(40, 3))],
    ['modo desconocido', actuacion('e1', puntuacion(80, 2), { modo: 'otro' as NuevoIntento['modo'] })],
    ['instrumento desconocido', actuacion('e1', puntuacion(80, 2), { instrumento: 'arpa' as NuevoIntento['instrumento'] })],
    ['retardo fuera de rango', actuacion('e1', puntuacion(80, 2), { calibracionMs: 5000 })],
    ['notas que no son una lista', actuacion('e1', puntuacion(80, 2), { notas: null as unknown as NuevoIntento['notas'] })],
    ['una nota mal formada', actuacion('e1', puntuacion(80, 2), { notas: [{ i: -1, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }] })],
    [
      'demasiadas notas',
      actuacion('e1', puntuacion(80, 2), {
        notas: Array.from({ length: NOTAS_MAXIMAS_DETALLE + 1 }, (_, i) => ({ i, tono: 'correcta', ritmo: 'aTiempo', compas: 1 })),
      }),
    ],
    ['práctica con puntuación', practica('e1', { puntuacion: puntuacion(80, 2) })],
  ])('rechaza un intento mal formado (%s) sin guardar nada', async (_, nuevo) => {
    const base = baseDePrueba()

    await expect(guardarIntento(base, nuevo, AHORA, crearId)).rejects.toThrow(RangeError)
    expect(await base.intentos.count()).toBe(0)
  })

  it('si falla al final no deja nada guardado (transacción)', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    vi.spyOn(base.progresoLecciones, 'bulkPut').mockRejectedValueOnce(new Error('fallo de prueba'))

    await expect(guardarIntento(base, actuacion('e1', puntuacion(99, 3)), AHORA, crearId)).rejects.toThrow('fallo de prueba')
    expect(await base.intentos.count()).toBe(0)
    expect(await base.detalleIntentos.count()).toBe(0)
    expect(await base.progresoElementos.count()).toBe(0)
    expect(await base.progresoLecciones.count()).toBe(0)
  })

  it('un progreso previo corrupto cuenta como 0 y se corrige', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1']))
    await base.progresoElementos.put({
      elemento: 'e1',
      instrumento: 'gtr',
      mejorPuntuacion: Number.NaN,
      mejoresEstrellas: 9,
      superado: false,
      cambiadoEn: 'x',
    })
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)

    expect(guardado.estrellasAntes).toBe(0)
    expect(await base.progresoElementos.get('e1')).toMatchObject({ mejorPuntuacion: 85, mejoresEstrellas: 2 })
  })

  it('una lección corrupta se ignora sin perder el intento', async () => {
    const rota = { ...leccion('rota', 2, []), elementos: 'e1' as unknown as string[] }
    const base = await conLecciones(leccion('l1', 1, ['e1']), rota)
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)

    expect(guardado.leccionesSuperadas).toEqual(['l1'])
  })

  it('un ejercicio en dos lecciones supera cada una con su propio objetivo', async () => {
    const base = await conLecciones(leccion('l1', 1, ['e1'], 2), leccion('l2', 2, ['e1'], 3))
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)

    expect(guardado).toMatchObject({ objetivo: 2, objetivoConseguido: true, leccionesSuperadas: ['l1'] })
  })

  it('guarda solo los campos conocidos de cada nota', async () => {
    const base = baseDePrueba()
    const notas = [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1, sobra: 'x' }]
    const guardado = await guardarIntento(base, actuacion('e1', puntuacion(85, 2), { notas }), AHORA, crearId)

    expect((await base.detalleIntentos.get(guardado.id))?.notas).toEqual([{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }])
  })

  describe('minutos del día (R-STAT-1)', () => {
    const dispositivoDe = async (base: BaseSolfa) => (await base.dispositivo.toCollection().first())?.id ?? ''

    it('la actuación suma su duración al día local y al dispositivo', async () => {
      const base = baseDePrueba()
      await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)

      expect(await base.estadisticasDia.get([fechaLocal(INICIO), await dispositivoDe(base)])).toMatchObject({ minutos: 1 })
    })

    it('la práctica suma igual', async () => {
      const base = baseDePrueba()
      await guardarIntento(base, practica('e1'), AHORA, crearId)

      expect(await base.estadisticasDia.get([fechaLocal(INICIO), await dispositivoDe(base)])).toMatchObject({ minutos: 4 })
    })

    it('dos intentos el mismo día se acumulan, con decimales', async () => {
      const base = baseDePrueba()
      await guardarIntento(base, actuacion('e1', puntuacion(85, 2)), AHORA, crearId)
      await guardarIntento(base, practica('e1', { duracionMs: 30_000 }), AHORA, crearId)

      expect(await base.estadisticasDia.count()).toBe(1)
      expect(await base.estadisticasDia.get([fechaLocal(INICIO), await dispositivoDe(base)])).toMatchObject({ minutos: 1.5 })
    })

    it('días distintos van a filas distintas', async () => {
      const base = baseDePrueba()
      const otroDia = new Date(INICIO.getTime() + 2 * 24 * 60 * 60_000)
      await guardarIntento(base, practica('e1'), AHORA, crearId)
      await guardarIntento(base, practica('e1', { inicio: otroDia, duracionMs: 60_000 }), AHORA, crearId)

      const dispositivo = await dispositivoDe(base)
      expect(await base.estadisticasDia.count()).toBe(2)
      expect(await base.estadisticasDia.get([fechaLocal(INICIO), dispositivo])).toMatchObject({ minutos: 4 })
      expect(await base.estadisticasDia.get([fechaLocal(otroDia), dispositivo])).toMatchObject({ minutos: 1 })
    })

    it('un intento que cruza la medianoche cuenta entero en el día en que empezó', async () => {
      const base = baseDePrueba()
      const inicio = new Date(2026, 11, 3, 23, 59)
      await guardarIntento(base, practica('e1', { inicio, duracionMs: 120_000 }), AHORA, crearId)

      expect(await base.estadisticasDia.get(['2026-12-03', await dispositivoDe(base)])).toMatchObject({ minutos: 2 })
      expect(await base.estadisticasDia.count()).toBe(1)
    })

    it('si falla el guardado tampoco se suman minutos (transacción)', async () => {
      const base = await conLecciones(leccion('l1', 1, ['e1']))
      vi.spyOn(base.progresoLecciones, 'bulkPut').mockRejectedValueOnce(new Error('fallo de prueba'))

      await expect(guardarIntento(base, actuacion('e1', puntuacion(99, 3)), AHORA, crearId)).rejects.toThrow('fallo de prueba')
      expect(await base.estadisticasDia.count()).toBe(0)
    })

    it('un intento mal formado no suma minutos', async () => {
      const base = baseDePrueba()

      await expect(guardarIntento(base, practica('e1', { duracionMs: -1 }), AHORA, crearId)).rejects.toThrow(RangeError)
      expect(await base.estadisticasDia.count()).toBe(0)
    })
  })

  describe('puntos débiles (R-STAT-3)', () => {
    async function baseConEjercicio(): Promise<BaseSolfa> {
      const base = baseDePrueba()
      await base.listasNotas.add({
        id: 'l1',
        tempo: [],
        compas: [],
        notas: [{ i: 3, midi: 65, inicio: 0, duracion: 1, compas: 2, cuerda: 1, traste: 1 }],
      })
      await base.elementos.add({ id: 'e1', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'l1' })
      return base
    }

    it('al guardar el tercer fallo de la misma nota aparece el punto débil', async () => {
      const base = await baseConEjercicio()
      await guardarIntento(base, practica('e1'), AHORA, crearId)
      await guardarIntento(base, practica('e1'), AHORA, crearId)
      expect(await base.puntosDebiles.count()).toBe(0)

      await guardarIntento(base, practica('e1'), AHORA, crearId)
      expect(await base.puntosDebiles.toArray()).toEqual([
        { id: 'gtr.nota.c1t1', instrumento: 'gtr', tipo: 'nota', elemento: 'c1t1', veces: 3, ultimaVez: INICIO.toISOString() },
      ])
    })

    it('una única práctica que repite la misma nota 3 veces no es punto débil', async () => {
      const base = await baseConEjercicio()
      const fallo = practica('e1').notas[0]
      await guardarIntento(base, practica('e1', { notas: [fallo, fallo, fallo] }), AHORA, crearId)
      expect(await base.puntosDebiles.count()).toBe(0)
    })

    it('el ritmo no puntúa en una actuación con calibracionMs null', async () => {
      const base = await baseConEjercicio()
      const tarde = { i: 3, tono: 'correcta' as const, ritmo: 'atrasada' as const, compas: 2 }
      for (let k = 0; k < 3; k++) {
        await guardarIntento(base, actuacion('e1', puntuacion(100, 3, false), { calibracionMs: null, notas: [tarde] }), AHORA, crearId)
      }
      expect(await base.puntosDebiles.count()).toBe(0)
    })

    it('si falla el guardado no cambian los puntos débiles (transacción)', async () => {
      const base = await baseConEjercicio()
      await base.puntosDebiles.add({ id: 'gtr.nota.viejo', instrumento: 'gtr', tipo: 'nota', elemento: 'viejo', veces: 3, ultimaVez: 'z' })
      vi.spyOn(base.progresoLecciones, 'bulkPut').mockRejectedValueOnce(new Error('fallo de prueba'))

      await expect(guardarIntento(base, actuacion('e1', puntuacion(99, 3)), AHORA, crearId)).rejects.toThrow('fallo de prueba')
      expect((await base.puntosDebiles.toArray()).map((p) => p.id)).toEqual(['gtr.nota.viejo'])
    })
  })
})
