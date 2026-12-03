import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { crearBase, NOMBRE_BASE, VERSION_ESQUEMA, type BaseSolfa } from './base.ts'
import { Dexie } from 'dexie'
import { ESQUEMA_V1, ESQUEMA_V2, type Intento, type Leccion } from './esquema.ts'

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
  })

  it('tiene las tablas de la versión 2', async () => {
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
      ].sort(),
    )
  })

  it('migra de la versión 1 a la 2 sin perder datos y con las tablas nuevas vacías', async () => {
    contador += 1
    const nombre = `solfa-prueba-${contador}`
    const antigua = new Dexie(nombre)
    antigua.version(1).stores(ESQUEMA_V1)
    await antigua.table('intentos').put(intento('a', 'actuacion'))
    await antigua.table('progresoElementos').put({
      elemento: ELEMENTO,
      instrumento: 'gtr',
      mejorPuntuacion: 90,
      mejoresEstrellas: 3,
      superado: true,
      cambiadoEn: INICIO,
    })
    await antigua.table('ajustes').put({ clave: 'idioma', valor: 'ca', cambiadoEn: INICIO })
    antigua.close()

    const base = crearBase(nombre)
    abiertas.push(base)
    await base.open()

    expect(base.verno).toBe(2)
    expect(await base.intentos.get('a')).toEqual(intento('a', 'actuacion'))
    expect(await base.progresoElementos.get(ELEMENTO)).toMatchObject({ mejorPuntuacion: 90, superado: true })
    expect(await base.ajustes.get('idioma')).toMatchObject({ valor: 'ca' })
    expect(await base.pruebasNivel.count()).toBe(0)
    expect(await base.estadisticasDia.count()).toBe(0)
    expect(await base.puntosDebiles.count()).toBe(0)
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

  it.each(Object.entries(ESQUEMA_V2))('la tabla %s tiene la clave e índices declarados', async (nombre, declarado) => {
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
