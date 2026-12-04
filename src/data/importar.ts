import { Dexie } from 'dexie'
import {
  claveEstadistica,
  fusionarAjustes,
  fusionarEstadisticas,
  fusionarProgresoElementos,
  fusionarProgresoLecciones,
} from '../sync/fusion.ts'
import { TOPE_BYTES_DOCUMENTO } from '../sync/documentos.ts'
import { medirDocumentosLocales, TABLAS_LECTURA, type MedidaDocumentos } from '../sync/sincronizar.ts'
import {
  comoFila,
  fechaHora,
  FILAS_MAXIMAS,
  FILAS_MAXIMAS_IMPORTADAS,
  uuid,
  validarAjuste,
  validarCalibracion,
  validarDetalleIntento,
  validarEstadisticaDia,
  validarIntento,
  validarLista,
  validarProgresoElemento,
  validarProgresoLeccion,
  validarPuntosDebiles,
  type AvisoDescartes,
  type ResultadoLista,
} from '../sync/validar.ts'
import type { BaseSolfa } from './base.ts'
import { idDispositivo } from './dispositivo.ts'
import type {
  Ajuste,
  Calibracion,
  DetalleIntento,
  EstadisticaDia,
  Intento,
  ProgresoElemento,
  ProgresoLeccion,
  PuntoDebil,
} from './esquema.ts'
import { FORMATO_EXPORTACION, VERSION_EXPORTACION } from './exportar.ts'
import { marcarPendiente } from './pendiente.ts'

/**
 * Importar un archivo `solfa-exportacion` v1 (domain-model §7, V3.11). El archivo es entrada no confiable: se
 * valida entero con `src/sync/validar.ts` y se fusiona con M6 sin borrar ni bajar nada. Nunca se registra su
 * contenido, solo nombres de tabla y números.
 */

const BYTES_POR_MIB = 1024 * 1024
/** Tope del archivo en MiB (V3-D20); el texto del error lo enseña. */
export const MIB_MAXIMOS_IMPORTACION = 64
/** Tope del archivo en bytes: se comprueba con `File.size` antes de leerlo. */
export const TAMANO_MAXIMO_IMPORTACION = MIB_MAXIMOS_IMPORTACION * BYTES_POR_MIB

/**
 * Fracción del tope de tamaño de documento que un documento sincronizable puede ocupar tras importar: deja margen
 * para que el progreso real que venga después siga cabiendo.
 */
export const FRACCION_MARGEN_IMPORTACION = 0.5
const TOPE_MARGEN_IMPORTACION = TOPE_BYTES_DOCUMENTO * FRACCION_MARGEN_IMPORTACION

/** Códigos cerrados de error al leer el archivo; nunca un mensaje con su contenido. */
export type CodigoErrorImportacion = 'demasiadoGrande' | 'noEsJson' | 'formatoDesconocido' | 'vacio'
/**
 * Lo fusionado no cabría en algún documento de la nube, o lo dejaría sin margen para crecer: no se importa nada
 * (rompería la sincronización).
 */
export type CodigoErrorFusion = 'noCabe'

/** Lo que trae el archivo, ya validado. Las importadas (`importadas`) se ignoran hasta V10. */
export interface DatosImportacion {
  /** Dispositivo que lo exportó; `null` si no es un UUID válido (entonces sus puntos débiles se ignoran). */
  dispositivo: string | null
  ajustes: Ajuste[]
  calibraciones: Calibracion[]
  progresoElementos: ProgresoElemento[]
  progresoLecciones: ProgresoLeccion[]
  estadisticasDia: EstadisticaDia[]
  puntosDebiles: PuntoDebil[]
  intentos: Intento[]
  detalleIntentos: DetalleIntento[]
}

/** Lo que se enseña antes de confirmar (V3-D19). */
export interface ResumenImportacion {
  exportado: string
  /** Lecciones distintas superadas. */
  leccionesSuperadas: number
  /** Elementos distintos con progreso. */
  elementos: number
  /** Días distintos con estadística. */
  dias: number
  intentos: number
  /** Filas no válidas o repetidas que no se importarán. */
  descartados: number
}

export type LecturaImportacion =
  | { ok: true; datos: DatosImportacion; resumen: ResumenImportacion }
  /** Con `vacio` por filas no válidas, `descartados` dice cuántas eran. */
  | { ok: false; codigo: CodigoErrorImportacion; descartados?: number }

export type ResultadoImportacion =
  /**
   * `cambios`: si se escribió algo. `sincronizables`: si cambió algo que se sube a la nube (ajustes, progreso y
   * estadísticas); solo entonces se marca `pendiente`.
   */
  | { ok: true; intentosNuevos: number; cambios: boolean; sincronizables: boolean }
  | { ok: false; codigo: CodigoErrorFusion }

