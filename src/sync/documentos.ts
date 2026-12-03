import type {
  Ajuste,
  EstadisticaDia,
  ProgresoElemento,
  ProgresoLeccion,
  PuntoDebil,
} from '../data/esquema.ts'
import { esInstrumento } from '../data/ajustes.ts'
import { MINUTOS_POR_DIA } from '../data/estadisticas.ts'
import type { PuntosDebilesPorDispositivo } from './fusion.ts'
import {
  validarAjuste,
  validarAjustes,
  validarEstadisticaDia,
  validarEstadisticasDia,
  validarProgresoElemento,
  validarProgresoLeccion,
  validarPuntoDebil,
  validarPuntosDebiles,
  FILAS_MAXIMAS,
  validarProgresoElementos,
  validarProgresoLecciones,
  validarPuntosDebilesPorDispositivo,
  avisarPorConsola,
  DISPOSITIVOS_MAXIMOS,
  comoFila,
  uuid,
  type AvisoDescartes,
} from './validar.ts'

/**
 * Paso del progreso local a los documentos de Firestore y de vuelta (V3.5, docs/domain-model.md §5, V3-D9).
 * Funciones puras, sin Firebase ni Dexie. Las listas sustituyen a los mapas porque los ids llevan puntos,
 * y cada fila se sube sin el campo que ya da la ruta del documento. Nunca se registra contenido del usuario.
 */

/** Versión de la forma de los documentos de Firestore (no es la versión de la base local). */
export const VERSION_DOCUMENTOS = 1
/** Firestore admite 1 MiB por documento (tech-stack rev. 1); se corta antes para dejar margen. */
export const TOPE_BYTES_DOCUMENTO = 900 * 1024
/** Tope de documentos por mapa (progreso, estadisticas, puntosDebiles): 120 meses son 10 años. */
export const DOCUMENTOS_MAXIMOS = 120
export const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/
const LARGO_MES = 'AAAA-MM'.length

/** Estado local que se sincroniza; nunca incluye intentos, detalle, calibraciones ni catálogo. */
export interface EstadoSincronizable {
  ajustes: Ajuste[]
  progresoElementos: ProgresoElemento[]
  progresoLecciones: ProgresoLeccion[]
  estadisticasDia: EstadisticaDia[]
  puntosDebiles: PuntosDebilesPorDispositivo
}

type SinInstrumento<T> = Omit<T, 'instrumento'>

export interface DocumentoUsuario {
  versionEsquema: number
  ajustes: Ajuste[]
}
export interface DocumentoProgreso {
  elementos: SinInstrumento<ProgresoElemento>[]
  lecciones: SinInstrumento<ProgresoLeccion>[]
}
export interface DocumentoEstadisticas {
  dias: EstadisticaDia[]
}
export interface DocumentoPuntosDebiles {
  puntos: PuntoDebil[]
}

/** Documentos de un usuario, con rutas relativas a `usuarios/{uid}`. Las claves de los mapas son la última parte de la ruta. */
export interface DocumentosRemotos {
  /** `usuarios/{uid}` */
  usuario: DocumentoUsuario
  /** `progreso/{instrumento}` */
  progreso: Record<string, DocumentoProgreso>
  /** `estadisticas/{AAAA-MM}` */
  estadisticas: Record<string, DocumentoEstadisticas>
  /** `puntosDebiles/{dispositivo}` */
  puntosDebiles: Record<string, DocumentoPuntosDebiles>
}

/** Lo que se lee de Firestore: nada es de fiar, y puede faltar cualquier documento. */
export interface DocumentosLeidos {
  usuario?: unknown
  progreso?: Record<string, unknown>
  estadisticas?: Record<string, unknown>
  puntosDebiles?: Record<string, unknown>
}

export type CodigoErrorDocumentos = 'DOCUMENTO_DEMASIADO_GRANDE' | 'DEMASIADAS_FILAS'

export class ErrorDocumentos extends Error {
  readonly codigo: CodigoErrorDocumentos

  constructor(codigo: CodigoErrorDocumentos, mensaje: string) {
    super(mensaje)
    this.codigo = codigo
    this.name = 'ErrorDocumentos'
  }
}

// ---- Local → documentos ----

