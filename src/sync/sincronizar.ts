import { Dexie, type Table } from 'dexie'
import type { BaseSolfa } from '../data/base.ts'
import { idDispositivo } from '../data/dispositivo.ts'
import {
  CLAVE_ESTADO_SINCRONIZACION,
  type CodigoErrorSincronizacion,
  type EstadoSincronizacion,
  type PuntoDebil,
} from '../data/esquema.ts'
import {
  aDocumentos,
  ErrorDocumentos,
  leerDocumentos,
  rutaDocumento,
  RUTA_USUARIO,
  tamanoDocumento,
  type ColeccionDocumentos,
  type DocumentosRemotos,
  type EstadoSincronizable,
} from './documentos.ts'
import {
  fusionarAjustes,
  fusionarEstadisticas,
  fusionarProgresoElementos,
  fusionarProgresoLecciones,
  fusionarPuntosDebiles,
  type PuntosDebilesPorDispositivo,
} from './fusion.ts'
import { ErrorNube, ventanaEstadisticas, type ClienteNube } from './nube.ts'
import { DISPOSITIVOS_MAXIMOS, type AvisoDescartes } from './validar.ts'

/**
 * Una sincronización completa (V3.7): lee lo local y la nube, fusiona, guarda lo fusionado en local (una sola
 * transacción) y sube a la nube solo los documentos que cambian. Nunca registra datos del usuario ni el `uid`.
 */

export interface DependenciasSincronizacion {
  base: BaseSolfa
  nube: ClienteNube
  uid: string
  /** Reloj inyectable. */
  ahora?: () => Date
  /** Aviso de filas o documentos descartados (solo cantidades). Sin avisos por defecto. */
  avisar?: AvisoDescartes
  /**
   * ¿Sigue valiendo esta sincronización (la sesión que la pidió sigue abierta)? Se evalúa al empezar la tarea (ya dentro
   * del candado) y otra vez antes de guardar en local, de escribir en la nube, de cerrar y de guardar un error. Si es falsa no toca ni la nube ni la fila
   * de estado y devuelve `cancelado`. Sin ella, siempre vale.
   */
  vigente?: () => boolean
}

export interface ResultadoSincronizacion {
  /** `cancelado`: la sesión ya no era la vigente y no se tocó nada (ni la nube ni la fila de estado). */
  resultado: 'ok' | 'error' | 'cancelado'
  codigo?: CodigoErrorSincronizacion
}

const sinAvisos = () => undefined
const siempreVigente = () => true
const CANCELADO: ResultadoSincronizacion = { resultado: 'cancelado' }
const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** `ErrorDocumentos` (documento demasiado grande o demasiadas filas) es `demasiadoGrande`; cualquier otra excepción que no sea `ErrorNube`, `desconocido`. */
function codigoDe(error: unknown): CodigoErrorSincronizacion {
  if (error instanceof ErrorNube) return error.codigo
  return error instanceof ErrorDocumentos ? 'demasiadoGrande' : 'desconocido'
}

/** ¿Es la ruta de un documento que esta sincronización no debe escribir? */
type EsIntocable = (ruta: string) => boolean

const PREFIJO_ESTADISTICAS = rutaDocumento('estadisticas', '')

/**
 * Intocables (V3-D14: forma no entendida o demasiado grande con lo que se conserva) y, además, nunca se escribe un
 * documento de `estadisticas` fuera de la ventana que se leyó: no se sabe qué filas ajenas tiene.
 */
function crearEsIntocable(intocables: ReadonlySet<string>, { desde, hasta }: { desde: string; hasta: string }): EsIntocable {
  return (ruta) => {
    if (intocables.has(ruta)) return true
    if (!ruta.startsWith(PREFIJO_ESTADISTICAS)) return false
    const mes = ruta.slice(PREFIJO_ESTADISTICAS.length)
    return mes < desde || mes > hasta
  }
}

/** Tablas que lee `leerEstado`: quien la llame dentro de su transacción (p. ej. `medirDocumentosLocales`) debe incluirlas. */
export const TABLAS_LECTURA = (base: BaseSolfa) => [
  base.ajustes,
  base.progresoElementos,
  base.progresoLecciones,
  base.estadisticasDia,
  base.puntosDebiles,
  base.puntosDebilesOtros,
]

