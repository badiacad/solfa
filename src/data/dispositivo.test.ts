import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { crearBase, type BaseSolfa } from './base.ts'
import { EQUIPO_PREDETERMINADO, idDispositivo, idEquipoAudio } from './dispositivo.ts'

let contador = 0
const abiertas: BaseSolfa[] = []

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-dispositivo-${contador}`)
  abiertas.push(base)
  return base
}

afterEach(async () => {
  await Promise.all(abiertas.splice(0).map((base) => base.delete()))
})

describe('idDispositivo', () => {
  it('se crea la primera vez y después es siempre el mismo', async () => {
    const base = baseDePrueba()
    let creados = 0
    const crearId = () => `id-${++creados}`

    expect(await idDispositivo(base, crearId)).toBe('id-1')
    expect(await idDispositivo(base, crearId)).toBe('id-1')
    expect(await base.dispositivo.count()).toBe(1)
  })

  it('dos peticiones a la vez crean un solo dispositivo', async () => {
    const base = baseDePrueba()

    const [a, b] = await Promise.all([idDispositivo(base), idDispositivo(base)])

    expect(a).toBe(b)
    expect(await base.dispositivo.count()).toBe(1)
  })

  it('por defecto es un UUID', async () => {
    expect(await idDispositivo(baseDePrueba())).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe('idEquipoAudio', () => {
  it('sin nombre de micrófono es el predeterminado', async () => {
    expect(await idEquipoAudio('')).toBe(EQUIPO_PREDETERMINADO)
    expect(await idEquipoAudio('   ')).toBe(EQUIPO_PREDETERMINADO)
  })

  it('el mismo micrófono da siempre la misma huella corta, y otro da otra', async () => {
    const movil = await idEquipoAudio('Micrófono interno')

    expect(movil).toMatch(/^[0-9a-f]{16}$/)
    expect(await idEquipoAudio('Micrófono interno')).toBe(movil)
    expect(await idEquipoAudio('Auriculares Bluetooth')).not.toBe(movil)
  })
})
