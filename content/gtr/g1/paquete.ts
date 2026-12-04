/**
 * Guitarra · Grado 1 · lecciones 1 a 12 (lecciones 1 a 3: primer slice, R3; 4 a 6: V2.1; 7 a 9: V2.2; 10 a 12: V2.3). Contenido propio (D3). Lecciones 1 a 3 aprobadas por el usuario el
 * 2026-11-28 (R6); lecciones 4 a 12 (V2) pendientes de aprobación del usuario (R6). Los textos están en `textos.<idioma>.json` (es, ca y en; R4).
 *
 * Notación: [cuerda, traste, duración en pulsos]. Cuerda 1 = Mi agudo. 1 pulso = negra; 2 = blanca; 3 = blanca con puntillo; 4 = redonda.
 */
import type { EjercicioFuente, NotaFuente } from '../../../src/contenido/generar.ts'
import type { ObraPaquete } from '../../../src/contenido/obras.ts'
import type { Leccion, PruebaNivel } from '../../../src/data/esquema.ts'
import ahVousNotas from './obras/ah-vous-dirai-je-maman.notas.json?raw'
import ahVousXml from './obras/ah-vous-dirai-je-maman.musicxml?raw'
import amazingNotas from './obras/amazing-grace.notas.json?raw'
import amazingXml from './obras/amazing-grace.musicxml?raw'
import auClairNotas from './obras/au-clair-de-la-lune.notas.json?raw'
import auClairXml from './obras/au-clair-de-la-lune.musicxml?raw'
import frereNotas from './obras/frere-jacques.notas.json?raw'
import frereXml from './obras/frere-jacques.musicxml?raw'
import joyNotas from './obras/joy-to-the-world.notas.json?raw'
import joyXml from './obras/joy-to-the-world.musicxml?raw'
import odaNotas from './obras/oda-a-la-alegria.notas.json?raw'
import odaXml from './obras/oda-a-la-alegria.musicxml?raw'

export const PAQUETE = 'gtr.g1'
/** Versión del contenido del paquete (M2); se guarda en la tabla `paquetes` al cargarlo. */
export const VERSION_CONTENIDO = '2026-12-04.1'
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
const LA_5: Posicion = [5, 0] // 5.ª cuerda al aire
const SI_5: Posicion = [5, 2] // 5.ª cuerda, traste 2
const DO_5: Posicion = [5, 3] // 5.ª cuerda, traste 3
const MI_6: Posicion = [6, 0] // 6.ª cuerda al aire
const FA_6: Posicion = [6, 1] // 6.ª cuerda, traste 1
const SOL_6: Posicion = [6, 3] // 6.ª cuerda, traste 3

function figura([cuerda, traste]: Posicion, duracion: number): NotaFuente {
  return [cuerda, traste, duracion]
}

