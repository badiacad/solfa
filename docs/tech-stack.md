# Stack tecnológico · Solfa

| Campo | Valor |
|---|---|
| Documento | Stack tecnológico |
| Estado | APROBADO (2026-11-25) · rev. 1 APROBADA (2026-11-26) |
| Rama | `docs/spec-stack` |
| Depende de | `docs/specs/stack-tecnologico.md` (dudas S1–S13 resueltas el 2026-11-25) |
| Fecha | 2026-11-25 |

## 1. Resumen

Solfa es una app web instalable (PWA) hecha con TypeScript y React. El audio se analiza en el propio dispositivo, dentro de un AudioWorklet. La vista de juego se dibuja con PixiJS y las partituras con alphaTab. Los datos se guardan en el dispositivo con Dexie, y el progreso se sincroniza con Firebase. Se publica en Cloudflare Pages, detrás de Cloudflare Access, con GitHub Actions.

## 2. Piezas

Versiones consultadas en el registro de npm el 2026-11-25. Se fijan exactas al instalar cada pieza en su slice (sin `^` ni `~`, con `package-lock.json` en el repositorio). Si al instalar hay una versión más nueva, se usa esa y se actualiza esta tabla.

| Pieza | Paquete | Versión | Licencia | Para qué | Decisión |
|---|---|---|---|---|---|
| Lenguaje | `typescript` | 7.0.2 | Apache-2.0 | Tipos en todo el código | S1 |
| Interfaz | `react`, `react-dom` | 19.3.1 | MIT | Pantallas y componentes | S1 |
| Compilación | `vite`, `@vitejs/plugin-react` | 8.3.8 / 6.3.0 | MIT | Servidor de desarrollo y compilación | S1 |
| Estilos | `tailwindcss`, `@tailwindcss/vite` | 4.3.5 | MIT | Sistema de diseño propio | S13 |
| Componentes | `shadcn` (herramienta), `radix-ui` | 4.23.1 / 1.8.1 | MIT | Componentes accesibles, copiados y adaptados al proyecto | S13 |
| Fuentes | `@fontsource-variable/eb-garamond`, `@fontsource-variable/source-sans-3` | 5.3.0 / 5.3.1 | OFL-1.1 | EB Garamond y Source Sans 3 incluidas en la app, sin cargarlas de Google (añadidas en V1.4) | U3 |
| Vista de juego | `pixi.js` | 8.23.0 | MIT | Notas que avanzan, a 60 fps, con Canvas 2D de respaldo | S2 |
| Partituras e importación | `@coderline/alphatab` | 1.9.0 | MPL-2.0 | Guitar Pro 3–7, MusicXML y MIDI; partitura, tablatura, letra y acompañamiento | S3 |
| Tono | `pitchy` | 4.1.0 | MIT | Notas sueltas (MPM) dentro del AudioWorklet | S4 |
| Ataques | `aubiojs` | 0.2.1 | sin declarar en npm (aubio es GPL-3.0) | Ritmo: cuándo empieza cada nota | S5, S5.1 |
| Acordes | `@spotify/basic-pitch` | 1.0.1 | Apache-2.0 | Varias notas a la vez (slice posterior) | S6 |
| Datos locales | `dexie`, `dexie-react-hooks` | 4.4.7 / 4.4.0 | Apache-2.0 | Catálogo, importadas, progreso y ajustes en IndexedDB | S7 |
| Sesión y sincronización | `firebase` | 13.4.0 | Apache-2.0 | Cuenta de Google (Authentication) y progreso entre dispositivos (Cloud Firestore) | P1, S8, S14 |
| PWA | `vite-plugin-pwa` | 2.0.0 | MIT | Manifiesto, *service worker*, modo sin conexión y avisos de actualización | S9 |
| Traducciones | `i18next`, `react-i18next`, `i18next-browser-languagedetector` | 27.2.9 / 18.0.3 / 8.3.1 | MIT | Interfaz y temario en es, ca y en | P4, S10 |
| Tests de lógica | `vitest` | 5.1.2 | MIT | Evaluación, puntuación, detección y temario | S11 |
| Tests en navegador | `@playwright/test` | 1.65.1 | Apache-2.0 | Flujos en Chromium, WebKit y Firefox, con audio grabado | S11 |
| Publicación | `wrangler` | 4.168.0 | MIT o Apache-2.0 | Subir la compilación a Cloudflare Pages desde GitHub Actions | P5, S12 |

**Entorno del equipo:** Node.js 24.22.3 y npm 11.19.1. En GitHub Actions se usa la misma versión de Node.

## 3. Cómo encajan

- **Audio:** el micrófono entra por la Web Audio API en un AudioWorklet, que corre aparte de la interfaz. Allí `pitchy` saca el tono y aubio los ataques. Cada librería va envuelta en un módulo propio (`audio/pitch`, `audio/onset`, más adelante `audio/chords`), para poder cambiarla sin tocar el resto. La calibración del retardo se aplica en ese mismo punto.
- **MIDI:** con la Web MIDI API del navegador, sin librería, en Android y Windows. En iOS no existe (D6), y allí el piano va por micrófono.
- **Juego y partitura:** PixiJS dibuja la vista de juego. alphaTab lee los archivos, dibuja la partitura y la tablatura y suena el acompañamiento. Los dos comparten el mismo reloj de la canción.
- **Datos:** todo vive en IndexedDB (Dexie). Firebase solo recibe el progreso, en Cloud Firestore, en un documento raíz por usuario con subcolecciones (M7; detalle en `docs/domain-model.md` §5); la app funciona igual sin conexión y sincroniza al volver.
- **Diseño:** los colores, tipografía, espaciados y animaciones se definen como variables del sistema de diseño (Tailwind). Los componentes de shadcn/ui, la vista de juego y el estilo de alphaTab usan esas mismas variables (D11).

