/**
 * Guitarra · Grado 1 · lecciones 1 a 3 (primer slice, R3). Contenido propio (D3), en borrador hasta que el
 * usuario lo apruebe (R6). Los textos están en `textos.es.json`; catalán e inglés llegan al cerrar cada lección (R4).
 *
 * Notación: [cuerda, traste, duración en pulsos]. Cuerda 1 = Mi agudo. 1 pulso = negra; 2 = blanca.
 */
import type { EjercicioFuente, NotaFuente } from '../../../src/contenido/generar.ts'
import type { Leccion } from '../../../src/data/esquema.ts'

export const PAQUETE = 'gtr.g1'
/** Versión del contenido del paquete (M2); se guarda en la tabla `paquetes` al cargarlo. */
export const VERSION_CONTENIDO = '2026-11-26.1'
/** Objetivo por defecto de cada lección (R-PROG-2). */
const OBJETIVO_ESTRELLAS = 2

const CUATRO_POR_CUATRO = { numerador: 4, denominador: 4 } as const
const NEGRA = 1
const BLANCA = 2

type Posicion = readonly [cuerda: number, traste: number]

const MI: Posicion = [1, 0] // 1.ª cuerda al aire
const FA: Posicion = [1, 1] // 1.ª cuerda, traste 1
const SOL_AGUDO: Posicion = [1, 3] // 1.ª cuerda, traste 3
const SI: Posicion = [2, 0] // 2.ª cuerda al aire
const SOL: Posicion = [3, 0] // 3.ª cuerda al aire

function figura([cuerda, traste]: Posicion, duracion: number): NotaFuente {
  return [cuerda, traste, duracion]
}

const negra = (posicion: Posicion) => figura(posicion, NEGRA)
const blanca = (posicion: Posicion) => figura(posicion, BLANCA)

function repetir(veces: number, ...notas: NotaFuente[]): NotaFuente[] {
  return Array.from({ length: veces }, () => notas).flat()
}

export const EJERCICIOS: readonly EjercicioFuente[] = [
  // Lección 1 · La guitarra y la postura: solo la 1.ª cuerda al aire, para fijar la postura y el pulso.
  { id: 'gtr.g1.e01', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(8, blanca(MI)) },
  { id: 'gtr.g1.e02', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(16, negra(MI)) },
  { id: 'gtr.g1.e03', ppm: 72, compas: CUATRO_POR_CUATRO, notas: repetir(16, negra(MI)) },

  // Lección 2 · Las cuerdas al aire: Mi (1.ª), Si (2.ª) y Sol (3.ª).
  { id: 'gtr.g1.e04', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(8, blanca(SI)) },
  { id: 'gtr.g1.e05', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(4, blanca(MI), blanca(SI)) },
  {
    id: 'gtr.g1.e06',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(MI), negra(SI), negra(SOL), negra(SI), blanca(MI), blanca(SOL)),
  },

  // Lección 3 · Mi, Fa y Sol en la primera cuerda (maqueta P6).
  {
    id: 'gtr.g1.e07',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, blanca(MI), blanca(FA), blanca(SOL_AGUDO), blanca(FA)),
  },
  {
    id: 'gtr.g1.e08',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(MI), negra(FA), negra(SOL_AGUDO), negra(FA), negra(MI), negra(FA), blanca(SOL_AGUDO)),
  },
  {
    id: 'gtr.g1.e09',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(4, negra(MI), negra(FA), negra(SOL_AGUDO), negra(FA)),
  },
]

type LeccionFuente = Pick<Leccion, 'id' | 'orden' | 'elementos'>

const LECCIONES_FUENTE: readonly LeccionFuente[] = [
  { id: 'gtr.g1.l01', orden: 1, elementos: ['gtr.g1.e01', 'gtr.g1.e02', 'gtr.g1.e03'] },
  { id: 'gtr.g1.l02', orden: 2, elementos: ['gtr.g1.e04', 'gtr.g1.e05', 'gtr.g1.e06'] },
  { id: 'gtr.g1.l03', orden: 3, elementos: ['gtr.g1.e07', 'gtr.g1.e08', 'gtr.g1.e09'] },
]

export const LECCIONES: readonly Leccion[] = LECCIONES_FUENTE.map((leccion) => ({
  ...leccion,
  paquete: PAQUETE,
  instrumento: 'gtr',
  grado: 1,
  claveTitulo: `${leccion.id}.titulo`,
  objetivoEstrellas: OBJETIVO_ESTRELLAS,
}))
