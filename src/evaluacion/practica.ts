import type { ResultadoTono } from './nota.ts'
import { PRACTICA } from './reglas.ts'

/** Un intento fallido de tocar la nota que se esperaba, en modo práctica (R-PRAC-3). */
export interface FalloPractica {
  /** Índice de la nota esperada. */
  i: number
  compas: number
  /** Tipo de fallo; lo usan las estadísticas y los puntos débiles (R-STAT). */
  tipo: Exclude<ResultadoTono, 'correcta'>
}

export interface CompasFallado {
  compas: number
  fallos: number
}

export interface ResumenPractica {
  /** Compases con más fallos, de más a menos (R-PRAC-4). */
  compasesMasFallados: CompasFallado[]
  /** Notas que tuvieron al menos un fallo, sobre el total (0–1). */
  fraccionFallada: number
  /** Tempo sugerido para la próxima vez, en % del original. */
  tempoSugeridoPorcentaje: number
}

const PORCENTAJE_MAXIMO = 100
/** Nunca se sugiere por debajo del 1 %: es el mínimo con sentido de un porcentaje de tempo. */
const PORCENTAJE_MINIMO = 1

function validarTempo(porcentaje: number): void {
  if (!Number.isFinite(porcentaje) || porcentaje < PORCENTAJE_MINIMO || porcentaje > PORCENTAJE_MAXIMO) {
    throw new RangeError(`Tempo de práctica no válido: ${porcentaje} %`)
  }
}

/** R-PRAC-4: los compases con más fallos; a igualdad, el que va antes en la obra. */
export function compasesMasFallados(fallos: readonly FalloPractica[], cuantos: number = PRACTICA.compasesDestacados): CompasFallado[] {
  if (!Number.isInteger(cuantos) || cuantos < 0) throw new RangeError(`Número de compases no válido: ${cuantos}`)
  const porCompas = new Map<number, number>()
  for (const { compas } of fallos) porCompas.set(compas, (porCompas.get(compas) ?? 0) + 1)
  return [...porCompas]
    .map(([compas, total]) => ({ compas, fallos: total }))
    .sort((a, b) => b.fallos - a.fallos || a.compas - b.compas)
    .slice(0, cuantos)
}

/**
 * R-PRAC-4: baja un 10 % si se falló más del 20 % de las notas y sube un 5 % si se falló menos del 5 %
 * (porcentajes sobre el tempo actual). Nunca pasa del 100 %, el tempo de la obra.
 */
export function tempoSugerido(tempoActualPorcentaje: number, fraccionFallada: number): number {
  validarTempo(tempoActualPorcentaje)
  let sugerido = tempoActualPorcentaje
  if (fraccionFallada > PRACTICA.fallosParaBajar) sugerido = tempoActualPorcentaje * (1 - PRACTICA.bajada)
  else if (fraccionFallada < PRACTICA.fallosParaSubir) sugerido = tempoActualPorcentaje * (1 + PRACTICA.subida)
  return Math.min(PORCENTAJE_MAXIMO, Math.max(PORCENTAJE_MINIMO, Math.round(sugerido)))
}

/**
 * Resumen sin nota del modo práctica (R-PRAC-2, R-PRAC-4). La fracción fallada cuenta notas distintas
 * con algún fallo: repetir una nota hasta acertarla no la cuenta dos veces. Sin notas, el tempo no cambia.
 */
export function resumirPractica(
  fallos: readonly FalloPractica[],
  totalNotas: number,
  tempoActualPorcentaje: number,
): ResumenPractica {
  if (!Number.isInteger(totalNotas) || totalNotas < 0) throw new RangeError(`Total de notas no válido: ${totalNotas}`)
  const notasFalladas = new Set(fallos.filter((fallo) => fallo.i >= 0 && fallo.i < totalNotas).map((fallo) => fallo.i)).size
  const fraccionFallada = totalNotas > 0 ? notasFalladas / totalNotas : 0
  return {
    compasesMasFallados: compasesMasFallados(fallos),
    fraccionFallada,
    tempoSugeridoPorcentaje:
      totalNotas > 0 ? tempoSugerido(tempoActualPorcentaje, fraccionFallada) : tempoActualPorcentaje,
  }
}