/** Todo lo local sincronizable; debe llamarse dentro de una transacción que incluya esas tablas. */
async function leerEstado(base: BaseSolfa, propio: string): Promise<EstadoSincronizable> {
  const puntosDebiles: PuntosDebilesPorDispositivo = Object.create(null)
  puntosDebiles[propio] = await base.puntosDebiles.toArray()
  for (const { dispositivo, ...punto } of await base.puntosDebilesOtros.toArray()) {
    if (dispositivo === propio) continue
    const lista = (puntosDebiles[dispositivo] ??= [])
    lista.push(punto)
  }
  return {
    ajustes: await base.ajustes.toArray(),
    progresoElementos: await base.progresoElementos.toArray(),
    progresoLecciones: await base.progresoLecciones.toArray(),
    estadisticasDia: await base.estadisticasDia.toArray(),
    puntosDebiles,
  }
}

/** Medida de los documentos que saldrían de lo local: bytes por ruta y meses de `estadisticas` con demasiados dispositivos. */
export interface MedidaDocumentos {
  bytes: Map<string, number>
  demasiadosDispositivos: Set<string>
}

/**
 * Mide los documentos que saldrían de lo local tal como está: el tamaño de cada uno (ruta → bytes) y los meses de
 * `estadisticas` con más de `DISPOSITIVOS_MAXIMOS` dispositivos contando siempre el propio, que añadirá su fila al
 * practicar (al leerlo quedaría intocable). Debe llamarse dentro de una transacción que incluya `TABLAS_LECTURA`.
 */
export async function medirDocumentosLocales(base: BaseSolfa, propio: string, ahora: Date): Promise<MedidaDocumentos> {
  const documentos = aDocumentos(await leerEstado(base, propio), propio, sinAvisos, ahora, undefined, { excedidos: new Set() })
  const conRuta = (coleccion: ColeccionDocumentos, mapa: Record<string, unknown>) =>
    Object.entries(mapa).map(([clave, documento]) => [rutaDocumento(coleccion, clave), documento] as const)
  const todos = [
    [RUTA_USUARIO, documentos.usuario] as const,
    ...conRuta('progreso', documentos.progreso),
    ...conRuta('estadisticas', documentos.estadisticas),
    ...conRuta('puntosDebiles', documentos.puntosDebiles),
  ]
  const bytes = new Map(todos.map(([ruta, documento]) => [ruta, tamanoDocumento(ruta, documento)]))
  const demasiadosDispositivos = new Set<string>()
  for (const [mes, { dias }] of Object.entries(documentos.estadisticas)) {
    if (new Set([propio, ...dias.map((dia) => dia.dispositivo)]).size > DISPOSITIVOS_MAXIMOS) demasiadosDispositivos.add(rutaDocumento('estadisticas', mes))
  }
  return { bytes, demasiadosDispositivos }
}

/** Todo lo local sincronizable. Si algo falla, la excepción sube: nunca se convierte en una lista vacía. */
function leerLocal(base: BaseSolfa, propio: string): Promise<EstadoSincronizable> {
  return base.transaction('r', TABLAS_LECTURA(base), () => leerEstado(base, propio))
}

/** Fusión de lo local con lo remoto; los puntos débiles de cada lista salen ordenados. */
function fusionar(local: EstadoSincronizable, remoto: EstadoSincronizable, propio: string): EstadoSincronizable {
  return {
    ajustes: fusionarAjustes(local.ajustes, remoto.ajustes),
    progresoElementos: fusionarProgresoElementos(local.progresoElementos, remoto.progresoElementos),
    progresoLecciones: fusionarProgresoLecciones(local.progresoLecciones, remoto.progresoLecciones),
    estadisticasDia: fusionarEstadisticas(local.estadisticasDia, remoto.estadisticasDia),
    puntosDebiles: acotarAjenos(fusionarPuntosDebiles(local.puntosDebiles, remoto.puntosDebiles, propio), propio),
  }
}

/** Última vez de una lista de puntos débiles (`''` si está vacía): sirve para saber qué dispositivo ajeno es el más antiguo. */
const ultimaVezDe = (lista: PuntoDebil[]) => lista.reduce((maxima, { ultimaVez }) => (ultimaVez > maxima ? ultimaVez : maxima), '')

/**
 * Deja como mucho `DISPOSITIVOS_MAXIMOS` dispositivos ajenos (más el propio): `puntosDebilesOtros` conserva los que la
 * nube ya no trae y crecería sin límite. Se quitan los de `ultimaVez` máxima más antigua (con empate, el de menor id).
 */
