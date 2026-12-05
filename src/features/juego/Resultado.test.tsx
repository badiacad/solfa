// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { IntentoGuardado } from '../../data/intentos.ts'
import type { Puntuacion } from '../../evaluacion/puntuacion.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import type { CategoriaResultado } from '../../juego/categoria.ts'
import { Resultado } from './Resultado.tsx'
import type { FinalActuacion } from './useActuacion.ts'
import type { DatosEjercicio, DatosObra } from './useEjercicio.ts'

let idiomas: i18n

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(cleanup)

const DATOS: DatosEjercicio = {
  tipo: 'ejercicio',
  id: 'gtr.g1.e01',
  leccion: 'gtr.g1.l01',
  numeroLeccion: 1,
  numero: 1,
  total: 3,
  estadoLeccion: 'abierta',
  objetivo: 2,
  siguiente: 'gtr.g1.e02',
  lista: { id: 'gtr.g1.e01', tempo: [{ pulso: 0, ppm: 60 }], compas: [{ pulso: 0, numerador: 4, denominador: 4 }], notas: [] },
}

const SIN_CUENTAS: Record<CategoriaResultado, number> = { aTiempo: 0, acierto: 0, atrasada: 0, adelantada: 0, fallo: 0, noTocada: 0 }

function puntuacion(cambios: Partial<Puntuacion> = {}): Puntuacion {
  return { total: 90, notas: 90, ritmo: 90, ritmoPuntuado: true, estrellas: 3, ...cambios }
}

function guardado(cambios: Partial<IntentoGuardado> = {}): IntentoGuardado {
  return { id: 'i1', objetivo: 2, estrellasAntes: 0, mejoresEstrellas: 0, objetivoConseguido: true, leccionesSuperadas: [], ...cambios }
}

/** `a` está antes que `b` en la página. */
function antes(a: Element, b: Element): boolean {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
}

function textoDeEstado(): string {
  return screen
    .getAllByRole('status')
    .map((estado) => estado.textContent ?? '')
    .join(' ')
}

function pintar(final: FinalActuacion, alRepetir = vi.fn(), datos: DatosEjercicio | DatosObra = DATOS) {
  render(
    <I18nextProvider i18n={idiomas}>
      <Resultado datos={datos} final={final} alRepetir={alRepetir} />
    </I18nextProvider>,
  )
  return alRepetir
}

