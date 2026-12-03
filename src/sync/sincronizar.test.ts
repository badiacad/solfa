import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from '../data/base.ts'
import { idDispositivo } from '../data/dispositivo.ts'
import { CLAVE_ESTADO_SINCRONIZACION, type PuntoDebil } from '../data/esquema.ts'
import { DISPOSITIVOS_MAXIMOS, FILAS_MAXIMAS } from './validar.ts'
import { TOPE_BYTES_DOCUMENTO, VERSION_DOCUMENTOS, type DocumentosRemotos } from './documentos.ts'
import { ErrorNube, type ClienteNube } from './nube.ts'
import { crearSincronizador, NOMBRE_CANDADO_SINCRONIZAR, PLAZO_CANDADO_MS, type Candado, type DependenciasSincronizacion } from './sincronizar.ts'

const ID_A = '123e4567-e89b-42d3-a456-426614174000'
const ID_B = '223e4567-e89b-42d3-a456-426614174000'
const ID_C = '323e4567-e89b-42d3-a456-426614174000'
const UID = 'usuario-de-prueba'
const FECHA = '2026-12-01T10:00:00.000Z'
const FECHA_NUEVA = '2026-12-02T10:00:00.000Z'
const AHORA = new Date('2026-12-03T12:00:00.000Z')
const ahora = () => AHORA
/** `ahora` lejano: deja `2026-05` válido para la validación pero fuera de la ventana de 120 meses. */
const AHORA_LEJANO = new Date('2040-12-03T12:00:00.000Z')
const ahoraLejano = () => AHORA_LEJANO
const MES_FUERA_DE_VENTANA = '2026-05'

/** Una sincronización suelta, por el sincronizador (la función interna no se exporta). */
const sincronizar = (dependencias: DependenciasSincronizacion) => crearSincronizador().sincronizar(dependencias)

let contador = 0
const abiertas: BaseSolfa[] = []

