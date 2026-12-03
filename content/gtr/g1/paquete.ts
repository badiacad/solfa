/**
 * Guitarra · Grado 1 · lecciones 1 a 9 (lecciones 1 a 3: primer slice, R3; 4 a 6: V2.1; 7 a 9: V2.2). Contenido propio (D3), aprobado por el usuario el
 * 2026-11-28 (R6). Los textos están en `textos.<idioma>.json` (es, ca y en; R4).
 *
 * Notación: [cuerda, traste, duración en pulsos]. Cuerda 1 = Mi agudo. 1 pulso = negra; 2 = blanca; 3 = blanca con puntillo; 4 = redonda.
 */
import type { EjercicioFuente, NotaFuente } from '../../../src/contenido/generar.ts'
import type { Leccion } from '../../../src/data/esquema.ts'

export const PAQUETE = 'gtr.g1'
/** Versión del contenido del paquete (M2); se guarda en la tabla `paquetes` al cargarlo. */
export const VERSION_CONTENIDO = '2026-12-03.2'
/** Objetivo por defecto de cada lección (R-PROG-2). */
const OBJETIVO_ESTRELLAS = 2

const CUATRO_POR_CUATRO = { numerador: 4, denominador: 4 } as const
const TRES_POR_CUATRO = { numerador: 3, denominador: 4 } as const
const NEGRA = 1
const BLANCA = 2
const BLANCA_CON_PUNTILLO = 3
const REDONDA = 4

type Posicion = readonly [cuerda: number, traste: number]

const MI: Posicion = [1, 0] // 1.ª cuerda al aire
const FA: Posicion = [1, 1] // 1.ª cuerda, traste 1
const SOL_AGUDO: Posicion = [1, 3] // 1.ª cuerda, traste 3
const SI: Posicion = [2, 0] // 2.ª cuerda al aire
const DO: Posicion = [2, 1] // 2.ª cuerda, traste 1
const RE: Posicion = [2, 3] // 2.ª cuerda, traste 3
const SOL: Posicion = [3, 0] // 3.ª cuerda al aire
const LA: Posicion = [3, 2] // 3.ª cuerda, traste 2
const RE_GRAVE: Posicion = [4, 0] // 4.ª cuerda al aire
const MI_GRAVE: Posicion = [4, 2] // 4.ª cuerda, traste 2
const FA_GRAVE: Posicion = [4, 3] // 4.ª cuerda, traste 3

function figura([cuerda, traste]: Posicion, duracion: number): NotaFuente {
  return [cuerda, traste, duracion]
}

