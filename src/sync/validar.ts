import { DISPERSION_MAXIMA_MS, RETARDO_MAXIMO_MS } from '../audio/calibracion/calibracion.ts'
import { enRango, enteroEnRango, PORCENTAJE } from '../comun/numeros.ts'
import { instrumentoDeId, FORMATO_ELEMENTO_PUNTO_DEBIL, tipoDeId } from '../contenido/ids.ts'
import { esValido } from '../data/ajustes.ts'
import type {
  Ajuste,
  Calibracion,
  DetalleIntento,
  EstadisticaDia,
  Instrumento,
  Intento,
  Modo,
  PuntoDebil,
  ProgresoElemento,
  ProgresoLeccion,
  ResultadoDeNota,
  TipoFallo,
} from '../data/esquema.ts'
import { MINUTOS_POR_DIA } from '../data/estadisticas.ts'
import { NOTAS_MAXIMAS_DETALLE } from '../data/intentos.ts'
import { RITMOS_NOTA, TONOS_NOTA } from '../evaluacion/nota.ts'
import { estrellasDe, PUNTUACION_MAXIMA } from '../evaluacion/puntuacion.ts'
import { ESTRELLAS_MAXIMAS } from '../evaluacion/reglas.ts'
import type { PuntosDebilesPorDispositivo } from './fusion.ts'

/**
 * Validación de datos que llegan de Firestore o de un JSON importado (V3.4). La entrada no es de fiar:
 * cada función devuelve una fila nueva solo con los campos conocidos, o `null` si algo no es válido.
 * Nunca se registra el contenido de lo descartado. `null` en un campo opcional cuenta como ausente
 * (Firestore no guarda `undefined`). Las fechas se admiten solo en el formato de `toISOString()` y no pueden
 * ser posteriores a `ahora` más `MARGEN_FUTURO_MS` (`ahora` se inyecta para poder probarlo).
 */

/** Tope de filas de las tablas que se sincronizan: más que esto en una lista se rechaza entera. */
export const FILAS_MAXIMAS = 10_000
/** Tope de `intentos` y `detalleIntentos`, que solo llegan por importación y crecen con el uso. */
export const FILAS_MAXIMAS_IMPORTADAS = 200_000
/** Tope de cualquier cadena libre (ids, claves, textos). */
export const LONGITUD_MAXIMA_CADENA = 256
/** Una fecha puede adelantarse al reloj local un día (cambios de zona y relojes desajustados). */
export const MARGEN_FUTURO_MS = 24 * 60 * 60 * 1000
/** Ninguna fecha de la app es anterior a esta; evita que una fecha antiquísima gane para siempre en la fusión (V3-D8). */
export const FECHA_MINIMA = '2025-01-01T00:00:00.000Z'
/** Tope de dispositivos en el mapa de puntos débiles; por encima se descarta el mapa entero. */
export const DISPOSITIVOS_MAXIMOS = 50
/** Mayor entero que se acepta en contadores y duraciones. */
const ENTERO_MAXIMO = Number.MAX_SAFE_INTEGER
const VECES_MAXIMAS = 5
const LARGO_DIA = 'AAAA-MM-DD'.length
const MS_MINIMO = Date.parse(FECHA_MINIMA)

const INSTRUMENTOS: readonly unknown[] = ['gtr', 'baj', 'pno', 'voz'] satisfies Instrumento[]
const MODOS: readonly unknown[] = ['practica', 'actuacion'] satisfies Modo[]
const TIPOS_FALLO: readonly unknown[] = ['nota', 'octava', 'ritmo', 'afinacion', 'tecnica'] satisfies TipoFallo[]
const COMO: readonly unknown[] = ['leccion', 'prueba']
const TONOS: readonly unknown[] = TONOS_NOTA
const RITMOS: readonly unknown[] = [...RITMOS_NOTA, 'noExigido']
export const CLAVES_PROHIBIDAS: readonly string[] = ['__proto__', 'constructor', 'prototype']

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const FECHA_DIA = /^\d{4}-\d{2}-\d{2}$/
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const EQUIPO_AUDIO = /^(?:[0-9a-f]{16}|predeterminado)$/

type Fila = Record<string, unknown>

/** Objeto plano sin claves peligrosas; las claves se leen siempre con `Object.hasOwn`. */
export function comoFila(valor: unknown): Fila | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null
  const claves = Object.keys(valor)
  if (claves.some((clave) => CLAVES_PROHIBIDAS.includes(clave))) return null
  return valor as Fila
}

