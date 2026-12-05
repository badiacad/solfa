import { RETARDO_MAXIMO_MS } from '../audio/calibracion/calibracion.ts'
import { enRango, enteroEnRango, PORCENTAJE } from '../comun/numeros.ts'
import { leccionSuperada, objetivoValido } from '../evaluacion/progreso.ts'
import { estrellasDe, PUNTUACION_MAXIMA, type Puntuacion } from '../evaluacion/puntuacion.ts'
import { ESTRELLAS_MAXIMAS, OBJETIVO_ESTRELLAS_POR_DEFECTO } from '../evaluacion/reglas.ts'
import type { BaseSolfa } from './base.ts'
import { idDispositivo } from './dispositivo.ts'
import { fechaLocal, minutosDe, sumarMinutos } from './estadisticas.ts'
import { marcarPendiente } from './pendiente.ts'
import { actualizarPuntosDebiles } from './puntosDebiles.ts'
import type { Instrumento, Intento, Leccion, Modo, ProgresoElemento, ResultadoDeNota } from './esquema.ts'

/**
 * Guardado de cada intento (M4, domain-model §4.3) y, en actuación, del progreso que trae: mejor puntuación y
 * estrellas del ejercicio, y la lección superada cuando todos sus ejercicios llegan al objetivo (R-PROG-1, R-PROG-2).
 * La práctica no puntúa (R-PRAC-2): solo se guardan el intento y sus fallos, para las estadísticas (R-PRAC-3).
 */

export interface NuevoIntento {
  elemento: string
  instrumento: Instrumento
  modo: Modo
  inicio: Date
  duracionMs: number
  tempoPorcentaje: number
  /** Solo en actuación. */
  puntuacion?: Puntuacion
  /** Retardo calibrado que se aplicó; `null` sin calibración válida (R-CAL-4). */
  calibracionMs: number | null
  /** Actuación: resultado de cada nota. Práctica: cada fallo (una nota puede fallarse varias veces). */
  notas: readonly ResultadoDeNota[]
}

export interface IntentoGuardado {
  id: string
  /** Objetivo en estrellas del ejercicio: el de su lección (R-PROG-2). */
  objetivo: number
  /** Mejores estrellas del ejercicio antes de este intento. */
  estrellasAntes: number
  /** Mejores estrellas del elemento ya guardadas, contando este intento (la práctica no puntúa: las de antes). */
  mejoresEstrellas: number
  /** Este intento llega al objetivo (solo actuación). */
  objetivoConseguido: boolean
  /** Lecciones que este intento acaba de superar. */
  leccionesSuperadas: string[]
}

/** Tope de notas del detalle de un intento: de sobra para una obra, y un fallo de quien llama no llena la base. */
export const NOTAS_MAXIMAS_DETALLE = 5000
/** Longitud máxima de los textos del detalle (resultado de tono y de ritmo). */
const LONGITUD_MAXIMA_TEXTO = 32
const MODOS: readonly unknown[] = ['practica', 'actuacion'] satisfies Modo[]
const INSTRUMENTOS: readonly unknown[] = ['gtr', 'baj', 'pno', 'voz'] satisfies Instrumento[]

function puntuacionValida(p: Puntuacion): boolean {
  return (
    enteroEnRango(p.total, 0, PUNTUACION_MAXIMA) &&
    enRango(p.notas, 0, PUNTUACION_MAXIMA) &&
    enRango(p.ritmo, 0, PUNTUACION_MAXIMA) &&
    enteroEnRango(p.estrellas, 0, ESTRELLAS_MAXIMAS) &&
    p.estrellas === estrellasDe(p.total)
  )
}

function textoCorto(valor: unknown): boolean {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= LONGITUD_MAXIMA_TEXTO
}

function notaValida(nota: ResultadoDeNota): boolean {
  return (
    enteroEnRango(nota.i, 0, Number.MAX_SAFE_INTEGER) &&
    enteroEnRango(nota.compas, 0, Number.MAX_SAFE_INTEGER) &&
    textoCorto(nota.tono) &&
    textoCorto(nota.ritmo) &&
    (nota.fraccionAfinada === undefined || enRango(nota.fraccionAfinada, 0, 1))
  )
}

/** Solo los campos conocidos de cada nota: nada inesperado llega a la base. */
function copiaDeNota({ i, tono, ritmo, compas, fraccionAfinada }: ResultadoDeNota): ResultadoDeNota {
  return fraccionAfinada === undefined ? { i, tono, ritmo, compas } : { i, tono, ritmo, compas, fraccionAfinada }
}

