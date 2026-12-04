import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from './base.ts'
import { CLAVE_ESTADO_SINCRONIZACION, type Calibracion, type Intento, type ProgresoElemento, type PuntoDebil } from './esquema.ts'
import { crearExportacion, type Exportacion } from './exportar.ts'
import {
  FRACCION_MARGEN_IMPORTACION,
  importar,
  leerImportacion,
  TAMANO_MAXIMO_IMPORTACION,
  type DatosImportacion,
  type ResultadoImportacion,
} from './importar.ts'
import { TOPE_BYTES_DOCUMENTO } from '../sync/documentos.ts'
import { medirDocumentosLocales, TABLAS_LECTURA } from '../sync/sincronizar.ts'
import { DISPOSITIVOS_MAXIMOS, FILAS_MAXIMAS } from '../sync/validar.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-importar-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

const AHORA = new Date('2026-12-04T12:00:00.000Z')
const ANTES = '2026-12-01T10:00:00.000Z'
const FECHA = '2026-12-03T10:00:00.000Z'
const DESPUES = '2026-12-04T10:00:00.000Z'
const EXPORTADOR = '11111111-1111-4111-8111-111111111111'
const PROPIO = '22222222-2222-4222-8222-222222222222'
const INTENTO_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const INTENTO_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const INTENTO_LOCAL = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const EQUIPO = '0123456789abcdef'
const sinAvisos = () => undefined

function intento(id: string, dispositivo = EXPORTADOR): Intento {
  return { id, elemento: 'gtr.g1.e01', instrumento: 'gtr', modo: 'practica', inicio: FECHA, duracionMs: 60000, tempoPorcentaje: 80, dispositivo }
}

function detalle(id: string) {
  return { intento: id, inicio: FECHA, notas: [{ i: 0, tono: 'correcta', ritmo: 'aTiempo', compas: 1 }] }
}

function calibracion(fecha: string, retardoMs = 100): Calibracion {
  return { dispositivo: EXPORTADOR, equipoAudio: EQUIPO, retardoMs, dispersionMs: 10, fecha }
}

/** `n` estadísticas del mismo día, cada una de un dispositivo distinto. */
function estadisticasDeDispositivos(n: number, fecha = '2026-12-03') {
  return Array.from({ length: n }, (_, i) => ({ fecha, dispositivo: `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`, minutos: 5 }))
}

/** `n` elementos de obra de la guitarra con nombre largo, para inflar el documento `progreso/gtr`. */
function elementosObra(n: number): ProgresoElemento[] {
  const nombre = 'x'.repeat(40)
  return Array.from({ length: n }, (_, i) => ({
    elemento: `obra.${nombre}-${i}.gtr`,
    instrumento: 'gtr',
    mejorPuntuacion: 90,
    mejoresEstrellas: 2,
    superado: true,
    superadoEn: FECHA,
    cambiadoEn: FECHA,
  }))
}

/** Con estas filas de `elementosObra`, `progreso/gtr` ocupa ~55 % del tope: pasa del margen de importación sin llegar al tope (el test lo comprueba). */
const FILAS_ENTRE_MARGEN_Y_TOPE = 2600
/** Pocas filas más: el documento crece sin acercarse al tope. */
const FILAS_QUE_CRECEN = 10