/** Propiedad propia de la fila; `null` (que Firestore usa por `undefined`) cuenta como ausente. */
function campo(fila: Fila, clave: string): unknown {
  if (!Object.hasOwn(fila, clave)) return undefined
  return fila[clave] ?? undefined
}

function cadena(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= LONGITUD_MAXIMA_CADENA
}

function booleano(valor: unknown): valor is boolean {
  return typeof valor === 'boolean'
}

function dentro<T>(lista: readonly unknown[], valor: unknown): valor is T {
  return lista.includes(valor)
}

function enVentana(ms: number, ahora: Date): boolean {
  return ms >= MS_MINIMO && ms <= ahora.getTime() + MARGEN_FUTURO_MS
}

/** Fecha y hora en formato canónico de `toISOString()` (`2026-12-03T10:00:00.000Z`), real, no futura y no anterior a `FECHA_MINIMA`. */
export function fechaHora(valor: unknown, ahora: Date): valor is string {
  if (typeof valor !== 'string' || !FECHA_HORA.test(valor)) return false
  const ms = Date.parse(valor)
  return Number.isFinite(ms) && new Date(ms).toISOString() === valor && enVentana(ms, ahora)
}

/** Día `AAAA-MM-DD` que existe en el calendario, no es futuro y no es anterior a `FECHA_MINIMA`. */
function fechaDia(valor: unknown, ahora: Date): valor is string {
  if (typeof valor !== 'string' || valor.length !== LARGO_DIA || !FECHA_DIA.test(valor)) return false
  const ms = Date.parse(`${valor}T00:00:00.000Z`)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, LARGO_DIA) === valor && enVentana(ms, ahora)
}

function opcional(valor: unknown, esCorrecto: (v: unknown) => boolean): boolean {
  return valor === undefined || esCorrecto(valor)
}

/** Id del catálogo de uno de esos tipos y del instrumento dado. */
function idDe(valor: unknown, instrumento: Instrumento, ...tipos: string[]): valor is string {
  if (typeof valor !== 'string') return false
  const tipo = tipoDeId(valor)
  return tipo !== null && tipos.includes(tipo) && instrumentoDeId(valor) === instrumento
}

export function uuid(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length <= LONGITUD_MAXIMA_CADENA && UUID.test(valor)
}

export function validarProgresoElemento(x: unknown, ahora: Date = new Date()): ProgresoElemento | null {
  const f = comoFila(x)
  if (!f) return null
  const elemento = campo(f, 'elemento')
  const instrumento = campo(f, 'instrumento')
  const mejorPuntuacion = campo(f, 'mejorPuntuacion')
  const mejoresEstrellas = campo(f, 'mejoresEstrellas')
  const superado = campo(f, 'superado')
  const superadoEn = campo(f, 'superadoEn')
  const cambiadoEn = campo(f, 'cambiadoEn')
  if (!dentro<Instrumento>(INSTRUMENTOS, instrumento)) return null
  if (!idDe(elemento, instrumento, 'ejercicio', 'obra')) return null
  if (!enteroEnRango(mejorPuntuacion, 0, PUNTUACION_MAXIMA)) return null
  if (!enteroEnRango(mejoresEstrellas, 0, ESTRELLAS_MAXIMAS)) return null
  if (mejoresEstrellas !== estrellasDe(mejorPuntuacion as number)) return null
  if (!booleano(superado) || !fechaHora(cambiadoEn, ahora)) return null
  if (!opcional(superadoEn, (v) => fechaHora(v, ahora))) return null
  if (superado !== (superadoEn !== undefined)) return null
  return {
    elemento,
    instrumento,
    mejorPuntuacion: mejorPuntuacion as number,
    mejoresEstrellas: mejoresEstrellas as number,
    superado,
    ...(superadoEn !== undefined && { superadoEn: superadoEn as string }),
    cambiadoEn,
  }
}

export function validarProgresoLeccion(x: unknown, ahora: Date = new Date()): ProgresoLeccion | null {
  const f = comoFila(x)
  if (!f) return null
  const leccion = campo(f, 'leccion')
  const instrumento = campo(f, 'instrumento')
  const superada = campo(f, 'superada')
  const superadaEn = campo(f, 'superadaEn')
  const como = campo(f, 'como')
  if (!dentro<Instrumento>(INSTRUMENTOS, instrumento)) return null
  if (!idDe(leccion, instrumento, 'leccion')) return null
  if (!booleano(superada) || !opcional(superadaEn, (v) => fechaHora(v, ahora))) return null
  if (!opcional(como, (v) => COMO.includes(v))) return null
  if (!superada && (superadaEn !== undefined || como !== undefined)) return null
  return {
    leccion,
    instrumento,
    superada,
    ...(superadaEn !== undefined && { superadaEn: superadaEn as string }),
    ...(como !== undefined && { como: como as 'leccion' | 'prueba' }),
  }
}

