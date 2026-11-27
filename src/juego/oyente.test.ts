import { describe, expect, it } from 'vitest'
import { TAMANO_BLOQUE } from '../audio/bloque.ts'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi } from '../audio/sintetico.ts'
import type { NotaOida } from './escucha.ts'
import { crearOyente } from './oyente.ts'

const FS = FRECUENCIA_MUESTREO
/** Instante del reloj de audio en que empieza la señal: no tiene por qué ser 0. */
const INICIO_S = 3
/** Margen con que se exige el instante del ataque. */
const MARGEN_S = 0.03

async function oir(senal: Float32Array): Promise<NotaOida[]> {
  const oidas: NotaOida[] = []
  const oyente = await crearOyente(FS, (nota) => oidas.push(nota))
  for (let i = 0; i + TAMANO_BLOQUE <= senal.length; i += TAMANO_BLOQUE) oyente.anadir(senal.slice(i, i + TAMANO_BLOQUE), INICIO_S + i / FS)
  return oidas
}

describe('crearOyente, con aubio y pitchy', () => {
  it('oye Mi, Fa, Sol y Fa a 72 ppm, cada una con su ataque', async () => {
    const pulso = 60 / 72
    const midis = [64, 65, 67, 65]
    const inicios = midis.map((_, i) => 0.5 + i * pulso)
    const senal = generarSenal({ duracionS: 4, notas: midis.map((midi, i) => ({ hz: hzDeMidi(midi), inicioS: inicios[i]!, duracionS: pulso })) })

    const oidas = await oir(senal)

    expect(oidas.map((nota) => nota.midi)).toEqual(midis)
    oidas.forEach((nota, i) => expect(Math.abs(nota.instanteS - (INICIO_S + inicios[i]!))).toBeLessThan(MARGEN_S))
  })

  it('dos notas iguales seguidas cuentan dos veces', async () => {
    const senal = generarSenal({
      duracionS: 2.5,
      notas: [0.5, 1.5].map((inicioS) => ({ hz: hzDeMidi(64), inicioS, duracionS: 1 })),
    })

    expect((await oir(senal)).map((nota) => nota.midi)).toEqual([64, 64])
  })

  it('palmadas sin nota no dan notas', async () => {
    const senal = generarSenal({ duracionS: 2, palmadas: [0.5, 1, 1.5].map((inicioS) => ({ inicioS })), ruido: 0.002 })

    expect(await oir(senal)).toEqual([])
  })
})
