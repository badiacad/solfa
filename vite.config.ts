import { alphaTab } from '@coderline/alphatab-vite'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Color de fondo del tema claro (design/tokens.json) para la barra del sistema y la pantalla de carga.
const FONDO = '#F6F1E7'

/**
 * Modo para probar desde el móvil en la wifi de casa (`npm run dev:movil`): el micrófono exige HTTPS,
 * así que el servidor de desarrollo usa un certificado propio. Fuera de este modo, todo va por HTTP local.
 */
const MODO_MOVIL = 'movil'

/**
 * El SoundFont de guitarra (`public/sonido/`, V4.8b1) no entra en la precaché: solo se descarga al escuchar una obra.
 * Desde ese primer uso queda en esta caché y suena sin conexión. Si cambia el archivo, cambia su nombre.
 */
const CACHE_SONIDO = 'solfa-sonido'

export default defineConfig(({ mode, command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // Workers (dibujo y sintetizador) y el AudioWorklet del sonido. Sin copiar recursos: Bravura se importa con `?url`
    // (src/notation/cargar.ts) y el SoundFont es propio (public/sonido/guitarra.sf3), no el de alphaTab.
    alphaTab({ assetOutputDir: false }),
    command === 'serve' && mode === MODO_MOVIL && basicSsl(),
    VitePWA({
      // La app avisa de que hay versión nueva y el usuario decide cuándo actualizar (S9).
      registerType: 'prompt',
      manifest: {
        name: 'Solfa',
        short_name: 'Solfa',
        description: 'Aprende guitarra, bajo, piano y voz tocando.',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        background_color: FONDO,
        theme_color: FONDO,
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Solo los alfabetos que usan es, ca y en; el resto de subconjuntos de las fuentes no se guarda.
        navigateFallbackDenylist: [/^\/partitura-prueba/],
        // La página interna de prueba de alphaTab (y su script de entrada) tampoco: no es parte de la app.
        globIgnores: ['**/*-cyrillic*', '**/*-greek*', '**/*-vietnamese*', '**/partitura-prueba*'],
        // Las funciones se copian tal cual en el service worker: no pueden usar nada de este archivo.
        runtimeCaching: [
          {
            // Solo el SoundFont propio: mismo origen y `/sonido/*.sf3`.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/sonido\/[^/]+\.sf3$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: CACHE_SONIDO,
              // El archivo actual y, como mucho, el anterior mientras se cambia de versión.
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
              // Una página HTML con estado 200 (la de la app o la de un error del servidor) no es un SoundFont.
              plugins: [{ cacheWillUpdate: async ({ response }) => (response.headers.get('content-type')?.includes('text/html') ? null : response) }],
            },
          },
        ],
      },
    }),
  ],
  build: {
    // `partitura-prueba.html` es la página interna del e2e de alphaTab (src/notation/paginaPrueba.tsx).
    rolldownOptions: { input: { main: 'index.html', 'partitura-prueba': 'partitura-prueba.html' } },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    // Zona horaria fija para los tests de fechas (R-STAT-2): sin ella, el caso de las 00:30 locales no distingue
    // la hora local de UTC cuando el equipo o la CI ya van en UTC.
    env: { TZ: 'Europe/Madrid' },
    // Sin procesar CSS, Vitest devuelve vacío el `?raw` de theme.css que usa theme.test.ts.
    css: true,
  },
}))