export function validarEstadisticaDia(x: unknown, ahora: Date = new Date()): EstadisticaDia | null {
  const f = comoFila(x)
  if (!f) return null
  const fecha = campo(f, 'fecha')
  const dispositivo = campo(f, 'dispositivo')
  const minutos = campo(f, 'minutos')
  if (!fechaDia(fecha, ahora) || !uuid(dispositivo) || !enRango(minutos, 0, MINUTOS_POR_DIA)) return null
  return { fecha, dispositivo, minutos: minutos as number }
}

export function validarPuntoDebil(x: unknown, ahora: Date = new Date()): PuntoDebil | null {
  const f = comoFila(x)
  if (!f) return null
  const id = campo(f, 'id')
  const instrumento = campo(f, 'instrumento')
  const tipo = campo(f, 'tipo')
  const elemento = campo(f, 'elemento')
  const veces = campo(f, 'veces')
  const ultimaVez = campo(f, 'ultimaVez')
  if (!dentro<Instrumento>(INSTRUMENTOS, instrumento) || !dentro<TipoFallo>(TIPOS_FALLO, tipo)) return null
  if (typeof elemento !== 'string' || elemento.length > LONGITUD_MAXIMA_CADENA) return null
  if (!FORMATO_ELEMENTO_PUNTO_DEBIL.test(elemento)) return null
  if (id !== `${instrumento}.${tipo}.${elemento}`) return null
  if (!enteroEnRango(veces, 1, VECES_MAXIMAS) || !fechaHora(ultimaVez, ahora)) return null
  return { id, instrumento, tipo, elemento, veces: veces as number, ultimaVez }
}

export function validarAjuste(x: unknown, ahora: Date = new Date()): Ajuste | null {
  const f = comoFila(x)
  if (!f) return null
  const clave = campo(f, 'clave')
  const valor = campo(f, 'valor')
  const cambiadoEn = campo(f, 'cambiadoEn')
  if (!cadena(clave) || !esValido(clave, valor) || !fechaHora(cambiadoEn, ahora)) return null
  return { clave, valor, cambiadoEn }
}

function validarResultadoDeNota(x: unknown): ResultadoDeNota | null {
  const f = comoFila(x)
  if (!f) return null
  const i = campo(f, 'i')
  const tono = campo(f, 'tono')
  const ritmo = campo(f, 'ritmo')
  const compas = campo(f, 'compas')
  const fraccionAfinada = campo(f, 'fraccionAfinada')
  if (!enteroEnRango(i, 0, ENTERO_MAXIMO) || !enteroEnRango(compas, 0, ENTERO_MAXIMO)) return null
  if (!dentro<string>(TONOS, tono) || !dentro<string>(RITMOS, ritmo)) return null
  if (!opcional(fraccionAfinada, (v) => enRango(v, 0, 1))) return null
  return {
    i: i as number,
    tono,
    ritmo,
    compas: compas as number,
    ...(fraccionAfinada !== undefined && { fraccionAfinada: fraccionAfinada as number }),
  }
}

export function validarDetalleIntento(x: unknown, ahora: Date = new Date()): DetalleIntento | null {
  const f = comoFila(x)
  if (!f) return null
  const intento = campo(f, 'intento')
  const inicio = campo(f, 'inicio')
  const notas = campo(f, 'notas')
  if (!uuid(intento) || !fechaHora(inicio, ahora)) return null
  if (!Array.isArray(notas) || notas.length > NOTAS_MAXIMAS_DETALLE) return null
  const validas: ResultadoDeNota[] = []
  for (const nota of notas as unknown[]) {
    const valida = validarResultadoDeNota(nota)
    if (!valida) return null
    validas.push(valida)
  }
  return { intento, inicio, notas: validas }
}

/** La práctica no puntúa (R-PRAC-2); la actuación guarda puntuación y las estrellas que le corresponden (R-EST-1). */
function coherenteConModo(modo: Modo, puntuacion: unknown, estrellas: unknown, desglose: unknown): boolean {
  if (modo === 'practica') return puntuacion === undefined && estrellas === undefined && desglose === undefined
  return typeof puntuacion === 'number' && estrellas === estrellasDe(puntuacion)
}

