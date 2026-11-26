import { renderToString } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { iniciarIdiomas } from '../i18n/idiomas.ts'
import { App } from './App.tsx'

const TITULO_SOLFA = /<h1[^>]*>Solfa<\/h1>/

describe('App', () => {
  it('muestra el título Solfa', async () => {
    const idiomas = await iniciarIdiomas('es')

    const html = renderToString(
      <I18nextProvider i18n={idiomas}>
        <App />
      </I18nextProvider>,
    )

    expect(html).toMatch(TITULO_SOLFA)
  })
})