describe('Resultado (P8)', () => {
  it('con el objetivo conseguido, enseña la puntuación y seguir va antes que repetir', () => {
    pintar({ puntuacion: puntuacion(), cuentas: { ...SIN_CUENTAS, aTiempo: 8 }, guardado: guardado() })

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Puntuación 90')
    const seguir = screen.getByRole('link', { name: /siguiente/i })
    expect(seguir.getAttribute('href')).toContain('gtr.g1.e02')
    expect(antes(seguir, screen.getByRole('button', { name: /repetir/i }))).toBe(true)
    expect(textoDeEstado()).toContain('Objetivo ★★ conseguido')
  })

  it('desde la prueba de nivel no ofrece el siguiente ejercicio: vuelve a la prueba', () => {
    pintar({ puntuacion: puntuacion(), cuentas: SIN_CUENTAS, guardado: guardado() }, vi.fn(), { ...DATOS, pruebaId: 'gtr.g1.prueba' })

    expect(screen.queryByRole('link', { name: /siguiente/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /volver a la lección/i })).toBeNull()
    const volver = screen.getAllByRole('link', { name: /volver a la prueba/i })
    expect(volver.length).toBeGreaterThan(0)
    for (const enlace of volver) expect(enlace.getAttribute('href')).toBe('#/prueba/gtr.g1.prueba')
  })

  it('sin llegar al objetivo, repetir va primero y avisa al pulsarlo', () => {
    const alRepetir = pintar({
      puntuacion: puntuacion({ total: 40, notas: 40, ritmo: 40, estrellas: 1 }),
      cuentas: { ...SIN_CUENTAS, fallo: 4, aTiempo: 4 },
      guardado: guardado({ objetivoConseguido: false }),
    })

    const repetir = screen.getByRole('button', { name: /repetir/i })
    // El último "volver a la lección" es el de las acciones; el primero, la cabecera.
    const volver = screen.getAllByRole('link', { name: /volver a la lección/i }).at(-1)
    expect(volver && antes(repetir, volver)).toBe(true)
    expect(textoDeEstado()).toContain('aún no lo tienes')
    fireEvent.click(repetir)
    expect(alRepetir).toHaveBeenCalledTimes(1)
  })

  it('manda el objetivo que calculó el guardado, aunque la lección diga otro (R-PROG-2)', () => {
    pintar({ puntuacion: puntuacion(), cuentas: SIN_CUENTAS, guardado: guardado({ objetivo: 3 }) })

    expect(textoDeEstado()).toContain('Objetivo ★★★ conseguido')
  })

  it('sin calibración, el ritmo no aparece en el desglose y se ofrece calibrar (R-CAL-4)', () => {
    pintar({ puntuacion: puntuacion({ ritmoPuntuado: false, ritmo: 0 }), cuentas: { ...SIN_CUENTAS, acierto: 8 }, guardado: guardado() })

    expect(screen.queryByRole('progressbar', { name: /ritmo/i })).toBeNull()
    expect(screen.getByRole('link', { name: /calibrar/i }).getAttribute('href')).toContain('calibracion')
  })

  it('si no se pudo guardar, avisa y usa el objetivo de la lección', () => {
    pintar({ puntuacion: puntuacion({ estrellas: 1, total: 50 }), cuentas: SIN_CUENTAS, guardado: null })

    const estado = screen.getAllByRole('status').map((nodo) => nodo.textContent ?? '').join(' ')
    expect(estado).toMatch(/guard/i)
    expect(estado).toContain('★★')
  })

  it('avisa si este intento supera la lección', () => {
    pintar({ puntuacion: puntuacion(), cuentas: SIN_CUENTAS, guardado: guardado({ leccionesSuperadas: ['gtr.g1.l01'] }) })

    expect(screen.getAllByRole('status').some((estado) => /lección/i.test(estado.textContent ?? ''))).toBe(true)
  })

  it('el recuento solo muestra las categorías que tienen notas', () => {
    pintar({ puntuacion: puntuacion(), cuentas: { ...SIN_CUENTAS, aTiempo: 5, fallo: 1 }, guardado: guardado() })

    const lineas = [...screen.getByRole('list').querySelectorAll('li')].map((li) => li.textContent)
    expect(lineas).toEqual(['✓5 a tiempo', '✕1 nota equivocada'])
  })

  describe('de una obra', () => {
    const OBRA: DatosObra = { tipo: 'obra', id: 'obra.oda-a-la-alegria.gtr', titulo: 'Oda a la alegría', grado: 1, estrellas: 1, lista: DATOS.lista }

    it('vuelve a la obra, sin siguiente ejercicio, sin lección superada y con las mejores estrellas', () => {
      pintar({ puntuacion: puntuacion({ estrellas: 2 }), cuentas: SIN_CUENTAS, guardado: guardado({ mejoresEstrellas: 2 }) }, vi.fn(), OBRA)

      expect(screen.queryByRole('link', { name: /siguiente/i })).toBeNull()
      expect(screen.queryByRole('link', { name: /volver a la lección/i })).toBeNull()
      const volver = screen.getAllByRole('link', { name: 'Volver a la obra' })
      expect(volver.length).toBeGreaterThan(1)
      for (const enlace of volver) expect(enlace.getAttribute('href')).toBe('#/obra/obra.oda-a-la-alegria.gtr')
      expect(textoDeEstado()).toContain('Tus estrellas en esta obra: ★★')
      expect(textoDeEstado()).not.toMatch(/objetivo|lección superada/i)
    })

    it('no baja las estrellas de la obra si este intento saca menos', () => {
      pintar({ puntuacion: puntuacion({ estrellas: 0 }), cuentas: SIN_CUENTAS, guardado: guardado({ estrellasAntes: 3, mejoresEstrellas: 3 }) }, vi.fn(), { ...OBRA, estrellas: 3 })

      expect(textoDeEstado()).toContain('★★★')
    })

    it('si no se pudo guardar, enseña las estrellas que tenía y no las de este intento', () => {
      pintar({ puntuacion: puntuacion({ estrellas: 3 }), cuentas: SIN_CUENTAS, guardado: null }, vi.fn(), OBRA)

      expect(textoDeEstado()).toContain('Tus estrellas en esta obra: ★')
      expect(textoDeEstado()).not.toContain('★★')
    })

    it('repetir sigue disponible y, si no se pudo guardar, avisa', () => {
      const alRepetir = pintar({ puntuacion: puntuacion(), cuentas: SIN_CUENTAS, guardado: null }, vi.fn(), OBRA)

      fireEvent.click(screen.getByRole('button', { name: /repetir/i }))
      expect(alRepetir).toHaveBeenCalledTimes(1)
      expect(textoDeEstado()).toMatch(/guard/i)
    })
  })
})