const LECCION = { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' }

const PUNTO: PuntoDebil = { id: 'gtr.nota.c2t3', instrumento: 'gtr', tipo: 'nota', elemento: 'c2t3', veces: 3, ultimaVez: FECHA }

/** Todas las tablas del progreso con filas válidas, como las dejaría la app. */
async function llenar(base: BaseSolfa): Promise<void> {
  await base.dispositivo.add({ id: EXPORTADOR })
  await base.ajustes.add({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
  await base.calibraciones.add(calibracion(FECHA))
  await base.progresoElementos.add({ elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, superadoEn: FECHA, cambiadoEn: FECHA })
  await base.progresoLecciones.bulkAdd([
    { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' },
    { leccion: 'gtr.g1.l02', instrumento: 'gtr', superada: false },
  ])
  await base.estadisticasDia.add({ fecha: '2026-12-03', dispositivo: EXPORTADOR, minutos: 12 })
  await base.puntosDebiles.add(PUNTO)
  await base.intentos.bulkAdd([intento(INTENTO_1), intento(INTENTO_2)])
  await base.detalleIntentos.add(detalle(INTENTO_1))
}

async function tablas(base: BaseSolfa) {
  return {
    ajustes: await base.ajustes.toArray(),
    calibraciones: await base.calibraciones.toArray(),
    progresoElementos: await base.progresoElementos.toArray(),
    progresoLecciones: await base.progresoLecciones.toArray(),
    estadisticasDia: await base.estadisticasDia.toArray(),
    puntosDebiles: await base.puntosDebiles.toArray(),
    puntosDebilesOtros: await base.puntosDebilesOtros.toArray(),
    intentos: await base.intentos.toArray(),
    detalleIntentos: await base.detalleIntentos.toArray(),
  }
}

async function textoExportado(): Promise<string> {
  const origen = baseDePrueba()
  await llenar(origen)
  return JSON.stringify(await crearExportacion(origen, AHORA))
}

function archivo(cambios: Partial<Record<keyof Exportacion, unknown>> = {}): string {
  return JSON.stringify({
    formato: 'solfa-exportacion',
    version: 1,
    exportado: AHORA.toISOString(),
    dispositivo: EXPORTADOR,
    ajustes: [],
    calibraciones: [],
    progresoElementos: [],
    progresoLecciones: [],
    estadisticasDia: [],
    puntosDebiles: [],
    intentos: [],
    detalleIntentos: [],
    ...cambios,
  })
}

function leer(texto: string, avisar = sinAvisos): DatosImportacion {
  const lectura = leerImportacion(texto, AHORA, avisar)
  if (!lectura.ok) throw new Error(`lectura fallida: ${lectura.codigo}`)
  return lectura.datos
}

/** Intentos nuevos de una importación que tuvo que ir bien. */
function nuevosDe(resultado: ResultadoImportacion): number {
  if (!resultado.ok) throw new Error(`importación fallida: ${resultado.codigo}`)
  return resultado.intentosNuevos
}

async function basePropia(): Promise<BaseSolfa> {
  const base = baseDePrueba()
  await base.dispositivo.add({ id: PROPIO })
  return base
}

describe('leerImportacion', () => {
  it('devuelve los datos validados y el resumen (fecha, lecciones superadas e intentos)', async () => {
    const lectura = leerImportacion(await textoExportado(), AHORA, sinAvisos)

    expect(lectura).toMatchObject({
      ok: true,
      resumen: { exportado: AHORA.toISOString(), leccionesSuperadas: 1, elementos: 1, dias: 1, intentos: 2, descartados: 0 },
      datos: { dispositivo: EXPORTADOR },
    })
  })

  it.each([
    ['no es JSON', '{"formato": ', 'noEsJson'],
    ['otro formato', archivo({ formato: 'otra-app' }), 'formatoDesconocido'],
    ['otra versión', archivo({ version: 2 }), 'formatoDesconocido'],
    ['versión como texto', archivo({ version: '1' }), 'formatoDesconocido'],
    ['sin fecha de exportación válida', archivo({ exportado: 'ayer' }), 'formatoDesconocido'],
    ['una lista en vez de un objeto', '[]', 'formatoDesconocido'],
    ['un número', '42', 'formatoDesconocido'],
    ['null', 'null', 'formatoDesconocido'],
    ['clave __proto__', '{"__proto__": {"x": 1}, "formato": "solfa-exportacion", "version": 1}', 'formatoDesconocido'],
    ['texto vacío', '', 'vacio'],
    ['solo espacios', '  \n ', 'vacio'],
  ])('%s → %s', (_caso, texto, codigo) => {
    expect(leerImportacion(texto, AHORA, sinAvisos)).toEqual({ ok: false, codigo })
  })

  it('formato correcto sin filas → vacio, sin descartadas', () => {
    expect(leerImportacion(archivo(), AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'vacio', descartados: 0 })
  })

  it('si todas las filas son inválidas, vacio lleva el número de descartadas', () => {
    const texto = archivo({ ajustes: [{ clave: 'x' }], intentos: [{ id: 'malo' }, intento(INTENTO_1).id] })

    expect(leerImportacion(texto, AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'vacio', descartados: 3 })
  })

  it('una lista ausente o null no cuenta como descartada; una presente que no es lista, sí', () => {
    const { formato, version, exportado, dispositivo } = JSON.parse(archivo()) as Record<string, unknown>
    const avisar = vi.fn()
    const texto = JSON.stringify({ formato, version, exportado, dispositivo, intentos: [intento(INTENTO_1)], ajustes: null, calibraciones: 'x' })

    const lectura = leerImportacion(texto, AHORA, avisar)

    expect(lectura).toMatchObject({ ok: true, resumen: { intentos: 1, descartados: 1 } })
    if (!lectura.ok) throw new Error('lectura fallida')
    expect(lectura.datos.ajustes).toEqual([])
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith('calibraciones', 1)
  })

  it('aplica el tope común a las listas sincronizables y el de importación a intentos y detalles', () => {
    const avisar = vi.fn()
    const ajustes = Array.from({ length: FILAS_MAXIMAS + 1 }, (_, i) => ({ clave: `k${i}`, valor: 'x', cambiadoEn: FECHA }))
    const intentos = Array.from({ length: FILAS_MAXIMAS + 1 }, (_, i) => intento(`aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`))

    const lectura = leerImportacion(archivo({ ajustes, intentos }), AHORA, avisar)

    expect(lectura).toMatchObject({ ok: true, resumen: { intentos: FILAS_MAXIMAS + 1, descartados: FILAS_MAXIMAS + 1 } })
    if (!lectura.ok) throw new Error('lectura fallida')
    expect(lectura.datos.ajustes).toEqual([])
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith(expect.stringMatching(/^ajustes /), FILAS_MAXIMAS + 1)
  })

  it('el resumen cuenta lecciones, elementos y días distintos aunque vengan repetidos', () => {
    const leccion = { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' }
    const elemento = { elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, superadoEn: FECHA, cambiadoEn: FECHA }
    const texto = archivo({
      progresoLecciones: [leccion, leccion, { ...leccion, leccion: 'gtr.g1.l02' }, { leccion: 'gtr.g1.l03', instrumento: 'gtr', superada: false }],
      progresoElementos: [elemento, elemento, { ...elemento, elemento: 'gtr.g1.e02' }],
      estadisticasDia: [
        { fecha: '2026-12-03', dispositivo: EXPORTADOR, minutos: 12 },
        { fecha: '2026-12-03', dispositivo: PROPIO, minutos: 5 },
        { fecha: '2026-12-02', dispositivo: EXPORTADOR, minutos: 7 },
      ],
    })

    expect(leerImportacion(texto, AHORA, sinAvisos)).toMatchObject({ ok: true, resumen: { leccionesSuperadas: 2, elementos: 2, dias: 2 } })
  })

  it('descarta los detalles repetidos dentro del archivo y avisa con el número', () => {
    const avisar = vi.fn()

    const lectura = leerImportacion(archivo({ intentos: [intento(INTENTO_1)], detalleIntentos: [detalle(INTENTO_1), { ...detalle(INTENTO_1), notas: [] }] }), AHORA, avisar)

    expect(lectura).toMatchObject({ ok: true, resumen: { descartados: 1 } })
    if (!lectura.ok) throw new Error('lectura fallida')
    expect(lectura.datos.detalleIntentos).toEqual([detalle(INTENTO_1)])
    expect(avisar).toHaveBeenCalledWith('detalleIntentos (repetidos)', 1)
  })

  it('un texto mayor que el tope es demasiadoGrande sin intentar leerlo', () => {
    const parse = vi.spyOn(JSON, 'parse')

    expect(leerImportacion(' '.repeat(TAMANO_MAXIMO_IMPORTACION + 1), AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'demasiadoGrande' })
    expect(parse).not.toHaveBeenCalled()
  })

  it('descarta las filas basura y avisa solo con el nombre de la tabla y el número', () => {
    const avisar = vi.fn()
    const texto = archivo({
      ajustes: [{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }, { clave: 'tema', valor: '<script>secreto</script>', cambiadoEn: FECHA }],
      intentos: [intento(INTENTO_1), { id: 'secreto' }, intento(INTENTO_1)],
      progresoLecciones: 'secreto',
    })

    const lectura = leerImportacion(texto, AHORA, avisar)

    expect(lectura).toMatchObject({ ok: true, resumen: { intentos: 1, descartados: 4 } })
    expect(avisar).toHaveBeenCalledWith('ajustes', 1)
    expect(avisar).toHaveBeenCalledWith('intentos', 1)
    expect(avisar).toHaveBeenCalledWith('intentos (repetidos)', 1)
    expect(avisar).toHaveBeenCalledWith('progresoLecciones', 1)
    expect(JSON.stringify(avisar.mock.calls)).not.toContain('secreto')
  })

  it('con un dispositivo que no es un UUID ignora los puntos débiles y lee el resto', () => {
    const datos = leer(archivo({ dispositivo: '__proto__', puntosDebiles: [PUNTO], intentos: [intento(INTENTO_1)] }))

    expect(datos.dispositivo).toBeNull()
    expect(datos.puntosDebiles).toEqual([])
    expect(datos.intentos).toHaveLength(1)
  })

  it('ignora las importadas y los campos desconocidos', () => {
    const datos = leer(archivo({ intentos: [intento(INTENTO_1)], importadas: [{ x: 1 }], extra: 'x' } as never))

    expect(Object.keys(datos)).not.toContain('importadas')
    expect(Object.keys(datos)).not.toContain('extra')
  })
})

describe('importar', () => {
  it('exportar → borrar la base → importar recupera todo; los puntos débiles quedan como de otro dispositivo', async () => {
    const origen = baseDePrueba()
    await llenar(origen)
    const antes = await tablas(origen)
    const texto = JSON.stringify(await crearExportacion(origen, AHORA))
    await origen.delete()
    const destino = await basePropia()

    const nuevos = nuevosDe(await importar(destino, leer(texto), AHORA, sinAvisos))

    const despues = await tablas(destino)
    expect(nuevos).toBe(2)
    expect(despues).toEqual({
      ...antes,
      // Intencionado: tras borrar, este equipo tiene un id nuevo y no adopta el del archivo (no habría dos equipos con
      // el mismo id). Los puntos débiles del archivo son del id antiguo, así que van a los de otros dispositivos con
      // ese id (V3-D22), igual que llegarían por la sincronización.
      puntosDebiles: [],
      puntosDebilesOtros: [{ ...PUNTO, dispositivo: EXPORTADOR }],
    })
  })

  it('importar dos veces no duplica nada', async () => {
    const texto = await textoExportado()
    const destino = await basePropia()

    await importar(destino, leer(texto), AHORA, sinAvisos)
    const primera = await tablas(destino)
    const estado = await destino.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    await destino.sincronizacion.clear()
    const segunda = await importar(destino, leer(texto), new Date(AHORA.getTime() + 1), sinAvisos)

    expect(estado).toMatchObject({ pendiente: true })
    expect(segunda).toEqual({ ok: true, intentosNuevos: 0, cambios: false, sincronizables: false })
    expect(await tablas(destino)).toEqual(primera)
    // La segunda no escribió nada, así que no marca pendiente.
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it('sobre datos más avanzados no baja nada ni toca los intentos que ya existen', async () => {
    const destino = await basePropia()
    const elementoLocal = { elemento: 'gtr.g1.e01', instrumento: 'gtr' as const, mejorPuntuacion: 100, mejoresEstrellas: 3, superado: true, superadoEn: ANTES, cambiadoEn: DESPUES }
    const leccionLocal = { leccion: 'gtr.g1.l01', instrumento: 'gtr' as const, superada: true, superadaEn: ANTES, como: 'prueba' as const }
    const ajusteLocal = { clave: 'tema', valor: 'claro', cambiadoEn: DESPUES }
    const estadisticaLocal = { fecha: '2026-12-03', dispositivo: EXPORTADOR, minutos: 40 }
    const intentoLocal = { ...intento(INTENTO_1), duracionMs: 1 }
    const detalleLocal = { ...detalle(INTENTO_1), notas: [] }
    await destino.progresoElementos.add(elementoLocal)
    await destino.progresoLecciones.add(leccionLocal)
    await destino.ajustes.add(ajusteLocal)
    await destino.estadisticasDia.add(estadisticaLocal)
    await destino.intentos.add(intentoLocal)
    await destino.detalleIntentos.add(detalleLocal)

    const nuevos = nuevosDe(await importar(destino, leer(await textoExportado()), AHORA, sinAvisos))

    expect(nuevos).toBe(1)
    expect(await destino.progresoElementos.toArray()).toEqual([elementoLocal])
    expect(await destino.progresoLecciones.get('gtr.g1.l01')).toEqual(leccionLocal)
    expect(await destino.progresoLecciones.get('gtr.g1.l02')).toEqual({ leccion: 'gtr.g1.l02', instrumento: 'gtr', superada: false })
    expect(await destino.ajustes.toArray()).toEqual([ajusteLocal])
    expect(await destino.estadisticasDia.toArray()).toEqual([estadisticaLocal])
    expect(await destino.intentos.get(INTENTO_1)).toEqual(intentoLocal)
    expect(await destino.intentos.get(INTENTO_2)).toEqual(intento(INTENTO_2))
    expect(await destino.detalleIntentos.toArray()).toEqual([detalleLocal])
  })

  it('descarta el detalle de un intento local con otro inicio: el archivo no cuelga detalles de intentos ajenos', async () => {
    const destino = await basePropia()
    await destino.intentos.add({ ...intento(INTENTO_LOCAL, PROPIO), inicio: ANTES })
    const avisar = vi.fn()
    const datos = leer(archivo({ intentos: [intento(INTENTO_1)], detalleIntentos: [detalle(INTENTO_LOCAL)] }))

    await importar(destino, datos, AHORA, avisar)

    expect(await destino.detalleIntentos.count()).toBe(0)
    expect(avisar).toHaveBeenCalledWith('detalleIntentos (sin intento)', 1)
  })

  it('descarta el detalle de un intento del archivo que no se añadió porque en local existe con otro inicio', async () => {
    const destino = await basePropia()
    await destino.intentos.add({ ...intento(INTENTO_1), inicio: ANTES })
    const avisar = vi.fn()
    const datos = leer(archivo({ intentos: [intento(INTENTO_1)], detalleIntentos: [detalle(INTENTO_1)] }))

    await importar(destino, datos, AHORA, avisar)

    expect(await destino.detalleIntentos.count()).toBe(0)
    expect(avisar).toHaveBeenCalledWith('detalleIntentos (sin intento)', 1)
  })

  it('descarta el detalle huérfano y conserva el de un intento que ya existe en local con el mismo inicio', async () => {
    const destino = await basePropia()
    await destino.intentos.add(intento(INTENTO_LOCAL, PROPIO))
    const avisar = vi.fn()
    const datos = leer(archivo({ intentos: [intento(INTENTO_1)], detalleIntentos: [detalle(INTENTO_1), detalle(INTENTO_2), detalle(INTENTO_LOCAL)] }))

    await importar(destino, datos, AHORA, avisar)

    expect((await destino.detalleIntentos.toArray()).map((d) => d.intento).sort()).toEqual([INTENTO_1, INTENTO_LOCAL].sort())
    expect(avisar).toHaveBeenCalledWith('detalleIntentos (sin intento)', 1)
  })

  it('calibraciones (V3-D21): añade las nuevas y, con la misma clave, gana la de fecha más reciente', async () => {
    const otroEquipo = { ...calibracion(ANTES), equipoAudio: 'predeterminado' }
    const conLocalAntigua = await basePropia()
    await conLocalAntigua.calibraciones.add(calibracion(ANTES, 50))
    const conLocalReciente = await basePropia()
    await conLocalReciente.calibraciones.add(calibracion(DESPUES, 50))
    const datos = leer(archivo({ calibraciones: [calibracion(FECHA, 100), calibracion(ANTES, 70), otroEquipo] }))

    await importar(conLocalAntigua, datos, AHORA, sinAvisos)
    await importar(conLocalReciente, datos, AHORA, sinAvisos)

    expect(await conLocalAntigua.calibraciones.get([EXPORTADOR, EQUIPO])).toEqual(calibracion(FECHA, 100))
    expect(await conLocalAntigua.calibraciones.get([EXPORTADOR, 'predeterminado'])).toEqual(otroEquipo)
    expect(await conLocalReciente.calibraciones.get([EXPORTADOR, EQUIPO])).toEqual(calibracion(DESPUES, 50))
  })

  it('calibraciones: ignora las del propio dispositivo aunque sean más recientes', async () => {
    const destino = baseDePrueba()
    await destino.dispositivo.add({ id: EXPORTADOR })
    await destino.calibraciones.add(calibracion(ANTES, 50))

    const resultado = await importar(destino, leer(archivo({ calibraciones: [calibracion(DESPUES, 100)] })), AHORA, sinAvisos)

    expect(resultado).toEqual({ ok: true, intentosNuevos: 0, cambios: false, sincronizables: false })
    expect(await destino.calibraciones.toArray()).toEqual([calibracion(ANTES, 50)])
  })

  describe('puntos débiles (V3-D22)', () => {
    const datos = () => leer(archivo({ puntosDebiles: [PUNTO] }))

    it('de otro dispositivo sin lista suya: se guardan en los de los demás', async () => {
      const destino = await basePropia()

      // Los puntos débiles ajenos no se suben: no marcan pendiente.
      expect(await importar(destino, datos(), AHORA, sinAvisos)).toEqual({ ok: true, intentosNuevos: 0, cambios: true, sincronizables: false })

      expect(await destino.puntosDebilesOtros.toArray()).toEqual([{ ...PUNTO, dispositivo: EXPORTADOR }])
      expect(await destino.puntosDebiles.count()).toBe(0)
      expect(await destino.sincronizacion.count()).toBe(0)
    })

    it('de otro dispositivo que ya tiene lista: se ignoran', async () => {
      const destino = await basePropia()
      const suyo = { ...PUNTO, id: 'gtr.ritmo.c2t3', tipo: 'ritmo' as const, dispositivo: EXPORTADOR }
      await destino.puntosDebilesOtros.add(suyo)

      await importar(destino, datos(), AHORA, sinAvisos)

      expect(await destino.puntosDebilesOtros.toArray()).toEqual([suyo])
    })

    it('del propio dispositivo: se ignoran', async () => {
      const destino = baseDePrueba()
      await destino.dispositivo.add({ id: EXPORTADOR })

      await importar(destino, datos(), AHORA, sinAvisos)

      expect(await destino.puntosDebiles.count()).toBe(0)
      expect(await destino.puntosDebilesOtros.count()).toBe(0)
    })

    it('con un dispositivo que no es un UUID: se ignoran y se importa el resto', async () => {
      const destino = await basePropia()
      const datos = { ...leer(archivo({ intentos: [intento(INTENTO_1)] })), dispositivo: null, puntosDebiles: [PUNTO] }

      expect(await importar(destino, datos, AHORA, sinAvisos)).toEqual({ ok: true, intentosNuevos: 1, cambios: true, sincronizables: false })
      expect(await destino.puntosDebilesOtros.count()).toBe(0)
      expect(await destino.puntosDebiles.count()).toBe(0)
    })
  })

  it('si cambia algo que se sube, marca pendiente con la hora de ahora', async () => {
    const destino = await basePropia()

    const resultado = await importar(destino, leer(archivo({ progresoLecciones: [LECCION] })), AHORA, sinAvisos)

    expect(resultado).toEqual({ ok: true, intentosNuevos: 0, cambios: true, sincronizables: true })
    expect(await destino.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true, cambiadoEn: AHORA.toISOString() })
  })

  it('solo intentos, detalles y calibraciones (no se suben): escribe sin marcar pendiente', async () => {
    const destino = await basePropia()
    const datos = leer(archivo({ intentos: [intento(INTENTO_1)], detalleIntentos: [detalle(INTENTO_1)], calibraciones: [calibracion(FECHA)] }))

    expect(await importar(destino, datos, AHORA, sinAvisos)).toEqual({ ok: true, intentosNuevos: 1, cambios: true, sincronizables: false })
    expect(await destino.detalleIntentos.count()).toBe(1)
    expect(await destino.calibraciones.count()).toBe(1)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it('sin dispositivo previo crea el id dentro de la transacción', async () => {
    const destino = baseDePrueba()

    await importar(destino, leer(archivo({ intentos: [intento(INTENTO_1)] })), AHORA, sinAvisos)

    expect(await destino.dispositivo.count()).toBe(1)
  })

  it('sin dispositivo previo y fallo a mitad, tampoco queda el id del dispositivo', async () => {
    const destino = baseDePrueba()
    vi.spyOn(destino.detalleIntentos, 'bulkAdd').mockRejectedValue(new Error('fallo'))

    await expect(importar(destino, leer(await textoExportado()), AHORA, sinAvisos)).rejects.toThrow('fallo')

    expect(await destino.dispositivo.count()).toBe(0)
    expect(Object.values(await tablas(destino)).every((filas) => filas.length === 0)).toBe(true)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it('si lo fusionado no cabría en un documento de la nube, devuelve noCabe y no cambia nada', async () => {
    const destino = await basePropia()
    const progresoElementos = elementosObra(FILAS_MAXIMAS)
    const datos = leer(archivo({ progresoElementos, intentos: [intento(INTENTO_1)] }))
    expect(datos.progresoElementos).toHaveLength(FILAS_MAXIMAS)

    expect(await importar(destino, datos, AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'noCabe' })

    expect(Object.values(await tablas(destino)).every((filas) => filas.length === 0)).toBe(true)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it(`un mes con más de ${DISPOSITIVOS_MAXIMOS} dispositivos (sumando local e importado) es noCabe y no cambia nada`, async () => {
    const destino = await basePropia()
    const [local, ...importadas] = estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS + 1)
    await destino.estadisticasDia.add(local)
    const datos = leer(archivo({ estadisticasDia: importadas, intentos: [intento(INTENTO_1)] }))

    expect(await importar(destino, datos, AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'noCabe' })

    expect(await destino.estadisticasDia.toArray()).toEqual([local])
    expect(await destino.intentos.count()).toBe(0)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it(`un mes con ${DISPOSITIVOS_MAXIMOS} dispositivos ajenos y sin fila propia es noCabe: el propio añadirá la suya`, async () => {
    const destino = await basePropia()

    const resultado = await importar(destino, leer(archivo({ estadisticasDia: estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS) })), AHORA, sinAvisos)

    expect(resultado).toEqual({ ok: false, codigo: 'noCabe' })
    expect(await destino.estadisticasDia.count()).toBe(0)
  })

  it(`un mes con ${DISPOSITIVOS_MAXIMOS - 1} dispositivos ajenos se importa (con el propio son ${DISPOSITIVOS_MAXIMOS})`, async () => {
    const destino = await basePropia()

    const resultado = await importar(destino, leer(archivo({ estadisticasDia: estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS - 1) })), AHORA, sinAvisos)

    expect(resultado).toMatchObject({ ok: true, sincronizables: true })
    expect(await destino.estadisticasDia.count()).toBe(DISPOSITIVOS_MAXIMOS - 1)
  })

  it(`un documento que pasaría del ${FRACCION_MARGEN_IMPORTACION * 100} % del tope sin llegar al tope es noCabe y no cambia nada`, async () => {
    const progresoElementos = elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE)
    // Comprueba que el caso es el del margen: con estas filas el documento cabe en la nube pero pasa del margen.
    const medida = await basePropia()
    await medida.progresoElementos.bulkAdd(progresoElementos)
    const margen = TOPE_BYTES_DOCUMENTO * FRACCION_MARGEN_IMPORTACION
    await medida.transaction('r', TABLAS_LECTURA(medida), async () => {
      const bytes = (await medirDocumentosLocales(medida, PROPIO, AHORA)).bytes.get('progreso/gtr') ?? 0
      expect(bytes).toBeGreaterThan(margen)
      expect(bytes).toBeLessThanOrEqual(TOPE_BYTES_DOCUMENTO)
    })
    const destino = await basePropia()

    expect(await importar(destino, leer(archivo({ progresoElementos, intentos: [intento(INTENTO_1)] })), AHORA, sinAvisos)).toEqual({
      ok: false,
      codigo: 'noCabe',
    })

    expect(Object.values(await tablas(destino)).every((filas) => filas.length === 0)).toBe(true)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it('un documento que ya pasaba del margen no puede pasar del tope con lo importado', async () => {
    const destino = await basePropia()
    await destino.progresoElementos.bulkAdd(elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE))
    const masElementos = elementosObra(2 * FILAS_ENTRE_MARGEN_Y_TOPE).slice(FILAS_ENTRE_MARGEN_Y_TOPE)

    expect(await importar(destino, leer(archivo({ progresoElementos: masElementos })), AHORA, sinAvisos)).toEqual({ ok: false, codigo: 'noCabe' })

    expect(await destino.progresoElementos.count()).toBe(FILAS_ENTRE_MARGEN_Y_TOPE)
  })

  it('un documento que ya pasaba del margen no puede crecer con lo importado aunque no llegue al tope', async () => {
    const destino = await basePropia()
    await destino.progresoElementos.bulkAdd(elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE))
    const pocosMas = elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE + FILAS_QUE_CRECEN).slice(FILAS_ENTRE_MARGEN_Y_TOPE)
    const antes = await tablas(destino)

    const resultado = await importar(destino, leer(archivo({ progresoElementos: pocosMas, intentos: [intento(INTENTO_1)] })), AHORA, sinAvisos)

    expect(resultado).toEqual({ ok: false, codigo: 'noCabe' })
    expect(await tablas(destino)).toEqual(antes)
    expect(await destino.sincronizacion.count()).toBe(0)
  })

  it('un documento que ya pasaba del margen no bloquea un archivo que solo trae intentos', async () => {
    const destino = await basePropia()
    await destino.progresoElementos.bulkAdd(elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE))

    const resultado = await importar(destino, leer(archivo({ intentos: [intento(INTENTO_1)] })), AHORA, sinAvisos)

    expect(resultado).toMatchObject({ ok: true, intentosNuevos: 1, sincronizables: false })
    expect(await destino.intentos.count()).toBe(1)
  })

  it('un documento que ya pasaba del margen no bloquea un archivo que toca otro documento pequeño', async () => {
    const destino = await basePropia()
    await destino.progresoElementos.bulkAdd(elementosObra(FILAS_ENTRE_MARGEN_Y_TOPE))

    const resultado = await importar(destino, leer(archivo({ ajustes: [{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }] })), AHORA, sinAvisos)

    expect(resultado).toMatchObject({ ok: true, sincronizables: true })
    expect(await destino.ajustes.count()).toBe(1)
    expect(await destino.progresoElementos.count()).toBe(FILAS_ENTRE_MARGEN_Y_TOPE)
  })

  it('si lo local ya no cabía antes, no culpa al archivo: importa lo que no empeora', async () => {
    const destino = await basePropia()
    await destino.estadisticasDia.bulkAdd(estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS + 1, '2026-11-03'))

    const resultado = await importar(destino, leer(archivo({ progresoLecciones: [LECCION] })), AHORA, sinAvisos)

    expect(resultado).toMatchObject({ ok: true, sincronizables: true })
    expect(await destino.progresoLecciones.count()).toBe(1)
  })

  it('si lo local ya no cabía, un archivo que rompe otro documento sigue siendo noCabe', async () => {
    const destino = await basePropia()
    await destino.estadisticasDia.bulkAdd(estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS + 1, '2026-11-03'))

    const resultado = await importar(destino, leer(archivo({ estadisticasDia: estadisticasDeDispositivos(DISPOSITIVOS_MAXIMOS + 1) })), AHORA, sinAvisos)

    expect(resultado).toEqual({ ok: false, codigo: 'noCabe' })
    expect(await destino.estadisticasDia.count()).toBe(DISPOSITIVOS_MAXIMOS + 1)
  })

  it('si algo falla a mitad, no cambia nada', async () => {
    const destino = await basePropia()
    vi.spyOn(destino.detalleIntentos, 'bulkAdd').mockRejectedValue(new Error('fallo'))

    await expect(importar(destino, leer(await textoExportado()), AHORA, sinAvisos)).rejects.toThrow('fallo')

    const despues = await tablas(destino)
    expect(Object.values(despues).every((filas) => filas.length === 0)).toBe(true)
    expect(await destino.sincronizacion.count()).toBe(0)
  })
})