function acotarAjenos(puntosDebiles: PuntosDebilesPorDispositivo, propio: string): PuntosDebilesPorDispositivo {
  const ajenos = Object.keys(puntosDebiles).filter((dispositivo) => dispositivo !== propio)
  if (ajenos.length <= DISPOSITIVOS_MAXIMOS) return puntosDebiles
  const masAntiguosPrimero = ajenos
    .map((dispositivo) => ({ dispositivo, ultima: ultimaVezDe(puntosDebiles[dispositivo]) }))
    .sort((a, b) => (a.ultima < b.ultima ? -1 : a.ultima > b.ultima ? 1 : a.dispositivo < b.dispositivo ? -1 : a.dispositivo > b.dispositivo ? 1 : 0))
  const quitados = new Set(masAntiguosPrimero.slice(0, ajenos.length - DISPOSITIVOS_MAXIMOS).map(({ dispositivo }) => dispositivo))
  const resultado: PuntosDebilesPorDispositivo = Object.create(null)
  for (const dispositivo of Object.keys(puntosDebiles)) {
    if (!quitados.has(dispositivo)) resultado[dispositivo] = puntosDebiles[dispositivo]
  }
  return resultado
}

/** `bulkPut` solo de las filas que no están ya iguales en `actuales`. */
async function guardarDiferencias<T, K>(tabla: Table<T, K>, finales: T[], actuales: T[], claveDe: (fila: T) => string | undefined): Promise<void> {
  const porClave = new Map(actuales.map((fila) => [claveDe(fila), fila]))
  const distintas = finales.filter((fila) => !iguales(fila, porClave.get(claveDe(fila))))
  if (distintas.length > 0) await tabla.bulkPut(distintas)
}

const ordenadosPorId = (lista: PuntoDebil[]) => [...lista].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

interface EntradaGuardarLocal {
  base: BaseSolfa
  propio: string
  remoto: EstadoSincronizable
  /** Documentos que no se escribirán: no importa si lo local cabe en ellos. */
  esIntocable: EsIntocable
  momento: Date
  /** Se comprueba dentro de la transacción, antes de escribir: si ya no lo es, no se guarda nada. */
  vigente: () => boolean
}

/** Rutas de los documentos que se escribirán y que lo local por sí solo (sin lo conservado de la nube) ya no cabe en ellos. */
function rutasQueNoCaben(estado: EstadoSincronizable, propio: string, momento: Date, esIntocable: EsIntocable): Set<string> {
  const excedidos = new Set<string>()
  aDocumentos(estado, propio, sinAvisos, momento, undefined, { excedidos })
  return new Set([...excedidos].filter((ruta) => !esIntocable(ruta)))
}

/**
 * Guarda lo fusionado en una transacción. El estado local se vuelve a leer y fusionar dentro de ella: si el usuario
 * ha guardado algo mientras se esperaba a la nube, no se pisa. Solo se escriben las filas que difieren, y las de
 * `puntosDebilesOtros` se reemplazan por dispositivo solo si su lista cambia (y se borran las de los dispositivos que
 * `acotarAjenos` quita), nunca para el propio; la lista propia de `puntosDebiles` no se toca (la recalcula el guardado
 * de intentos). Si lo fusionado no cabe por sí solo en algún documento que se escribiría, no lanza: lo local se guarda
 * igual y esas rutas se devuelven en `noCaben` (pasan a intocables; V3-D14). Devuelve el estado local anterior y el
 * final, releídos dentro de la transacción; `undefined` si la sesión dejó de ser vigente (no escribe).
 */