async function dispositivo(id: string): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-sync-${contador}`)
  abiertas.push(base)
  await idDispositivo(base, () => id)
  return base
}

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

/** Nube en memoria con contadores y fallos programables. */
function nubeEnMemoria() {
  const docs: { usuario?: DocumentosRemotos['usuario'] } & Omit<DocumentosRemotos, 'usuario'> = { progreso: {}, estadisticas: {}, puntosDebiles: {} }
  const estado = {
    docs,
    escrituras: [] as Partial<DocumentosRemotos>[],
    lecturas: 0,
    uids: [] as string[],
    enCurso: 0,
    maximoSimultaneo: 0,
    fallaLeer: undefined as unknown,
    fallaEscribir: undefined as unknown,
    /** Se ejecutan durante la espera de la red, para simular cambios locales o de otro dispositivo. */
    alLeer: undefined as (() => Promise<void>) | undefined,
    alEscribir: undefined as (() => Promise<void>) | undefined,
  }
  const cliente: ClienteNube = {
    async leer(uid) {
      estado.lecturas += 1
      estado.uids.push(uid)
      estado.enCurso += 1
      estado.maximoSimultaneo = Math.max(estado.maximoSimultaneo, estado.enCurso)
      await new Promise((resolver) => setTimeout(resolver, 5))
      estado.enCurso -= 1
      if (estado.fallaLeer) throw estado.fallaLeer
      const copia = structuredClone(docs)
      await estado.alLeer?.()
      return copia
    },
    async escribir(_uid, cambios) {
      await estado.alEscribir?.()
      if (estado.fallaEscribir) throw estado.fallaEscribir
      estado.escrituras.push(structuredClone(cambios))
      if (cambios.usuario) docs.usuario = structuredClone(cambios.usuario)
      for (const mapa of ['progreso', 'estadisticas', 'puntosDebiles'] as const) {
        Object.assign(docs[mapa], structuredClone(cambios[mapa] ?? {}))
      }
    },
  }
  return { cliente, estado }
}

async function foto(base: BaseSolfa) {
  return {
    ajustes: await base.ajustes.orderBy('clave').toArray(),
    elementos: await base.progresoElementos.orderBy('elemento').toArray(),
    lecciones: await base.progresoLecciones.orderBy('leccion').toArray(),
    estadisticas: await base.estadisticasDia.toArray(),
  }
}

const punto = (elemento: string, veces = 1): PuntoDebil => ({ id: `gtr.nota.${elemento}`, instrumento: 'gtr', tipo: 'nota', elemento, veces, ultimaVez: FECHA })

describe('sincronizar', () => {
  it('lo superado sin conexión en A aparece en B tras sincronizar los dos', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    const b = await dispositivo(ID_B)
    await a.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })

    expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
    expect(await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })

    expect(await b.progresoLecciones.toArray()).toEqual([
      { leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' },
    ])
    const estado = await b.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    expect(estado).toMatchObject({ pendiente: false, ultimaSincronizacion: AHORA.toISOString() })
    expect(estado).not.toHaveProperty('ultimoError')
  })

  async function escenario(orden: ('A' | 'B')[]) {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    const b = await dispositivo(ID_B)
    await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
    await a.progresoElementos.put({ elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 90, mejoresEstrellas: 2, superado: true, superadoEn: FECHA, cambiadoEn: FECHA })
    await a.estadisticasDia.put({ fecha: '2026-12-01', dispositivo: ID_A, minutos: 10 })
    await b.ajustes.put({ clave: 'tema', valor: 'claro', cambiadoEn: FECHA_NUEVA })
    await b.progresoElementos.put({ elemento: 'gtr.g1.e01', instrumento: 'gtr', mejorPuntuacion: 95, mejoresEstrellas: 3, superado: false, cambiadoEn: FECHA_NUEVA })
    await b.estadisticasDia.put({ fecha: '2026-12-01', dispositivo: ID_B, minutos: 7 })
    for (const quien of orden) {
      await sincronizar({ base: quien === 'A' ? a : b, nube: nube.cliente, uid: UID, ahora })
    }
    return { a: await foto(a), b: await foto(b), nube }
  }

  it('dos dispositivos que sincronizan en distinto orden convergen al mismo estado', async () => {
    const uno = await escenario(['A', 'B', 'A'])
    const otro = await escenario(['B', 'A', 'B'])

    expect(uno.a).toEqual(uno.b)
    expect(otro.a).toEqual(otro.b)
    expect(uno.a).toEqual(otro.a)
    expect(uno.a.ajustes[0].valor).toBe('claro')
    expect(uno.a.elementos[0]).toMatchObject({ superado: true, mejorPuntuacion: 95 })
    expect(uno.a.estadisticas).toHaveLength(2)
  })

  it('con fallo de red al leer no cambia nada ni sube nada y deja el estado pendiente con el código', async () => {
    const nube = nubeEnMemoria()
    nube.estado.fallaLeer = new ErrorNube('red')
    const a = await dispositivo(ID_A)
    await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
    const antes = await foto(a)

    expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'red' })

    expect(await foto(a)).toEqual(antes)
    expect(nube.estado.escrituras).toHaveLength(0)
    expect(await a.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true, ultimoError: 'red' })
  })

  it('con fallo al escribir lo local ya está fusionado y el reintento sube el estado fusionado completo', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    const b = await dispositivo(ID_B)
    await b.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })
    await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
    await a.progresoLecciones.put({ leccion: 'gtr.g1.l02', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })
    nube.estado.fallaEscribir = new ErrorNube('permiso')

    expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'permiso' })

    expect((await a.progresoLecciones.toArray()).map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
    expect(await a.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true, ultimoError: 'permiso' })

    nube.estado.fallaEscribir = undefined
    expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
    const subido = nube.estado.escrituras.at(-1)?.progreso?.gtr
    expect(subido?.lecciones.map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
    expect(await a.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: false })
  })

  it('el estado de error conserva la última sincronización buena', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
    nube.estado.fallaLeer = new ErrorNube('cuota')

    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora: () => new Date('2026-12-04T00:00:00.000Z') })

    expect(await a.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({
      pendiente: true,
      ultimoError: 'cuota',
      ultimaSincronizacion: AHORA.toISOString(),
    })
  })

  it('una excepción que no es ErrorNube cuenta como desconocido y no filtra su mensaje', async () => {
    const nube = nubeEnMemoria()
    nube.estado.fallaLeer = new Error('uid usuario-de-prueba datos')
    const a = await dispositivo(ID_A)

    const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

    expect(resultado).toEqual({ resultado: 'error', codigo: 'desconocido' })
    expect(JSON.stringify(await a.sincronizacion.toArray())).not.toContain(UID)
  })

  it('si falla la lectura local aborta con error y no lee ni sube nada de la nube', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    vi.spyOn(a.progresoElementos, 'toArray').mockRejectedValue(new Error('fallo de lectura'))

    expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'desconocido' })

    expect(nube.estado.lecturas).toBe(0)
    expect(nube.estado.escrituras).toHaveLength(0)
  })

  it('sin cambios no hay escrituras en la nube', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
    await a.estadisticasDia.put({ fecha: '2026-12-01', dispositivo: ID_A, minutos: 10 })
    await a.puntosDebiles.put(punto('c2t3'))

    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
    expect(nube.estado.escrituras).toHaveLength(1)
    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

    expect(nube.estado.escrituras).toHaveLength(1)
  })

  it('con dos dispositivos, la segunda sincronización de cada uno ya no escribe', async () => {
    const nube = nubeEnMemoria()
    const a = await dispositivo(ID_A)
    const b = await dispositivo(ID_B)
    await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
    await b.estadisticasDia.put({ fecha: '2026-12-01', dispositivo: ID_B, minutos: 4 })

    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
    await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
    const escritas = nube.estado.escrituras.length
    await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
    await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

    expect(nube.estado.escrituras).toHaveLength(escritas)
  })

  describe('puntos débiles', () => {
    it('guarda los de otros dispositivos en puntosDebilesOtros, sube solo los propios y no toca la lista propia', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await b.puntosDebiles.put(punto('c1t1', 4))
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      await a.puntosDebiles.put(punto('c2t2', 2))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await a.puntosDebilesOtros.toArray()).toEqual([{ ...punto('c1t1', 4), dispositivo: ID_B }])
      expect((await a.puntosDebiles.toArray()).map((p) => p.id)).toEqual(['gtr.nota.c2t2'])
      expect(Object.keys(nube.estado.docs.puntosDebiles).sort()).toEqual([ID_A, ID_B])
      expect(nube.estado.docs.puntosDebiles[ID_A]).toEqual({ puntos: [punto('c2t2', 2)] })
    })

    it('reemplaza las filas de cada dispositivo que llega y conserva las de los que no llegan', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await a.puntosDebilesOtros.bulkPut([
        { ...punto('c4t4'), dispositivo: ID_B },
        { ...punto('c3t3'), dispositivo: ID_C },
        { ...punto('c6t6'), dispositivo: ID_A },
      ])
      await b.puntosDebiles.put(punto('c5t5', 3))
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      const filas = (await a.puntosDebilesOtros.toArray()).map((p) => `${p.dispositivo}:${p.id}`).sort()
      expect(filas).toContain(`${ID_B}:gtr.nota.c5t5`)
      expect(filas).not.toContain(`${ID_B}:gtr.nota.c4t4`)
      expect(filas).toContain(`${ID_C}:gtr.nota.c3t3`)
    })

    it('nunca guarda filas del propio dispositivo aunque la nube las traiga', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.puntosDebiles[ID_A] = { puntos: [punto('c7t7')] }
      const a = await dispositivo(ID_A)

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect((await a.puntosDebilesOtros.toArray()).filter((p) => p.dispositivo === ID_A)).toEqual([])
      expect(await a.puntosDebiles.count()).toBe(0)
    })
  })

describe('cambios mientras se espera a la red', () => {
    const leccion = (id: string) => ({ leccion: id, instrumento: 'gtr' as const, superada: true, superadaEn: FECHA, como: 'leccion' as const })
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)

    it('(a) un cambio durante leer sobrevive en local, se sube el estado final y queda pendiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await b.progresoLecciones.put(leccion('gtr.g1.l01'))
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.progresoLecciones.put(leccion('gtr.g1.l02'))
      }

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })

      expect((await a.progresoLecciones.toArray()).map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect(nube.estado.docs.progreso.gtr.lecciones.map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
      expect(await estadoSync(a)).not.toHaveProperty('ultimoError')
    })

    it('(b) un cambio durante escribir deja pendiente y la siguiente sincronización lo sube', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      nube.estado.alEscribir = async () => {
        nube.estado.alEscribir = undefined
        await a.ajustes.put({ clave: 'tema', valor: 'claro', cambiadoEn: FECHA_NUEVA })
      }

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
      expect(nube.estado.docs.usuario?.ajustes[0].valor).toBe('oscuro')

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
      expect(nube.estado.docs.usuario?.ajustes[0].valor).toBe('claro')
    })

    it('(c) un cambio en la lista propia de puntos débiles durante la red deja pendiente y se sube después', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.puntosDebiles.put(punto('c1t1'))
      nube.estado.alEscribir = async () => {
        nube.estado.alEscribir = undefined
        await a.puntosDebiles.put(punto('c2t2', 5))
      }

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
      expect(nube.estado.docs.puntosDebiles[ID_A].puntos.map((p) => p.elemento)).toEqual(['c1t1'])

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
      expect(nube.estado.docs.puntosDebiles[ID_A].puntos.map((p) => p.elemento).sort()).toEqual(['c1t1', 'c2t2'])
    })

    it('un cambio en la lista propia durante leer se sube en esa misma sincronización', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.puntosDebiles.put(punto('c3t3'))
      }

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.puntosDebiles[ID_A].puntos.map((p) => p.elemento)).toEqual(['c3t3'])
      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
    })

    it('con dos dispositivos se converge tras una sincronización más', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await b.progresoLecciones.put(leccion('gtr.g1.l01'))
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.progresoLecciones.put(leccion('gtr.g1.l02'))
      }
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await foto(a)).toEqual(await foto(b))
      expect((await foto(b)).lecciones.map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })
  })

  describe('documentos remotos con filas que no se entienden', () => {
    const leccion = (id: string) => ({ leccion: id, instrumento: 'gtr' as const, superada: true, superadaEn: FECHA, como: 'leccion' as const })
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    const invalida = { leccion: 123 }
    const conCampoNuevo = { leccion: 'gtr.g1.l03', superada: false, campoDeOtraVersion: { a: 1 } }

    it('un documento de progreso con una fila inválida y otra con campo extra las conserva al reescribirlo y sube lo local nuevo', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [{ leccion: 'gtr.g1.l01', superada: true, superadaEn: FECHA }, invalida, conCampoNuevo] } as never
      const a = await dispositivo(ID_A)
      await a.progresoLecciones.put(leccion('gtr.g1.l02'))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      const subido = nube.estado.docs.progreso.gtr.lecciones as unknown[]
      expect(subido.slice(-2)).toEqual([invalida, conCampoNuevo])
      expect((subido.slice(0, -2) as { leccion: string }[]).map((l) => l.leccion)).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect((await a.progresoLecciones.toArray()).map((l) => l.leccion).sort()).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('en la siguiente lectura no aparece nada nuevo en local ni se vuelve a escribir', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [invalida, conCampoNuevo] } as never
      const a = await dispositivo(ID_A)
      await a.progresoLecciones.put(leccion('gtr.g1.l02'))
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      const antes = await foto(a)
      const escrituras = nube.estado.escrituras.length

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await foto(a)).toEqual(antes)
      expect(nube.estado.escrituras).toHaveLength(escrituras)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('las filas no entendidas nunca entran en la base local', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [invalida, conCampoNuevo] } as never
      const a = await dispositivo(ID_A)

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await a.progresoLecciones.count()).toBe(0)
      expect(nube.estado.escrituras.every((cambios) => cambios.progreso === undefined)).toBe(true)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('un documento de estadísticas con un día inválido y otro con campo extra los conserva al reescribirlo', async () => {
      const nube = nubeEnMemoria()
      const mala = { fecha: 'mala', dispositivo: ID_B, minutos: 1 }
      const conExtra = { fecha: '2026-12-01', dispositivo: ID_B, minutos: 3, extra: true }
      nube.estado.docs.estadisticas['2026-12'] = { dias: [mala, conExtra] } as never
      const a = await dispositivo(ID_A)
      await a.estadisticasDia.put({ fecha: '2026-12-02', dispositivo: ID_A, minutos: 9 })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.estadisticas['2026-12'].dias).toEqual([{ fecha: '2026-12-02', dispositivo: ID_A, minutos: 9 }, mala, conExtra])
      expect(await a.estadisticasDia.count()).toBe(1)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('los ajustes con una fila no entendida la conservan al reescribir el documento de usuario', async () => {
      const nube = nubeEnMemoria()
      const futura = { clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA, otraVersion: 1 }
      nube.estado.docs.usuario = { versionEsquema: 1, ajustes: [futura] } as unknown as DocumentosRemotos['usuario']
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'idioma', valor: 'es', cambiadoEn: FECHA })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.usuario?.ajustes.at(-1)).toEqual(futura)
      expect(nube.estado.docs.usuario?.ajustes.map((x) => x.clave)).toContain('idioma')
      expect(await a.ajustes.count()).toBe(1)
    })

    it('el documento de puntos débiles de otro dispositivo con filas no entendidas no se reescribe ni se trae', async () => {
      const nube = nubeEnMemoria()
      const remoto = { puntos: [punto('c1t1'), { id: 1 }, { ...punto('c3t3'), extra: true }] }
      nube.estado.docs.puntosDebiles[ID_B] = remoto as never
      const a = await dispositivo(ID_A)
      await a.puntosDebiles.put(punto('c2t2'))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.puntosDebiles[ID_B]).toEqual(remoto)
      expect(await a.puntosDebilesOtros.count()).toBe(0)
    })

    it('el documento de puntos débiles propio se reescribe con lo local y conserva sus filas no entendidas', async () => {
      const nube = nubeEnMemoria()
      const conExtra = { ...punto('c3t3'), extra: true }
      nube.estado.docs.puntosDebiles[ID_A] = { puntos: [punto('c1t1'), { id: 1 }, conExtra] } as never
      const a = await dispositivo(ID_A)
      await a.puntosDebiles.put(punto('c2t2'))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.puntosDebiles[ID_A]).toEqual({ puntos: [punto('c2t2'), { id: 1 }, conExtra] })
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })
  })

  describe('documentos de forma no entendida (intocables, V3-D14)', () => {
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    const filasDemas = (fila: unknown) => Array.from({ length: FILAS_MAXIMAS + 1 }, () => fila)

    it('usuario con otra versionEsquema no se escribe aunque cambie un ajuste local, y el resto sí', async () => {
      const nube = nubeEnMemoria()
      const futuro = { versionEsquema: 2, ajustes: [{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }] }
      nube.estado.docs.usuario = structuredClone(futuro) as unknown as DocumentosRemotos['usuario']
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'idioma', valor: 'es', cambiadoEn: FECHA_NUEVA })
      await a.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.usuario).toEqual(futuro)
      expect(nube.estado.escrituras.some((cambios) => cambios.usuario !== undefined)).toBe(false)
      expect(nube.estado.docs.progreso.gtr).toBeDefined()
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('progreso/gtr con elementos que no es una lista no se reescribe', async () => {
      const nube = nubeEnMemoria()
      const futuro = { elementos: { a: 1 }, lecciones: [] }
      nube.estado.docs.progreso.gtr = structuredClone(futuro) as never
      const a = await dispositivo(ID_A)
      await a.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.progreso.gtr).toEqual(futuro)
      expect(nube.estado.escrituras.every((cambios) => cambios.progreso === undefined)).toBe(true)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('una lista por encima del tope no se reescribe', async () => {
      const nube = nubeEnMemoria()
      const futuro = { elementos: [], lecciones: filasDemas({ leccion: 'gtr.g1.l01', superada: true, superadaEn: FECHA }) }
      nube.estado.docs.progreso.gtr = structuredClone(futuro) as never
      const a = await dispositivo(ID_A)
      await a.progresoLecciones.put({ leccion: 'gtr.g1.l02', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.progreso.gtr).toEqual(futuro)
      expect(nube.estado.escrituras.every((cambios) => cambios.progreso === undefined)).toBe(true)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('estadisticas/m sin lista dias no se reescribe', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.estadisticas['2026-12'] = { dias: 'otra forma' } as never
      const a = await dispositivo(ID_A)
      await a.estadisticasDia.put({ fecha: '2026-12-02', dispositivo: ID_A, minutos: 9 })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.estadisticas['2026-12']).toEqual({ dias: 'otra forma' })
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })
  })

  describe('escritura local mínima y comprobación previa', () => {
    it('sin cambios no escribe filas en local ni toca puntosDebilesOtros', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await b.puntosDebiles.put(punto('c1t1'))
      await b.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      const ajustes = vi.spyOn(a.ajustes, 'bulkPut')
      const otros = vi.spyOn(a.puntosDebilesOtros, 'bulkPut')
      const borrar = vi.spyOn(a.puntosDebilesOtros, 'where')

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(ajustes).not.toHaveBeenCalled()
      expect(otros).not.toHaveBeenCalled()
      expect(borrar).not.toHaveBeenCalled()
    })

    async function conLeccionEnLaNube() {
      const nube = nubeEnMemoria()
      const b = await dispositivo(ID_B)
      await b.progresoLecciones.put({ leccion: 'gtr.g1.l01', instrumento: 'gtr', superada: true, superadaEn: FECHA, como: 'leccion' })
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      return { nube, a: await dispositivo(ID_A) }
    }

    it('si lo fusionado no cabe en los documentos falla con demasiadoGrande antes de tocar lo local', async () => {
      const { nube, a } = await conLeccionEnLaNube()
      await a.puntosDebiles.bulkPut(Array.from({ length: FILAS_MAXIMAS + 1 }, (_, i) => punto(`c${i}`)))

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'demasiadoGrande' })

      expect(await a.progresoLecciones.count()).toBe(0)
      expect(nube.estado.escrituras).toHaveLength(1)
      expect(await a.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)).toMatchObject({ pendiente: true, ultimoError: 'demasiadoGrande' })
    })

    it('si lo local crece durante la lectura y deja de caber, aborta dentro de la transacción sin escribir en local', async () => {
      const { nube, a } = await conLeccionEnLaNube()
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.puntosDebiles.bulkPut(Array.from({ length: FILAS_MAXIMAS + 1 }, (_, i) => punto(`c${i}`)))
      }

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'demasiadoGrande' })

      expect(await a.progresoLecciones.count()).toBe(0)
      expect(nube.estado.escrituras).toHaveLength(1)
    })

    it('los avisos de descartes van al avisar inyectado', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [{ leccion: 123 }] } as never
      const a = await dispositivo(ID_A)
      const avisar = vi.fn()

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, avisar })

      expect(avisar).toHaveBeenCalled()
      expect(avisar.mock.calls.filter(([nombre]) => nombre === 'progresoLecciones')).toHaveLength(1)
    })
  })

  describe('lo conservado de la nube y lo que no se escribe', () => {
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    const leccion = (id: string) => ({ leccion: id, instrumento: 'gtr' as const, superada: true, superadaEn: FECHA, como: 'leccion' as const })
    const grande = (bytes: number) => ({ relleno: 'x'.repeat(bytes) })

    it('nunca escribe un mes de estadisticas fuera de la ventana leída, aunque haya cambiado, y no deja pendiente', async () => {
      const nube = nubeEnMemoria()
      const ajeno = { fecha: `${MES_FUERA_DE_VENTANA}-11`, dispositivo: ID_B, minutos: 8 }
      nube.estado.docs.estadisticas[MES_FUERA_DE_VENTANA] = { dias: [ajeno] }
      const remotoAntes = structuredClone(nube.estado.docs.estadisticas[MES_FUERA_DE_VENTANA])
      const a = await dispositivo(ID_A)
      await a.estadisticasDia.put({ fecha: `${MES_FUERA_DE_VENTANA}-10`, dispositivo: ID_A, minutos: 5 })
      await a.estadisticasDia.put({ fecha: '2040-12-01', dispositivo: ID_A, minutos: 5 })

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora: ahoraLejano })).toEqual({ resultado: 'ok' })

      expect(nube.estado.docs.estadisticas[MES_FUERA_DE_VENTANA]).toEqual(remotoAntes)
      expect(nube.estado.escrituras.some((cambios) => Object.hasOwn(cambios.estadisticas ?? {}, MES_FUERA_DE_VENTANA))).toBe(false)
      expect(nube.estado.docs.estadisticas['2040-12']).toBeDefined()
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('las filas que no son objetos ni se fusionan ni se pierden al reescribir', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.usuario = { versionEsquema: VERSION_DOCUMENTOS, ajustes: [null, 'x', 7] } as never
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      const subidos = (nube.estado.docs.usuario as unknown as { ajustes: unknown[] }).ajustes
      expect(subidos.slice(-3)).toEqual([null, 'x', 7])
      expect(subidos).toHaveLength(4)
      expect(await a.ajustes.toArray()).toEqual([{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }])
    })

    it('un documento que solo pasa del tope por sus crudas no se reescribe, no lanza y el resto sí se sincroniza', async () => {
      const nube = nubeEnMemoria()
      const cruda = grande(TOPE_BYTES_DOCUMENTO - 2000)
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [cruda] } as never
      const antes = structuredClone(nube.estado.docs.progreso.gtr)
      const avisar = vi.fn()
      const a = await dispositivo(ID_A)
      for (let i = 1; i <= 40; i += 1) await a.progresoLecciones.put(leccion(`gtr.g1.l${String(i).padStart(2, '0')}`))
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, avisar })).toEqual({ resultado: 'ok' })

      expect(nube.estado.docs.progreso.gtr).toEqual(antes)
      expect(nube.estado.docs.usuario?.ajustes).toHaveLength(1)
      expect(await a.progresoLecciones.count()).toBe(40)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('un documento remoto que ya pasa del tope por sí solo pasa a intocable: no se toca lo local por ello', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [leccion('gtr.g1.l01'), grande(TOPE_BYTES_DOCUMENTO + 1000)] } as never
      const antes = structuredClone(nube.estado.docs.progreso.gtr)
      const a = await dispositivo(ID_A)
      await a.progresoLecciones.put(leccion('gtr.g1.l02'))
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })

      expect(nube.estado.docs.progreso.gtr).toEqual(antes)
      expect((await a.progresoLecciones.toArray()).map((l) => l.leccion).sort()).toEqual(['gtr.g1.l01', 'gtr.g1.l02'])
      expect(nube.estado.docs.usuario?.ajustes).toHaveLength(1)
    })

    async function conLeccionEnLaNube() {
      const nube = nubeEnMemoria()
      const b = await dispositivo(ID_B)
      await b.progresoLecciones.put(leccion('gtr.g1.l01'))
      await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora })
      return { nube, a: await dispositivo(ID_A) }
    }

    /** 9900 puntos propios válidos (el máximo de elementos distintos): por la tabla de Firestore pasan de 900 KiB. */
    const puntosQueNoCaben = () => Array.from({ length: 9900 }, (_, i) => punto(`c${1 + Math.floor(i / 100)}t${i % 100}`))

    it('si lo local por sí solo no cabe en un documento, lo guarda igual, sincroniza el resto y queda pendiente con demasiadoGrande', async () => {
      const { nube, a } = await conLeccionEnLaNube()
      await a.puntosDebiles.bulkPut(puntosQueNoCaben())
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'demasiadoGrande' })

      expect(await a.progresoLecciones.count()).toBe(1)
      expect(await a.puntosDebiles.count()).toBe(9900)
      expect(nube.estado.docs.usuario?.ajustes).toHaveLength(1)
      expect(nube.estado.docs.puntosDebiles[ID_A]).toBeUndefined()
      expect(await estadoSync(a)).toMatchObject({ pendiente: true, ultimoError: 'demasiadoGrande' })
    })

    it('un documento que no cabe no aborta los demás aunque la sincronización siguiente siga igual', async () => {
      const { nube, a } = await conLeccionEnLaNube()
      await a.puntosDebiles.bulkPut(puntosQueNoCaben())

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      const escrituras = nube.estado.escrituras.length
      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'demasiadoGrande' })

      expect(nube.estado.escrituras).toHaveLength(escrituras)
      expect(await estadoSync(a)).toMatchObject({ pendiente: true, ultimoError: 'demasiadoGrande' })
    })

    it('los campos de primer nivel desconocidos de usuario y progreso se conservan al reescribirlos', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.usuario = { versionEsquema: VERSION_DOCUMENTOS, ajustes: [], futuro: { a: 1 } } as never
      nube.estado.docs.progreso.gtr = { elementos: [], lecciones: [], nuevo: 2 } as never
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      await a.progresoLecciones.put(leccion('gtr.g1.l01'))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(nube.estado.docs.usuario).toMatchObject({ futuro: { a: 1 }, ajustes: [{ clave: 'tema' }] })
      expect(nube.estado.docs.progreso.gtr).toMatchObject({ nuevo: 2, lecciones: [{ leccion: 'gtr.g1.l01' }] })
      expect(await a.ajustes.toArray()).toHaveLength(1)
    })

    it('un cambio local en un documento intocable o fuera de ventana no deja pendiente', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.usuario = { versionEsquema: VERSION_DOCUMENTOS + 1, ajustes: [] } as never
      const a = await dispositivo(ID_A)
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
        await a.estadisticasDia.put({ fecha: `${MES_FUERA_DE_VENTANA}-10`, dispositivo: ID_A, minutos: 5 })
      }
      nube.estado.alEscribir = async () => {
        nube.estado.alEscribir = undefined
        await a.estadisticasDia.put({ fecha: `${MES_FUERA_DE_VENTANA}-11`, dispositivo: ID_A, minutos: 5 })
        await a.ajustes.put({ clave: 'tema', valor: 'claro', cambiadoEn: FECHA_NUEVA })
      }
      await a.progresoLecciones.put(leccion('gtr.g1.l01'))

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora: ahoraLejano })).toEqual({ resultado: 'ok' })

      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('un cambio local justo después de escribir deja pendiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      const escribir = nube.cliente.escribir
      nube.cliente.escribir = async (uid, cambios) => {
        await escribir(uid, cambios)
        await a.ajustes.put({ clave: 'tema', valor: 'claro', cambiadoEn: FECHA_NUEVA })
      }

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
    })

    it('releer lo local, compararlo y guardar el estado van en una sola transacción de escritura', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const put = a.sincronizacion.put.bind(a.sincronizacion)
      const tablasEnPut: string[][] = []
      vi.spyOn(a.sincronizacion, 'put').mockImplementation(((estado: never) => {
        tablasEnPut.push([...(Dexie.currentTransaction?.storeNames ?? [])])
        return put(estado)
      }) as never)

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(tablasEnPut).toHaveLength(1)
      expect(tablasEnPut[0]).toEqual(expect.arrayContaining(['sincronizacion', 'ajustes', 'progresoElementos', 'progresoLecciones', 'estadisticasDia', 'puntosDebiles']))
    })
  })

  describe('límites y filas que no se pueden subir (V3.7b)', () => {
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
    const dispositivoN = (n: number) => `${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000`
    const vezN = (n: number) => new Date(Date.UTC(2026, 9, 1, 0, n)).toISOString()
    const docAjeno = (n: number) => ({ puntos: [{ ...punto('c1t1'), ultimaVez: vezN(n) }] })

    it('conserva como mucho DISPOSITIVOS_MAXIMOS dispositivos ajenos y quita los de ultimaVez más antigua', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      for (let n = 1; n <= DISPOSITIVOS_MAXIMOS; n += 1) nube.estado.docs.puntosDebiles[dispositivoN(n)] = docAjeno(n)
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(new Set((await a.puntosDebilesOtros.toArray()).map((p) => p.dispositivo)).size).toBe(DISPOSITIVOS_MAXIMOS)

      nube.estado.docs.puntosDebiles = {}
      for (let n = DISPOSITIVOS_MAXIMOS + 1; n <= DISPOSITIVOS_MAXIMOS + 25; n += 1) nube.estado.docs.puntosDebiles[dispositivoN(n)] = docAjeno(n)
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      const quedan = [...new Set((await a.puntosDebilesOtros.toArray()).map((p) => p.dispositivo))].sort()
      expect(quedan).toEqual(Array.from({ length: DISPOSITIVOS_MAXIMOS }, (_, i) => dispositivoN(26 + i)))
    })

    it('el documento propio de puntos débiles con una fila inválida en la nube no se reescribe en la segunda sincronización', async () => {
      const nube = nubeEnMemoria()
      nube.estado.docs.puntosDebiles[ID_A] = { puntos: [punto('c1t1'), { id: 1 }] } as never
      const a = await dispositivo(ID_A)
      await a.puntosDebiles.put(punto('c2t2'))

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      expect(nube.estado.docs.puntosDebiles[ID_A]).toEqual({ puntos: [punto('c2t2'), { id: 1 }] })
      const escrituras = nube.estado.escrituras.length
      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })

      expect(nube.estado.escrituras).toHaveLength(escrituras)
    })

    const FECHA_FUTURA = '2035-01-01T00:00:00.000Z'

    it('una fila local que no se puede subir se queda en local, se avisa con un contador y no deja pendiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const avisar = vi.fn()
      await a.ajustes.put({ clave: 'adelantado', valor: 1, cambiadoEn: FECHA_FUTURA })
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.ajustes.put({ clave: 'adelantado', valor: 2, cambiadoEn: FECHA_FUTURA })
      }

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, avisar })).toEqual({ resultado: 'ok' })

      expect(await a.ajustes.toArray()).toEqual([{ clave: 'adelantado', valor: 2, cambiadoEn: FECHA_FUTURA }])
      expect(nube.estado.escrituras).toHaveLength(0)
      expect(avisar).toHaveBeenCalledWith('ajustes', 1)
      expect(await estadoSync(a)).toMatchObject({ pendiente: false })
    })

    it('un cambio local subible hecho durante la lectura se sube y deja pendiente aunque haya una fila que no se puede subir', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'adelantado', valor: 1, cambiadoEn: FECHA_FUTURA })
      nube.estado.alLeer = async () => {
        nube.estado.alLeer = undefined
        await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      }

      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })

      expect(await estadoSync(a)).toMatchObject({ pendiente: true })
      expect(nube.estado.docs.usuario?.ajustes).toEqual([{ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA }])
    })
  })

  describe('vigencia', () => {
    const estadoSync = (base: BaseSolfa) => base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)

    it('si no es vigente al empezar, no toca la nube ni la fila de estado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })

      const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: () => false })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(nube.estado.lecturas).toBe(0)
      expect(nube.estado.escrituras).toEqual([])
      expect(await estadoSync(a)).toBeUndefined()
    })

    it('si deja de ser vigente mientras espera a la nube, no escribe ni guarda la fila de estado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      let vigente = true
      nube.estado.alLeer = async () => {
        vigente = false
      }

      const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: () => vigente })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(nube.estado.escrituras).toEqual([])
      expect(await estadoSync(a)).toBeUndefined()
    })

    it('si deja de ser vigente tras guardar en local, no escribe en la nube', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      const comprobaciones = vi.fn<() => boolean>().mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValue(false)

      const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: comprobaciones })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(nube.estado.escrituras).toEqual([])
      expect(await estadoSync(a)).toBeUndefined()
    })

    it('si deja de ser vigente al guardar en local (dentro de la transacción), no escribe nada local', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const b = await dispositivo(ID_B)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      nube.estado.escrituras.length = 0
      // Sí al empezar y antes de guardar; no dentro de la transacción de guardarLocal.
      const comprobaciones = vi.fn<() => boolean>().mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValue(false)

      const resultado = await sincronizar({ base: b, nube: nube.cliente, uid: UID, ahora, vigente: comprobaciones })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(await b.ajustes.toArray()).toEqual([])
      expect(nube.estado.escrituras).toEqual([])
      expect(await estadoSync(b)).toBeUndefined()
    })

    it('si deja de ser vigente tras escribir en la nube, no cierra ni toca la fila de estado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      await a.ajustes.put({ clave: 'tema', valor: 'oscuro', cambiadoEn: FECHA })
      const comprobaciones = vi.fn<() => boolean>().mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValueOnce(true).mockReturnValue(false)

      const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: comprobaciones })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(nube.estado.escrituras).not.toEqual([])
      expect(await estadoSync(a)).toBeUndefined()
    })

    it('si falla y ya no es vigente, devuelve cancelado sin guardar el error en la fila de estado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      nube.estado.fallaLeer = new ErrorNube('red')
      const comprobaciones = vi.fn<() => boolean>().mockReturnValueOnce(true).mockReturnValue(false)

      const resultado = await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: comprobaciones })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(await estadoSync(a)).toBeUndefined()
    })

    it('vigente se evalúa dentro del candado, cuando le toca a la tarea', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      let vigente = true
      const candado: Candado = async (tarea) => {
        vigente = false // mientras espera el candado la sesión deja de valer
        return tarea()
      }

      const resultado = await crearSincronizador(candado).sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: () => vigente })

      expect(resultado).toEqual({ resultado: 'cancelado' })
      expect(nube.estado.lecturas).toBe(0)
    })

    it('siendo vigente sincroniza igual', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)

      expect(await sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora, vigente: () => true })).toEqual({ resultado: 'ok' })
    })
  })

  describe('crearSincronizador', () => {
    it('dos llamadas a la vez no se solapan y las dos terminan', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const sincronizador = crearSincronizador()

      const resultados = await Promise.all([
        sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora }),
        sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora }),
      ])

      expect(resultados).toEqual([{ resultado: 'ok' }, { resultado: 'ok' }])
      expect(nube.estado.lecturas).toBe(2)
      expect(nube.estado.maximoSimultaneo).toBe(1)
    })

    it('con una en curso y otra esperando, la última llamada gana: se usa su uid y todos reciben su resultado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const sincronizador = crearSincronizador()
      const con = (uid: string) => ({ base: a, nube: nube.cliente, uid, ahora })

      const primera = sincronizador.sincronizar(con('uid1'))
      const segunda = sincronizador.sincronizar(con('uid2'))
      const tercera = sincronizador.sincronizar(con('uid3'))

      expect(tercera).toBe(segunda)
      expect(await Promise.all([primera, segunda, tercera])).toEqual([{ resultado: 'ok' }, { resultado: 'ok' }, { resultado: 'ok' }])
      expect(nube.estado.uids).toEqual(['uid1', 'uid3'])
      expect(nube.estado.maximoSimultaneo).toBe(1)
      expect(await sincronizador.sincronizar(con('uid4'))).toEqual({ resultado: 'ok' })
      expect(nube.estado.uids).toEqual(['uid1', 'uid3', 'uid4'])
    })

    it('un fallo de una llamada no bloquea la siguiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const sincronizador = crearSincronizador()
      nube.estado.fallaLeer = new ErrorNube('red')
      const primera = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      const segunda = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      await primera
      nube.estado.fallaLeer = undefined

      expect((await segunda).resultado).toBe('ok')
    })

    it('envuelve cada ejecución en el candado inyectado', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      let candados = 0
      const candado: Candado = (tarea) => {
        candados += 1
        return tarea()
      }
      const sincronizador = crearSincronizador(candado)

      await Promise.all([
        sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora }),
        sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora }),
      ])

      expect(candados).toBe(2)
    })

    it('si el candado falla devuelve error desconocido sin lanzar y no bloquea la siguiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      let primera = true
      const candado: Candado = (tarea) => {
        if (!primera) return tarea()
        primera = false
        return Promise.reject(new Error('sin candado'))
      }
      const sincronizador = crearSincronizador(candado)

      expect(await sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'desconocido' })
      expect(await sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
    })

    it('un candado que lanza de forma síncrona devuelve error desconocido sin lanzar y no bloquea la siguiente', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      let primera = true
      const candado: Candado = (tarea) => {
        if (!primera) return tarea()
        primera = false
        throw new Error('sin candado')
      }
      const sincronizador = crearSincronizador(candado)

      await expect(sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).resolves.toEqual({ resultado: 'error', codigo: 'desconocido' })
      expect(await sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
    })

    it('descartar vacía el turno en espera: lo resuelve como cancelado sin ejecutarlo, y la en curso termina', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const sincronizador = crearSincronizador()

      const primera = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })
      const segunda = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: 'otro', ahora })
      sincronizador.descartar()

      expect(await Promise.all([primera, segunda])).toEqual([{ resultado: 'ok' }, { resultado: 'cancelado' }])
      expect(nube.estado.uids).toEqual([UID])
      expect(await sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
    })

    it('descartar sin turno en espera no hace nada, y después de descartar se puede volver a esperar', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const sincronizador = crearSincronizador()
      sincronizador.descartar()

      const primera = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: 'uid1', ahora })
      const descartada = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: 'uid2', ahora })
      sincronizador.descartar()
      const nueva = sincronizador.sincronizar({ base: a, nube: nube.cliente, uid: 'uid3', ahora })

      expect(await Promise.all([primera, descartada, nueva])).toEqual([{ resultado: 'ok' }, { resultado: 'cancelado' }, { resultado: 'ok' }])
      expect(nube.estado.uids).toEqual(['uid1', 'uid3'])
    })

    it('por defecto usa navigator.locks cuando existe y la cola en memoria cuando no', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const request = vi.fn(<T>(_nombre: string, _opciones: { signal: AbortSignal }, tarea: () => Promise<T>) => tarea())
      vi.stubGlobal('navigator', { locks: { request } })

      expect(await crearSincronizador().sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
      expect(request).toHaveBeenCalledTimes(1)
      expect(request.mock.calls[0][0]).toBe(NOMBRE_CANDADO_SINCRONIZAR)
      expect(request.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)

      vi.stubGlobal('navigator', {})
      expect(await crearSincronizador().sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'ok' })
      expect(request).toHaveBeenCalledTimes(1)
    })

    it('pide el candado con un plazo y, si se agota (AbortError), devuelve desconocido sin lanzar', async () => {
      const nube = nubeEnMemoria()
      const a = await dispositivo(ID_A)
      const plazo = vi.spyOn(AbortSignal, 'timeout')
      const request = vi.fn(async () => {
        throw new DOMException('plazo agotado', 'AbortError')
      })
      vi.stubGlobal('navigator', { locks: { request } })

      expect(await crearSincronizador().sincronizar({ base: a, nube: nube.cliente, uid: UID, ahora })).toEqual({ resultado: 'error', codigo: 'desconocido' })

      expect(plazo).toHaveBeenCalledWith(PLAZO_CANDADO_MS)
      expect(nube.estado.lecturas).toBe(0)
    })
  })
})
