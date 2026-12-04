/**
 * Fusión de dos copias del progreso según M6 (docs/domain-model.md §6) y los desempates V3-D5.
 * Funciones puras: el resultado no depende del orden (conmutativas), de la agrupación (asociativas)
 * ni de repetir una copia (idempotentes), con la excepción documentada de los puntos débiles.
 * Devuelven listas nuevas ordenadas por su clave, sin compartir referencias con las entradas.
 *
 * Solo se llaman con datos ya validados por `src/sync/validar.ts`. Las fechas llegan en formato
 * canónico `toISOString()` (UTC con milisegundos), por eso se comparan como texto.
 */
import type {
  Ajuste,
  EstadisticaDia,
  ProgresoElemento,
  ProgresoLeccion,
  PuntoDebil,
} from '../data/esquema.ts'

/** Puntos débiles de cada dispositivo, por id de dispositivo. */
export type PuntosDebilesPorDispositivo = Record<string, PuntoDebil[]>

type Comparacion = -1 | 0 | 1

function comparar<T extends string | number>(a: T, b: T): Comparacion {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Valor mínimo con `undefined` como "el mayor": un valor definido siempre gana. */
function minimoDefinido<T extends string>(a: T | undefined, b: T | undefined): T | undefined {
  if (a === undefined) return b
  if (b === undefined) return a
  return a < b ? a : b
}

/** Une dos listas por clave: los de la misma clave se combinan y el resto se normaliza combinándose consigo mismo. */
function fusionarPorClave<T>(
  a: readonly T[],
  b: readonly T[],
  comparaClaves: (x: T, y: T) => Comparacion,
  claveTexto: (x: T) => string,
  combinar: (x: T, y: T) => T,
): T[] {
  const porClave = new Map<string, T>()
  for (const item of [...a, ...b]) {
    const clave = claveTexto(item)
    const previo = porClave.get(clave)
    porClave.set(clave, combinar(previo ?? item, item))
  }
  return [...porClave.values()].sort(comparaClaves)
}

// ---- Progreso de elementos ----

function combinarElemento(a: ProgresoElemento, b: ProgresoElemento): ProgresoElemento {
  const superado = a.superado || b.superado
  const superadoEn = minimoDefinido(a.superado ? a.superadoEn : undefined, b.superado ? b.superadoEn : undefined)
  return {
    elemento: a.elemento,
    instrumento: a.instrumento < b.instrumento ? a.instrumento : b.instrumento,
    mejorPuntuacion: Math.max(a.mejorPuntuacion, b.mejorPuntuacion),
    mejoresEstrellas: Math.max(a.mejoresEstrellas, b.mejoresEstrellas),
    superado,
    ...(superadoEn === undefined ? {} : { superadoEn }),
    cambiadoEn: a.cambiadoEn > b.cambiadoEn ? a.cambiadoEn : b.cambiadoEn,
  }
}

export function fusionarProgresoElementos(
  a: readonly ProgresoElemento[],
  b: readonly ProgresoElemento[],
): ProgresoElemento[] {
  return fusionarPorClave(
    a,
    b,
    (x, y) => comparar(x.elemento, y.elemento),
    (x) => x.elemento,
    combinarElemento,
  )
}

// ---- Progreso de lecciones ----

const ORDEN_COMO = { leccion: 0, prueba: 1 } as const

/** Orden total de la forma de superar: `'leccion'` antes que `'prueba'`, y sin dato al final. */
function compararComo(a: ProgresoLeccion['como'], b: ProgresoLeccion['como']): Comparacion {
  if (a === b) return 0
  if (a === undefined) return 1
  if (b === undefined) return -1
  return comparar(ORDEN_COMO[a], ORDEN_COMO[b])
}

/** Entre dos lecciones superadas, la de fecha más antigua; a igualdad, la de mejor `como`. */
function superacionMasAntigua(a: ProgresoLeccion, b: ProgresoLeccion): ProgresoLeccion {
  if (a.superadaEn !== b.superadaEn) {
    if (a.superadaEn === undefined) return b
    if (b.superadaEn === undefined) return a
    return a.superadaEn < b.superadaEn ? a : b
  }
  return compararComo(a.como, b.como) <= 0 ? a : b
}

function combinarLeccion(a: ProgresoLeccion, b: ProgresoLeccion): ProgresoLeccion {
  const instrumento = a.instrumento < b.instrumento ? a.instrumento : b.instrumento
  const superadas = [a, b].filter((l) => l.superada)
  if (superadas.length === 0) return { leccion: a.leccion, instrumento, superada: false }
  const ganadora = superadas.length === 1 ? superadas[0] : superacionMasAntigua(a, b)
  return {
    leccion: a.leccion,
    instrumento,
    superada: true,
    ...(ganadora.superadaEn === undefined ? {} : { superadaEn: ganadora.superadaEn }),
    ...(ganadora.como === undefined ? {} : { como: ganadora.como }),
  }
}

export function fusionarProgresoLecciones(
  a: readonly ProgresoLeccion[],
  b: readonly ProgresoLeccion[],
): ProgresoLeccion[] {
  return fusionarPorClave(
    a,
    b,
    (x, y) => comparar(x.leccion, y.leccion),
    (x) => x.leccion,
    combinarLeccion,
  )
}

// ---- Minutos por día ----

/** Clave de una fila de estadística: un día de un dispositivo. */
export const claveEstadistica = (x: EstadisticaDia): string => JSON.stringify([x.fecha, x.dispositivo])

export function fusionarEstadisticas(
  a: readonly EstadisticaDia[],
  b: readonly EstadisticaDia[],
): EstadisticaDia[] {
  return fusionarPorClave(
    a,
    b,
    (x, y) => comparar(x.fecha, y.fecha) || comparar(x.dispositivo, y.dispositivo),
    claveEstadistica,
    (x, y) => ({ ...x, minutos: Math.max(x.minutos, y.minutos) }),
  )
}

// ---- Puntos débiles ----

function ordenarPuntos(puntos: readonly PuntoDebil[]): PuntoDebil[] {
  return puntos.map((p) => ({ ...p })).sort((x, y) => comparar(x.id, y.id))
}

/**
 * Puntos débiles (M6, V3-D6: «cada dispositivo escribe los suyos»): cada dispositivo es dueño de su lista.
 * - Para `dispositivoPropio` gana siempre `local` (vacía o ausente cuenta como vacía): así el
 *   dispositivo puede borrar lo que ya no tiene.
 * - Para cualquier otro dispositivo gana siempre `remoto` si lo trae (aunque sea una lista vacía);
 *   si `remoto` no lo trae, se conserva `local`.
 * `remoto` es lo que viene de la nube o de un archivo importado.
 *
 * NO es conmutativa (el primer argumento es lo local y el segundo lo remoto). Es determinista e
 * idempotente: `f(x, x, p) = x`.
 * El resultado usa un objeto sin prototipo para que una clave `__proto__` sea un dato más.
 */
export function fusionarPuntosDebiles(
  local: PuntosDebilesPorDispositivo,
  remoto: PuntosDebilesPorDispositivo,
  dispositivoPropio: string,
): PuntosDebilesPorDispositivo {
  const dispositivos = [...new Set([...Object.keys(local), ...Object.keys(remoto)])].sort(comparar)
  const resultado: PuntosDebilesPorDispositivo = Object.create(null)
  for (const dispositivo of dispositivos) {
    const listaLocal = Object.hasOwn(local, dispositivo) ? local[dispositivo] : undefined
    const listaRemota = Object.hasOwn(remoto, dispositivo) ? remoto[dispositivo] : undefined
    resultado[dispositivo] = ordenarPuntos(
      dispositivo === dispositivoPropio ? (listaLocal ?? []) : (listaRemota ?? listaLocal ?? []),
    )
  }
  return resultado
}

// ---- Ajustes ----

function textoDelValor(ajuste: Ajuste): string {
  return JSON.stringify(ajuste.valor) ?? ''
}

/** Gana el cambio más reciente; con el mismo `cambiadoEn`, el valor de menor `JSON.stringify`. */
function combinarAjuste(a: Ajuste, b: Ajuste): Ajuste {
  const ganador = a.cambiadoEn !== b.cambiadoEn
    ? (a.cambiadoEn > b.cambiadoEn ? a : b)
    : (textoDelValor(a) <= textoDelValor(b) ? a : b)
  return { ...ganador, valor: structuredClone(ganador.valor) }
}

export function fusionarAjustes(a: readonly Ajuste[], b: readonly Ajuste[]): Ajuste[] {
  return fusionarPorClave(
    a,
    b,
    (x, y) => comparar(x.clave, y.clave),
    (x) => x.clave,
    combinarAjuste,
  )
}