function agrupar<T>(filas: readonly T[], claveDe: (fila: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>()
  for (const fila of filas) {
    const clave = claveDe(fila)
    const grupo = grupos.get(clave)
    if (grupo) grupo.push(fila)
    else grupos.set(clave, [fila])
  }
  return grupos
}

// Cada fila se copia campo a campo: Firestore rechaza `undefined` y no debe subir campos que no son del esquema.
function ajusteRemoto({ clave, valor, cambiadoEn }: Ajuste): Ajuste {
  return { clave, valor, cambiadoEn }
}

function elementoRemoto(fila: ProgresoElemento): SinInstrumento<ProgresoElemento> {
  const { elemento, mejorPuntuacion, mejoresEstrellas, superado, superadoEn, cambiadoEn } = fila
  return {
    elemento,
    mejorPuntuacion,
    mejoresEstrellas,
    superado,
    ...(superadoEn !== undefined && { superadoEn }),
    cambiadoEn,
  }
}

function leccionRemota(fila: ProgresoLeccion): SinInstrumento<ProgresoLeccion> {
  const { leccion, superada, superadaEn, como } = fila
  return { leccion, superada, ...(superadaEn !== undefined && { superadaEn }), ...(como !== undefined && { como }) }
}

/** Minutos acotados al día; `null` (la fila se omite) si no son un número. */
function diaRemoto({ fecha, dispositivo, minutos }: EstadisticaDia): EstadisticaDia | null {
  if (!Number.isFinite(minutos)) return null
  return { fecha, dispositivo, minutos: Math.min(Math.max(minutos, 0), MINUTOS_POR_DIA) }
}

function puntoRemoto({ id, instrumento, tipo, elemento, veces, ultimaVez }: PuntoDebil): PuntoDebil {
  return { id, instrumento, tipo, elemento, veces, ultimaVez }
}

// Tabla de tamaños de Firestore (https://firebase.google.com/docs/firestore/storage-size): lo que cuenta para el tope de 1 MiB.
const BYTES_NUMERO = 8
const BYTES_BOOLEANO_O_NULO = 1
const BYTES_TERMINADOR_CADENA = 1
const BYTES_NOMBRE_DOCUMENTO = 16
const BYTES_DOCUMENTO = 32
const BYTES_UTF8_1 = 0x80
const BYTES_UTF8_2 = 0x800
const BYTES_UTF8_BMP = 3
const BYTES_UTF8_FUERA_DEL_BMP = 4
const ALTO_SUBROGADO_MIN = 0xd800
const ALTO_SUBROGADO_MAX = 0xdbff
const BAJO_SUBROGADO_MIN = 0xdc00
const BAJO_SUBROGADO_MAX = 0xdfff

/** Bytes de la cadena en UTF-8 (un subrogado suelto se codifica como U+FFFD, 3 bytes), sin crear el buffer. */
function bytesUtf8(texto: string): number {
  let bytes = 0
  for (let i = 0; i < texto.length; i += 1) {
    const unidad = texto.charCodeAt(i)
    if (unidad < BYTES_UTF8_1) bytes += 1
    else if (unidad < BYTES_UTF8_2) bytes += 2
    else if (unidad >= ALTO_SUBROGADO_MIN && unidad <= ALTO_SUBROGADO_MAX) {
      const siguiente = texto.charCodeAt(i + 1)
      if (siguiente >= BAJO_SUBROGADO_MIN && siguiente <= BAJO_SUBROGADO_MAX) {
        bytes += BYTES_UTF8_FUERA_DEL_BMP
        i += 1
      } else bytes += BYTES_UTF8_BMP
    } else bytes += BYTES_UTF8_BMP
  }
  return bytes
}

const bytesCadena = (texto: string) => bytesUtf8(texto) + BYTES_TERMINADOR_CADENA

/**
 * Tamaño de un valor según la tabla de Firestore: cadena = bytes UTF-8 + 1; número = 8; booleano y `null` = 1; mapa = suma
 * de cada clave (bytes UTF-8 + 1) más su valor; lista = suma de sus valores. Los campos `undefined` no se cuentan.
 * `JSON.stringify` lo subestimaría (un número son 8 bytes siempre).
 */
export function tamanoFirestore(valor: unknown): number {
  if (typeof valor === 'string') return bytesCadena(valor)
  if (typeof valor === 'number') return BYTES_NUMERO
  if (typeof valor === 'boolean' || valor === null) return BYTES_BOOLEANO_O_NULO
  if (Array.isArray(valor)) return valor.reduce((suma: number, elemento) => suma + tamanoFirestore(elemento), 0)
  if (typeof valor === 'object') {
    return Object.entries(valor).reduce((suma, [clave, campo]) => (campo === undefined ? suma : suma + bytesCadena(clave) + tamanoFirestore(campo)), 0)
  }
  return 0
}

/** Tamaño de un documento: su nombre (cada tramo de la ruta como cadena, más 16) + sus campos + 32. */
export function tamanoDocumento(ruta: string, datos: unknown): number {
  const nombre = ruta.split('/').reduce((suma, tramo) => suma + bytesCadena(tramo), BYTES_NOMBRE_DOCUMENTO)
  return nombre + tamanoFirestore(datos) + BYTES_DOCUMENTO
}

/** Si el documento pasa del tope: lanza `ErrorDocumentos`, o, con `excedidos`, anota su ruta y lo devuelve igual (quien llama no lo escribirá). */
function comprobarTamano<T>(tipo: string, ruta: string, documento: T, excedidos?: Set<string>): T {
  if (tamanoDocumento(ruta, documento) > TOPE_BYTES_DOCUMENTO) {
    if (!excedidos) throw new ErrorDocumentos('DOCUMENTO_DEMASIADO_GRANDE', `El documento de ${tipo} pasa del tope de tamaño`)
    excedidos.add(ruta)
  }
  return documento
}

/** Mapa sin prototipo: las claves vienen de datos y no deben tocar `Object.prototype`. */
function mapaVacio<T>(): Record<string, T> {
  return Object.create(null)
}

/** Se queda con las filas que pasan el validador de la lectura (con `transformar` antes, si hace falta) y avisa del contador. */
function filasValidas<T>(nombre: string, filas: readonly T[], validar: (fila: T) => unknown, avisar: AvisoDescartes): T[] {
  const validas = filas.filter((fila) => validar(fila) !== null)
  if (validas.length < filas.length) avisar(nombre, filas.length - validas.length)
  return validas
}

/**
 * Agrupa el estado local en los documentos de Firestore. Solo se suben los puntos débiles del dispositivo propio
 * (M6), que se escribe siempre (con lista vacía si no hay filas, para propagar el vaciado), y los documentos y filas
 * que pasan la misma validación que en la lectura; el resto se omite y se avisa con el contador.
 * `crudas` (de `leerDocumentos`) son las filas que no se entienden de cada documento: se añaden tal cual a las
 * válidas, para no perderlas al reescribir (V3-D14); `extras` son los campos de primer nivel desconocidos de cada
 * documento, que se vuelven a poner. Ambos cuentan para el tope de tamaño.
 * Lanza `ErrorDocumentos` si alguno pasaría del tope de tamaño o si los puntos débiles propios pasan de `FILAS_MAXIMAS`.
 * Con `opciones.excedidos` no lanza por el tamaño: anota la ruta del documento que pasa del tope (las mismas rutas que
 * `intocables`) y lo devuelve igual, para que quien llama decida; `FILAS_MAXIMAS` sigue lanzando.
 */
export function aDocumentos(
  estado: EstadoSincronizable,
  dispositivoPropio: string,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
  crudas: FilasCrudas = new Map(),
  { extras = new Map(), excedidos }: OpcionesDocumentos = {},
): DocumentosRemotos {
  const crudasDe = (ruta: string): readonly unknown[] => crudas.get(ruta) ?? []
  const extrasDe = (ruta: string): Fila => extras.get(ruta) ?? {}
  const ajustes = filasValidas('ajustes', estado.ajustes, (f) => validarAjuste(f, ahora), avisar)
  const progreso = mapaVacio<DocumentoProgreso>()
  const elementos = agrupar(
    filasValidas('progresoElementos', estado.progresoElementos, (f) => validarProgresoElemento(f, ahora), avisar),
    (fila) => fila.instrumento,
  )
  const lecciones = agrupar(
    filasValidas('progresoLecciones', estado.progresoLecciones, (f) => validarProgresoLeccion(f, ahora), avisar),
    (fila) => fila.instrumento,
  )
  let omitidosProgreso = 0
  for (const instrumento of new Set([...elementos.keys(), ...lecciones.keys()])) {
    if (!esInstrumento(instrumento)) {
      omitidosProgreso += 1
      continue
    }
    const ruta = rutaDocumento('progreso', instrumento)
    progreso[instrumento] = comprobarTamano(
      'progreso',
      ruta,
      {
        ...extrasDe(ruta),
        elementos: [...(elementos.get(instrumento) ?? []).map(elementoRemoto), ...crudasDe(RUTA_CRUDAS.elementos(instrumento))] as DocumentoProgreso['elementos'],
        lecciones: [...(lecciones.get(instrumento) ?? []).map(leccionRemota), ...crudasDe(RUTA_CRUDAS.lecciones(instrumento))] as DocumentoProgreso['lecciones'],
      },
      excedidos,
    )
  }
  if (omitidosProgreso > 0) avisar('documento progreso', omitidosProgreso)

  const estadisticas = mapaVacio<DocumentoEstadisticas>()
  let diasOmitidos = 0
  const meses = [...agrupar(estado.estadisticasDia, (fila) => (typeof fila.fecha === 'string' ? fila.fecha.slice(0, LARGO_MES) : ''))]
  const mesesValidos = meses.filter(([mes]) => MES_VALIDO.test(mes)).sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
  const omitidosEstadisticas = meses.length - mesesValidos.length
  const mesesViejos = Math.max(mesesValidos.length - DOCUMENTOS_MAXIMOS, 0)
  // Recientes, pero en orden cronológico para que el documento sea estable.
  for (const [mes, dias] of mesesValidos.slice(0, DOCUMENTOS_MAXIMOS).reverse()) {
    const remotos = dias.map(diaRemoto).filter((dia): dia is EstadisticaDia => dia !== null && validarEstadisticaDia(dia, ahora) !== null)
    diasOmitidos += dias.length - remotos.length
    const ruta = rutaDocumento('estadisticas', mes)
    const delMes = [...remotos, ...crudasDe(RUTA_CRUDAS.estadisticas(mes))] as EstadisticaDia[]
    estadisticas[mes] = comprobarTamano('estadisticas', ruta, { ...extrasDe(ruta), dias: delMes }, excedidos)
  }
  if (omitidosEstadisticas > 0) avisar('documento estadisticas', omitidosEstadisticas)
  if (mesesViejos > 0) avisar(`documento estadisticas (más de ${DOCUMENTOS_MAXIMOS} meses, solo los más recientes)`, mesesViejos)
  if (diasOmitidos > 0) avisar('estadisticasDia', diasOmitidos)

  const puntosDebiles = mapaVacio<DocumentoPuntosDebiles>()
  if (!uuid(dispositivoPropio)) avisar('documento puntosDebiles', 1)
  else {
    const propios = Object.hasOwn(estado.puntosDebiles, dispositivoPropio) ? estado.puntosDebiles[dispositivoPropio] : []
    if (propios.length > FILAS_MAXIMAS) {
      throw new ErrorDocumentos('DEMASIADAS_FILAS', `Los puntos débiles pasan del tope de ${FILAS_MAXIMAS} filas`)
    }
    // Misma validación y deduplicación que la lectura: lo que se sube es lo que volvería a entrar.
    const ruta = rutaDocumento('puntosDebiles', dispositivoPropio)
    const puntos = [...validarPuntosDebiles(propios, avisar, ahora).validos.map(puntoRemoto), ...crudasDe(RUTA_CRUDAS.puntosDebiles(dispositivoPropio))] as PuntoDebil[]
    puntosDebiles[dispositivoPropio] = comprobarTamano('puntosDebiles', ruta, { ...extrasDe(ruta), puntos }, excedidos)
  }

  return {
    usuario: comprobarTamano(
      'usuario',
      RUTA_USUARIO,
      {
        ...extrasDe(RUTA_USUARIO),
        versionEsquema: VERSION_DOCUMENTOS,
        ajustes: [...ajustes.map(ajusteRemoto), ...crudasDe(RUTA_CRUDAS.usuario)] as Ajuste[],
      },
      excedidos,
    ),
    progreso,
    estadisticas,
    puntosDebiles,
  }
}

// ---- Documentos → local ----

type Fila = Record<string, unknown>

/**
 * Filas crudas no entendidas, por ruta: las que fallan la validación y las que traen claves que esta versión no
 * conoce (V3-D14). Nunca entran en el estado local; al reescribir un documento se suben tal cual, para no perderlas.
 * Claves: `usuario`, `progreso/<instrumento>/elementos`, `progreso/<instrumento>/lecciones`, `estadisticas/<mes>`
 * y `puntosDebiles/<dispositivo>`.
 *
 * V3-D14, documentos intocables: un documento cuya forma entera no se entiende (`usuario` con otra `versionEsquema`,
 * `progreso/x` sin listas `elementos` o `lecciones`, `estadisticas/m` sin lista `dias`, una lista por encima de
 * `FILAS_MAXIMAS`, un mapa por encima de `DOCUMENTOS_MAXIMOS`, un mes de `estadisticas` con más de `DISPOSITIVOS_MAXIMOS`
 * dispositivos o un mes fuera de los `DOCUMENTOS_MAXIMOS` más recientes) se conserva y no se reescribe, para que un cliente
 * antiguo no pise datos de una versión más nueva. `leerDocumentos` devuelve sus rutas en `intocables`. El documento
 * propio de puntos débiles sí se reescribe aunque su forma no valga: este dispositivo es su dueño.
 */
export type FilasCrudas = ReadonlyMap<string, readonly unknown[]>

/**
 * Campos de primer nivel que esta versión no conoce de un documento (excepto las claves prohibidas), por ruta de
 * documento (`usuario`, `progreso/<instrumento>`, `estadisticas/<mes>`, `puntosDebiles/<dispositivo>`). Al reescribir
 * ese documento se vuelven a poner, para no perderlos (V3-D14).
 */
export type CamposExtra = ReadonlyMap<string, Fila>

export interface OpcionesDocumentos {
  extras?: CamposExtra
  /** Con esto, `aDocumentos` no lanza por el tamaño: anota aquí la ruta de cada documento que pasa del tope. */
  excedidos?: Set<string>
}

export type ColeccionDocumentos = 'progreso' | 'estadisticas' | 'puntosDebiles'

/** Ruta de un documento de un mapa, como se anota en `intocables`. */
export const rutaDocumento = (coleccion: ColeccionDocumentos, clave: string): string => `${coleccion}/${clave}`
/** Ruta del documento `usuario` en `intocables`. */
export const RUTA_USUARIO = 'usuario'

const RUTA_CRUDAS = {
  usuario: 'usuario',
  elementos: (instrumento: string) => `progreso/${instrumento}/elementos`,
  lecciones: (instrumento: string) => `progreso/${instrumento}/lecciones`,
  estadisticas: (mes: string) => `estadisticas/${mes}`,
  puntosDebiles: (dispositivo: string) => `puntosDebiles/${dispositivo}`,
}

/** Claves de primer nivel que esta versión conoce de cada documento. */
const CLAVES_DOC_USUARIO: ReadonlySet<string> = new Set(['versionEsquema', 'ajustes'])
const CLAVES_DOC_PROGRESO: ReadonlySet<string> = new Set(['elementos', 'lecciones'])
const CLAVES_DOC_ESTADISTICAS: ReadonlySet<string> = new Set(['dias'])
const CLAVES_DOC_PUNTOS: ReadonlySet<string> = new Set(['puntos'])

const CLAVES_AJUSTE: ReadonlySet<string> = new Set(['clave', 'valor', 'cambiadoEn'])
const CLAVES_ELEMENTO: ReadonlySet<string> = new Set([
  'elemento', 'instrumento', 'mejorPuntuacion', 'mejoresEstrellas', 'superado', 'superadoEn', 'cambiadoEn',
])
const CLAVES_LECCION: ReadonlySet<string> = new Set(['leccion', 'instrumento', 'superada', 'superadaEn', 'como'])
const CLAVES_DIA: ReadonlySet<string> = new Set(['fecha', 'dispositivo', 'minutos'])
const CLAVES_PUNTO: ReadonlySet<string> = new Set(['id', 'instrumento', 'tipo', 'elemento', 'veces', 'ultimaVez'])

function esObjeto(valor: unknown): valor is Fila {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function campo(fila: Fila, clave: string): unknown {
  return Object.hasOwn(fila, clave) ? fila[clave] : undefined
}

function mapaDe(valor: unknown): Fila {
  return esObjeto(valor) ? valor : {}
}

/** Pone el instrumento de la ruta en una fila; si ya trae otro instrumento se sustituye por `null` (el validador la descarta). */
function filaConInstrumento(fila: unknown, instrumento: string): unknown {
  if (!esObjeto(fila)) return fila
  const propio = campo(fila, 'instrumento')
  if (propio !== undefined && propio !== null && propio !== instrumento) return null
  return { ...fila, instrumento }
}

function conInstrumento(filas: unknown[], instrumento: string): unknown[] {
  return filas.map((fila) => filaConInstrumento(fila, instrumento))
}

interface FilasSeparadas {
  /** Filas que se validan: todas menos las que traen claves desconocidas. */
  conocidas: unknown[]
  /** Filas que no se entienden, tal cual: objetos con claves ajenas o inválidos, y datos que no son objetos o traen claves prohibidas. */
  crudas: unknown[]
  /** Cuántas filas traían claves desconocidas. */
  conClavesAjenas: number
  /** La lista pasa de `FILAS_MAXIMAS`: no se entiende y el documento queda intocable. */
  excedida: boolean
}

/**
 * Aparta las filas con claves fuera del esquema (no se aceptan quitando campos) y reúne las crudas: esas y las que
 * no pasan `entendida`. Una lista por encima de `FILAS_MAXIMAS` se deja entera para que la validación la descarte.
 */
function separar(filas: unknown[], claves: ReadonlySet<string>, entendida: (fila: unknown) => boolean): FilasSeparadas {
  if (filas.length > FILAS_MAXIMAS) return { conocidas: filas, crudas: [], conClavesAjenas: 0, excedida: true }
  const resultado: FilasSeparadas = { conocidas: [], crudas: [], conClavesAjenas: 0, excedida: false }
  for (const fila of filas) {
    const segura = comoFila(fila)
    if (segura && Object.keys(segura).some((clave) => !claves.has(clave))) {
      resultado.crudas.push(segura)
      resultado.conClavesAjenas += 1
      continue
    }
    resultado.conocidas.push(fila)
    // Sin objeto seguro (no es objeto o trae claves prohibidas) es un dato que no se fusiona ni va a la base: se conserva tal cual.
    if (!segura || !entendida(fila)) resultado.crudas.push(fila)
  }
  return resultado
}

function avisarClavesAjenas(nombre: string, cantidad: number, avisar: AvisoDescartes): void {
  if (cantidad > 0) avisar(`${nombre} (campos desconocidos)`, cantidad)
}

const CLAVE_PROTOTIPO = '__proto__'

/** Lo que la lectura conserva de los documentos para reescribirlos sin perderlo (V3-D14). */
interface Conservado {
  crudas: Map<string, unknown[]>
  extras: Map<string, Fila>
  intocables: Set<string>
}

function guardarCrudas({ crudas }: Conservado, ruta: string, filas: unknown[]): void {
  if (filas.length > 0) crudas.set(ruta, filas)
}

/**
 * Guarda los campos de primer nivel del documento que no están en `conocidas` (menos `__proto__`: `constructor` y
 * `prototype` son propiedades propias normales con `Object.fromEntries` y el spread).
 */
function guardarExtras({ extras }: Conservado, ruta: string, documento: unknown, conocidas: ReadonlySet<string>): void {
  if (!esObjeto(documento)) return
  const claves = Object.keys(documento).filter((clave) => !conocidas.has(clave) && clave !== CLAVE_PROTOTIPO)
  if (claves.length > 0) extras.set(ruta, Object.fromEntries(claves.map((clave) => [clave, documento[clave]])))
}

/** Entradas de un mapa de documentos. Si pasa de `DOCUMENTOS_MAXIMOS` se descarta entero y se avisa (es una entrada anómala). */
function entradasAcotadas(
  mapa: unknown,
  nombre: string,
  aviso: AvisoDescartes,
  coleccion: ColeccionDocumentos,
  intocables: Set<string>,
): [string, unknown][] {
  const entradas = Object.entries(mapaDe(mapa))
  if (entradas.length > DOCUMENTOS_MAXIMOS) {
    aviso(`${nombre} (más de ${DOCUMENTOS_MAXIMOS} documentos, descartado entero)`, entradas.length)
    // Un mapa anómalo se conserva entero: ninguno de sus documentos se reescribe (V3-D14), salvo el propio de puntos débiles.
    if (coleccion !== 'puntosDebiles') for (const [clave] of entradas) intocables.add(rutaDocumento(coleccion, clave))
    return []
  }
  return entradas
}

function leerUsuario(usuario: unknown, aviso: AvisoDescartes, ahora: Date, conservado: Conservado): Ajuste[] {
  if (usuario === undefined) return []
  if (esObjeto(usuario) && campo(usuario, 'versionEsquema') === VERSION_DOCUMENTOS) {
    const ajustes = campo(usuario, 'ajustes')
    if (Array.isArray(ajustes)) {
      const separadas = separar(ajustes, CLAVES_AJUSTE, (fila) => validarAjuste(fila, ahora) !== null)
      if (separadas.excedida) conservado.intocables.add(RUTA_USUARIO)
      guardarCrudas(conservado, RUTA_CRUDAS.usuario, separadas.crudas)
      guardarExtras(conservado, RUTA_USUARIO, usuario, CLAVES_DOC_USUARIO)
      avisarClavesAjenas('ajustes', separadas.conClavesAjenas, aviso)
      return validarAjustes(separadas.conocidas, aviso, ahora).validos
    }
  }
  conservado.intocables.add(RUTA_USUARIO)
  aviso('documento usuario', 1)
  return []
}

type Progreso = Pick<EstadoSincronizable, 'progresoElementos' | 'progresoLecciones'>

function leerProgreso(mapa: unknown, aviso: AvisoDescartes, ahora: Date, conservado: Conservado): Progreso {
  const resultado: Progreso = { progresoElementos: [], progresoLecciones: [] }
  for (const [instrumento, doc] of entradasAcotadas(mapa, 'documento progreso', aviso, 'progreso', conservado.intocables)) {
    const elementos = esObjeto(doc) ? campo(doc, 'elementos') : undefined
    const lecciones = esObjeto(doc) ? campo(doc, 'lecciones') : undefined
    if (!esInstrumento(instrumento) || !Array.isArray(elementos) || !Array.isArray(lecciones)) {
      conservado.intocables.add(rutaDocumento('progreso', instrumento))
      aviso('documento progreso', 1)
      continue
    }
    const sepElementos = separar(elementos, CLAVES_ELEMENTO, (f) => validarProgresoElemento(filaConInstrumento(f, instrumento), ahora) !== null)
    const sepLecciones = separar(lecciones, CLAVES_LECCION, (f) => validarProgresoLeccion(filaConInstrumento(f, instrumento), ahora) !== null)
    if (sepElementos.excedida || sepLecciones.excedida) conservado.intocables.add(rutaDocumento('progreso', instrumento))
    guardarCrudas(conservado, RUTA_CRUDAS.elementos(instrumento), sepElementos.crudas)
    guardarCrudas(conservado, RUTA_CRUDAS.lecciones(instrumento), sepLecciones.crudas)
    guardarExtras(conservado, rutaDocumento('progreso', instrumento), doc, CLAVES_DOC_PROGRESO)
    avisarClavesAjenas('progresoElementos', sepElementos.conClavesAjenas, aviso)
    avisarClavesAjenas('progresoLecciones', sepLecciones.conClavesAjenas, aviso)
    resultado.progresoElementos.push(...validarProgresoElementos(conInstrumento(sepElementos.conocidas, instrumento), aviso, ahora).validos)
    resultado.progresoLecciones.push(...validarProgresoLecciones(conInstrumento(sepLecciones.conocidas, instrumento), aviso, ahora).validos)
  }
  return resultado
}

/**
 * Entradas de `estadisticas`: con más de `DOCUMENTOS_MAXIMOS` se quedan los meses válidos más recientes y se avisa del
 * resto, que se marca intocable (no se leyó entero: no se reescribe).
 */
function entradasRecientes(mapa: unknown, aviso: AvisoDescartes, intocables: Set<string>): [string, unknown][] {
  const entradas = Object.entries(mapaDe(mapa))
  if (entradas.length <= DOCUMENTOS_MAXIMOS) return entradas
  const validas = entradas.filter(([mes]) => MES_VALIDO.test(mes)).sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
  const elegidas = validas.slice(0, DOCUMENTOS_MAXIMOS)
  aviso(`documento estadisticas (más de ${DOCUMENTOS_MAXIMOS} documentos, solo los más recientes)`, entradas.length - elegidas.length)
  const elegidasPorMes = new Set(elegidas.map(([mes]) => mes))
  for (const [mes] of entradas) {
    if (!elegidasPorMes.has(mes)) intocables.add(rutaDocumento('estadisticas', mes))
  }
  return elegidas
}

function leerEstadisticas(mapa: unknown, aviso: AvisoDescartes, ahora: Date, conservado: Conservado): EstadisticaDia[] {
  const resultado: EstadisticaDia[] = []
  for (const [mes, doc] of entradasRecientes(mapa, aviso, conservado.intocables)) {
    const dias = esObjeto(doc) ? campo(doc, 'dias') : undefined
    if (!MES_VALIDO.test(mes) || !Array.isArray(dias)) {
      conservado.intocables.add(rutaDocumento('estadisticas', mes))
      aviso('documento estadisticas', 1)
      continue
    }
    const delMesValido = (fila: unknown) => validarEstadisticaDia(fila, ahora)?.fecha.startsWith(`${mes}-`) === true
    const separadas = separar(dias, CLAVES_DIA, delMesValido)
    if (separadas.excedida) conservado.intocables.add(rutaDocumento('estadisticas', mes))
    guardarCrudas(conservado, RUTA_CRUDAS.estadisticas(mes), separadas.crudas)
    guardarExtras(conservado, rutaDocumento('estadisticas', mes), doc, CLAVES_DOC_ESTADISTICAS)
    avisarClavesAjenas('estadisticasDia', separadas.conClavesAjenas, aviso)
    const validos = validarEstadisticasDia(separadas.conocidas, aviso, ahora).validos
    const delMes = validos.filter((dia) => dia.fecha.startsWith(`${mes}-`))
    // Un mes con más dispositivos que el tope no se entiende: se conserva y no se reescribe.
    if (new Set(delMes.map((dia) => dia.dispositivo)).size > DISPOSITIVOS_MAXIMOS) conservado.intocables.add(rutaDocumento('estadisticas', mes))
    if (delMes.length < validos.length) aviso('estadisticasDia (fuera de su mes)', validos.length - delMes.length)
    resultado.push(...delMes)
  }
  return resultado
}

/**
 * Un documento ajeno con filas que no se entienden (inválidas o con claves desconocidas) cuenta como «no traído»
 * (V3-D9) y este dispositivo no lo reescribe nunca. El propio sí se reescribe y conserva sus filas crudas: su base
 * de comparación es la lista validada fila a fila (las válidas; las crudas van aparte), para que una fila inválida
 * no lo haga reescribir en cada sincronización. Los campos extra se guardan siempre, aunque `puntos` no valga.
 */
function leerPuntosDebiles(
  mapa: unknown,
  aviso: AvisoDescartes,
  ahora: Date,
  conservado: Conservado,
  dispositivoPropio?: string,
): PuntosDebilesPorDispositivo {
  const puntosPorRuta: Fila = Object.create(null)
  let propia: PuntoDebil[] | undefined
  for (const [dispositivo, doc] of entradasAcotadas(mapa, 'documento puntosDebiles', aviso, 'puntosDebiles', conservado.intocables)) {
    guardarExtras(conservado, rutaDocumento('puntosDebiles', dispositivo), doc, CLAVES_DOC_PUNTOS)
    const puntos = esObjeto(doc) ? campo(doc, 'puntos') : undefined
    if (!uuid(dispositivo) || !Array.isArray(puntos)) {
      aviso('documento puntosDebiles', 1)
      continue
    }
    const separadas = separar(puntos, CLAVES_PUNTO, (fila) => validarPuntoDebil(fila, ahora) !== null)
    guardarCrudas(conservado, RUTA_CRUDAS.puntosDebiles(dispositivo), separadas.crudas)
    if (dispositivo === dispositivoPropio) {
      propia = validarPuntosDebiles(separadas.conocidas, aviso, ahora).validos
      continue
    }
    if (separadas.conClavesAjenas > 0) {
      aviso('documento puntosDebiles', 1)
      continue
    }
    puntosPorRuta[dispositivo] = separadas.conocidas
  }
  const resultado = validarPuntosDebilesPorDispositivo(puntosPorRuta, aviso, ahora)
  const noTraidos = Object.keys(puntosPorRuta).filter((dispositivo) => !Object.hasOwn(resultado, dispositivo)).length
  if (noTraidos > 0) aviso('documento puntosDebiles', noTraidos)
  if (dispositivoPropio !== undefined && propia) resultado[dispositivoPropio] = propia
  return resultado
}

export interface LecturaDocumentos {
  estado: EstadoSincronizable
  /** Filas que no se entienden de cada documento, para reescribirlo sin perderlas (V3-D14). */
  crudas: FilasCrudas
  /** Campos de primer nivel desconocidos de cada documento, para volver a ponerlos al reescribirlo (V3-D14). */
  extras: CamposExtra
  /** Rutas de los documentos de forma no entendida: se conservan y no se reescriben (V3-D14). */
  intocables: ReadonlySet<string>
}

/**
 * Valida los documentos leídos y los junta en un estado listo para fusionar. Un documento con forma inválida
 * cuenta como «no traído» (nunca como vacío, para no borrar datos en la fusión, V3-D9) y se avisa solo de su
 * tipo; las filas que no corresponden a su ruta o traen claves desconocidas no entran en el estado, pero se
 * devuelven en `crudas` para que `aDocumentos` las conserve al reescribir el documento. Con `dispositivoPropio`, su
 * lista de puntos débiles se valida fila a fila (ver `leerPuntosDebiles`).
 */
export function leerDocumentos(
  documentos: DocumentosLeidos,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
  dispositivoPropio?: string,
): LecturaDocumentos {
  const conservado: Conservado = { crudas: new Map(), extras: new Map(), intocables: new Set() }
  const estado: EstadoSincronizable = {
    ajustes: leerUsuario(documentos.usuario, avisar, ahora, conservado),
    ...leerProgreso(documentos.progreso, avisar, ahora, conservado),
    estadisticasDia: leerEstadisticas(documentos.estadisticas, avisar, ahora, conservado),
    puntosDebiles: leerPuntosDebiles(documentos.puntosDebiles, avisar, ahora, conservado, dispositivoPropio),
  }
  return { estado, ...conservado }
}

/** Como `leerDocumentos`, pero devuelve solo el estado. */
export function deDocumentos(
  documentos: DocumentosLeidos,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
): EstadoSincronizable {
  return leerDocumentos(documentos, avisar, ahora).estado
}
