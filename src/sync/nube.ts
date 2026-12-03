import type { Firestore } from 'firebase/firestore'
import type { CodigoErrorSincronizacion } from '../data/esquema.ts'
import type { ConfiguracionFirebase } from './configuracion.ts'
import { esInstrumento } from '../data/ajustes.ts'
import { DOCUMENTOS_MAXIMOS, MES_VALIDO, tamanoDocumento, type DocumentosLeidos, type DocumentosRemotos } from './documentos.ts'
import { appFirebase } from './firebase.ts'
import { MARGEN_FUTURO_MS, uuid } from './validar.ts'

/**
 * Lectura y escritura de los documentos del usuario en Firestore (V3.6, docs/domain-model.md §5).
 * Sin escuchas en tiempo real y con caché en memoria: los datos ya viven en Dexie y las escrituras son pocas.
 */
export interface ClienteNube {
  /**
   * Los documentos del usuario tal como están en la nube; lo que falta llega sin definir. Los datos no están
   * validados (usar `deDocumentos`). Las cuatro lecturas se hacen por separado: no son una instantánea común.
   * Cada mapa trae como mucho `DOCUMENTOS_MAXIMOS + 1` documentos, los justos para que la validación lo detecte.
   * Las estadísticas solo traen los `DOCUMENTOS_MAXIMOS` meses que terminan en el mes de `ahora` más `MARGEN_FUTURO_MS`
   * (`ventanaEstadisticas`); ninguno posterior (las fechas futuras no se aceptan al validar).
   */
  leer(uid: string, ahora?: Date): Promise<DocumentosLeidos>
  /**
   * Escribe cada documento entero. `sincronizar` sube la diferencia contra lo leído y validado. Si otro dispositivo
   * escribe entre la lectura y la escritura, puede pisarse; la siguiente sincronización de ese dispositivo lo vuelve
   * a subir (las fusiones son monótonas). Los ids se validan antes de tocar la red (`ErrorNube('desconocido')`),
   * cada mapa con el mismo criterio que las reglas: instrumento, mes `AAAA-MM` y UUID de dispositivo.
   * Un `ErrorNube('red')` NO implica que la escritura no se haya aplicado (el plazo puede agotarse con el lote ya
   * confirmado, o con lotes anteriores aplicados). Quien reintente debe volver a leer, fusionar y calcular la
   * diferencia (V3.7 lo hace): así el reintento converge sea cual sea lo que ya se aplicó.
   * Decisión V3-D12 (de Claude): si hay muchos o muy grandes se parte en varios lotes (límites de Firestore:
   * unas 500 operaciones y 10 MiB por petición) y se pierde la atomicidad entre lotes. No importa: las fusiones
   * son idempotentes y la siguiente sincronización converge. Sin cambios no hace ninguna llamada.
   */
  escribir(uid: string, cambios: Partial<DocumentosRemotos>): Promise<void>
}

/** Error de la nube ya traducido; nunca lleva el mensaje del SDK (puede llevar datos del usuario). */
export class ErrorNube extends Error {
  readonly codigo: CodigoErrorSincronizacion

  constructor(codigo: CodigoErrorSincronizacion) {
    super(`Error de la nube: ${codigo}`)
    this.codigo = codigo
    this.name = 'ErrorNube'
  }
}

const CODIGOS_RED = new Set(['unavailable', 'deadline-exceeded'])
const CODIGOS_PERMISO = new Set(['permission-denied', 'unauthenticated'])
const CODIGOS_CUOTA = new Set(['resource-exhausted'])
/** Firestore rechaza un documento por pasar de su tamaño con `invalid-argument`. */
const CODIGOS_GRANDE = new Set(['invalid-argument'])

/** Traduce un error de Firebase por su código (`unavailable`, `permission-denied`...); un `TypeError` sin código es fallo de red. */
export function codigoDeError(error: unknown): CodigoErrorSincronizacion {
  const codigo = (error as { code?: unknown } | null)?.code
  // Sin conexión, la carga diferida del SDK falla con un TypeError de `import()` y sin código.
  if (typeof codigo !== 'string') return error instanceof TypeError ? 'red' : 'desconocido'
  if (CODIGOS_RED.has(codigo)) return 'red'
  if (CODIGOS_PERMISO.has(codigo)) return 'permiso'
  if (CODIGOS_CUOTA.has(codigo)) return 'cuota'
  if (CODIGOS_GRANDE.has(codigo)) return 'demasiadoGrande'
  return 'desconocido'
}

type ModuloFirestore = typeof import('firebase/firestore')
export interface ConexionFirestore {
  db: Firestore
  fs: ModuloFirestore
}