async function guardarLocal({ base, propio, remoto, esIntocable, momento, vigente }: EntradaGuardarLocal): Promise<{ actual: EstadoSincronizable; final: EstadoSincronizable; noCaben: Set<string> } | undefined> {
  return base.transaction('rw', TABLAS_LECTURA(base), async () => {
    const actual = await leerEstado(base, propio)
    // Si la sesión ya no es la vigente, no se escribe nada.
    if (!vigente()) return undefined
    const fusionado = fusionar(actual, remoto, propio)
    const noCaben = rutasQueNoCaben(fusionado, propio, momento, esIntocable)
    await guardarDiferencias(base.ajustes, fusionado.ajustes, actual.ajustes, (f) => f.clave)
    await guardarDiferencias(base.progresoElementos, fusionado.progresoElementos, actual.progresoElementos, (f) => f.elemento)
    await guardarDiferencias(base.progresoLecciones, fusionado.progresoLecciones, actual.progresoLecciones, (f) => f.leccion)
    await guardarDiferencias(base.estadisticasDia, fusionado.estadisticasDia, actual.estadisticasDia, (f) => `${f.fecha}|${f.dispositivo}`)
    const ajenos = new Set([...Object.keys(remoto.puntosDebiles), ...Object.keys(actual.puntosDebiles)])
    ajenos.delete(propio)
    for (const dispositivo of ajenos) {
      const antes = ordenadosPorId(Object.hasOwn(actual.puntosDebiles, dispositivo) ? actual.puntosDebiles[dispositivo] : [])
      const despues = Object.hasOwn(fusionado.puntosDebiles, dispositivo) ? fusionado.puntosDebiles[dispositivo] : []
      if (iguales(antes, ordenadosPorId(despues))) continue
      await base.puntosDebilesOtros
        .where('[dispositivo+id]')
        .between([dispositivo, Dexie.minKey], [dispositivo, Dexie.maxKey])
        .delete()
      await base.puntosDebilesOtros.bulkPut(despues.map((punto) => ({ ...punto, dispositivo })))
    }
    return { actual, final: await leerEstado(base, propio), noCaben }
  })
}

function entradasDistintas<T>(nuevos: Record<string, T>, leidos: Record<string, T>): Record<string, T> {
  const cambiadas: Record<string, T> = {}
  for (const [clave, documento] of Object.entries(nuevos)) {
    if (!Object.hasOwn(leidos, clave) || !iguales(documento, leidos[clave])) cambiadas[clave] = documento
  }
  return cambiadas
}

/**
 * Solo los documentos que difieren de lo leído (ya validado y convertido con `aDocumentos`, con sus filas crudas).
 * Los intocables (V3-D14) y los meses fuera de la ventana leída se dejan fuera: no los arregla otra sincronización,
 * así que tampoco marcan `pendiente`.
 */
function documentosCambiados(nuevos: DocumentosRemotos, leidos: DocumentosRemotos, esIntocable: EsIntocable): Partial<DocumentosRemotos> {
  const cambios: Partial<DocumentosRemotos> = {}
  if (!esIntocable(RUTA_USUARIO) && !iguales(nuevos.usuario, leidos.usuario)) cambios.usuario = nuevos.usuario
  for (const mapa of ['progreso', 'estadisticas', 'puntosDebiles'] as const) {
    const cambiadas = Object.fromEntries(
      Object.entries(entradasDistintas<unknown>(nuevos[mapa], leidos[mapa])).filter(([clave]) => !esIntocable(rutaDocumento(mapa, clave))),
    )
    if (Object.keys(cambiadas).length > 0) Object.assign(cambios, { [mapa]: cambiadas })
  }
  return cambios
}

/** Pone el estado de la sincronización; debe llamarse dentro de una transacción `rw` que incluya `sincronizacion`. */
async function ponerEstado(base: BaseSolfa, ahora: Date, error?: CodigoErrorSincronizacion, pendiente = error !== undefined): Promise<void> {
  const previo = await base.sincronizacion.get(CLAVE_ESTADO_SINCRONIZACION)
  const estado: EstadoSincronizacion = {
    clave: CLAVE_ESTADO_SINCRONIZACION,
    pendiente,
    cambiadoEn: ahora.toISOString(),
  }
  if (error !== undefined) {
    estado.ultimoError = error
    if (previo?.ultimaSincronizacion !== undefined) estado.ultimaSincronizacion = previo.ultimaSincronizacion
  } else {
    estado.ultimaSincronizacion = ahora.toISOString()
  }
  await base.sincronizacion.put(estado)
}

function guardarEstado(base: BaseSolfa, ahora: Date, error: CodigoErrorSincronizacion): Promise<void> {
  return base.transaction('rw', base.sincronizacion, () => ponerEstado(base, ahora, error))
}