/** Un intento mal formado es un error de quien llama: no se guarda nada. */
function validar(nuevo: NuevoIntento): void {
  const { elemento, instrumento, modo, inicio, duracionMs, tempoPorcentaje, puntuacion, calibracionMs, notas } = nuevo
  if (typeof elemento !== 'string' || elemento.length === 0) throw new RangeError('Intento sin elemento')
  if (!INSTRUMENTOS.includes(instrumento)) throw new RangeError(`Instrumento no válido: ${String(instrumento)}`)
  if (!MODOS.includes(modo)) throw new RangeError(`Modo no válido: ${String(modo)}`)
  if (!(inicio instanceof Date) || Number.isNaN(inicio.getTime())) throw new RangeError('Inicio del intento no válido')
  if (!enRango(duracionMs, 0, Number.MAX_SAFE_INTEGER)) throw new RangeError(`Duración no válida: ${duracionMs}`)
  if (!enRango(tempoPorcentaje, 1, PORCENTAJE)) throw new RangeError(`Tempo no válido: ${tempoPorcentaje} %`)
  if (calibracionMs !== null && !enRango(calibracionMs, 0, RETARDO_MAXIMO_MS)) throw new RangeError('Retardo no válido')
  if (modo === 'actuacion' && (!puntuacion || !puntuacionValida(puntuacion))) throw new RangeError('Actuación sin puntuación válida')
  if (modo === 'practica' && puntuacion) throw new RangeError('La práctica no puntúa (R-PRAC-2)')
  if (!Array.isArray(notas) || notas.length > NOTAS_MAXIMAS_DETALLE || !notas.every(notaValida)) {
    throw new RangeError('Detalle de notas no válido')
  }
}

/** Objetivo del ejercicio: el más bajo de sus lecciones (con objetivo válido); sin ninguna, el de por defecto. */
function objetivoDe(lecciones: readonly Leccion[]): number {
  const objetivos = lecciones.map((leccion) => leccion.objetivoEstrellas).filter(objetivoValido)
  return objetivos.length > 0 ? Math.min(...objetivos) : OBJETIVO_ESTRELLAS_POR_DEFECTO
}

/** Estrellas guardadas: un valor fuera de rango (base corrupta) cuenta como 0. */
function estrellasGuardadas(progreso: ProgresoElemento | undefined): number {
  const estrellas = progreso?.mejoresEstrellas ?? 0
  return enteroEnRango(estrellas, 0, ESTRELLAS_MAXIMAS) ? estrellas : 0
}

function puntuacionGuardada(progreso: ProgresoElemento | undefined): number {
  const puntuacion = progreso?.mejorPuntuacion ?? 0
  return enteroEnRango(puntuacion, 0, PUNTUACION_MAXIMA) ? puntuacion : 0
}

function progresoNuevo(
  previo: ProgresoElemento | undefined,
  nuevo: NuevoIntento,
  puntuacion: Puntuacion,
  objetivo: number,
  ahora: string,
): ProgresoElemento {
  const superado = previo?.superado === true || puntuacion.estrellas >= objetivo
  return {
    elemento: nuevo.elemento,
    instrumento: nuevo.instrumento,
    mejorPuntuacion: Math.max(puntuacionGuardada(previo), puntuacion.total),
    mejoresEstrellas: Math.max(estrellasGuardadas(previo), puntuacion.estrellas),
    superado,
    superadoEn: previo?.superadoEn ?? (superado ? ahora : undefined),
    cambiadoEn: ahora,
  }
}

/** Lecciones que contienen el elemento; una lección corrupta (sin lista de elementos válida) se ignora. */
function leccionesDe(base: BaseSolfa, nuevo: NuevoIntento): Promise<Leccion[]> {
  return base.lecciones
    .filter(
      (l) => l.instrumento === nuevo.instrumento && Array.isArray(l.elementos) && l.elementos.every((id) => typeof id === 'string'),
    )
    .filter((l) => l.elementos.includes(nuevo.elemento))
    .toArray()
}

/** Guarda como superadas las lecciones dadas (`como` dice si fue por la lección o por la prueba); devuelve sus ids. */
async function marcarSuperadas(base: BaseSolfa, lecciones: readonly Leccion[], como: 'leccion' | 'prueba', ahora: string): Promise<string[]> {
  await base.progresoLecciones.bulkPut(
    lecciones.map((leccion) => ({ leccion: leccion.id, instrumento: leccion.instrumento, superada: true, superadaEn: ahora, como })),
  )
  return lecciones.map((leccion) => leccion.id)
}

/** Lecciones que pasan a superadas (y se guardan). Se llama con el progreso del elemento ya guardado. */
async function superarLecciones(base: BaseSolfa, lecciones: readonly Leccion[], ahora: string): Promise<string[]> {
  const candidatas = lecciones.filter((leccion) => objetivoValido(leccion.objetivoEstrellas))
  const elementos = [...new Set(candidatas.flatMap((leccion) => leccion.elementos))]
  const [yaGuardadas, progresos] = await Promise.all([
    base.progresoLecciones.bulkGet(candidatas.map((leccion) => leccion.id)),
    base.progresoElementos.bulkGet(elementos),
  ])
  const estrellasDeElemento = new Map(elementos.map((id, i) => [id, estrellasGuardadas(progresos[i])]))
  const nuevas = candidatas.filter(
    (leccion, i) =>
      yaGuardadas[i]?.superada !== true &&
      leccionSuperada(leccion.objetivoEstrellas, leccion.elementos.map((id) => estrellasDeElemento.get(id))),
  )
  return marcarSuperadas(base, nuevas, 'leccion', ahora)
}