const negra = (posicion: Posicion) => figura(posicion, NEGRA)
const blanca = (posicion: Posicion) => figura(posicion, BLANCA)
const blancaConPuntillo = (posicion: Posicion) => figura(posicion, BLANCA_CON_PUNTILLO)
const redonda = (posicion: Posicion) => figura(posicion, REDONDA)
const negras = (...posiciones: Posicion[]) => posiciones.map(negra)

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
      ...negras(SOL, LA, SI, DO, RE, MI, FA, SOL_AGUDO, FA, MI, RE, DO),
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
    notas: [...negras(SOL, LA, SI, DO, RE, MI, RE, DO, SI), blancaConPuntillo(SOL)],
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
      ...negras(RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL, LA, SOL, FA_GRAVE, MI_GRAVE, RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL),
      blanca(SOL),
      blanca(RE_GRAVE),
    ],
  },
  // Lección 10 · La, Si y Do en la 5.ª cuerda.
  {
    id: 'gtr.g1.e28',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, blanca(LA_5), blanca(SI_5), blanca(DO_5), blanca(SI_5)),
  },
  {
    id: 'gtr.g1.e29',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(LA_5), negra(SI_5), negra(DO_5), negra(SI_5), negra(LA_5), negra(SI_5), blanca(DO_5)),
  },
  {
    id: 'gtr.g1.e30',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...negras(LA_5, SI_5, DO_5, RE_GRAVE, MI_GRAVE, FA_GRAVE, MI_GRAVE, RE_GRAVE, DO_5, SI_5, LA_5, SI_5),
      blanca(DO_5),
      blanca(LA_5),
    ],
  },

  // Lección 11 · Mi, Fa y Sol en la 6.ª cuerda.
  {
    id: 'gtr.g1.e31',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, blanca(MI_6), blanca(FA_6), blanca(SOL_6), blanca(FA_6)),
  },
  {
    id: 'gtr.g1.e32',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: repetir(2, negra(MI_6), negra(FA_6), negra(SOL_6), negra(FA_6), negra(MI_6), negra(FA_6), blanca(SOL_6)),
  },
  {
    id: 'gtr.g1.e33',
    ppm: 72,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...negras(MI_6, FA_6, SOL_6, LA_5, SI_5, LA_5, SOL_6, FA_6, MI_6, FA_6, SOL_6, LA_5),
      blanca(SI_5),
      blanca(MI_6),
    ],
  },

  // Lección 12 · La escala de Do mayor (de Do en la 5.ª cuerda a Do en la 2.ª), en 4/4 y en 3/4.
  {
    id: 'gtr.g1.e34',
    ppm: 60,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...negras(DO_5, RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL, LA, SI, DO, SI, LA, SOL, FA_GRAVE, MI_GRAVE, RE_GRAVE),
      blanca(DO_5),
    ],
  },
  {
    id: 'gtr.g1.e35',
    ppm: 66,
    compas: CUATRO_POR_CUATRO,
    notas: [
      ...negras(DO_5, RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL, LA),
      blanca(SI),
      blanca(DO),
      blanca(SOL),
      ...negras(MI_GRAVE, RE_GRAVE),
      blanca(DO_5),
    ],
  },
  {
    id: 'gtr.g1.e36',
    ppm: 72,
    compas: TRES_POR_CUATRO,
    notas: [
      ...negras(DO_5, RE_GRAVE, MI_GRAVE, FA_GRAVE, SOL, LA, SI, DO, SI, LA, SOL, FA_GRAVE),
      blancaConPuntillo(DO_5),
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
  { id: 'gtr.g1.l10', orden: 10, elementos: ['gtr.g1.e28', 'gtr.g1.e29', 'gtr.g1.e30'] },
  { id: 'gtr.g1.l11', orden: 11, elementos: ['gtr.g1.e31', 'gtr.g1.e32', 'gtr.g1.e33'] },
  { id: 'gtr.g1.l12', orden: 12, elementos: ['gtr.g1.e34', 'gtr.g1.e35', 'gtr.g1.e36'] },
]

export const LECCIONES: readonly Leccion[] = LECCIONES_FUENTE.map((leccion) => ({
  ...leccion,
  paquete: PAQUETE,
  instrumento: 'gtr',
  grado: 1,
  claveTitulo: `${leccion.id}.titulo`,
  objetivoEstrellas: OBJETIVO_ESTRELLAS,
}))

/** Prueba de nivel del grado entero (R-PROG-3, V2-D1): el último ejercicio de las lecciones 3, 7, 8 y 12; se supera con ★★ en todos. */
export const PRUEBA: PruebaNivel = {
  id: `${PAQUETE}.prueba`,
  paquete: PAQUETE,
  instrumento: 'gtr',
  grado: 1,
  elementos: ['gtr.g1.e09', 'gtr.g1.e21', 'gtr.g1.e24', 'gtr.g1.e36'],
  objetivoEstrellas: OBJETIVO_ESTRELLAS,
}

const LICENCIA_ARREGLOS = 'GPL-3.0-or-later'

/**
 * Obras del grado (V4.4): libres en Repertorio, con la lección a partir de la cual se pueden tocar (V4-D4); no son ejercicios
 * de ninguna lección. Cada una: `content/gtr/g1/obras/<nombre>.musicxml` y su `.notas.json`, importados como texto con `?raw`,
 * más sus textos `{ "<nombre>": { "titulo", "autor" } }` en `obras.<idioma>.json`. Las obras 1 a 3 llegaron en V4.5a y la 4 a 6 en V4.5b.
 */
export const OBRAS: readonly ObraPaquete[] = [
  {
    nombre: 'au-clair-de-la-lune',
    leccionSugerida: 'gtr.g1.l05',
    fuente: 'Melodía de dominio público: canción tradicional francesa (siglo XVIII). Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: auClairXml,
    notasJson: auClairNotas,
  },
  {
    nombre: 'oda-a-la-alegria',
    leccionSugerida: 'gtr.g1.l04',
    fuente: 'Melodía de dominio público: Ludwig van Beethoven, Novena sinfonía (1824). Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: odaXml,
    notasJson: odaNotas,
  },
  {
    nombre: 'ah-vous-dirai-je-maman',
    leccionSugerida: 'gtr.g1.l06',
    fuente: 'Melodía de dominio público: canción tradicional francesa (1761). Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: ahVousXml,
    notasJson: ahVousNotas,
  },
  {
    nombre: 'amazing-grace',
    leccionSugerida: 'gtr.g1.l08',
    fuente: 'Melodía de dominio público: melodía «New Britain», tradicional de Estados Unidos (1829). Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: amazingXml,
    notasJson: amazingNotas,
  },
  {
    nombre: 'frere-jacques',
    leccionSugerida: 'gtr.g1.l09',
    fuente: 'Melodía de dominio público: canción tradicional francesa. Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: frereXml,
    notasJson: frereNotas,
  },
  {
    nombre: 'joy-to-the-world',
    leccionSugerida: 'gtr.g1.l12',
    fuente: 'Melodía de dominio público: melodía «Antioch», atribuida a Lowell Mason (1839). Arreglo de Solfa.',
    licencia: LICENCIA_ARREGLOS,
    musicxml: joyXml,
    notasJson: joyNotas,
  },
]
