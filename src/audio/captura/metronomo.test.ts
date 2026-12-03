import { describe, expect, it, vi } from 'vitest'
import { CLICS_MAXIMOS, DURACION_CLIC_S, HZ_CLIC, VOLUMEN_CLIC, sonarClics, type ContextoMetronomo } from './metronomo.ts'

function contextoSimulado() {
  const destino = {} as AudioDestinationNode
  const finales: (() => ReturnType<typeof vi.fn>)[] = []
  const volumenes: { setValueAtTime: ReturnType<typeof vi.fn>; exponentialRampToValueAtTime: ReturnType<typeof vi.fn> }[] = []
  const osciladores: { frecuencia: number; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
  const contexto = {
    currentTime: 0.5,
    destination: destino,
    createOscillator: () => {
      const volumenConectado = { connect: vi.fn() }
      const oscilador = {
        frequency: { value: 0 },
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(() => volumenConectado),
        disconnect: vi.fn(),
        onended: null as (() => void) | null,
      }
      finales.push(() => {
        oscilador.onended?.()
        return oscilador.disconnect
      })
      osciladores.push({ get frecuencia() { return oscilador.frequency.value }, start: oscilador.start, stop: oscilador.stop })
      return oscilador
    },
    createGain: () => {
      const volumen = { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, disconnect: vi.fn() }
      volumenes.push(volumen.gain)
      return volumen
    },
  }
  return { contexto: contexto as unknown as ContextoMetronomo, osciladores, volumenes, finales }
}

describe('sonarClics', () => {
  it('programa un clic corto y agudo en cada instante', () => {
    const { contexto, osciladores, volumenes } = contextoSimulado()

    sonarClics(contexto, [1, 1.5])

    expect(osciladores).toHaveLength(2)
    expect(osciladores.map((o) => o.frecuencia)).toEqual([HZ_CLIC, HZ_CLIC])
    expect(osciladores[1]!.start).toHaveBeenCalledWith(1.5)
    expect(osciladores[1]!.stop).toHaveBeenCalledWith(1.5 + DURACION_CLIC_S)
    expect(volumenes[0]!.setValueAtTime).toHaveBeenCalledWith(VOLUMEN_CLIC, 1)
    expect(volumenes[0]!.exponentialRampToValueAtTime).toHaveBeenCalledWith(expect.any(Number), 1 + DURACION_CLIC_S)
    expect(volumenes[0]!.exponentialRampToValueAtTime.mock.calls[0]![0]).toBeGreaterThan(0)
  })

  it('cancelar para los clics programados', () => {
    const { contexto, osciladores } = contextoSimulado()

    sonarClics(contexto, [1, 1.5])()

    expect(osciladores[1]!.stop).toHaveBeenLastCalledWith()
  })

  it('al acabar cada clic suelta sus nodos', () => {
    const { contexto, finales } = contextoSimulado()
    sonarClics(contexto, [1])

    expect(finales[0]!()).toHaveBeenCalled()
  })

  it.each([0.2, -1, Number.NaN, Number.POSITIVE_INFINITY])('con un instante de %s (pasado o no válido) no programa ninguno', (instante) => {
    const { contexto, osciladores } = contextoSimulado()

    expect(() => sonarClics(contexto, [1, instante])).toThrow(RangeError)
    expect(osciladores).toHaveLength(0)
  })

  it('rechaza más clics del tope', () => {
    expect(() => sonarClics(contextoSimulado().contexto, Array.from({ length: CLICS_MAXIMOS + 1 }, (_, i) => i))).toThrow(RangeError)
  })
})