/**
 * R-PROG-3: si el ejercicio está en una prueba de nivel y todos los de la prueba tienen el objetivo en estrellas,
 * se superan las lecciones del paquete que no lo estuvieran (`como: 'prueba'`). Se llama con el progreso ya guardado.
 */
async function superarPorPrueba(base: BaseSolfa, nuevo: NuevoIntento, ahora: string): Promise<string[]> {
  const pruebas = await base.pruebasNivel
    .filter(
      (p) =>
        p.instrumento === nuevo.instrumento &&
        Array.isArray(p.elementos) &&
        p.elementos.includes(nuevo.elemento) &&
        objetivoValido(p.objetivoEstrellas),
    )
    .toArray()
  const superadas: string[] = []
  for (const prueba of pruebas) {
    const progresos = await base.progresoElementos.bulkGet(prueba.elementos)
    if (!leccionSuperada(prueba.objetivoEstrellas, progresos.map(estrellasGuardadas))) continue
    const lecciones = await base.lecciones.where('paquete').equals(prueba.paquete).toArray()
    const yaGuardadas = await base.progresoLecciones.bulkGet(lecciones.map((leccion) => leccion.id))
    const nuevas = lecciones.filter((_, i) => yaGuardadas[i]?.superada !== true)
    superadas.push(...(await marcarSuperadas(base, nuevas, 'prueba', ahora)))
  }
  return superadas
}

function intentoDe(nuevo: NuevoIntento, id: string, dispositivo: string): Intento {
  const { puntuacion, calibracionMs } = nuevo
  return {
    id,
    elemento: nuevo.elemento,
    instrumento: nuevo.instrumento,
    modo: nuevo.modo,
    inicio: nuevo.inicio.toISOString(),
    duracionMs: Math.round(nuevo.duracionMs),
    tempoPorcentaje: nuevo.tempoPorcentaje,
    // Sin calibración (sin `calibracionMs`) el ritmo se guarda igual, pero no contó en el total (R-CAL-4).
    ...(puntuacion && {
      puntuacion: puntuacion.total,
      estrellas: puntuacion.estrellas,
      desglose: { notas: puntuacion.notas, ritmo: puntuacion.ritmo },
    }),
    ...(calibracionMs !== null && { calibracionMs }),
    dispositivo,
  }
}

/**
 * Guarda el intento, su detalle y, en actuación, el progreso del ejercicio y de sus lecciones, todo en una
 * transacción: o se guarda todo o nada. También suma su duración a los minutos del día local en que empezó y del
 * dispositivo (R-STAT-1; entero en ese día aunque cruce la medianoche). El id del dispositivo se crea antes, en la suya (si no existía).
 */
export async function guardarIntento(
  base: BaseSolfa,
  nuevo: NuevoIntento,
  ahora: Date = new Date(),
  crearId: () => string = () => crypto.randomUUID(),
): Promise<IntentoGuardado> {
  validar(nuevo)
  const intento = intentoDe(nuevo, crearId(), await idDispositivo(base))
  const ahoraIso = ahora.toISOString()

  const tablas = [
    base.intentos,
    base.detalleIntentos,
    base.progresoElementos,
    base.progresoLecciones,
    base.lecciones,
    base.estadisticasDia,
    base.pruebasNivel,
    base.elementos,
    base.listasNotas,
    base.puntosDebiles,
    base.sincronizacion,
  ]
  return base.transaction('rw', tablas, async () => {
    await marcarPendiente(base, ahora)
    await base.intentos.add(intento)
    await base.detalleIntentos.add({ intento: intento.id, inicio: intento.inicio, notas: nuevo.notas.map(copiaDeNota) })
    await sumarMinutos(base, fechaLocal(nuevo.inicio), intento.dispositivo, minutosDe(intento.duracionMs))
    await actualizarPuntosDebiles(base, nuevo.instrumento)

    const lecciones = await leccionesDe(base, nuevo)
    const objetivo = objetivoDe(lecciones)
    const previo = await base.progresoElementos.get(nuevo.elemento)
    const estrellasAntes = estrellasGuardadas(previo)
    const sinProgreso = { id: intento.id, objetivo, estrellasAntes, mejoresEstrellas: estrellasAntes, objetivoConseguido: false, leccionesSuperadas: [] }
    if (!nuevo.puntuacion) return sinProgreso

    await base.progresoElementos.put(progresoNuevo(previo, nuevo, nuevo.puntuacion, objetivo, ahoraIso))
    const porLeccion = await superarLecciones(base, lecciones, ahoraIso)
    const porPrueba = await superarPorPrueba(base, nuevo, ahoraIso)
    return {
      ...sinProgreso,
      mejoresEstrellas: Math.max(estrellasAntes, nuevo.puntuacion.estrellas),
      objetivoConseguido: nuevo.puntuacion.estrellas >= objetivo,
      leccionesSuperadas: [...porLeccion, ...porPrueba],
    }
  })
}