/** Aviso por defecto: solo el nombre de la tabla y el número, nunca datos. */
export function avisarImportacion(nombre: string, descartados: number): void {
  console.warn(`Importación: ${descartados} filas descartadas en ${nombre}`)
}

const fallo = (codigo: CodigoErrorImportacion): LecturaImportacion => ({ ok: false, codigo })
const distintos = <T>(filas: readonly T[], claveDe: (fila: T) => string): number => new Set(filas.map(claveDe)).size

function campo(fila: Record<string, unknown>, clave: string): unknown {
  return Object.hasOwn(fila, clave) ? fila[clave] : undefined
}

/** Una fila por clave (la primera); las repetidas se suman a las descartadas y se avisa con su número. */
function unicasPor<T>(nombre: string, lista: ResultadoLista<T>, claveDe: (fila: T) => string, avisar: AvisoDescartes): ResultadoLista<T> {
  const porClave = new Map<string, T>()
  for (const fila of lista.validos) {
    const clave = claveDe(fila)
    if (!porClave.has(clave)) porClave.set(clave, fila)
  }
  const repetidos = lista.validos.length - porClave.size
  if (repetidos > 0) avisar(`${nombre} (repetidos)`, repetidos)
  return { validos: [...porClave.values()], descartados: lista.descartados + repetidos }
}

/**
 * Lee y valida el texto del archivo, sin tocar la base. Los detalles se conservan aquí: `importar` descarta los que
 * no tienen en la base (tras añadir los intentos del archivo) un intento con su mismo `inicio`.
 */
export function leerImportacion(texto: string, ahora: Date, avisar: AvisoDescartes = avisarImportacion): LecturaImportacion {
  if (texto.length > TAMANO_MAXIMO_IMPORTACION) return fallo('demasiadoGrande')
  if (texto.trim() === '') return fallo('vacio')
  let crudo: unknown
  try {
    crudo = JSON.parse(texto)
  } catch {
    return fallo('noEsJson')
  }
  const archivo = comoFila(crudo)
  if (!archivo || campo(archivo, 'formato') !== FORMATO_EXPORTACION || campo(archivo, 'version') !== VERSION_EXPORTACION) {
    return fallo('formatoDesconocido')
  }
  const exportado = campo(archivo, 'exportado')
  if (!fechaHora(exportado, ahora)) return fallo('formatoDesconocido')

  // Una lista ausente (o `null`) es una lista vacía, no una fila descartada.
  const listaDe = (nombre: string): unknown => campo(archivo, nombre) ?? []
  // `FILAS_MAXIMAS_IMPORTADAS` solo para intentos y detalles (validar.ts); el resto, el tope común.
  const lista = <T>(nombre: string, validar: (fila: unknown, ahora: Date) => T | null, maximo = FILAS_MAXIMAS) =>
    validarLista(nombre, listaDe(nombre), (fila) => validar(fila, ahora), avisar, maximo)
  const dispositivo = campo(archivo, 'dispositivo')
  const listas = {
    ajustes: lista('ajustes', validarAjuste),
    calibraciones: lista('calibraciones', validarCalibracion),
    progresoElementos: lista('progresoElementos', validarProgresoElemento),
    progresoLecciones: lista('progresoLecciones', validarProgresoLeccion),
    estadisticasDia: lista('estadisticasDia', validarEstadisticaDia),
    // Sin dispositivo válido no se sabe de quién son: se ignoran (no cuentan como descartados).
    puntosDebiles: uuid(dispositivo) ? validarPuntosDebiles(listaDe('puntosDebiles'), avisar, ahora) : { validos: [], descartados: 0 },
    intentos: unicasPor('intentos', lista('intentos', validarIntento, FILAS_MAXIMAS_IMPORTADAS), (f) => f.id, avisar),
    detalleIntentos: unicasPor('detalleIntentos', lista('detalleIntentos', validarDetalleIntento, FILAS_MAXIMAS_IMPORTADAS), (f) => f.intento, avisar),
  }
  const datos: DatosImportacion = {
    dispositivo: uuid(dispositivo) ? dispositivo : null,
    ajustes: listas.ajustes.validos,
    calibraciones: listas.calibraciones.validos,
    progresoElementos: listas.progresoElementos.validos,
    progresoLecciones: listas.progresoLecciones.validos,
    estadisticasDia: listas.estadisticasDia.validos,
    puntosDebiles: listas.puntosDebiles.validos,
    intentos: listas.intentos.validos,
    detalleIntentos: listas.detalleIntentos.validos,
  }
  const resultados = Object.values(listas)
  const filas = resultados.reduce((suma, { validos }) => suma + validos.length, 0)
  const descartados = resultados.reduce((suma, resultado) => suma + resultado.descartados, 0)
  if (filas === 0) return { ok: false, codigo: 'vacio', descartados }
  return {
    ok: true,
    datos,
    resumen: {
      exportado,
      leccionesSuperadas: distintos(datos.progresoLecciones.filter((l) => l.superada), (l) => l.leccion),
      elementos: distintos(datos.progresoElementos, (e) => e.elemento),
      dias: distintos(datos.estadisticasDia, (e) => e.fecha),
      intentos: datos.intentos.length,
      descartados,
    },
  }
}

