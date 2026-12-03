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

export default defineConfig(({ mode, command }) => ({
  plugins: [
    react(),
    tailwindcss(),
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
        globIgnores: ['**/*-cyrillic*', '**/*-greek*', '**/*-vietnamese*'],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    // Zona horaria fija para los tests de fechas (R-STAT-2): sin ella, el caso de las 00:30 locales no distingue
    // la hora local de UTC cuando el equipo o la CI ya van en UTC.
    env: { TZ: 'Europe/Madrid' },
    // Sin procesar CSS, Vitest devuelve vacío el `?raw` de theme.css que usa theme.test.ts.
    css: true,
  },
}))
