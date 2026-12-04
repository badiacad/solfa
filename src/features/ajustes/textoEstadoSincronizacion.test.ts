import { describe, expect, it } from 'vitest'
import { CLAVE_ESTADO_SINCRONIZACION, type CodigoErrorSincronizacion, type EstadoSincronizacion } from '../../data/esquema.ts'
import type { EstadoSesion, SituacionSincronizacion } from '../../sync/SincronizacionContexto.tsx'
import { textoEstadoSincronizacion } from './textoEstadoSincronizacion.ts'

// La zona horaria de las pruebas es Europe/Madrid (vite.config.ts): en diciembre, UTC+1.
const AHORA = new Date('2026-12-04T10:00:00.000Z')
const DENTRO: EstadoSesion = { fase: 'dentro', cuenta: { nombre: 'Ana', correo: 'ana@ejemplo.test' } }
const INACTIVA: SituacionSincronizacion = { fase: 'inactiva' }
const CLAVE = 'ajustes.sincronizacionEstado.'

function fila(cambios: Partial<EstadoSincronizacion> = {}): EstadoSincronizacion {
  return { clave: CLAVE_ESTADO_SINCRONIZACION, pendiente: false, cambiadoEn: '2026-12-04T09:00:00.000Z', ...cambios }
}

const texto = (sesion: EstadoSesion, situacion: SituacionSincronizacion, f: EstadoSincronizacion | null | undefined, idioma = 'es') =>
  textoEstadoSincronizacion(sesion, situacion, f, AHORA, idioma)

describe('textoEstadoSincronizacion (V3-D15)', () => {
  it.each(['fuera', 'sinConfigurar', 'noDisponible'] as const)('sin cuenta (%s) invita a entrar, aunque haya errores o pendientes', (fase) => {
    const resultado = texto({ fase }, { fase: 'sincronizando' }, fila({ pendiente: true, ultimoError: 'red' }))

    expect(resultado).toEqual({ clave: `${CLAVE}sinCuenta`, aviso: false })
  })

  it('sincronizando gana a un error, a lo pendiente y a la última sincronización', () => {
    const f = fila({ pendiente: true, ultimoError: 'cuota', ultimaSincronizacion: '2026-12-04T09:00:00.000Z' })

    expect(texto(DENTRO, { fase: 'sincronizando' }, f)).toEqual({ clave: `${CLAVE}sincronizando`, aviso: false })
  })

  it.each(['red', 'permiso', 'cuota', 'demasiadoGrande', 'desconocido'] as const satisfies readonly CodigoErrorSincronizacion[])(
    'el error %s es un aviso con su clave y gana a lo pendiente',
    (codigo) => {
      const resultado = texto(DENTRO, INACTIVA, fila({ pendiente: true, ultimoError: codigo, ultimaSincronizacion: '2026-12-04T09:00:00.000Z' }))

      expect(resultado).toEqual({ clave: `${CLAVE}error.${codigo}`, aviso: true })
    },
  )

  it('lo pendiente gana a la última sincronización', () => {
    const resultado = texto(DENTRO, INACTIVA, fila({ pendiente: true, ultimaSincronizacion: '2026-12-04T09:00:00.000Z' }))

    expect(resultado).toEqual({ clave: `${CLAVE}pendiente`, aviso: false })
  })

  it('una sincronización de hoy lleva la hora local', () => {
    const resultado = texto(DENTRO, { fase: 'terminada', resultado: { resultado: 'ok' } }, fila({ ultimaSincronizacion: '2026-12-04T08:15:00.000Z' }))

    expect(resultado).toEqual({ clave: `${CLAVE}sincronizadoHoy`, valores: { hora: '09:15' }, aviso: false })
  })

  it('las 00:30 locales de hoy (23:30 UTC de ayer) siguen siendo hoy', () => {
    const resultado = texto(DENTRO, INACTIVA, fila({ ultimaSincronizacion: '2026-12-03T23:30:00.000Z' }))

    expect(resultado).toEqual({ clave: `${CLAVE}sincronizadoHoy`, valores: { hora: '00:30' }, aviso: false })
  })

  it('una sincronización de otro día lleva el día y el mes en el idioma de la app', () => {
    const f = fila({ ultimaSincronizacion: '2026-12-03T10:00:00.000Z' })

    expect(texto(DENTRO, INACTIVA, f, 'es')).toEqual({ clave: `${CLAVE}sincronizadoOtroDia`, valores: { fecha: '3 de diciembre' }, aviso: false })
    expect(texto(DENTRO, INACTIVA, f, 'ca')?.valores).toEqual({ fecha: '3 de desembre' })
    expect(texto(DENTRO, INACTIVA, f, 'en')?.valores).toEqual({ fecha: 'December 3' })
  })

  it('una sincronización de otro año lleva también el año', () => {
    const f = fila({ ultimaSincronizacion: '2025-12-03T10:00:00.000Z' })

    expect(texto(DENTRO, INACTIVA, f, 'es')?.valores).toEqual({ fecha: '3 de diciembre de 2025' })
    expect(texto(DENTRO, INACTIVA, f, 'en')?.valores).toEqual({ fecha: 'December 3, 2025' })
  })

  it('sin fila, sin nada que contar o con una fecha ilegible: aún no se ha sincronizado', () => {
    const sinNada = { clave: `${CLAVE}aunNo`, aviso: false }

    expect(texto(DENTRO, INACTIVA, null)).toEqual(sinNada)
    expect(texto(DENTRO, INACTIVA, fila())).toEqual(sinNada)
    expect(texto(DENTRO, INACTIVA, fila({ ultimaSincronizacion: 'no es una fecha' }))).toEqual(sinNada)
  })

  it('mientras se comprueba la sesión no afirma nada, salvo que ya esté sincronizando', () => {
    expect(texto({ fase: 'cargando' }, INACTIVA, fila({ pendiente: true }))).toBeUndefined()
    expect(texto({ fase: 'cargando' }, INACTIVA, null)).toBeUndefined()
    expect(texto({ fase: 'cargando' }, { fase: 'sincronizando' }, null)).toEqual({ clave: `${CLAVE}sincronizando`, aviso: false })
  })
})
