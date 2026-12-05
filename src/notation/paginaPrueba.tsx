import { createRoot } from 'react-dom/client'
import { Partitura } from './Partitura.tsx'
import melodia from './melodia-prueba.musicxml?raw'
import '../ui/theme.css'

/**
 * Página interna (`/partitura-prueba.html`, sin enlaces desde la app) para que el e2e compruebe que alphaTab dibuja.
 * `?tema=claro|oscuro` fija el tema, como `data-tema` en la app. Es el único parámetro que lee la página: no
 * debe leer nada más de la URL.
 */
const tema = new URLSearchParams(window.location.search).get('tema')
if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema

const raiz = document.getElementById('root')
if (!raiz) throw new Error('No se encuentra el elemento #root en partitura-prueba.html')
createRoot(raiz).render(<Partitura musicXml={melodia} />)