interface EntradaCerrar {
  base: BaseSolfa
  propio: string
  /** Lo local final que se subió. */
  final: EstadoSincronizable
  esIntocable: EsIntocable
  /** Hubo cambios locales mientras se esperaba a la nube. */
  cambioMientras: boolean
  /** Momento de la sincronización: con él se decide qué filas locales se pueden subir. */
  momento: Date
  ahora: Date
  /** Si algún documento no cabe: la sincronización queda pendiente con este error. */
  error?: CodigoErrorSincronizacion
}

/**
 * ¿Difiere lo que se subiría? Compara los documentos escribibles (no las filas): las filas locales que `aDocumentos`
 * descarta (p. ej. por un reloj adelantado) no se pueden subir, se quedan en local sin perderse y no cuentan como
 * pendientes. Los intocables y los meses fuera de la ventana tampoco.
 */
function cambiaLoSubible(a: EstadoSincronizable, b: EstadoSincronizable, propio: string, momento: Date, esIntocable: EsIntocable): boolean {
  const subible = (estado: EstadoSincronizable) => aDocumentos(estado, propio, sinAvisos, momento, undefined, { excedidos: new Set() })
  const documentosA = subible(a)
  const documentosB = subible(b)
  return (
    Object.keys(documentosCambiados(documentosA, documentosB, esIntocable)).length > 0 ||
    Object.keys(documentosCambiados(documentosB, documentosA, esIntocable)).length > 0
  )
}

/**
 * Cierra una sincronización. Releer lo local, compararlo con lo subido y guardar el estado va en una sola
 * transacción: un cambio local queda antes (y deja `pendiente`) o después (y lo marca quien lo guarda), nunca en medio.
 */
function cerrar({ base, propio, final, esIntocable, cambioMientras, momento, ahora, error }: EntradaCerrar): Promise<void> {
  return base.transaction('rw', [...TABLAS_LECTURA(base), base.sincronizacion], async () => {
    const tras = await leerEstado(base, propio)
    const cambioTras = cambiaLoSubible(tras, final, propio, momento, esIntocable)
    await ponerEstado(base, ahora, error, error !== undefined || cambioMientras || cambioTras)
  })
}

/** Una sincronización. No lanza: devuelve el resultado y deja el estado guardado en `sincronizacion`. */
async function sincronizar({ base, nube, uid, ahora = () => new Date(), avisar = sinAvisos, vigente = siempreVigente }: DependenciasSincronizacion): Promise<ResultadoSincronizacion> {
  try {
    if (!vigente()) return CANCELADO
    const propio = await idDispositivo(base)
    const leido = await leerLocal(base, propio)

    const momento = ahora()
    const { estado: remoto, crudas, extras, intocables } = leerDocumentos(await nube.leer(uid, momento), avisar, momento, propio)
    const ventana = ventanaEstadisticas(momento)

    // Lo leído solo sirve para calcular la diferencia: sin avisos, avisa la construcción real. Un documento remoto
    // que no cabe (con lo conservado) no lanza: pasa a intocable y no se escribe.
    const excedidosRemotos = new Set<string>()
    const leidos = aDocumentos(remoto, propio, sinAvisos, momento, crudas, { extras, excedidos: excedidosRemotos })
    const esIntocableRemoto = crearEsIntocable(new Set([...intocables, ...excedidosRemotos]), ventana)

    if (!vigente()) return CANCELADO
    const guardado = await guardarLocal({ base, propio, remoto, esIntocable: esIntocableRemoto, momento, vigente })
    if (!guardado) return CANCELADO
    const { actual, final, noCaben } = guardado

    // Un documento que solo pasa del tope por lo conservado (crudas o campos extra) tampoco se escribe.
    const excedidos = new Set<string>()
    const nuevos = aDocumentos(final, propio, avisar, momento, crudas, { extras, excedidos })
    const esIntocable = crearEsIntocable(new Set([...intocables, ...excedidosRemotos, ...noCaben, ...excedidos]), ventana)
    const cambios = documentosCambiados(nuevos, leidos, esIntocable)
    if (!vigente()) return CANCELADO
    if (Object.keys(cambios).length > 0) await nube.escribir(uid, cambios)

    const cambioMientras = cambiaLoSubible(actual, leido, propio, momento, esIntocable)
    // Lo local que no cabe en su documento se guardó y el resto se sincronizó; queda pendiente con el aviso.
    const error: CodigoErrorSincronizacion | undefined = noCaben.size > 0 ? 'demasiadoGrande' : undefined
    if (!vigente()) return CANCELADO
    await cerrar({ base, propio, final, esIntocable, cambioMientras, momento, ahora: ahora(), error })
    return error ? { resultado: 'error', codigo: error } : { resultado: 'ok' }
  } catch (error) {
    // Si la sesión ya no es la vigente, la fila de estado no es suya: no se toca.
    if (!vigente()) return CANCELADO
    const codigo = codigoDe(error)
    try {
      await guardarEstado(base, ahora(), codigo)
    } catch {
      // Si ni el estado se puede guardar, el resultado ya lleva el código.
    }
    return { resultado: 'error', codigo }
  }
}