## 4. Estructura del repositorio

```text
solfa/
  .github/workflows/   ci.yml (tests en cada PR) y deploy.yml (publicación al fusionar en main)
  docs/                documentación del proyecto
  public/              iconos y recursos estáticos de la PWA
  content/             temario y repertorio (obras de dominio público o licencia libre)
  locales/es|ca|en/    textos de la interfaz y del temario
  src/
    app/               arranque, rutas y proveedores
    ui/                sistema de diseño: variables y componentes adaptados de shadcn/ui
    features/          pantallas por funcionalidad (afinador, calibración, práctica, temario...)
    game/              vista de juego con PixiJS
    notation/          envoltorio de alphaTab
    audio/
      worklet/         código que corre en el AudioWorklet
      pitch/           módulo propio de tono (pitchy)
      onset/           módulo propio de ataques (aubio)
    midi/              entrada por Web MIDI
    data/              esquema de Dexie y acceso a datos
    sync/              Firebase: sesión y sincronización del progreso
    i18n/              configuración de i18next
  tests/
    e2e/               tests de Playwright
    fixtures/audio/    grabaciones reales de guitarra, bajo, piano y voz
  .env.example         nombres de las variables, sin valores
```

Los tests de Vitest van junto al código que prueban (`*.test.ts`). La estructura se crea poco a poco, con cada slice: no se crean carpetas vacías.

## 5. Comandos

Todos se lanzan desde la raíz del repositorio.

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala exactamente las versiones de `package-lock.json` |
| `npm run dev` | Servidor de desarrollo con recarga al guardar |
| `npm run dev -- --host` | Igual, accesible desde el móvil en la misma wifi (el micrófono exige HTTPS; ver §7) |
| `npm run typecheck` | Comprueba los tipos de TypeScript |
| `npm test` | Tests de lógica con Vitest |
| `npm run test:e2e` | Tests en navegador con Playwright (Chromium, WebKit y Firefox) |
| `npm run build` | Compila la app para publicar, en `dist/` |
| `npm run preview` | Sirve la compilación en local, con la PWA y el modo sin conexión activos |

La primera vez, Playwright necesita sus navegadores: `npx playwright install`.

## 6. Integración continua y publicación

- **`ci.yml`, en cada PR:** `npm ci`, `typecheck`, `npm test`, `npm run build` y `test:e2e`. Si algo falla, la PR no se fusiona.
- **`deploy.yml`, al fusionar en `main`:** repite los tests y publica `dist/` en Cloudflare Pages con `wrangler`.
- **Secretos de GitHub** (los creas tú; nunca van en el código ni en `docs/`): `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`.
- **Cloudflare Access** protege la web publicada para que solo entres tú (P5).

## 7. Configuración y secretos

- La configuración web de Firebase se pasa con variables `VITE_FIREBASE_*` en un `.env` local, que está en `.gitignore`. El repositorio lleva un `.env.example` con los nombres y sin valores.
- Esa configuración no es secreta (acaba en el navegador): lo que protege tus datos son las reglas de seguridad de Firebase, que solo dejan entrar a tu cuenta.
- **Probar en el móvil en desarrollo:** el micrófono solo funciona con HTTPS. En el primer slice se decide cómo servir el servidor de desarrollo con HTTPS en la wifi de casa.

## 8. Riesgos y comprobaciones del primer slice

- **Retardo y precisión del audio,** sobre todo en iOS: se miden con tu guitarra en tus dispositivos antes de construir encima.
- **`aubiojs`:** el paquete de npm no se actualiza desde 2022 y no declara licencia ni repositorio. Antes de instalarlo se comprueba su origen y su licencia. Si no está claro, se para y se pregunta.
- **`pitchy`:** sin cambios desde 2024. Es pequeño y estable, pero se mide con grabaciones reales (S4).
- **`basic-pitch`** depende de TensorFlow.js 3, más antiguo que la versión actual. Se revisa al empezar su slice, junto con su rendimiento en móviles (S6).
- **TypeScript 7** es el compilador nuevo y reescrito. Al instalar se comprueba que Vite, Vitest y el resto de herramientas lo aceptan. Si alguna no lo hace, se para y se pregunta.
- **Cloudflare Access con la PWA:** que no rompa la app instalada ni el modo sin conexión (P5).
- **Inicio de sesión con Google en la PWA de iOS** (S8).

## 9. Dudas surgidas al escribir este documento

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| S14 | **Base de datos de Firebase para el progreso** | Cloud Firestore / Realtime Database | Cloud Firestore: guarda documentos por usuario con reglas de seguridad claras, funciona sin conexión y cabe de sobra en el plan gratuito | ✅ **Cloud Firestore**, con reglas que solo dejan leer y escribir a tu cuenta |

## 10. Revisiones

| Rev. | Fecha | Cambio | Motivo |
|---|---|---|---|
| 1 | 2026-11-26 | §3: el progreso va en un documento raíz por usuario con subcolecciones, no en un único documento | M7: un documento de Firestore admite como máximo 1 MiB |
