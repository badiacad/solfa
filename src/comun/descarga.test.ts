// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { descargarEnNavegador, RETRASO_REVOCAR_URL_MS } from './descarga.ts'

const URL_BLOB = 'blob:solfa-prueba'

beforeEach(() => {
  vi.useFakeTimers()
  URL.createObjectURL = vi.fn(() => URL_BLOB)
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('descargarEnNavegador', () => {
  it('hace clic en un enlace con el nombre y la URL del blob, y lo quita del DOM', () => {
    let enlace: HTMLAnchorElement | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      enlace = this
      expect(document.body.contains(this)).toBe(true)
    })

    descargarEnNavegador('solfa-2026-12-04.json', '{}')

    expect(enlace?.download).toBe('solfa-2026-12-04.json')
    expect(enlace?.getAttribute('href')).toBe(URL_BLOB)
    expect(document.body.contains(enlace as Node)).toBe(false)
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob
    expect(blob.type).toBe('application/json')
  })

  it('revoca la URL solo pasado el retraso', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    descargarEnNavegador('a.json', '{}')

    vi.advanceTimersByTime(RETRASO_REVOCAR_URL_MS - 1)
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(URL_BLOB)
  })
})
