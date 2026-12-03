import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const MARCADOR = '__UID_PROPIETARIO__'
const PROPIETARIO = 'uid-propietario-de-prueba'
const OTRO = 'uid-otra-cuenta-de-prueba'
const PROYECTO = 'demo-solfa'
const DISPOSITIVO = '123e4567-e89b-42d3-a456-426614174000'
const RUTAS_BAJO_USUARIO = ['progreso/gtr', 'estadisticas/2026-12', `puntosDebiles/${DISPOSITIVO}`]
const RUTAS_CON_ID_INVALIDO = [
  'progreso/guitarra',
  'progreso/GTR',
  'estadisticas/2026-13',
  'estadisticas/2026-12-01',
  'puntosDebiles/dispositivo-1',
  `puntosDebiles/${DISPOSITIVO.toUpperCase()}`,
]

let entorno: RulesTestEnvironment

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

describe('reglas de Firestore', () => {
  it('el propietario lee y escribe su documento raíz', async () => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertSucceeds(setDoc(doc(db, 'usuarios', PROPIETARIO), { a: 1 }))
    await assertSucceeds(getDoc(doc(db, 'usuarios', PROPIETARIO)))
  })

  it.each(RUTAS_BAJO_USUARIO)('el propietario lee y escribe usuarios/{uid}/%s', async (ruta) => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertSucceeds(setDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`), { a: 1 }))
    await assertSucceeds(getDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`)))
  })

  it('otra cuenta autenticada no lee ni escribe el documento raíz del propietario', async () => {
    await entorno.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', PROPIETARIO), { a: 1 })
    })
    const db = entorno.authenticatedContext(OTRO).firestore()
    await assertFails(getDoc(doc(db, 'usuarios', PROPIETARIO)))
    await assertFails(setDoc(doc(db, 'usuarios', PROPIETARIO), { a: 2 }))
  })

  it.each(RUTAS_BAJO_USUARIO)('otra cuenta autenticada no lee ni escribe usuarios/{propietario}/%s', async (ruta) => {
    await entorno.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), `usuarios/${PROPIETARIO}/${ruta}`), { a: 1 })
    })
    const db = entorno.authenticatedContext(OTRO).firestore()
    await assertFails(getDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`)))
    await assertFails(setDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`), { a: 2 }))
  })

  it('otra cuenta autenticada no puede crear su documento raíz', async () => {
    const db = entorno.authenticatedContext(OTRO).firestore()
    await assertFails(setDoc(doc(db, 'usuarios', OTRO), { a: 1 }))
  })

  it.each(RUTAS_BAJO_USUARIO)('otra cuenta autenticada no puede crear usuarios/{otra}/%s', async (ruta) => {
    const db = entorno.authenticatedContext(OTRO).firestore()
    await assertFails(setDoc(doc(db, `usuarios/${OTRO}/${ruta}`), { a: 1 }))
  })

  it('sin sesión se rechaza el documento raíz', async () => {
    const db = entorno.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, 'usuarios', PROPIETARIO)))
    await assertFails(setDoc(doc(db, 'usuarios', PROPIETARIO), { a: 1 }))
  })

  it.each(RUTAS_BAJO_USUARIO)('sin sesión se rechaza usuarios/{propietario}/%s', async (ruta) => {
    await entorno.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), `usuarios/${PROPIETARIO}/${ruta}`), { a: 1 })
    })
    const db = entorno.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`)))
    await assertFails(setDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`), { a: 2 }))
  })

  it.each(RUTAS_CON_ID_INVALIDO)('el propietario recibe rechazo con un id inválido en usuarios/{uid}/%s', async (ruta) => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(setDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`), { a: 1 }))
    await assertFails(getDoc(doc(db, `usuarios/${PROPIETARIO}/${ruta}`)))
  })

  it('una ruta fuera de usuarios se rechaza, también al propietario', async () => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(getDoc(doc(db, 'otros', 'x')))
    await assertFails(setDoc(doc(db, 'otros', 'x'), { a: 1 }))
  })

  it('el propietario no lee ni escribe el documento raíz de usuarios/{otro}', async () => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(getDoc(doc(db, 'usuarios', OTRO)))
    await assertFails(setDoc(doc(db, 'usuarios', OTRO), { a: 1 }))
  })

  it.each(RUTAS_BAJO_USUARIO)('el propietario no lee ni escribe usuarios/{otro}/%s', async (ruta) => {
    await entorno.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), `usuarios/${OTRO}/${ruta}`), { a: 1 })
    })
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(getDoc(doc(db, `usuarios/${OTRO}/${ruta}`)))
    await assertFails(setDoc(doc(db, `usuarios/${OTRO}/${ruta}`), { a: 1 }))
  })

  it('el propietario no escribe en subcolecciones no previstas', async () => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(setDoc(doc(db, `usuarios/${PROPIETARIO}/otra/x`), { a: 1 }))
    await assertFails(getDoc(doc(db, `usuarios/${PROPIETARIO}/otra/x`)))
  })

  it('otra cuenta no lista usuarios, ni consulta progreso en grupo, ni borra al propietario', async () => {
    await entorno.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', PROPIETARIO), { a: 1 })
    })
    const db = entorno.authenticatedContext(OTRO).firestore()
    await assertFails(getDocs(collection(db, 'usuarios')))
    await assertFails(getDocs(collectionGroup(db, 'progreso')))
    await assertFails(deleteDoc(doc(db, 'usuarios', PROPIETARIO)))
  })

  it('el propietario tampoco puede listar usuarios', async () => {
    const db = entorno.authenticatedContext(PROPIETARIO).firestore()
    await assertFails(getDocs(collection(db, 'usuarios')))
  })
})
