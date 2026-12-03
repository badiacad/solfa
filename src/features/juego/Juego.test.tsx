// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { cleanup, render, screen } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ID_PRUEBA_ACTUAL } from '../../contenido/catalogoActual.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import { Juego } from './Juego.tsx'

// La pista se dibuja con PixiJS, que no hace falta (ni funciona) en jsdom.
vi.mock('./Lienzo.tsx', () => ({ Lienzo: () => null }))

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  await Promise.all(
    abiertas.splice(0).map(async (base) => {
      base.close()
      await base.delete()
    }),
  )
})

const BLOQUEADA = 'Esta lección se abre al superar la anterior.'
const EJERCICIO_BLOQUEADO = 'gtr.g1.e02'
const EJERCICIO_FUERA_DE_PRUEBA = 'gtr.g1.e03'

/** Tres lecciones: la 1 abierta y la 2 y la 3 bloqueadas; la prueba guardada solo incluye el ejercicio de la 2. */
async function baseConLeccionBloqueada(conPrueba = true): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-juego-${contador}`)
  abiertas.push(base)
  const leccion = (orden: number, elemento: string) => ({
    id: `gtr.g1.l0${orden}`,
    paquete: 'gtr.g1',
    instrumento: 'gtr' as const,
    grado: 1,
    orden,
    claveTitulo: `l0${orden}.titulo`,
    objetivoEstrellas: 2,
    elementos: [elemento],
  })
  await base.lecciones.bulkPut([leccion(1, 'gtr.g1.e01'), leccion(2, EJERCICIO_BLOQUEADO), leccion(3, EJERCICIO_FUERA_DE_PRUEBA)])
  for (const id of [EJERCICIO_BLOQUEADO, EJERCICIO_FUERA_DE_PRUEBA]) {
    await base.listasNotas.put({
      id,
      tempo: [{ pulso: 0, ppm: 60 }],
      compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
      notas: [{ i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 }],
    })
  }
  if (conPrueba) {
    await base.pruebasNivel.put({
      id: ID_PRUEBA_ACTUAL,
      paquete: 'gtr.g1',
      instrumento: 'gtr',
      grado: 1,
      elementos: [EJERCICIO_BLOQUEADO],
      objetivoEstrellas: 2,
    })
  }
  return base
}

function pintar(base: BaseSolfa, id: string, modoPrueba: boolean) {
  return render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <Juego id={id} actuacion={modoPrueba} modoPrueba={modoPrueba} />
      </ProveedorBase>
    </I18nextProvider>,
  )
}

describe('Juego y la lección bloqueada', () => {
  it('fuera de la prueba, un ejercicio de una lección bloqueada muestra el aviso', async () => {
    pintar(await baseConLeccionBloqueada(), EJERCICIO_BLOQUEADO, false)

    expect(await screen.findByText(BLOQUEADA)).toBeTruthy()
  })

  it('en modo prueba, un ejercicio de la prueba se toca aunque su lección esté bloqueada: sin selector de modo y se sale a la prueba', async () => {
    pintar(await baseConLeccionBloqueada(), EJERCICIO_BLOQUEADO, true)

    const salir = await screen.findByRole('link', { name: 'Salir del ejercicio' })
    expect(screen.queryByText(BLOQUEADA)).toBeNull()
    expect(salir.getAttribute('href')).toBe('#/prueba/gtr.g1.prueba')
    expect(screen.queryByRole('group', { name: 'Modo' })).toBeNull()
  })

  it('con /prueba, un ejercicio que no es de la prueba sigue bloqueado', async () => {
    pintar(await baseConLeccionBloqueada(), EJERCICIO_FUERA_DE_PRUEBA, true)

    expect(await screen.findByText(BLOQUEADA)).toBeTruthy()
  })

  it('con /prueba y sin prueba en la base, el ejercicio sigue bloqueado', async () => {
    pintar(await baseConLeccionBloqueada(false), EJERCICIO_BLOQUEADO, true)

    expect(await screen.findByText(BLOQUEADA)).toBeTruthy()
  })
})