/** Ejecuta la tarea en exclusiva; el candado del sincronizador lo implementa. */
export type Candado = <T>(tarea: () => Promise<T>) => Promise<T>

export const NOMBRE_CANDADO_SINCRONIZAR = 'solfa-sincronizar'
/** Plazo para conseguir el candado (otra pestaña sincronizando): pasado, la sincronización termina con `desconocido`. */
export const PLAZO_CANDADO_MS = 60_000

/**
 * Candado entre pestañas (Web Locks); sin él, solo queda la cola en memoria del sincronizador. Si no se consigue en
 * `PLAZO_CANDADO_MS` rechaza con `AbortError`, que `crearSincronizador` convierte en `desconocido`.
 */
export const candadoDelNavegador: Candado = (tarea) => {
  const candados = typeof navigator === 'undefined' ? undefined : navigator.locks
  return candados ? candados.request(NOMBRE_CANDADO_SINCRONIZAR, { signal: AbortSignal.timeout(PLAZO_CANDADO_MS) }, tarea) : tarea()
}

/** La sincronización que espera su turno: sus dependencias (la última llamada gana) y la promesa que ven todos los que esperan. */
interface Turno {
  dependencias: DependenciasSincronizacion
  resultado: Promise<ResultadoSincronizacion>
  resolver: (valor: ResultadoSincronizacion | Promise<ResultadoSincronizacion>) => void
}

const ERROR_DESCONOCIDO: ResultadoSincronizacion = { resultado: 'error', codigo: 'desconocido' }

/**
 * Sincronizador con su cola: nunca hay dos sincronizaciones solapadas en esta pestaña, y con `candado` tampoco
 * entre pestañas. Si ya hay una en curso y otra esperando, la última llamada gana: sustituye las dependencias de la
 * que espera y todos los que esperan reciben el resultado de esa ejecución.
 */
export function crearSincronizador(candado: Candado = candadoDelNavegador): {
  sincronizar: (dependencias: DependenciasSincronizacion) => Promise<ResultadoSincronizacion>
  /** Vacía el turno en espera sin ejecutarlo y lo resuelve con `cancelado`. La que está en curso sigue (se corta con `vigente`). */
  descartar: () => void
} {
  let enCurso: Promise<ResultadoSincronizacion> | undefined
  let esperando: Turno | undefined

  /** Un candado que lanza de forma síncrona también cuenta como error desconocido: la sincronización nunca lanza. */
  function conCandado(dependencias: DependenciasSincronizacion): Promise<ResultadoSincronizacion> {
    try {
      return candado(() => sincronizar(dependencias))
    } catch {
      return Promise.resolve(ERROR_DESCONOCIDO)
    }
  }

  function ejecutar(dependencias: DependenciasSincronizacion): Promise<ResultadoSincronizacion> {
    const ejecucion = conCandado(dependencias)
      .catch(() => ERROR_DESCONOCIDO)
      .finally(() => {
        if (!esperando && enCurso === ejecucion) enCurso = undefined
      })
    enCurso = ejecucion
    return ejecucion
  }

  return {
    sincronizar(dependencias) {
      if (!enCurso) return ejecutar(dependencias)
      if (esperando) {
        esperando.dependencias = dependencias
        return esperando.resultado
      }
      let resolver: Turno['resolver'] = () => {}
      const resultado = new Promise<ResultadoSincronizacion>((resolverTurno) => (resolver = resolverTurno))
      const turno: Turno = { dependencias, resultado, resolver }
      void enCurso.then(() => {
        if (esperando !== turno) return // descartado
        esperando = undefined
        resolver(ejecutar(turno.dependencias))
      })
      esperando = turno
      return resultado
    },
    descartar() {
      const turno = esperando
      esperando = undefined
      turno?.resolver(CANCELADO)
    },
  }
}
