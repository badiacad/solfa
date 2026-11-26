import { renderToString } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import type { i18n } from 'i18next'
import { iniciarIdiomas } from '../i18n/idiomas.ts'
import { AvisoActualizacion } from './AvisoActualizacion.tsx'

let idiomas: i18n

beforeAll(async () => {
  idiomas = await iniciarIdiomas('es')
})

function pintar(visible: boolean): string {
  return renderToString(
    <I18nextProvider i18n={idiomas}>
      <AvisoActualizacion visible={visible} alActualizar={() => {}} alCerrar={() => {}} />
    </I18nextProvider>,
  )
}

describe('AvisoActualizacion', () => {
  it('no pinta nada si no hay versión nueva', () => {
    expect(pintar(false)).toBe('')
  })

  it('avisa con un estado accesible y los dos botones', () => {
    const html = pintar(true)

    expect(html).toContain('role="status"')
    expect(html).toContain(idiomas.t('actualizacion.disponible'))
    expect(html).toContain(`>${idiomas.t('actualizacion.actualizar')}</button>`)
    expect(html).toContain(`>${idiomas.t('actualizacion.despues')}</button>`)
  })
})
