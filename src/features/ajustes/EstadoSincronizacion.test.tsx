// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import type { i18n } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseSolfa } from '../../data/base.ts'
import { ProveedorBase } from '../../data/BaseContexto.tsx'
import { CLAVE_ESTADO_SINCRONIZACION, type EstadoSincronizacion } from '../../data/esquema.ts'
import { iniciarIdiomas } from '../../i18n/idiomas.ts'
import type { ConfiguracionFirebase } from '../../sync/configuracion.ts'
import type { ProveedorSesion, UsuarioSesion } from '../../sync/sesion.ts'
import { SincronizacionProvider, type DependenciasSincronizacionContexto } from '../../sync/SincronizacionContexto.tsx'
import type { ResultadoSincronizacion } from '../../sync/sincronizar.ts'
import { FilaEstadoSincronizacion } from './EstadoSincronizacion.tsx'

const CONFIGURACION: ConfiguracionFirebase = { apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' }
const CORREO = 'ana@ejemplo.test'
const USUARIO: UsuarioSesion = { uid: 'uid-secreto', cuenta: { nombre: 'Ana', correo: CORREO } }

let idiomas: i18n
let contador = 0
const abiertas: BaseSolfa[] = []

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  await idiomas.changeLanguage('es')
  await Promise.all(abiertas.splice(0).map(async (base) => {
    base.close()
    await base.delete()
  }))
})

function baseDePrueba(): BaseSolfa {
  contador += 1
  const base = crearBase(`solfa-estado-sincronizacion-${contador}`)
  abiertas.push(base)
  return base
}

function filaConDatos(cambios: Partial<EstadoSincronizacion>): EstadoSincronizacion {
  return { clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: false, cambiadoEn: new Date().toISOString(), ...cambios }
}

/** Sesión y sincronización falsas: el proveedor solo avisa de un usuario y el sincronizador devuelve lo que se le diga. */
function dependenciasFalsas(sincronizar: () => Promise<ResultadoSincronizacion>): Partial<DependenciasSincronizacionContexto> {
  const proveedor: ProveedorSesion = {
    observar: vi.fn((alCambiar) => {
      alCambiar(USUARIO)
      return () => {}
    }),
    entrarConVentana: vi.fn(async () => {}),
    entrarConRedireccion: vi.fn(async () => {}),
    salir: vi.fn(async () => {}),
  }
  return {
    configuracion: CONFIGURACION,
    cargarProveedor: vi.fn(async () => proveedor),
    crearNube: vi.fn(() => ({}) as never),
    crearSincronizador: (() => ({ sincronizar, descartar: () => {} })) as never,
    candado: (tarea) => tarea(),
    enLinea: () => true,
  }
}

function pintar(base: BaseSolfa, dependencias: Partial<DependenciasSincronizacionContexto>) {
  return render(
    <I18nextProvider i18n={idiomas}>
      <ProveedorBase base={base}>
        <SincronizacionProvider dependencias={dependencias}>
          <FilaEstadoSincronizacion />
        </SincronizacionProvider>
      </ProveedorBase>
    </I18nextProvider>,
  )
}

const TERMINA_BIEN = async (): Promise<ResultadoSincronizacion> => ({ resultado: 'ok' })

describe('FilaEstadoSincronizacion', () => {
  it('sin cuenta invita a entrar y no es un aviso', async () => {
    pintar(baseDePrueba(), { configuracion: null })

    const frase = await screen.findByText('Entra con tu cuenta para tener tu progreso en todos tus dispositivos')
    expect(frase.getAttribute('role')).toBeNull()
    expect(screen.getByText('Copias y sincronización')).toBeTruthy()
  })

  it('con cuenta y un error guardado lo dice traducido, como estado y sin datos de la cuenta', async () => {
    const base = baseDePrueba()
    await base.sincronizacion.put(filaConDatos({ ultimoError: 'permiso' }))
    const { container } = pintar(base, dependenciasFalsas(TERMINA_BIEN))

    const aviso = await screen.findByRole('status')
    expect(aviso.textContent).toBe('No se ha podido guardar en tu cuenta. Vuelve a entrar o revisa las reglas.')
    expect(aviso.className).toContain('text-aviso')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(container.textContent).not.toContain(CORREO)
    expect(container.textContent).not.toContain(USUARIO.uid)
  })

  it('mientras sincroniza dice "Sincronizando…"', async () => {
    const base = baseDePrueba()
    await base.sincronizacion.put(filaConDatos({ pendiente: true }))
    pintar(base, dependenciasFalsas(() => new Promise<ResultadoSincronizacion>(() => {})))

    expect(await screen.findByText('Sincronizando…')).toBeTruthy()
  })

  it('con la sincronización de hoy muestra la hora', async () => {
    const base = baseDePrueba()
    await base.sincronizacion.put(filaConDatos({ ultimaSincronizacion: new Date().toISOString() }))
    pintar(base, dependenciasFalsas(TERMINA_BIEN))

    expect(await screen.findByText(/^Sincronizado a las \d{2}:\d{2}$/)).toBeTruthy()
  })

  it('se actualiza solo al cambiar la fila y sigue el idioma de la app', async () => {
    const base = baseDePrueba()
    await idiomas.changeLanguage('ca')
    pintar(base, dependenciasFalsas(TERMINA_BIEN))
    expect(await screen.findByText('Encara no s\'ha sincronitzat')).toBeTruthy()

    await act(async () => {
      await base.sincronizacion.put(filaConDatos({ pendiente: true }))
    })

    await waitFor(() => expect(screen.getByText('Hi ha canvis per pujar')).toBeTruthy())
  })

  it('si falla la lectura de la fila no afirma nada', async () => {
    const base = baseDePrueba()
    vi.spyOn(base.sincronizacion, 'get').mockRejectedValue(new Error('fallo de lectura'))
    const { container } = pintar(base, dependenciasFalsas(TERMINA_BIEN))

    await screen.findByText('Copias y sincronización')
    await new Promise((resolver) => setTimeout(resolver, 50))
    expect(screen.queryByText('Aún no se ha sincronizado')).toBeNull()
    expect(container.querySelector('span.text-secundario')).toBeNull()
  })

  it('en catalán la fecha de otro día con día 1 u 11 no lleva artículo roto', async () => {
    await idiomas.changeLanguage('ca')

    expect(idiomas.t('ajustes.sincronizacionEstado.sincronizadoOtroDia', { fecha: '1 de gener' })).toBe('Sincronitzat: 1 de gener')
    expect(idiomas.t('ajustes.sincronizacionEstado.sincronizadoOtroDia', { fecha: '11 de gener' })).toBe('Sincronitzat: 11 de gener')
  })
})
