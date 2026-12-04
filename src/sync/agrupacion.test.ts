import { describe, expect, it, vi } from 'vitest'
import { crearAgrupador } from './agrupacion.ts'

const INTERVALO = 1000

/** Reloj y temporizador manuales: el test decide cuándo pasa el tiempo. */
function montar(ejecutar: () => Promise<string> = async () => 'hecho') {
  let reloj = 0
  const temporizadores = new Map<number, { cuando: number; alCumplir: () => void }>()
  let siguiente = 0
  const cancelados: number[] = []
  const ejecutarEspia = vi.fn(ejecutar)
  const agrupador = crearAgrupador({
    intervaloMs: INTERVALO,
    ahora: () => reloj,
    temporizar: (alCumplir, ms) => {
      const id = ++siguiente
      temporizadores.set(id, { cuando: reloj + ms, alCumplir })
      return () => {
        cancelados.push(id)
        temporizadores.delete(id)
      }
    },
    ejecutar: ejecutarEspia,
  })
  const retroceder = (ms: number) => {
    reloj -= ms
  }
  const avanzar = (ms: number) => {
    reloj += ms
    for (const [id, { cuando, alCumplir }] of [...temporizadores]) {
      if (cuando <= reloj) {
        temporizadores.delete(id)
        alCumplir()
      }
    }
  }
  return { agrupador, ejecutar: ejecutarEspia, avanzar, retroceder, temporizadores, cancelados }
}

describe('crearAgrupador', () => {
  it('si el reloj retrocede, la espera no pasa de un intervalo', async () => {
    const { agrupador, retroceder, temporizadores } = montar()
    await agrupador.pedir()
    retroceder(5 * INTERVALO)

    void agrupador.pedir()

    expect([...temporizadores.values()].map(({ cuando }) => cuando - -5 * INTERVALO)).toEqual([INTERVALO])
  })

  it('la primera petición sale al momento', async () => {
    const { agrupador, ejecutar } = montar()

    await expect(agrupador.pedir()).resolves.toBe('hecho')

    expect(ejecutar).toHaveBeenCalledTimes(1)
  })

  it('las peticiones de antes del intervalo se agrupan en una que sale al cumplirse', async () => {
    const { agrupador, ejecutar, avanzar } = montar()
    await agrupador.pedir()

    const pedidas = [agrupador.pedir(), agrupador.pedir(), agrupador.pedir()]
    avanzar(INTERVALO - 1)
    expect(ejecutar).toHaveBeenCalledTimes(1)
    avanzar(1)

    expect(ejecutar).toHaveBeenCalledTimes(2)
    expect(await Promise.all(pedidas)).toEqual(['hecho', 'hecho', 'hecho'])
    expect(pedidas[0]).toBe(pedidas[1])
  })

  it('el intervalo se cuenta desde la última salida, también la agrupada', async () => {
    const { agrupador, ejecutar, avanzar } = montar()
    await agrupador.pedir()
    const agrupada = agrupador.pedir()
    avanzar(INTERVALO)
    await agrupada

    const otra = agrupador.pedir()
    avanzar(INTERVALO - 1)
    expect(ejecutar).toHaveBeenCalledTimes(2)
    avanzar(1)

    await otra
    expect(ejecutar).toHaveBeenCalledTimes(3)
  })

  it('pasado el intervalo, una petición nueva sale al momento', async () => {
    const { agrupador, ejecutar, avanzar, temporizadores } = montar()
    await agrupador.pedir()
    avanzar(INTERVALO)

    await agrupador.pedir()

    expect(ejecutar).toHaveBeenCalledTimes(2)
    expect(temporizadores.size).toBe(0)
  })

  it('cancelar corta el temporizador y resuelve con undefined a quien esperaba', async () => {
    const { agrupador, ejecutar, avanzar, cancelados } = montar()
    await agrupador.pedir()
    const agrupada = agrupador.pedir()

    agrupador.cancelar()
    avanzar(INTERVALO * 2)

    await expect(agrupada).resolves.toBeUndefined()
    expect(cancelados).toHaveLength(1)
    expect(ejecutar).toHaveBeenCalledTimes(1)
  })

  it('cancelar sin petición agrupada no hace nada, y después se puede volver a pedir', async () => {
    const { agrupador, ejecutar, avanzar } = montar()
    agrupador.cancelar()
    await agrupador.pedir()
    agrupador.cancelar()

    const siguiente = agrupador.pedir()
    avanzar(INTERVALO)

    await siguiente
    expect(ejecutar).toHaveBeenCalledTimes(2)
  })

  it('tras cancelar, una nueva petición vuelve a agruparse', async () => {
    const { agrupador, ejecutar, avanzar } = montar()
    await agrupador.pedir()
    void agrupador.pedir()
    agrupador.cancelar()

    const nueva = agrupador.pedir()
    avanzar(INTERVALO)

    await expect(nueva).resolves.toBe('hecho')
    expect(ejecutar).toHaveBeenCalledTimes(2)
  })

  it('si lo ejecutado rechaza, rechaza a quien pidió esa salida', async () => {
    const { agrupador } = montar(async () => Promise.reject(new Error('fallo')))

    await expect(agrupador.pedir()).rejects.toThrow('fallo')
  })
})
