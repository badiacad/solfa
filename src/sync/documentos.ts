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
  validarPuntosDebiles,
  FILAS_MAXIMAS,
  validarProgresoElementos,
  validarProgresoLecciones,
  validarPuntosDebilesPorDispositivo,
  avisarPorConsola,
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

const codificador = new TextEncoder()

function comprobarTamano<T>(tipo: string, documento: T): T {
  if (codificador.encode(JSON.stringify(documento)).length > TOPE_BYTES_DOCUMENTO) {
    throw new ErrorDocumentos('DOCUMENTO_DEMASIADO_GRANDE', `El documento de ${tipo} pasa del tope de tamaño`)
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
 * Lanza `ErrorDocumentos` si alguno pasaría del tope de tamaño o si los puntos débiles propios pasan de `FILAS_MAXIMAS`.
 */
export function aDocumentos(
  estado: EstadoSincronizable,
  dispositivoPropio: string,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
): DocumentosRemotos {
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
    progreso[instrumento] = comprobarTamano('progreso', {
      elementos: (elementos.get(instrumento) ?? []).map(elementoRemoto),
      lecciones: (lecciones.get(instrumento) ?? []).map(leccionRemota),
    })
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
    estadisticas[mes] = comprobarTamano('estadisticas', { dias: remotos })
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
    puntosDebiles[dispositivoPropio] = comprobarTamano('puntosDebiles', {
      puntos: validarPuntosDebiles(propios, avisar, ahora).validos.map(puntoRemoto),
    })
  }

  return {
    usuario: comprobarTamano('usuario', {
      versionEsquema: VERSION_DOCUMENTOS,
      ajustes: ajustes.map(ajusteRemoto),
    }),
    progreso,
    estadisticas,
    puntosDebiles,
  }
}

// ---- Documentos → local ----

type Fila = Record<string, unknown>

function esObjeto(valor: unknown): valor is Fila {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function campo(fila: Fila, clave: string): unknown {
  return Object.hasOwn(fila, clave) ? fila[clave] : undefined
}

function mapaDe(valor: unknown): Fila {
  return esObjeto(valor) ? valor : {}
}

/** Pone el instrumento de la ruta en cada fila; una que ya traiga otro instrumento se sustituye por `null` (el validador la descarta). */
function conInstrumento(filas: unknown, instrumento: string): unknown {
  if (!Array.isArray(filas)) return filas
  return filas.map((fila: unknown) => {
    if (!esObjeto(fila)) return fila
    const propio = campo(fila, 'instrumento')
    if (propio !== undefined && propio !== null && propio !== instrumento) return null
    return { ...fila, instrumento }
  })
}

/**
 * Entradas de un mapa de documentos. Si pasa de `DOCUMENTOS_MAXIMOS` se descarta entero y se avisa
 * (como con los dispositivos): es una entrada anómala.
 */
function entradasAcotadas(mapa: unknown, nombre: string, aviso: AvisoDescartes): [string, unknown][] {
  const entradas = Object.entries(mapaDe(mapa))
  if (entradas.length > DOCUMENTOS_MAXIMOS) {
    aviso(`${nombre} (más de ${DOCUMENTOS_MAXIMOS} documentos, descartado entero)`, entradas.length)
    return []
  }
  return entradas
}

function leerUsuario(usuario: unknown, aviso: AvisoDescartes, ahora: Date): Ajuste[] {
  if (usuario === undefined) return []
  if (esObjeto(usuario) && campo(usuario, 'versionEsquema') === VERSION_DOCUMENTOS) {
    const ajustes = campo(usuario, 'ajustes')
    if (Array.isArray(ajustes)) return validarAjustes(ajustes, aviso, ahora).validos
  }
  aviso('documento usuario', 1)
  return []
}

type Progreso = Pick<EstadoSincronizable, 'progresoElementos' | 'progresoLecciones'>

function leerProgreso(mapa: unknown, aviso: AvisoDescartes, ahora: Date): Progreso {
  const resultado: Progreso = { progresoElementos: [], progresoLecciones: [] }
  for (const [instrumento, doc] of entradasAcotadas(mapa, 'documento progreso', aviso)) {
    const elementos = esObjeto(doc) ? campo(doc, 'elementos') : undefined
    const lecciones = esObjeto(doc) ? campo(doc, 'lecciones') : undefined
    if (!esInstrumento(instrumento) || !Array.isArray(elementos) || !Array.isArray(lecciones)) {
      aviso('documento progreso', 1)
      continue
    }
    resultado.progresoElementos.push(...validarProgresoElementos(conInstrumento(elementos, instrumento), aviso, ahora).validos)
    resultado.progresoLecciones.push(...validarProgresoLecciones(conInstrumento(lecciones, instrumento), aviso, ahora).validos)
  }
  return resultado
}

/** Entradas de `estadisticas`: con más de `DOCUMENTOS_MAXIMOS` se quedan los meses válidos más recientes y se avisa del resto. */
function entradasRecientes(mapa: unknown, aviso: AvisoDescartes): [string, unknown][] {
  const entradas = Object.entries(mapaDe(mapa))
  if (entradas.length <= DOCUMENTOS_MAXIMOS) return entradas
  const validas = entradas.filter(([mes]) => MES_VALIDO.test(mes)).sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
  const elegidas = validas.slice(0, DOCUMENTOS_MAXIMOS)
  aviso(`documento estadisticas (más de ${DOCUMENTOS_MAXIMOS} documentos, solo los más recientes)`, entradas.length - elegidas.length)
  return elegidas
}

function leerEstadisticas(mapa: unknown, aviso: AvisoDescartes, ahora: Date): EstadisticaDia[] {
  const resultado: EstadisticaDia[] = []
  for (const [mes, doc] of entradasRecientes(mapa, aviso)) {
    const dias = esObjeto(doc) ? campo(doc, 'dias') : undefined
    if (!MES_VALIDO.test(mes) || !Array.isArray(dias)) {
      aviso('documento estadisticas', 1)
      continue
    }
    const validos = validarEstadisticasDia(dias, aviso, ahora).validos
    const delMes = validos.filter((dia) => dia.fecha.startsWith(`${mes}-`))
    if (delMes.length < validos.length) aviso('estadisticasDia (fuera de su mes)', validos.length - delMes.length)
    resultado.push(...delMes)
  }
  return resultado
}

function leerPuntosDebiles(mapa: unknown, aviso: AvisoDescartes, ahora: Date): PuntosDebilesPorDispositivo {
  const puntosPorRuta: Fila = Object.create(null)
  for (const [dispositivo, doc] of entradasAcotadas(mapa, 'documento puntosDebiles', aviso)) {
    const puntos = esObjeto(doc) ? campo(doc, 'puntos') : undefined
    if (!uuid(dispositivo) || !Array.isArray(puntos)) {
      aviso('documento puntosDebiles', 1)
      continue
    }
    puntosPorRuta[dispositivo] = puntos
  }
  const resultado = validarPuntosDebilesPorDispositivo(puntosPorRuta, aviso, ahora)
  const noTraidos = Object.keys(puntosPorRuta).length - Object.keys(resultado).length
  if (noTraidos > 0) aviso('documento puntosDebiles', noTraidos)
  return resultado
}

/**
 * Valida los documentos leídos y los junta en un estado listo para fusionar. Un documento con forma inválida
 * cuenta como «no traído» (nunca como vacío, para no borrar datos en la fusión, V3-D9) y se avisa solo de su
 * tipo; las filas que no corresponden a su ruta se descartan.
 */
export function deDocumentos(
  documentos: DocumentosLeidos,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
): EstadoSincronizable {
  return {
    ajustes: leerUsuario(documentos.usuario, avisar, ahora),
    ...leerProgreso(documentos.progreso, avisar, ahora),
    estadisticasDia: leerEstadisticas(documentos.estadisticas, avisar, ahora),
    puntosDebiles: leerPuntosDebiles(documentos.puntosDebiles, avisar, ahora),
  }
}
