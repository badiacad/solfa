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
import type { UltimaOida } from '../../juego/motorPractica.ts'
import { Juego, TeEspero } from './Juego.tsx'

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
    // Los ejercicios del temario no llevan acompañamiento (V4.8b2).
    expect(screen.queryByRole('region', { name: 'Sonido' })).toBeNull()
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

const ID_OBRA = 'obra.oda-a-la-alegria.gtr'

/** Una obra con su lista de notas y 2 estrellas, en una base sin lecciones. */
async function baseConObra(conLista = true): Promise<BaseSolfa> {
  contador += 1
  const base = crearBase(`solfa-juego-${contador}`)
  abiertas.push(base)
  if (conLista) {
    await base.listasNotas.put({
      id: ID_OBRA,
      tempo: [{ pulso: 0, ppm: 90 }],
      compas: [{ pulso: 0, numerador: 4, denominador: 4 }],
      notas: [{ i: 0, midi: 64, inicio: 0, duracion: 1, compas: 1, cuerda: 1, traste: 0 }],
    })
  }
  await base.elementos.put({ id: ID_OBRA, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'obra', listaNotas: ID_OBRA })
  await base.progresoElementos.put({ elemento: ID_OBRA, instrumento: 'gtr', mejorPuntuacion: 80, mejoresEstrellas: 2, superado: true, cambiadoEn: '2026-12-04T10:00:00Z' })
  return base
}

describe('Juego con una obra', () => {
  it('se toca sin bloqueo: título de la obra, sus estrellas, selector de modo y salida a su ficha', async () => {
    pintar(await baseConObra(), ID_OBRA, false)

    expect(await screen.findByRole('heading', { level: 1, name: 'Oda a la alegría' })).toBeTruthy()
    expect(screen.getByRole('img', { name: '2 estrellas de 3' })).toBeTruthy()
    expect(screen.queryByText(BLOQUEADA)).toBeNull()
    expect(screen.getByRole('radio', { name: 'Actuación' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Salir del ejercicio' }).getAttribute('href')).toBe(`#/obra/${ID_OBRA}`)
    // Lleva el panel «Sonido» del acompañamiento; sin su MusicXML guardado, avisa y se toca en silencio (V4.8b2).
    expect(screen.getByRole('region', { name: 'Sonido' })).toBeTruthy()
    expect(await screen.findByText('No se ha podido preparar el acompañamiento. Puedes tocar igual, sin él.')).toBeTruthy()
  })

  it('una obra cuyo elemento es un ejercicio, o de otro instrumento, dice que no existe', async () => {
    const base = await baseConObra()
    await base.elementos.put({ id: ID_OBRA, paquete: 'gtr.g1', instrumento: 'gtr', grado: 1, tipo: 'ejercicio', listaNotas: ID_OBRA })
    pintar(base, ID_OBRA, false)
    expect(await screen.findByText('Este ejercicio no existe.')).toBeTruthy()
    cleanup()

    const otra = await baseConObra()
    const idBajo = 'obra.oda-a-la-alegria.baj'
    await otra.elementos.put({ id: idBajo, paquete: 'baj.g1', instrumento: 'baj', grado: 1, tipo: 'obra', listaNotas: ID_OBRA })
    pintar(otra, idBajo, false)
    expect(await screen.findByText('Este ejercicio no existe.')).toBeTruthy()
  })

  it('una obra desconocida o sin lista de notas dice que no existe', async () => {
    pintar(await baseConObra(false), ID_OBRA, false)

    expect(await screen.findByText('Este ejercicio no existe.')).toBeTruthy()
  })
})

describe('«Te espero» (V4.11)', () => {
  const esperada = { i: 0, midi: 64, inicio: 0, duracion: 1, cuerda: 1, traste: 0, compas: 1 }

  it('en la barra muestra la nota, la cuerda y el traste, y el «Ha sonado» con su consejo', () => {
    const ultimaOida = { midi: 65, resultado: 'mala', esperada } as unknown as UltimaOida
    const { container } = render(
      <I18nextProvider i18n={idiomas}>
        <footer>
          <TeEspero variante="barra" esperada={esperada} ultimaOida={ultimaOida} />
        </footer>
      </I18nextProvider>,
    )

    const barra = container.querySelector('footer')
    expect(barra?.textContent).toContain('Te espero: Mi · cuerda 1 · traste 0')
    expect(screen.getByRole('status').textContent).toContain('Ha sonado')
  })

  it('sin otra nota sonada no hay «Ha sonado»', () => {
    render(
      <I18nextProvider i18n={idiomas}>
        <TeEspero variante="barra" esperada={esperada} ultimaOida={null} />
      </I18nextProvider>,
    )
    expect(screen.queryByRole('status')).toBeNull()
  })
})
