import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOCUMENTOS_MAXIMOS, type DocumentosRemotos } from './documentos.ts'
import {
  clienteFirestore,
  clienteSobre,
  codigoDeError,
  ErrorNube,
  mesMaximo,
  mesMinimo,
  OPERACIONES_MAXIMAS_LOTE,
  TIEMPO_ESCRITURA_MS,
  TIEMPO_LECTURA_MS,
  TOPE_BYTES_LOTE,
  ventanaEstadisticas,
  type ConexionFirestore,
} from './nube.ts'

const firestore = vi.hoisted(() => ({
  initializeFirestore: vi.fn((..._argumentos: unknown[]) => ({ nombre: 'db' })),
  getFirestore: vi.fn((..._argumentos: unknown[]) => ({ nombre: 'db existente' })),
  memoryLocalCache: vi.fn(() => ({ nombre: 'memoria' })),
  setLogLevel: vi.fn(),
  doc: vi.fn((_db: unknown, ruta: string) => ({ ruta })),
  collection: vi.fn((_db: unknown, ruta: string) => ({ ruta })),
  query: vi.fn((referencia: unknown, ..._restricciones: unknown[]) => referencia),
  limit: vi.fn((cuantos: number) => ({ cuantos })),
  where: vi.fn((campo: unknown, operador: string, valor: unknown) => ({ campo, operador, valor })),
  documentId: vi.fn(() => 'ID_DOCUMENTO'),
  getDoc: vi.fn(async (_referencia: unknown) => ({ data: () => undefined })),
  getDocs: vi.fn(async (_consulta: unknown) => ({ docs: [] as unknown[] })),
  writeBatch: vi.fn(() => ({ set: vi.fn(), commit: vi.fn(async () => {}) })),
}))
const appFirebase = vi.hoisted(() => vi.fn(async (_configuracion: unknown) => ({ nombre: 'app' })))
vi.mock('firebase/firestore', () => firestore)
vi.mock('./firebase.ts', () => ({ appFirebase }))

const UID = 'uidDePrueba'
const DISPOSITIVO = '123e4567-e89b-42d3-a456-426614174000'
const CONFIGURACION = { apiKey: 'clave', authDomain: 'prueba.example.test', projectId: 'proyecto', appId: 'app' }

function conexionFalsa(opciones: { falla?: unknown; datos?: Record<string, unknown>; colgado?: boolean } = {}) {
  const lotes: Array<Array<[string, unknown]>> = []
  const commit = vi.fn(async () => {
    if (opciones.colgado) return new Promise<void>(() => {})
    if (opciones.falla) throw opciones.falla
  })
  const datos = opciones.datos ?? {}
  const limites: number[] = []
  const filtros: Array<{ ruta: string; restricciones: Array<[string, unknown]> }> = []
  const fs = {
    doc: (_db: unknown, ruta: string) => ({ ruta }),
    collection: (_db: unknown, ruta: string) => ({ ruta }),
    limit: (cuantos: number) => ({ cuantos }),
    documentId: () => 'ID_DOCUMENTO',
    where: (_campo: unknown, operador: string, valor: unknown) => ({ operador, valor }),
    query: (r: { ruta: string }, ...restricciones: Array<{ cuantos?: number; operador?: string; valor?: unknown }>) => ({
      ...r,
      limite: restricciones.find((x) => x.cuantos !== undefined)?.cuantos,
      restricciones: restricciones.filter((x) => x.operador !== undefined).map((x): [string, unknown] => [x.operador as string, x.valor]),
    }),
    getDoc: async (r: { ruta: string }) => ({ data: () => datos[r.ruta] }),
    getDocs: async (r: { ruta: string; limite: number; restricciones: Array<[string, unknown]> }) => {
      limites.push(r.limite)
      filtros.push({ ruta: r.ruta, restricciones: r.restricciones })
      return {
        docs: Object.entries(datos)
          .filter(([ruta]) => ruta.startsWith(`${r.ruta}/`))
          .map(([ruta, d]) => ({ id: ruta.slice(r.ruta.length + 1), data: () => d })),
      }
    },
    writeBatch: () => {
      const lote: Array<[string, unknown]> = []
      lotes.push(lote)
      return { set: (r: { ruta: string }, d: unknown) => void lote.push([r.ruta, d]), commit }
    },
  }
  const abrir = vi.fn(async () => ({ db: {}, fs }) as unknown as ConexionFirestore)
  return { abrir, lotes, commit, limites, filtros }
}

