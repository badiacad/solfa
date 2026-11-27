import { describe, expect, it, vi } from 'vitest'
import { TAMANO_BLOQUE } from '../bloque.ts'
import { FRECUENCIA_MUESTREO, generarSenal, hzDeMidi } from '../sintetico.ts'
import { BLOQUES_POR_LECTURA, crearSeguidorTono } from './seguidor.ts'
import { TAMANO_VENTANA, type Tono } from './tono.ts'

const FS = FRECUENCIA_MUESTREO
const BLOQUES_POR_VENTANA = TAMANO_VENTANA / TAMANO_BLOQUE

function enBloques(senal: Float32Array): Float32Array[] {
  const bloques: Float32Array[] = []
  for (let desde = 0; desde + TAMANO_BLOQUE <= senal.length; desde += TAMANO_BLOQUE) bloques.push(senal.slice(desde, desde + TAMANO_BLOQUE))
  return bloques
}

describe('crearSeguidorTono', () => {
  it('no lee hasta tener una ventana entera y luego lee cada pocos bloques', () => {
    const detectar = vi.fn(() => null)
    const seguidor = crearSeguidorTono(FS, () => {}, detectar)
    const bloque = new Float32Array(TAMANO_BLOQUE)

    for (let i = 0; i < BLOQUES_POR_VENTANA - 1; i++) seguidor.anadir(bloque)
    expect(detectar).not.toHaveBeenCalled()
    for (let i = 0; i < 2 * BLOQUES_POR_LECTURA; i++) seguidor.anadir(bloque)

    expect(detectar).toHaveBeenCalledTimes(2)
    expect(detectar).toHaveBeenCalledWith(expect.any(Float32Array), FS)
  })

  it('analiza las últimas muestras recibidas, en orden', () => {
    let analizada: Float32Array | undefined
    const seguidor = crearSeguidorTono(FS, () => {}, (ventana) => {
      analizada = ventana.slice()
      return null
    })
    // Una ventana entera y una lectura más: la última lectura cae en el último bloque.
    const total = BLOQUES_POR_VENTANA + BLOQUES_POR_LECTURA

    for (let i = 0; i < total; i++) seguidor.anadir(new Float32Array(TAMANO_BLOQUE).fill(i))

    expect(analizada![0]).toBe(total - BLOQUES_POR_VENTANA)
    expect(analizada![TAMANO_VENTANA - 1]).toBe(total - 1)
  })

  it('con la cuerda 5 al aire generada, lee 110 Hz', () => {
    const lecturas: (Tono | null)[] = []
    const seguidor = crearSeguidorTono(FS, (tono) => lecturas.push(tono))
    const senal = generarSenal({ duracionS: 0.5, notas: [{ hz: hzDeMidi(45), inicioS: 0, duracionS: 0.5 }] })

    enBloques(senal).forEach((bloque) => seguidor.anadir(bloque))

    expect(lecturas.length).toBeGreaterThan(0)
    expect(lecturas.at(-1)?.hz).toBeCloseTo(110, 0)
  })

  it('rechaza un bloque de otro tamaño', () => {
    expect(() => crearSeguidorTono(FS, () => {}, () => null).anadir(new Float32Array(10))).toThrow(RangeError)
  })
})