const MESES_POR_ANIO = 12
const SUBCOLECCIONES = ['progreso', 'estadisticas', 'puntosDebiles'] as const

/** Sin respuesta en este tiempo se da por perdida la conexión: sin red, `commit()` no resuelve nunca. */
export const TIEMPO_ESCRITURA_MS = 20_000
export const TIEMPO_LECTURA_MS = 20_000
/** Límite de operaciones por lote de Firestore. */
export const OPERACIONES_MAXIMAS_LOTE = 500
/** Firestore admite unos 10 MiB por petición; se corta antes para dejar margen. */
export const TOPE_BYTES_LOTE = 9 * 1024 * 1024

/** Mes `AAAA-MM` (hora local) de `ahora` menos `meses - 1` meses: el más antiguo de los `meses` más recientes. */
export function mesMinimo(ahora: Date, meses: number): string {
  const total = ahora.getFullYear() * MESES_POR_ANIO + ahora.getMonth() - (meses - 1)
  const anio = Math.floor(total / MESES_POR_ANIO)
  const mes = (total % MESES_POR_ANIO) + 1
  return `${anio}-${String(mes).padStart(2, '0')}`
}

/** Mes `AAAA-MM` (UTC, como las fechas que se validan) de `ahora` más el margen de fechas futuras: el más reciente que se acepta. */
export function mesMaximo(ahora: Date): string {
  const limite = new Date(ahora.getTime() + MARGEN_FUTURO_MS)
  return `${limite.getUTCFullYear()}-${String(limite.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * Meses (`AAAA-MM`, ambos incluidos) de `estadisticas` que `leer` trae para `ahora`: fuera de ellos no se lee, y por
 * tanto no se escribe. `desde` sale del mes de `hasta` (no del de `ahora`), así la ventana tiene siempre
 * `DOCUMENTOS_MAXIMOS` meses aunque `ahora` sea el último día del mes.
 */
export function ventanaEstadisticas(ahora: Date): { desde: string; hasta: string } {
  const hasta = mesMaximo(ahora)
  const [anio, mes] = hasta.split('-').map(Number)
  return { desde: mesMinimo(new Date(anio, mes - 1, 1), DOCUMENTOS_MAXIMOS), hasta }
}

const UID_VALIDO = /^[A-Za-z0-9]{1,128}$/

/** Validador de ids de cada subcolección: el mismo criterio que `firestore.rules`. */
const IDS_VALIDOS: Record<(typeof SUBCOLECCIONES)[number], (id: string) => boolean> = {
  progreso: esInstrumento,
  estadisticas: (id) => MES_VALIDO.test(id),
  puntosDebiles: uuid,
}

type Operacion = readonly [ruta: string, datos: unknown]

/** Tamaño de la operación según la tabla de Firestore (`JSON.stringify` subestima: un número son 8 bytes). */
const bytesDe = ([ruta, datos]: Operacion) => tamanoDocumento(ruta, datos)

/** Reparte las operaciones en lotes que respetan el número máximo y el tamaño acumulado. */
function partirEnLotes(operaciones: Operacion[]): Operacion[][] {
  const lotes: Operacion[][] = []
  let actual: Operacion[] = []
  let bytes = 0
  for (const operacion of operaciones) {
    const tamano = bytesDe(operacion)
    if (actual.length > 0 && (actual.length >= OPERACIONES_MAXIMAS_LOTE || bytes + tamano > TOPE_BYTES_LOTE)) {
      lotes.push(actual)
      actual = []
      bytes = 0
    }
    actual.push(operacion)
    bytes += tamano
  }
  if (actual.length > 0) lotes.push(actual)
  return lotes
}

/** Espera la promesa, o falla con `red` si no responde a tiempo. */
async function conPlazo<T>(promesa: Promise<T>, milisegundos: number, alAgotarse?: () => void): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined
  const agotado = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => {
      alAgotarse?.()
      rechazar(new ErrorNube('red'))
    }, milisegundos)
  })
  try {
    return await Promise.race([promesa, agotado])
  } finally {
    clearTimeout(temporizador)
  }
}

const aErrorNube = (error: unknown) => (error instanceof ErrorNube ? error : new ErrorNube(codigoDeError(error)))

/**
 * Cliente sobre una conexión ya abierta (en los tests, la del emulador). `alAgotarseApertura` se llama si abrir
 * no responde a tiempo, para que quien guarda la conexión la descarte y la siguiente llamada reintente.
 */
export function clienteSobre(abrir: () => Promise<ConexionFirestore>, alAgotarseApertura?: () => void): ClienteNube {
  const raiz = (uid: string) => `usuarios/${uid}`

  async function leerColeccion({ db, fs }: ConexionFirestore, uid: string, nombre: string, ahora: Date) {
    const coleccion = fs.collection(db, `${raiz(uid)}/${nombre}`)
    const limite = fs.limit(DOCUMENTOS_MAXIMOS + 1)
    // Firestore no admite recorrer por clave en descendente: se pide desde el mes mínimo y en ascendente,
    // así `limit` nunca deja fuera los meses recientes (como mucho hay `DOCUMENTOS_MAXIMOS` desde el mínimo).
    // El tope superior deja fuera los meses futuros, que no valen y ocuparían sitio en el límite.
    const { desde, hasta } = ventanaEstadisticas(ahora)
    const consulta =
      nombre === 'estadisticas'
        ? fs.query(coleccion, fs.where(fs.documentId(), '>=', desde), fs.where(fs.documentId(), '<=', hasta), limite)
        : fs.query(coleccion, limite)
    const { docs } = await fs.getDocs(consulta)
    return [nombre, Object.fromEntries(docs.map((documento) => [documento.id, documento.data() as unknown]))] as const
  }

  return {
    async leer(uid, ahora = new Date()) {
      if (!UID_VALIDO.test(uid)) throw new ErrorNube('desconocido')
      try {
        const conexion = await conPlazo(abrir(), TIEMPO_LECTURA_MS, alAgotarseApertura)
        const { db, fs } = conexion
        const [usuario, colecciones] = await conPlazo(
          Promise.all([
            fs.getDoc(fs.doc(db, raiz(uid))),
            Promise.all(SUBCOLECCIONES.map((nombre) => leerColeccion(conexion, uid, nombre, ahora))),
          ]),
          TIEMPO_LECTURA_MS,
        )
        return { usuario: usuario.data(), ...Object.fromEntries(colecciones) }
      } catch (error) {
        throw aErrorNube(error)
      }
    },

    async escribir(uid, cambios) {
      const subdocumentos = SUBCOLECCIONES.flatMap((nombre) =>
        Object.entries(cambios[nombre] ?? {}).map(([id, datos]): Operacion => [`${raiz(uid)}/${nombre}/${id}`, datos]),
      )
      const operaciones: Operacion[] = [...(cambios.usuario ? [[raiz(uid), cambios.usuario] as const] : []), ...subdocumentos]
      if (operaciones.length === 0) return
      const idsValidos = SUBCOLECCIONES.every((nombre) => Object.keys(cambios[nombre] ?? {}).every(IDS_VALIDOS[nombre]))
      if (!UID_VALIDO.test(uid) || !idsValidos) throw new ErrorNube('desconocido')
      try {
        const { db, fs } = await conPlazo(abrir(), TIEMPO_ESCRITURA_MS, alAgotarseApertura)
        for (const lote of partirEnLotes(operaciones)) {
          const escritura = fs.writeBatch(db)
          for (const [ruta, datos] of lote) escritura.set(fs.doc(db, ruta), datos as Record<string, unknown>)
          await conPlazo(escritura.commit(), TIEMPO_ESCRITURA_MS)
        }
      } catch (error) {
        throw aErrorNube(error)
      }
    },
  }
}

/** Firestore real: el SDK se descarga la primera vez que se lee o escribe, y se reutiliza la app de Auth. */
export function clienteFirestore(configuracion: ConfiguracionFirebase): ClienteNube {
  let conexion: Promise<ConexionFirestore> | undefined
  return clienteSobre(
    () => {
      conexion ??= abrirFirestore(configuracion).catch((error: unknown) => {
        conexion = undefined // un fallo de red al descargar el SDK no deja el cliente roto hasta recargar
        throw error
      })
      return conexion
    },
    () => {
      conexion = undefined // la apertura no responde: la siguiente llamada reintenta en vez de esperar la misma promesa
    },
  )
}

async function abrirFirestore(configuracion: ConfiguracionFirebase): Promise<ConexionFirestore> {
  const [app, fs] = await Promise.all([appFirebase(configuracion), import('firebase/firestore')])
  // El registro de Firestore es propio y arranca en INFO: sus avisos llevan rutas con el uid y datos de las peticiones.
  fs.setLogLevel('silent')
  try {
    return { db: fs.initializeFirestore(app, { localCache: fs.memoryLocalCache() }), fs }
  } catch (error) {
    // Al recargar el módulo en desarrollo, Firestore ya existe en la app: se reutiliza.
    if ((error as { code?: unknown } | null)?.code !== 'failed-precondition') throw error
    return { db: fs.getFirestore(app), fs }
  }
}