const usuario = { versionEsquema: 1, ajustes: [] }
const idDispositivo = (n: number) => `123e4567-e89b-42d3-a456-${String(n).padStart(12, '0')}`

describe('codigoDeError', () => {
  it.each([
    ['unavailable', 'red'],
    ['deadline-exceeded', 'red'],
    ['permission-denied', 'permiso'],
    ['unauthenticated', 'permiso'],
    ['resource-exhausted', 'cuota'],
    ['invalid-argument', 'demasiadoGrande'],
    ['not-found', 'desconocido'],
  ])('%s → %s', (code, esperado) => {
    expect(codigoDeError({ code })).toBe(esperado)
  })

  it('un TypeError sin código (carga diferida del SDK sin conexión) es red', () => {
    expect(codigoDeError(new TypeError('Failed to fetch dynamically imported module'))).toBe('red')
  })

  it('sin código o con algo que no es un error es desconocido', () => {
    expect(codigoDeError(new Error('x'))).toBe('desconocido')
    expect(codigoDeError(null)).toBe('desconocido')
    expect(codigoDeError({ code: 5 })).toBe('desconocido')
  })
})

describe('clienteSobre', () => {
  afterEach(() => vi.useRealTimers())

  it('escribe todos los documentos en un lote', async () => {
    const { abrir, lotes, commit } = conexionFalsa()
    const cambios: Partial<DocumentosRemotos> = {
      usuario,
      progreso: { gtr: { elementos: [], lecciones: [] } },
      estadisticas: { '2026-12': { dias: [] } },
      puntosDebiles: { [DISPOSITIVO]: { puntos: [] } },
    }
    await clienteSobre(abrir).escribir(UID, cambios)
    expect(lotes).toHaveLength(1)
    expect(lotes[0]!.map(([ruta]) => ruta)).toEqual([
      `usuarios/${UID}`,
      `usuarios/${UID}/progreso/gtr`,
      `usuarios/${UID}/estadisticas/2026-12`,
      `usuarios/${UID}/puntosDebiles/${DISPOSITIVO}`,
    ])
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('sin cambios no abre la conexión ni escribe', async () => {
    const { abrir } = conexionFalsa()
    await clienteSobre(abrir).escribir(UID, {})
    await clienteSobre(abrir).escribir(UID, { progreso: {} })
    expect(abrir).not.toHaveBeenCalled()
  })

  it.each([
    ['con barra', 'a/b'],
    ['vacío', ''],
    ['reservado', '__x__'],
    ['punto', '.'],
    ['dos puntos', '..'],
    ['demasiado largo', 'a'.repeat(129)],
    ['con espacio', 'a b'],
  ])('un id de documento %s no toca la red', async (_nombre, id) => {
    const { abrir, commit } = conexionFalsa()
    const fallo = await clienteSobre(abrir)
      .escribir(UID, { puntosDebiles: { [id]: { puntos: [] } } })
      .catch((e: unknown) => e)
    expect(fallo).toMatchObject({ codigo: 'desconocido' })
    expect(abrir).not.toHaveBeenCalled()
    expect(commit).not.toHaveBeenCalled()
  })

  it.each([
    ['progreso', 'guitarra'],
    ['estadisticas', '2026-13'],
    ['puntosDebiles', 'dispositivo-1'],
    ['puntosDebiles', DISPOSITIVO.toUpperCase()],
  ])('un id de %s que las reglas rechazarían (%s) no toca la red', async (mapa, id) => {
    const { abrir, commit } = conexionFalsa()
    const cambios = { [mapa]: { [id]: {} } } as unknown as Partial<DocumentosRemotos>
    await expect(clienteSobre(abrir).escribir(UID, cambios)).rejects.toMatchObject({ codigo: 'desconocido' })
    expect(abrir).not.toHaveBeenCalled()
    expect(commit).not.toHaveBeenCalled()
  })

  it.each(['', 'a/b', 'a-b', 'a'.repeat(129)])('un uid %j no válido no toca la red', async (uid) => {
    const { abrir, commit } = conexionFalsa()
    const cliente = clienteSobre(abrir)
    await expect(cliente.escribir(uid, { usuario })).rejects.toMatchObject({ codigo: 'desconocido' })
    await expect(cliente.leer(uid)).rejects.toMatchObject({ codigo: 'desconocido' })
    expect(abrir).not.toHaveBeenCalled()
    expect(commit).not.toHaveBeenCalled()
  })

  it('parte la escritura por número de operaciones', async () => {
    const { abrir, lotes, commit } = conexionFalsa()
    const puntosDebiles = Object.fromEntries(
      Array.from({ length: OPERACIONES_MAXIMAS_LOTE + 1 }, (_, i) => [idDispositivo(i), { puntos: [] }]),
    )
    await clienteSobre(abrir).escribir(UID, { puntosDebiles })
    expect(lotes.map((lote) => lote.length)).toEqual([OPERACIONES_MAXIMAS_LOTE, 1])
    expect(commit).toHaveBeenCalledTimes(2)
  })

  it('parte la escritura por tamaño acumulado', async () => {
    const { abrir, lotes } = conexionFalsa()
    const grande = { puntos: [], relleno: 'x'.repeat(Math.floor(TOPE_BYTES_LOTE / 2) - 1000) }
    await clienteSobre(abrir).escribir(UID, {
      puntosDebiles: { [idDispositivo(1)]: grande as never, [idDispositivo(2)]: grande as never, [idDispositivo(3)]: grande as never },
    })
    expect(lotes.map((lote) => lote.map(([ruta]) => ruta.split('/').pop()))).toEqual([
      [idDispositivo(1), idDispositivo(2)],
      [idDispositivo(3)],
    ])
  })

  it('mide con la tabla de Firestore: unas crudas numéricas grandes parten el lote aunque su JSON sea corto', async () => {
    const { abrir, lotes } = conexionFalsa()
    // Cada número es `0` en JSON (1 byte) pero 8 bytes en Firestore, más el terminador de cada clave.
    const numericas = { puntos: Array.from({ length: Math.floor(TOPE_BYTES_LOTE / 2 / 8) - 1000 }, () => 0) }
    expect(JSON.stringify(numericas).length).toBeLessThan(TOPE_BYTES_LOTE / 8)
    await clienteSobre(abrir).escribir(UID, {
      puntosDebiles: { [idDispositivo(1)]: numericas as never, [idDispositivo(2)]: numericas as never, [idDispositivo(3)]: numericas as never },
    })
    expect(lotes.map((lote) => lote.length)).toEqual([2, 1])
  })

  it('traduce invalid-argument al escribir a demasiadoGrande', async () => {
    const { abrir } = conexionFalsa({ falla: { code: 'invalid-argument' } })
    await expect(clienteSobre(abrir).escribir(UID, { usuario: { versionEsquema: 1, ajustes: [] } })).rejects.toMatchObject({ codigo: 'demasiadoGrande' })
  })

  it('lee todo y devuelve sin definir lo que falta, pidiendo un documento más que el tope', async () => {
    const { abrir, limites } = conexionFalsa({
      datos: { [`usuarios/${UID}/progreso/gtr`]: { elementos: [], lecciones: [] } },
    })
    const leido = await clienteSobre(abrir).leer(UID)
    expect(leido.usuario).toBeUndefined()
    expect(Object.keys(leido.progreso ?? {})).toEqual(['gtr'])
    expect(leido.estadisticas).toEqual({})
    expect(leido.puntosDebiles).toEqual({})
    expect(limites).toEqual([DOCUMENTOS_MAXIMOS + 1, DOCUMENTOS_MAXIMOS + 1, DOCUMENTOS_MAXIMOS + 1])
  })

  it('las estadísticas se piden entre el mes mínimo (120 meses hasta el de mañana) y el mes de mañana, y las demás colecciones sin filtro', async () => {
    const { abrir, filtros } = conexionFalsa()
    await clienteSobre(abrir).leer(UID, new Date(2026, 11, 31, 12))
    expect(filtros.map((f) => [f.ruta.split('/').pop(), f.restricciones])).toEqual([
      ['progreso', []],
      [
        'estadisticas',
        [
          ['>=', '2017-02'],
          ['<=', '2027-01'],
        ],
      ],
      ['puntosDebiles', []],
    ])
  })

  it('traduce los errores al escribir y al leer, sin conservar el mensaje', async () => {
    const error = { code: 'permission-denied', message: 'dato privado' }
    const { abrir } = conexionFalsa({ falla: error })
    const cliente = clienteSobre(abrir)
    const fallo = await cliente.escribir(UID, { usuario }).catch((e: unknown) => e)
    expect(fallo).toBeInstanceOf(ErrorNube)
    expect((fallo as ErrorNube).codigo).toBe('permiso')
    expect((fallo as ErrorNube).message).not.toContain('privado')

    abrir.mockRejectedValueOnce({ code: 'unavailable' })
    await expect(cliente.leer(UID)).rejects.toMatchObject({ codigo: 'red' })
  })

  it('sin conexión, una escritura que no responde falla con red al agotar el plazo', async () => {
    vi.useFakeTimers()
    const { abrir } = conexionFalsa({ colgado: true })
    const resultado = clienteSobre(abrir).escribir(UID, { usuario }).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(TIEMPO_ESCRITURA_MS)
    expect(await resultado).toMatchObject({ codigo: 'red' })
  })

  it('una lectura que no responde falla con red al agotar el plazo', async () => {
    vi.useFakeTimers()
    const abrir = vi.fn(() => new Promise<ConexionFirestore>(() => {}))
    const resultado = clienteSobre(abrir).leer(UID).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(TIEMPO_LECTURA_MS)
    expect(await resultado).toMatchObject({ codigo: 'red' })
  })

  it('una escritura que responde a tiempo no deja temporizadores pendientes', async () => {
    vi.useFakeTimers()
    const { abrir } = conexionFalsa()
    await clienteSobre(abrir).escribir(UID, { usuario })
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('clienteFirestore (conexión real simulada)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestore.getDoc.mockImplementation(async () => ({ data: () => undefined }))
    firestore.getDocs.mockImplementation(async () => ({ docs: [] }))
  })

  it('abre Firestore con caché en memoria y silencia su registro', async () => {
    await clienteFirestore(CONFIGURACION).leer(UID)
    expect(firestore.setLogLevel).toHaveBeenCalledWith('silent')
    expect(firestore.memoryLocalCache).toHaveBeenCalledOnce()
    expect(firestore.initializeFirestore).toHaveBeenCalledWith({ nombre: 'app' }, { localCache: { nombre: 'memoria' } })
    expect(appFirebase).toHaveBeenCalledWith(CONFIGURACION)
  })

  it('dos llamadas reutilizan la conexión', async () => {
    const cliente = clienteFirestore(CONFIGURACION)
    await cliente.leer(UID)
    await cliente.escribir(UID, { usuario })
    expect(firestore.initializeFirestore).toHaveBeenCalledOnce()
  })

  it('un fallo al abrir no deja el cliente roto: la siguiente llamada reintenta', async () => {
    firestore.initializeFirestore.mockImplementationOnce(() => {
      throw new Error('sin red')
    })
    const cliente = clienteFirestore(CONFIGURACION)
    await expect(cliente.leer(UID)).rejects.toBeInstanceOf(ErrorNube)
    await expect(cliente.leer(UID)).resolves.toBeDefined()
    expect(firestore.initializeFirestore).toHaveBeenCalledTimes(2)
  })

  it('si la apertura agota su plazo, la siguiente llamada reintenta', async () => {
    vi.useFakeTimers()
    appFirebase.mockImplementationOnce(() => new Promise<never>(() => {}))
    const cliente = clienteFirestore(CONFIGURACION)
    const primera = cliente.leer(UID).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(TIEMPO_LECTURA_MS)
    expect(await primera).toMatchObject({ codigo: 'red' })
    await expect(cliente.leer(UID)).resolves.toBeDefined()
    expect(appFirebase).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('si Firestore ya estaba iniciado (recarga en desarrollo), reutiliza el existente', async () => {
    firestore.initializeFirestore.mockImplementationOnce(() => {
      throw Object.assign(new Error('ya'), { code: 'failed-precondition' })
    })
    await clienteFirestore(CONFIGURACION).leer(UID)
    expect(firestore.getFirestore).toHaveBeenCalledWith({ nombre: 'app' })
  })

  it('otro error al iniciar no cae a getFirestore', async () => {
    firestore.initializeFirestore.mockImplementationOnce(() => {
      throw Object.assign(new Error('otro'), { code: 'invalid-argument' })
    })
    await expect(clienteFirestore(CONFIGURACION).leer(UID)).rejects.toBeInstanceOf(ErrorNube)
    expect(firestore.getFirestore).not.toHaveBeenCalled()
  })
})

describe('mesMaximo', () => {
  it('es el mes de dentro de un día, en UTC', () => {
    expect(mesMaximo(new Date('2026-12-03T12:00:00.000Z'))).toBe('2026-12')
    expect(mesMaximo(new Date('2026-12-30T23:59:59.999Z'))).toBe('2026-12')
    expect(mesMaximo(new Date('2026-12-31T00:00:00.000Z'))).toBe('2027-01')
    expect(mesMaximo(new Date('2026-01-31T10:00:00.000Z'))).toBe('2026-02')
  })
})

describe('mesMinimo', () => {
  it('resta los meses contando el actual', () => {
    expect(mesMinimo(new Date(2026, 11, 31), 120)).toBe('2017-01')
    expect(mesMinimo(new Date(2026, 5, 15), 1)).toBe('2026-06')
  })

  it('cruza el cambio de año', () => {
    expect(mesMinimo(new Date(2026, 1, 10), 3)).toBe('2025-12')
    expect(mesMinimo(new Date(2026, 0, 1), 2)).toBe('2025-12')
    expect(mesMinimo(new Date(2026, 0, 1), 13)).toBe('2025-01')
  })
})

describe('ventanaEstadisticas', () => {
  it('va del mes mínimo de los DOCUMENTOS_MAXIMOS más recientes al mes máximo, los mismos que usa leer', () => {
    const ahora = new Date(2026, 11, 3, 12)
    expect(ventanaEstadisticas(ahora)).toEqual({ desde: mesMinimo(ahora, DOCUMENTOS_MAXIMOS), hasta: mesMaximo(ahora) })
    expect(ventanaEstadisticas(ahora).desde).toBe('2017-01')
  })

  it('con «ahora» el último día del mes la ventana sigue teniendo DOCUMENTOS_MAXIMOS meses', () => {
    const ahora = new Date(Date.UTC(2026, 11, 31, 12))
    const { desde, hasta } = ventanaEstadisticas(ahora)
    const [anioDesde, mesDesde] = desde.split('-').map(Number)
    const [anioHasta, mesHasta] = hasta.split('-').map(Number)
    expect(hasta).toBe('2027-01')
    expect((anioHasta - anioDesde) * 12 + (mesHasta - mesDesde) + 1).toBe(DOCUMENTOS_MAXIMOS)
  })
})