const negra = (posicion: Posicion) => figura(posicion, NEGRA)
const blanca = (posicion: Posicion) => figura(posicion, BLANCA)
const blancaConPuntillo = (posicion: Posicion) => figura(posicion, BLANCA_CON_PUNTILLO)
const redonda = (posicion: Posicion) => figura(posicion, REDONDA)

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

  // Lección 4 · Si, Do y Re en la 2.ª cuerda.
  {
    id: 'gtr.g1.e10',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, blanca(SI), blanca(DO), blanca(RE), blanca(DO)),
  },
  {
    id: 'gtr.g1.e11',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(SI), negra(DO), negra(RE), negra(DO), negra(SI), negra(DO), blanca(RE)),
  },
  {
    id: 'gtr.g1.e12',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(4, negra(SI), negra(DO), negra(RE), negra(DO)),
  },

  // Lección 5 · La redonda y las dos primeras cuerdas.
  { id: 'gtr.g1.e13', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(4, redonda(MI), redonda(SI)) },
  {
    id: 'gtr.g1.e14',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: [
      blanca(MI),
      blanca(FA),
      blanca(SOL_AGUDO),
      blanca(FA),
      blanca(SI),
      blanca(DO),
      blanca(RE),
      blanca(DO),
      redonda(MI),
      redonda(SI),
    ],
  },
  {
    id: 'gtr.g1.e15',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    // La melodía de e14 (mismas alturas y orden), en negras y blancas.
    notas: [
      negra(MI),
      negra(FA),
      blanca(SOL_AGUDO),
      blanca(FA),
      blanca(SI),
      negra(DO),
      negra(RE),
      blanca(DO),
      blanca(MI),
      blanca(SI),
    ],
  },

  // Lección 6 · Sol y La en la 3.ª cuerda.
  { id: 'gtr.g1.e16', ppm: 60, compas: CUATRO_POR_CUATRO, notas: repetir(4, blanca(SOL), blanca(LA)) },
  {
    id: 'gtr.g1.e17',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(SOL), negra(LA), negra(SI), negra(LA), blanca(SOL), blanca(SI)),
  },
  {
    id: 'gtr.g1.e18',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(SOL), negra(SI), negra(MI), negra(SI), negra(SOL), negra(SI), blanca(MI)),
  },

  // Lección 7 · Melodías en las tres cuerdas agudas: de Sol (3.ª cuerda) a Sol (1.ª cuerda).
  {
    id: 'gtr.g1.e19',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: [blanca(SOL), blanca(LA), blanca(SI), blanca(DO), blanca(RE), blanca(MI), blanca(FA), blanca(SOL_AGUDO)],
  },
  {
    id: 'gtr.g1.e20',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: [blanca(SOL_AGUDO), blanca(FA), blanca(MI), blanca(RE), blanca(DO), blanca(SI), blanca(LA), blanca(SOL)],
  },
  {
    id: 'gtr.g1.e21',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...[SOL, LA, SI, DO, RE, MI, FA, SOL_AGUDO, FA, MI, RE, DO].map((posicion) => negra(posicion)),
      blanca(SI),
      blanca(SOL),
    ],
  },

  // Lección 8 · El compás de 3/4 y la blanca con puntillo.
  { id: 'gtr.g1.e22', ppm: 60, compas: TRES_POR_CUATRO, notas: repetir(4, blancaConPuntillo(MI)) },
  {
    id: 'gtr.g1.e23',
    ppm: 66,
    compas: TRES_POR_CUATRO,
    notas: repetir(2, blancaConPuntillo(MI), negra(SI), negra(SOL), negra(SI)),
  },
  {
    id: 'gtr.g1.e24',
    ppm: 72,
    compas: TRES_POR_CUATRO,
    notas: [...[SOL, LA, SI, DO, RE, MI, RE, DO, SI].map((posicion) => negra(posicion)), blancaConPuntillo(SOL)],
  },

  // Lección 9 · Re, Mi y Fa en la 4.ª cuerda.
  {
    id: 'gtr.g1.e25',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, blanca(RE_GRAVE), blanca(MI_GRAVE), blanca(FA_GRAVE), blanca(MI_GRAVE)),
  },
  {
    id: 'gtr.g1.e26',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(
      2,
      negra(RE_GRAVE),
      negra(MI_GRAVE),
      negra(FA_GRAVE),
      negra(MI_GRAVE),
      negra(RE_GRAVE),
      negra(MI_GRAVE),
      blanca(FA_GRAVE),
    ),
  },
  {
    id: 'gtr.g1.e27',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...[RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL, LA, SOL, FA_GRAVE, MI_GRAVE, RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL].map((posicion) =>
        negra(posicion),
      ),
      blanca(SOL),
      blanca(RE_GRAVE),
    ],
  },
]

type LeccionFuente = Pick<Leccion, 'id' | 'orden' | 'elementos'>

const LECCIONES_FUENTE: readonly LeccionFuente[] = [
  { id: 'gtr.g1.l01', orden: 1, elementos: ['gtr.g1.e01', 'gtr.g1.e02', 'gtr.g1.e03'] },
  { id: 'gtr.g1.l02', orden: 2, elementos: ['gtr.g1.e04', 'gtr.g1.e05', 'gtr.g1.e06'] },
  { id: 'gtr.g1.l03', orden: 3, elementos: ['gtr.g1.e07', 'gtr.g1.e08', 'gtr.g1.e09'] },
  { id: 'gtr.g1.l04', orden: 4, elementos: ['gtr.g1.e10', 'gtr.g1.e11', 'gtr.g1.e12'] },
  { id: 'gtr.g1.l05', orden: 5, elementos: ['gtr.g1.e13', 'gtr.g1.e14', 'gtr.g1.e15'] },
  { id: 'gtr.g1.l06', orden: 6, elementos: ['gtr.g1.e16', 'gtr.g1.e17', 'gtr.g1.e18'] },
  { id: 'gtr.g1.l07', orden: 7, elementos: ['gtr.g1.e19', 'gtr.g1.e20', 'gtr.g1.e21'] },
  { id: 'gtr.g1.l08', orden: 8, elementos: ['gtr.g1.e22', 'gtr.g1.e23', 'gtr.g1.e24'] },
  { id: 'gtr.g1.l09', orden: 9, elementos: ['gtr.g1.e25', 'gtr.g1.e26', 'gtr.g1.e27'] },
]

export const LECCIONES: readonly Leccion[] = LECCIONES_FUENTE.map((leccion) => ({
  ...leccion,
  paquete: PAQUETE,
  instrumento: 'gtr',
  grado: 1,
  claveTitulo: `${leccion.id}.titulo`,
  objetivoEstrellas: OBJETIVO_ESTRELLAS,
}))
