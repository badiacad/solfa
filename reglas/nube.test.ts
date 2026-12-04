import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import * as fs from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { DocumentosRemotos } from '../src/sync/documentos.ts'
import { clienteSobre } from '../src/sync/nube.ts'

const MARCADOR = '__UID_PROPIETARIO__'
const PROPIETARIO = 'uidPropietarioDePrueba'
const OTRO = 'uidOtraCuentaDePrueba'
const PROYECTO = 'demo-solfa'
const DISPOSITIVO = '123e4567-e89b-42d3-a456-426614174000'

const documentos: DocumentosRemotos = {
  usuario: { versionEsquema: 1, ajustes: [{ clave: 'idioma', valor: 'es', cambiadoEn: '2026-12-01T10:00:00.000Z' }] },
  progreso: { gtr: { elementos: [], lecciones: [] } },
  estadisticas: { '2026-12': { dias: [{ fecha: '2026-12-01', dispositivo: DISPOSITIVO, minutos: 5 }] } },
  puntosDebiles: { [DISPOSITIVO]: { puntos: [] } },
}

let entorno: RulesTestEnvironment

/** El `firestore()` del emulador es de `firebase/compat`; para el cliente es el mismo objeto que un `Firestore` modular. */
const comoFirestore = (db: unknown) => db as Firestore

const clienteDe = (uid: string | null) =>
  clienteSobre(async () => {
    const contexto = uid === null ? entorno.unauthenticatedContext() : entorno.authenticatedContext(uid)
    return { db: comoFirestore(contexto.firestore()), fs }
  })

beforeAll(async () => {
  const reglas = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').replaceAll(MARCADOR, PROPIETARIO)
  entorno = await initializeTestEnvironment({ projectId: PROYECTO, firestore: { rules: reglas } })
})

beforeEach(async () => {
  await entorno.clearFirestore()
})

afterAll(async () => {
  await entorno.cleanup()
})

describe('cliente de Firestore contra el emulador', () => {
  it('el propietario escribe y lee sus documentos', async () => {
    const cliente = clienteDe(PROPIETARIO)
    await cliente.escribir(PROPIETARIO, documentos)
    expect(await cliente.leer(PROPIETARIO)).toEqual(documentos)
  })

  it('las estadísticas se leen desde el mes mínimo: un mes reciente sí y uno anterior no', async () => {
    const cliente = clienteDe(PROPIETARIO)
    const dias = documentos.estadisticas?.['2026-12']
    await cliente.escribir(PROPIETARIO, { estadisticas: { '2017-01': dias!, '2016-12': dias! } })
    const leido = await cliente.leer(PROPIETARIO, new Date(2026, 11, 3))
    expect(Object.keys(leido.estadisticas ?? {})).toEqual(['2017-01'])
  })

  it('otra cuenta recibe permiso al leer y al escribir', async () => {
    await clienteDe(PROPIETARIO).escribir(PROPIETARIO, documentos)
    const otro = clienteDe(OTRO)
    await expect(otro.leer(PROPIETARIO)).rejects.toMatchObject({ codigo: 'permiso' })
    await expect(otro.escribir(PROPIETARIO, documentos)).rejects.toMatchObject({ codigo: 'permiso' })
  })

  it('sin sesión recibe permiso al leer y al escribir', async () => {
    await clienteDe(PROPIETARIO).escribir(PROPIETARIO, documentos)
    const anonimo = clienteDe(null)
    await expect(anonimo.leer(PROPIETARIO)).rejects.toMatchObject({ codigo: 'permiso' })
    await expect(anonimo.escribir(PROPIETARIO, documentos)).rejects.toMatchObject({ codigo: 'permiso' })
  })
})