/** Lo que `fusionarTabla` usa de una tabla de Dexie. */
interface TablaFusionable<T> {
  toArray(): Promise<T[]>
  bulkPut(filas: readonly T[]): Promise<unknown>
}

/** Fusiona con M6 y escribe solo las filas que cambian. Devuelve si escribió algo. */
async function fusionarTabla<T>(
  tabla: TablaFusionable<T>,
  importadas: readonly T[],
  fusionar: (a: readonly T[], b: readonly T[]) => T[],
  claveDe: (fila: T) => string,
): Promise<boolean> {
  if (importadas.length === 0) return false
  const locales = await tabla.toArray()
  const previas = new Map(locales.map((fila) => [claveDe(fila), JSON.stringify(fila)]))
  const cambiadas = fusionar(locales, importadas).filter((fila) => previas.get(claveDe(fila)) !== JSON.stringify(fila))
  if (cambiadas.length > 0) await tabla.bulkPut(cambiadas)
  return cambiadas.length > 0
}

/**
 * V3-D21: se añaden si no existen; con la misma clave gana la de `fecha` más reciente. Las del propio dispositivo
 * se ignoran: la calibración local no se pisa con una del archivo. Devuelve si escribió algo.
 */
async function fusionarCalibraciones(base: BaseSolfa, importadas: readonly Calibracion[], propio: string): Promise<boolean> {
  const porClave = new Map<string, Calibracion>()
  for (const calibracion of importadas) {
    if (calibracion.dispositivo === propio) continue
    const clave = JSON.stringify([calibracion.dispositivo, calibracion.equipoAudio])
    const previa = porClave.get(clave)
    if (!previa || calibracion.fecha > previa.fecha) porClave.set(clave, calibracion)
  }
  const candidatas = [...porClave.values()]
  const locales = await base.calibraciones.bulkGet(candidatas.map((c) => [c.dispositivo, c.equipoAudio] as [string, string]))
  const ganadoras = candidatas.filter((c, i) => {
    const local = locales[i]
    return local === undefined || c.fecha > local.fecha
  })
  if (ganadoras.length > 0) await base.calibraciones.bulkPut(ganadoras)
  return ganadoras.length > 0
}

/**
 * V3-D22: los puntos débiles son del dispositivo que exportó. Solo se guardan en `puntosDebilesOtros` si es otro
 * dispositivo y aún no hay lista suya; la propia la recalcula el guardado de intentos. Devuelve si escribió algo.
 */
async function anadirPuntosDebiles(base: BaseSolfa, datos: DatosImportacion, propio: string): Promise<boolean> {
  const { dispositivo, puntosDebiles } = datos
  if (dispositivo === null || dispositivo === propio || puntosDebiles.length === 0) return false
  const yaHay = await base.puntosDebilesOtros
    .where('[dispositivo+id]')
    .between([dispositivo, Dexie.minKey], [dispositivo, Dexie.maxKey])
    .first()
  if (yaHay !== undefined) return false
  await base.puntosDebilesOtros.bulkAdd(puntosDebiles.map((punto) => ({ ...punto, dispositivo })))
  return true
}

/** Añade los intentos que no existen, sin tocar los que ya hay. Devuelve cuántos se añadieron. */
async function anadirIntentos(base: BaseSolfa, intentos: readonly Intento[]): Promise<number> {
  const existentes = await base.intentos.bulkGet(intentos.map((i) => i.id))
  const nuevos = intentos.filter((_, i) => existentes[i] === undefined)
  if (nuevos.length > 0) await base.intentos.bulkAdd(nuevos)
  return nuevos.length
}

/**
 * Añade los detalles que no existen y cuyo intento está en la base (ya con los del archivo añadidos) con el mismo
 * `inicio`; el resto se descarta (un archivo no puede colgar detalles de un intento local ajeno). Llamar después de
 * `anadirIntentos`. Devuelve cuántos añadió.
 */
