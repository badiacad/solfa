import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from '../data/base.ts'
import { guardarAjustes } from '../data/ajustes.ts'
import { guardarCalibracion } from '../data/calibraciones.ts'
import { idDispositivo } from '../data/dispositivo.ts'
import type { ResultadoDeNota } from '../data/esquema.ts'
import { guardarIntento, type NuevoIntento } from '../data/intentos.ts'
import { estrellasDe, type Puntuacion } from '../evaluacion/puntuacion.ts'
import {
  validarAjustes,
  validarCalibraciones,
  validarDetallesIntento,
  validarEstadisticasDia,
  validarIntentos,
  validarProgresoElementos,
  validarProgresoLecciones,
  validarPuntosDebiles,
} from './validar.ts'

/**
 * Contrato (V3.4): lo que escribe la app con sus propias funciones lo acepta el validador entero, sin descartes
 * y sin cambiar ningún campo. Si el escritor o el validador cambian y dejan de coincidir, este test falla.
 */

const AHORA = new Date('2026-12-03T12:00:00.000Z')
const ELEMENTO = 'gtr.g1.e01'
const OTRO = 'gtr.g1.e02'

let contador = 0
const abiertas: BaseSolfa[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

async function baseConCatalogo(): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-contrato-${contador}`)
  abiertas.push(base)
  await base.lecciones.add({
    id: 'gtr.g1.l01',
    paquete: 'gtr.g1',
    instrumento: 'gtr',
    grado: 1,
    orden: 1,
    claveTitulo: 'gtr.g1.l01.titulo',
    objetivoEstrellas: 1,
    elementos: [ELEMENTO, OTRO],
  })
  await base.listasNotas.add({
    id: 'lista1',
    tempo: [],
    compas: [],
    notas: [
      { i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 },
      { i: 1, midi: 65, inicio: 1, duracion: 1, compas: 1, cuerda: 1, traste: 1 },
    ],
  })
  for (const id of [ELEMENTO, OTRO]) {
    await base.elementos.add({ id, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: 'lista1' })
  }
  return base
}

function puntuacion(total: number): Puntuacion {
  return { total, notas: total, ritmo: total, ritmoPuntuado: true, estrellas: estrellasDe(total) }
}

const fallo = (i: number): ResultadoDeNota => ({ i, tono: 'equivocada', ritmo: 'atrasada', compas: 1, fraccionAfinada: 0.5 })

let minuto = 0
function nuevo(modo: 'practica' | 'actuacion', extra: Partial<NuevoIntento> = {}): NuevoIntento {
  minuto += 1
  return {
    elemento: ELEMENTO,
    instrumento: 'gtr',
    modo,
    inicio: new Date(Date.UTC(2026, 11, 1, 10, minuto)),
    duracionMs: 90_000,
    tempoPorcentaje: 100,
    calibracionMs: modo === 'practica' ? null : 120,
    notas: [fallo(0), fallo(1)],
    ...(modo === 'actuacion' && { puntuacion: puntuacion(95) }),
    ...extra,
  }
}

/** Pasa la tabla por su validador: cero descartes y filas idénticas a las leídas. */
function esperarSinCambios<T>(leidas: T[], resultado: { validos: T[]; descartados: number }): void {
  expect(leidas.length).toBeGreaterThan(0)
  expect(resultado.descartados).toBe(0)
  expect(resultado.validos).toEqual(leidas)
}

const avisar = vi.fn()

describe('contrato escritor-validador (V3.4)', () => {
  it('intentos, detalles, progreso, minutos y puntos débiles de práctica y actuación, con y sin calibración', async () => {
    const base = await baseConCatalogo()
    await guardarIntento(base, nuevo('practica'), AHORA)
    await guardarIntento(base, nuevo('practica', { calibracionMs: 80 }), AHORA)
    await guardarIntento(base, nuevo('actuacion'), AHORA)
    await guardarIntento(base, nuevo('actuacion', { calibracionMs: null, puntuacion: puntuacion(40) }), AHORA)
    await guardarIntento(base, nuevo('actuacion', { elemento: OTRO, puntuacion: puntuacion(100) }), AHORA)
    await guardarIntento(base, nuevo('actuacion', { puntuacion: puntuacion(10) }), AHORA)

    esperarSinCambios(await base.intentos.toArray(), validarIntentos(await base.intentos.toArray(), avisar, AHORA))
    esperarSinCambios(await base.detalleIntentos.toArray(), validarDetallesIntento(await base.detalleIntentos.toArray(), avisar, AHORA))
    esperarSinCambios(await base.progresoElementos.toArray(), validarProgresoElementos(await base.progresoElementos.toArray(), avisar, AHORA))
    esperarSinCambios(await base.progresoLecciones.toArray(), validarProgresoLecciones(await base.progresoLecciones.toArray(), avisar, AHORA))
    esperarSinCambios(await base.estadisticasDia.toArray(), validarEstadisticasDia(await base.estadisticasDia.toArray(), avisar, AHORA))
    esperarSinCambios(await base.puntosDebiles.toArray(), validarPuntosDebiles(await base.puntosDebiles.toArray(), avisar, AHORA))
    expect(avisar).not.toHaveBeenCalled()
  })

  it('los puntos débiles que deja guardarIntento tras varios fallos cumplen el validador', async () => {
    const base = await baseConCatalogo()
    for (let k = 0; k < 4; k += 1) await guardarIntento(base, nuevo('actuacion'), AHORA)

    const puntos = await base.puntosDebiles.toArray()
    expect(puntos.map((p) => p.id).sort()).toEqual(['gtr.nota.c1t0', 'gtr.nota.c1t1', 'gtr.ritmo.c1t0', 'gtr.ritmo.c1t1'])
    esperarSinCambios(puntos, validarPuntosDebiles(puntos, avisar, AHORA))
  })

  it('los minutos de una práctica abierta toda la noche (acotados) siguen siendo válidos', async () => {
    const base = await baseConCatalogo()
    await guardarIntento(base, nuevo('practica', { duracionMs: 2_000 * 60_000 }), AHORA)

    const filas = await base.estadisticasDia.toArray()
    expect(filas).toHaveLength(1)
    esperarSinCambios(filas, validarEstadisticasDia(filas, avisar, AHORA))
  })

  it('calibración y ajustes guardados por la app', async () => {
    const base = await baseConCatalogo()
    const dispositivo = await idDispositivo(base)
    await guardarCalibracion(base, dispositivo, 'predeterminado', { retardoMs: 120, dispersionMs: 10, pares: 8, valida: true }, AHORA)
    await guardarCalibracion(base, dispositivo, '0123456789abcdef', { retardoMs: 0, dispersionMs: 0, pares: 8, valida: true }, AHORA)
    await guardarAjustes(
      base,
      { idioma: 'ca', instrumento: 'gtr', itinerario: 'graduados', objetivoDiario: 10, tema: 'oscuro' },
      AHORA,
    )

    esperarSinCambios(await base.calibraciones.toArray(), validarCalibraciones(await base.calibraciones.toArray(), avisar, AHORA))
    esperarSinCambios(await base.ajustes.toArray(), validarAjustes(await base.ajustes.toArray(), avisar, AHORA))
    expect(avisar).not.toHaveBeenCalled()
  })
})
