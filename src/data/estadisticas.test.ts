import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { crearBase, type BaseSolfa } from './base.ts'
import { fechaLocal, MINUTOS_POR_DIA, minutosDe, sumarMinutos } from './estadisticas.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-estadisticas-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

describe('fechaLocal (R-STAT-2)', () => {
  it('da AAAA-MM-DD con ceros', () => {
    expect(fechaLocal(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05')
  })

  it('usa la hora del dispositivo, no UTC: las 00:30 locales son de ese día', () => {
    expect(fechaLocal(new Date(2026, 11, 3, 0, 30))).toBe('2026-12-03')
  })

  it('las 23:59 locales siguen siendo de ese día', () => {
    expect(fechaLocal(new Date(2026, 11, 3, 23, 59, 59))).toBe('2026-12-03')
  })
})

describe('zona horaria de los tests', () => {
  it('va en Europe/Madrid: las 00:30 locales de diciembre son del día anterior en UTC', () => {
    expect(new Date(2026, 11, 3, 0, 30).toISOString().slice(0, 10)).toBe('2026-12-02')
  })
})

describe('minutosDe', () => {
  it('pasa milisegundos a minutos con decimales', () => {
    expect(minutosDe(90_000)).toBe(1.5)
    expect(minutosDe(0)).toBe(0)
  })
})

describe('sumarMinutos', () => {
  it('crea la fila si no existe', async () => {
    const base = baseDePrueba()
    await sumarMinutos(base, '2026-12-03', 'a', 2.5)

    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toEqual({ fecha: '2026-12-03', dispositivo: 'a', minutos: 2.5 })
  })

  it('acumula en la misma fecha y dispositivo, y separa por dispositivo y fecha', async () => {
    const base = baseDePrueba()
    await sumarMinutos(base, '2026-12-03', 'a', 1)
    await sumarMinutos(base, '2026-12-03', 'a', 2)
    await sumarMinutos(base, '2026-12-03', 'b', 4)
    await sumarMinutos(base, '2026-12-04', 'a', 8)

    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toMatchObject({ minutos: 3 })
    expect(await base.estadisticasDia.get(['2026-12-03', 'b'])).toMatchObject({ minutos: 4 })
    expect(await base.estadisticasDia.get(['2026-12-04', 'a'])).toMatchObject({ minutos: 8 })
  })

  it('acota el total del día a los minutos de un día', async () => {
    const base = baseDePrueba()
    await sumarMinutos(base, '2026-12-03', 'a', 1000)
    await sumarMinutos(base, '2026-12-03', 'a', 1000)
    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toMatchObject({ minutos: MINUTOS_POR_DIA })
    await sumarMinutos(base, '2026-12-03', 'a', 5)
    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toMatchObject({ minutos: MINUTOS_POR_DIA })
  })

  it('60 intentos de 1 segundo suman 1 minuto', async () => {
    const base = baseDePrueba()
    for (let i = 0; i < 60; i += 1) await sumarMinutos(base, '2026-12-03', 'a', 1 / 60)

    const fila = await base.estadisticasDia.get(['2026-12-03', 'a'])
    expect(fila?.minutos).toBe(1)
  })

  it('90 intentos de 10 segundos suman exactamente 15 minutos', async () => {
    const base = baseDePrueba()
    for (let i = 0; i < 90; i += 1) await sumarMinutos(base, '2026-12-03', 'a', minutosDe(10_000))

    const fila = await base.estadisticasDia.get(['2026-12-03', 'a'])
    expect(fila?.minutos).toBe(15)
  })

  it('los aportes muy pequeños no se pierden', async () => {
    const base = baseDePrueba()
    for (let i = 0; i < 5; i += 1) await sumarMinutos(base, '2026-12-03', 'a', 0.004)

    const fila = await base.estadisticasDia.get(['2026-12-03', 'a'])
    expect(fila?.minutos).toBeCloseTo(0.02, 10)
  })

  it('un valor previo corrupto cuenta como 0', async () => {
    const base = baseDePrueba()
    await base.estadisticasDia.put({ fecha: '2026-12-03', dispositivo: 'a', minutos: Number.NaN })
    await sumarMinutos(base, '2026-12-03', 'a', 2)

    expect(await base.estadisticasDia.get(['2026-12-03', 'a'])).toMatchObject({ minutos: 2 })
  })
})