export function validarIntento(x: unknown, ahora: Date = new Date()): Intento | null {
  const f = comoFila(x)
  if (!f) return null
  const id = campo(f, 'id')
  const elemento = campo(f, 'elemento')
  const instrumento = campo(f, 'instrumento')
  const modo = campo(f, 'modo')
  const inicio = campo(f, 'inicio')
  const duracionMs = campo(f, 'duracionMs')
  const tempoPorcentaje = campo(f, 'tempoPorcentaje')
  const puntuacion = campo(f, 'puntuacion')
  const estrellas = campo(f, 'estrellas')
  const desglose = campo(f, 'desglose')
  const calibracionMs = campo(f, 'calibracionMs')
  const dispositivo = campo(f, 'dispositivo')
  if (!uuid(id) || !uuid(dispositivo) || !fechaHora(inicio, ahora)) return null
  if (!dentro<Instrumento>(INSTRUMENTOS, instrumento) || !dentro<Modo>(MODOS, modo)) return null
  if (!idDe(elemento, instrumento, 'ejercicio', 'obra')) return null
  if (!enRango(duracionMs, 0, ENTERO_MAXIMO) || !enRango(tempoPorcentaje, 1, PORCENTAJE)) return null
  if (!opcional(puntuacion, (v) => enteroEnRango(v, 0, PUNTUACION_MAXIMA))) return null
  if (!opcional(estrellas, (v) => enteroEnRango(v, 0, ESTRELLAS_MAXIMAS))) return null
  if (!opcional(calibracionMs, (v) => enRango(v, 0, RETARDO_MAXIMO_MS))) return null
  if (!coherenteConModo(modo, puntuacion, estrellas, desglose)) return null
  const desgloseValido = desglose === undefined ? undefined : validarDesglose(desglose)
  if (desglose !== undefined && !desgloseValido) return null
  return {
    id,
    elemento,
    instrumento,
    modo,
    inicio,
    duracionMs: duracionMs as number,
    tempoPorcentaje: tempoPorcentaje as number,
    ...(puntuacion !== undefined && { puntuacion: puntuacion as number }),
    ...(estrellas !== undefined && { estrellas: estrellas as number }),
    ...(desgloseValido && { desglose: desgloseValido }),
    ...(calibracionMs !== undefined && { calibracionMs: calibracionMs as number }),
    dispositivo,
  }
}

function validarDesglose(x: unknown): Intento['desglose'] | null {
  const f = comoFila(x)
  if (!f) return null
  const notas = campo(f, 'notas')
  const ritmo = campo(f, 'ritmo')
  const afinacion = campo(f, 'afinacion')
  if (!enRango(notas, 0, PUNTUACION_MAXIMA) || !enRango(ritmo, 0, PUNTUACION_MAXIMA)) return null
  if (!opcional(afinacion, (v) => enRango(v, 0, PUNTUACION_MAXIMA))) return null
  return {
    notas: notas as number,
    ritmo: ritmo as number,
    ...(afinacion !== undefined && { afinacion: afinacion as number }),
  }
}

export function validarCalibracion(x: unknown, ahora: Date = new Date()): Calibracion | null {
  const f = comoFila(x)
  if (!f) return null
  const dispositivo = campo(f, 'dispositivo')
  const equipoAudio = campo(f, 'equipoAudio')
  const retardoMs = campo(f, 'retardoMs')
  const dispersionMs = campo(f, 'dispersionMs')
  const fecha = campo(f, 'fecha')
  if (!uuid(dispositivo) || !fechaHora(fecha, ahora)) return null
  if (typeof equipoAudio !== 'string' || !EQUIPO_AUDIO.test(equipoAudio)) return null
  if (!enRango(retardoMs, 0, RETARDO_MAXIMO_MS) || !enRango(dispersionMs, 0, DISPERSION_MAXIMA_MS)) return null
  return { dispositivo, equipoAudio, retardoMs: retardoMs as number, dispersionMs: dispersionMs as number, fecha }
}

export interface ResultadoLista<T> {
  validos: T[]
  /** Cuántas filas se descartaron; nunca su contenido. */
  descartados: number
}

/** Avisa de lo descartado en una lista: solo el nombre de la tabla y el número, nunca datos. */
export type AvisoDescartes = (nombre: string, descartados: number) => void

/** Aviso por defecto: solo el nombre y el número, nunca datos. */
export function avisarPorConsola(nombre: string, descartados: number): void {
  console.warn(`Sincronización: ${descartados} filas descartadas en ${nombre}`)
}

/**
 * Valida una lista entera. Si no es una lista o pasa de `maximo`, se descarta toda (es una entrada anómala).
 * `nombre` es solo la etiqueta del aviso; `avisar` se llama una vez, solo si se descarta algo.
 */
