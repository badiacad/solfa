import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { Dexie } from 'dexie'
import { crearBase, NOMBRE_BASE, VERSION_ESQUEMA, type BaseSolfa } from './base.ts'
import { ESQUEMA_V1, ESQUEMA_V2, ESQUEMA_V3, ESQUEMA_V4, type Intento, type Leccion } from './esquema.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-prueba-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

const INICIO = '2026-11-26T10:00:00.000Z'
const ELEMENTO = 'gtr.g1.e01'

const leccion: Leccion = {
  id: 'gtr.g1.l01',
  paquete: 'gtr.g1',
  instrumento: 'gtr',
  grado: 1,
  orden: 1,
  claveTitulo: 'leccion.gtr.g1.l01.titulo',
  objetivoEstrellas: 2,
  elementos: [ELEMENTO],
}

function intento(id: string, modo: Intento['modo']): Intento {
  return {
    id,
    elemento: ELEMENTO,
    instrumento: 'gtr',
    modo,
    inicio: INICIO,
    duracionMs: 60_000,
    tempoPorcentaje: 100,
    calibracionMs: 120,
    dispositivo: 'dispositivo-1',
  }
}

describe('base local', () => {
  it('se llama solfa en la app', () => {
    expect(crearBase().name).toBe(NOMBRE_BASE)
  })

  it('abre con la versión de esquema actual', async () => {
    const base = baseDePrueba()
    await base.open()

    expect(base.verno).toBe(VERSION_ESQUEMA)
    expect(base.verno).toBe(4)
  })

  it('tiene las tablas de la versión 4', async () => {
    const base = baseDePrueba()
    await base.open()

    // Lista explícita a propósito: añadir o quitar una tabla debe ser una decisión visible en el test.
    expect(base.tables.map((tabla) => tabla.name).sort()).toEqual(
      [
        'ajustes',
        'archivos',
        'calibraciones',
        'detalleIntentos',
        'dispositivo',
        'elementos',
        'intentos',
        'lecciones',
        'listasNotas',
        'paquetes',
        'progresoElementos',
        'progresoLecciones',
        'pruebasNivel',
        'estadisticasDia',
        'puntosDebiles',
        'puntosDebilesOtros',
        'sincronizacion',
      ].sort(),
    )
  })

  it('migra de la versión 1 a la actual sin perder datos y con las tablas nuevas vacías', async () => {
    contador += 1
    const nombre = `solfa-prueba-${contador}`
    const antigua = new Dexie(nombre)
    antigua.version(1).stores(ESQUEMA_V1)
    const filas = {
      paquetes: { id: 'gtr.g1', instrumento: 'gtr', grado: 1, versionContenido: '1', descargadoEn: INICIO, tamanoBytes: 10 },
      lecciones: leccion,
      elementos: { id: ELEMENTO, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'ln1' },
      listasNotas: { id: 'ln1', tempo: [{ pulso: 0, ppm: 80 }], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: [] },
      archivos: { id: 'ar1', huella: 'abc', formato: 'midi', contenido: new Uint8Array([120]).buffer },
      intentos: intento('a', 'actuacion'),
      detalleIntentos: { intento: 'a', inicio: INICIO, notas: [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }] },
      progresoElementos: { elemento: ELEMENTO, instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 3, superado: true, cambiadoEn: INICIO },
      progresoLecciones: { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: INICIO, como: 'leccion' },
      ajustes: { clave: 'idioma', valor: 'ca', cambiadoEn: INICIO },
      calibraciones: { dispositivo: 'dispositivo-1', equipoAudio: 'interno', retardoMs: 120, dispersionMs: 5, fecha: INICIO },
      dispositivo: { id: 'dispositivo-1' },
    } satisfies Record<keyof typeof ESQUEMA_V1, unknown>
    const base = crearBase(nombre)
    abiertas.push(base)
    try {
      for (const [tabla, fila] of Object.entries(filas)) await antigua.table(tabla).put(fila)
      antigua.close()

      await base.open()

      expect(base.verno).toBe(VERSION_ESQUEMA)
      for (const [tabla, fila] of Object.entries(filas)) {
        const guardada = (await base.table(tabla).toArray()) as Record<string, unknown>[]
        expect(guardada, tabla).toHaveLength(1)
        if (tabla === 'archivos') {
          expect(guardada[0], tabla).toMatchObject({ id: 'ar1', huella: 'abc', formato: 'midi' })
        } else {
          expect(guardada[0], tabla).toEqual(fila)
        }
      }
      expect(await base.pruebasNivel.count()).toBe(0)
      expect(await base.estadisticasDia.count()).toBe(0)
      expect(await base.puntosDebiles.count()).toBe(0)
      expect(await base.sincronizacion.count()).toBe(0)
    } finally {
      antigua.close()
      base.close()
      await Dexie.delete(nombre)
    }
  })

  it('migra de la versión 2 a la 3 sin perder datos y con sincronizacion vacía', async () => {
    contador += 1
    const nombre = `solfa-prueba-${contador}`
    const antigua = new Dexie(nombre)
    antigua.version(1).stores(ESQUEMA_V1)
    antigua.version(2).stores(ESQUEMA_V2)
    const filas = {
      paquetes: { id: 'gtr.g1', instrumento: 'gtr', grado: 1, versionContenido: '1', descargadoEn: INICIO, tamanoBytes: 10 },
      lecciones: leccion,
      elementos: { id: ELEMENTO, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'ln1' },
      listasNotas: { id: 'ln1', tempo: [{ pulso: 0, ppm: 80 }], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: [] },
      archivos: { id: 'ar1', huella: 'abc', formato: 'midi', contenido: new Uint8Array([120]).buffer },
      intentos: intento('a', 'actuacion'),
      detalleIntentos: { intento: 'a', inicio: INICIO, notas: [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }] },
      progresoElementos: { elemento: ELEMENTO, instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 3, superado: true, cambiadoEn: INICIO },
      progresoLecciones: { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: INICIO, como: 'leccion' },
      ajustes: { clave: 'idioma', valor: 'ca', cambiadoEn: INICIO },
      calibraciones: { dispositivo: 'dispositivo-1', equipoAudio: 'interno', retardoMs: 120, dispersionMs: 5, fecha: INICIO },
      dispositivo: { id: 'dispositivo-1' },
      pruebasNivel: { id: 'gtr.g1.prueba', paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, elementos: [ELEMENTO], objetivoEstrellas: 2 },
      estadisticasDia: { fecha: '2026-12-03', dispositivo: 'dispositivo-1', minutos: 10 },
      puntosDebiles: { id: 'gtr.ritmo.gtr.g1.e01', instrumento: 'gtr', tipo: 'ritmo', elemento: ELEMENTO, veces: 3, ultimaVez: INICIO },
    } satisfies Record<keyof typeof ESQUEMA_V2, unknown>
    const base = crearBase(nombre)
    abiertas.push(base)
    try {
      for (const [tabla, fila] of Object.entries(filas)) await antigua.table(tabla).put(fila)
      antigua.close()

      await base.open()

      expect(base.verno).toBe(VERSION_ESQUEMA)
      for (const [tabla, fila] of Object.entries(filas)) {
        const guardada = (await base.table(tabla).toArray()) as Record<string, unknown>[]
        expect(guardada, tabla).toHaveLength(1)
        if (tabla === 'archivos') {
          expect(guardada[0], tabla).toMatchObject({ id: 'ar1', huella: 'abc', formato: 'midi' })
        } else {
          expect(guardada[0], tabla).toEqual(fila)
        }
      }
      expect(await base.sincronizacion.count()).toBe(0)
      expect(await base.puntosDebilesOtros.count()).toBe(0)
    } finally {
      antigua.close()
      base.close()
      await Dexie.delete(nombre)
    }
  })

  it('migra de la versión 3 a la 4 sin perder datos y con puntosDebilesOtros vacía', async () => {
    contador += 1
    const nombre = `solfa-prueba-${contador}`
    const antigua = new Dexie(nombre)
    antigua.version(1).stores(ESQUEMA_V1)
    antigua.version(2).stores(ESQUEMA_V2)
    antigua.version(3).stores(ESQUEMA_V3)
    const filas = {
      ajustes: { clave: 'idioma', valor: 'ca', cambiadoEn: INICIO },
      puntosDebiles: { id: 'gtr.ritmo.gtr.g1.e01', instrumento: 'gtr', tipo: 'ritmo', elemento: ELEMENTO, veces: 3, ultimaVez: INICIO },
      sincronizacion: { clave: 'estado', pendiente: true, cambiadoEn: INICIO },
    }
    const base = crearBase(nombre)
    abiertas.push(base)
    try {
      for (const [tabla, fila] of Object.entries(filas)) await antigua.table(tabla).put(fila)
      antigua.close()

      await base.open()

      expect(base.verno).toBe(VERSION_ESQUEMA)
      for (const [tabla, fila] of Object.entries(filas)) {
        expect(await base.table(tabla).toArray(), tabla).toEqual([fila])
      }
      expect(await base.puntosDebilesOtros.count()).toBe(0)
    } finally {
      antigua.close()
      base.close()
      await Dexie.delete(nombre)
    }
  })

  it('guarda los puntos débiles de otros dispositivos por dispositivo e id y los busca por instrumento', async () => {
    const base = baseDePrueba()
    const punto = { id: 'gtr.ritmo.c1t1', instrumento: 'gtr', tipo: 'ritmo', elemento: 'c1t1', veces: 3, ultimaVez: INICIO } as const
    await base.puntosDebilesOtros.bulkPut([
      { ...punto, dispositivo: 'a' },
      { ...punto, dispositivo: 'b' },
      { ...punto, id: 'pno.nota.c1t1', instrumento: 'pno', dispositivo: 'a' },
    ])
    await base.puntosDebilesOtros.put({ ...punto, dispositivo: 'a', veces: 9 })

    expect(await base.puntosDebilesOtros.get(['a', punto.id])).toMatchObject({ veces: 9 })
    expect(await base.puntosDebilesOtros.where('instrumento').equals('gtr').count()).toBe(2)
  })

  it('guarda los minutos por fecha y dispositivo y los busca por fecha', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.bulkPut([
      { fecha: '2026-12-03', dispositivo: 'a', minutos: 10 },
      { fecha: '2026-12-03', dispositivo: 'b', minutos: 5 },
      { fecha: '2026-12-04', dispositivo: 'a', minutos: 20 },
    ])
    await base.estadisticasDia.put({ fecha: '2026-12-03', dispositivo: 'a', minutos: 15 })

    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toMatchObject({ minutos: 15 })
    expect(await base.estadisticasDia.where('fecha').equals('2026-12-03').count()).toBe(2)
  })

  it('busca puntos débiles por instrumento y pruebas de nivel por instrumento y grado', async () => {
    const base = baseDePrueba()
    await base.puntosDebiles.bulkPut([
      { id: 'gtr.ritmo.gtr.g1.e01', instrumento: 'gtr', tipo: 'ritmo', elemento: ELEMENTO, veces: 3, ultimaVez: INICIO },
      { id: 'pno.nota.pno.g1.e01', instrumento: 'pno', tipo: 'nota', elemento: 'pno.g1.e01', veces: 1, ultimaVez: INICIO },
    ])
    await base.pruebasNivel.put({
      id: 'gtr.g1.prueba',
      paquete: 'gtr.g1',
      instrumento: 'gtr',
      grado: 1,
      elementos: [ELEMENTO],
      objetivoEstrellas: 2,
    })

    expect((await base.puntosDebiles.where('instrumento').equals('gtr').toArray()).map((p) => p.tipo)).toEqual(['ritmo'])
    expect(await base.pruebasNivel.where('[instrumento+grado]').equals(['gtr', 1]).count()).toBe(1)
  })

  it.each(Object.entries(ESQUEMA_V4))('la tabla %s tiene la clave e índices declarados', async (nombre, declarado) => {
    const base = baseDePrueba()
    await base.open()
    const { primKey, indexes } = base.table(nombre).schema

    expect([primKey.src, ...indexes.map((indice) => indice.src)].join(', ')).toBe(declarado)
  })

  it('encuentra el detalle de intentos anterior a una fecha (limpieza de 90 días)', async () => {
    const base = baseDePrueba()
    await base.detalleIntentos.bulkPut([
      { intento: 'viejo', inicio: '2026-08-01T10:00:00.000Z', notas: [] },
      { intento: 'nuevo', inicio: INICIO, notas: [] },
    ])

    const antiguos = await base.detalleIntentos.where('inicio').below('2026-09-01T00:00:00.000Z').primaryKeys()

    expect(antiguos).toEqual(['viejo'])
  })

  it('guarda y lee una lección por su id', async () => {
    const base = baseDePrueba()
    await base.lecciones.put(leccion)

    expect(await base.lecciones.get('gtr.g1.l01')).toEqual(leccion)
  })

  it('busca lecciones por instrumento y grado', async () => {
    const base = baseDePrueba()
    await base.lecciones.bulkPut([leccion, { ...leccion, id: 'gtr.g2.l01', grado: 2, paquete: 'gtr.g2' }])

    const grado1 = await base.lecciones.where('[instrumento+grado]').equals(['gtr', 1]).toArray()

    expect(grado1.map((l) => l.id)).toEqual(['gtr.g1.l01'])
  })

  it('separa los intentos de un elemento por modo', async () => {
    const base = baseDePrueba()
    await base.intentos.bulkPut([intento('a', 'practica'), intento('b', 'actuacion'), intento('c', 'actuacion')])

    const actuaciones = await base.intentos.where('[elemento+modo]').equals([ELEMENTO, 'actuacion']).count()

    expect(actuaciones).toBe(2)
  })

  it('guarda la calibración por dispositivo y equipo de audio', async () => {
    const base = baseDePrueba()
    const calibracion = {
      dispositivo: 'dispositivo-1',
      equipoAudio: 'microfono-interno',
      retardoMs: 140,
      dispersionMs: 8,
      fecha: INICIO,
    }
    await base.calibraciones.put(calibracion)
    await base.calibraciones.put({ ...calibracion, equipoAudio: 'auriculares-bt', retardoMs: 260 })

    expect(await base.calibraciones.get(['dispositivo-1', 'microfono-interno'])).toMatchObject({ retardoMs: 140 })
    expect(await base.calibraciones.count()).toBe(2)
  })

  it('un ajuste se sobrescribe por su clave', async () => {
    const base = baseDePrueba()
    await base.ajustes.put({ clave: 'idioma', valor: 'es', cambiadoEn: INICIO })
    await base.ajustes.put({ clave: 'idioma', valor: 'ca', cambiadoEn: '2026-11-26T11:00:00.000Z' })

    expect(await base.ajustes.get('idioma')).toMatchObject({ valor: 'ca' })
    expect(await base.ajustes.count()).toBe(1)
  })

  it('rechaza duplicar una clave con add', async () => {
    const base = baseDePrueba()
    await base.lecciones.add(leccion)

    await expect(base.lecciones.add(leccion)).rejects.toMatchObject({ name: 'ConstraintError' })
  })
})