async function anadirDetalles(base: BaseSolfa, detalles: readonly DetalleIntento[], avisar: AvisoDescartes): Promise<number> {
  const claves = detalles.map((d) => d.intento)
  const [existentes, intentos] = await Promise.all([base.detalleIntentos.bulkGet(claves), base.intentos.bulkGet(claves)])
  const conIntento = detalles.map((detalle, i) => intentos[i]?.inicio === detalle.inicio)
  const huerfanos = conIntento.filter((tiene) => !tiene).length
  if (huerfanos > 0) avisar('detalleIntentos (sin intento)', huerfanos)
  const nuevos = detalles.filter((_, i) => existentes[i] === undefined && conIntento[i])
  if (nuevos.length > 0) await base.detalleIntentos.bulkAdd(nuevos)
  return nuevos.length
}

/**
 * Lo fusionado empeora la nube si algún documento pasa del margen de la importación y crece (incluye el que pasa del
 * tope y el que ya estaba por encima del margen), o si aparece un mes con demasiados dispositivos que antes no estaba.
 * Lo que ya no cabía antes y el archivo no hace crecer no se culpa al archivo.
 */
function empeora(antes: MedidaDocumentos, despues: MedidaDocumentos): boolean {
  const crece = [...despues.bytes].some(([ruta, bytes]) => bytes > TOPE_MARGEN_IMPORTACION && bytes > (antes.bytes.get(ruta) ?? 0))
  return crece || [...despues.demasiadosDispositivos].some((ruta) => !antes.demasiadosDispositivos.has(ruta))
}

/** Aborta la transacción de `importar` (rollback) cuando lo fusionado no cabría en la nube. */
class NoCabe extends Error {}

/**
 * Fusiona lo importado con lo local en una sola transacción `rw` (si algo falla, no cambia nada; tampoco se crea
 * el id del dispositivo) y, si cambió algo que se sube, marca `pendiente`. Nunca borra ni baja nada. Si lo fusionado
 * hace crecer algún documento de la nube por encima de `FRACCION_MARGEN_IMPORTACION` del tope (o añade un mes con
 * demasiados dispositivos), deshace todo y devuelve `noCabe`: importar nunca borra, así que la sincronización quedaría
 * rota para siempre (ver `empeora`).
 */
export async function importar(
  base: BaseSolfa,
  datos: DatosImportacion,
  ahora: Date,
  avisar: AvisoDescartes = avisarImportacion,
): Promise<ResultadoImportacion> {
  // Las de `medirDocumentosLocales` (que también se fusionan) y las demás que se escriben aquí.
  const tablas = [...TABLAS_LECTURA(base), base.dispositivo, base.calibraciones, base.intentos, base.detalleIntentos, base.sincronizacion]
  try {
    return await base.transaction('rw', tablas, async (): Promise<ResultadoImportacion> => {
      const propio = await idDispositivo(base)
      const antes = await medirDocumentosLocales(base, propio, ahora)
      // Solo se sube lo de M6 (domain-model §5): los puntos débiles ajenos, calibraciones, intentos y detalles, no.
      const sincronizables = [
        await fusionarTabla(base.ajustes, datos.ajustes, fusionarAjustes, (f) => f.clave),
        await fusionarTabla(base.progresoElementos, datos.progresoElementos, fusionarProgresoElementos, (f) => f.elemento),
        await fusionarTabla(base.progresoLecciones, datos.progresoLecciones, fusionarProgresoLecciones, (f) => f.leccion),
        await fusionarTabla(base.estadisticasDia, datos.estadisticasDia, fusionarEstadisticas, claveEstadistica),
      ].some(Boolean)
      if (sincronizables) {
        if (empeora(antes, await medirDocumentosLocales(base, propio, ahora))) throw new NoCabe()
      }
      const puntosDebiles = await anadirPuntosDebiles(base, datos, propio)
      const calibraciones = await fusionarCalibraciones(base, datos.calibraciones, propio)
      const intentosNuevos = await anadirIntentos(base, datos.intentos)
      const detallesNuevos = await anadirDetalles(base, datos.detalleIntentos, avisar)
      const cambios = sincronizables || puntosDebiles || calibraciones || intentosNuevos > 0 || detallesNuevos > 0
      if (sincronizables) await marcarPendiente(base, ahora)
      return { ok: true, intentosNuevos, cambios, sincronizables }
    })
  } catch (error) {
    if (error instanceof NoCabe) return { ok: false, codigo: 'noCabe' }
    throw error
  }
}