export function validarLista<T>(
  nombre: string,
  x: unknown,
  validar: (fila: unknown) => T | null,
  avisar: AvisoDescartes = avisarPorConsola,
  maximo: number = FILAS_MAXIMAS,
): ResultadoLista<T> {
  if (!Array.isArray(x)) {
    avisar(nombre, 1)
    return { validos: [], descartados: 1 }
  }
  if (x.length > maximo) {
    avisar(`${nombre} (lista de más de ${maximo} filas, descartada entera)`, x.length)
    return { validos: [], descartados: x.length }
  }
  const validos: T[] = []
  for (const fila of x as unknown[]) {
    const valida = validar(fila)
    if (valida !== null) validos.push(valida)
  }
  const descartados = x.length - validos.length
  if (descartados > 0) avisar(nombre, descartados)
  return { validos, descartados }
}

export function validarProgresoElementos(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('progresoElementos', x, (fila) => validarProgresoElemento(fila, ahora), avisar)
}

export function validarProgresoLecciones(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('progresoLecciones', x, (fila) => validarProgresoLeccion(fila, ahora), avisar)
}

export function validarEstadisticasDia(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('estadisticasDia', x, (fila) => validarEstadisticaDia(fila, ahora), avisar)
}

/** ¿Gana `a` a `b` para un mismo id? Mayor `ultimaVez` (ISO, ordenable como texto), luego mayor `veces`. */
function puntoDebilGana(a: PuntoDebil, b: PuntoDebil): boolean {
  if (a.ultimaVez !== b.ultimaVez) return a.ultimaVez > b.ultimaVez
  return a.veces > b.veces
}

/** Una sola fila por `id`; las repetidas cuentan como descartadas. A igualdad total, se queda la primera. */
export function validarPuntosDebiles(
  x: unknown,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
): ResultadoLista<PuntoDebil> {
  const lista = validarLista('puntosDebiles', x, (fila) => validarPuntoDebil(fila, ahora), avisar)
  const porId = new Map<string, PuntoDebil>()
  for (const punto of lista.validos) {
    const previo = porId.get(punto.id)
    if (!previo || puntoDebilGana(punto, previo)) porId.set(punto.id, punto)
  }
  const repetidos = lista.validos.length - porId.size
  if (repetidos > 0) avisar('puntosDebiles (ids repetidos)', repetidos)
  return { validos: [...porId.values()], descartados: lista.descartados + repetidos }
}

/**
 * Mapa `dispositivo → puntos débiles`: claves UUID, tope de dispositivos y cada lista validada. Sin prototipo.
 * Una lista que no es lista, pasa del tope o pierde cualquier fila al validarse no se pone (cuenta como «no traída»,
 * V3-D9): ponerla recortada o vacía borraría en la fusión los puntos locales de ese dispositivo.
 * Una lista que llega vacía de verdad sí se pone.
 */
export function validarPuntosDebilesPorDispositivo(
  x: unknown,
  avisar: AvisoDescartes = avisarPorConsola,
  ahora: Date = new Date(),
): PuntosDebilesPorDispositivo {
  const resultado: PuntosDebilesPorDispositivo = Object.create(null)
  const mapa = comoFila(x)
  if (!mapa) {
    avisar('puntosDebilesPorDispositivo', 1)
    return resultado
  }
  const claves = Object.keys(mapa)
  if (claves.length > DISPOSITIVOS_MAXIMOS) {
    avisar(`puntosDebilesPorDispositivo (más de ${DISPOSITIVOS_MAXIMOS} dispositivos, descartado entero)`, claves.length)
    return resultado
  }
  let descartados = 0
  for (const clave of claves) {
    if (!uuid(clave)) {
      descartados += 1
      continue
    }
    const lista = validarPuntosDebiles(mapa[clave], avisar, ahora)
    if (lista.descartados > 0) {
      descartados += 1
      continue
    }
    resultado[clave] = lista.validos
  }
  if (descartados > 0) avisar('puntosDebilesPorDispositivo', descartados)
  return resultado
}

export function validarAjustes(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('ajustes', x, (fila) => validarAjuste(fila, ahora), avisar)
}

export function validarIntentos(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('intentos', x, (fila) => validarIntento(fila, ahora), avisar, FILAS_MAXIMAS_IMPORTADAS)
}

export function validarDetallesIntento(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('detalleIntentos', x, (fila) => validarDetalleIntento(fila, ahora), avisar, FILAS_MAXIMAS_IMPORTADAS)
}

export function validarCalibraciones(x: unknown, avisar?: AvisoDescartes, ahora: Date = new Date()) {
  return validarLista('calibraciones', x, (fila) => validarCalibracion(fila, ahora), avisar)
}
