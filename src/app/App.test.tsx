import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { App } from './App.tsx'

const TITULO_SOLFA = /<h1[^>]*>Solfa<\/h1>/

describe('App', () => {
  it('muestra el título Solfa', () => {
    const html = renderToString(<App />)

    expect(html).toMatch(TITULO_SOLFA)
  })
})
