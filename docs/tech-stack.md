# Stack tecnológico · Solfa

| Campo | Valor |
|---|---|
| Documento | Stack tecnológico |
| Estado | APROBADO (2026-11-25) · rev. 1 APROBADA (2026-11-26) · rev. 2 APROBADA (2026-11-28) · rev. 3 APROBADA (2026-12-02) · rev. 4 APROBADA (2026-12-02) |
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
| Ataques | `aubiojs` | 0.2.1 | sin declarar en npm (envoltorio MIT; aubio dentro, GPL-3.0) | Ritmo: cuándo empieza cada nota. *(rev. 2)* Instalado en V1.15 por tu decisión: sin scripts de instalación ni dependencias y con el wasm incrustado (no descarga nada) | S5, S5.1 |
| Acordes | `@spotify/basic-pitch` | 1.0.1 | Apache-2.0 | Varias notas a la vez (slice posterior) | S6 |
| Datos locales | `dexie`, `dexie-react-hooks` | 4.4.7 / 4.4.0 | Apache-2.0 | Catálogo, importadas, progreso y ajustes en IndexedDB | S7 |
| Sesión y sincronización | `firebase` | 13.4.0 | Apache-2.0 | Cuenta de Google (Authentication) y progreso entre dispositivos (Cloud Firestore) | P1, S8, S14 |
| PWA | `vite-plugin-pwa` | 2.0.0 | MIT | Manifiesto, *service worker*, modo sin conexión y avisos de actualización | S9 |
| Traducciones | `i18next`, `react-i18next`, `i18next-browser-languagedetector` | 27.2.9 / 18.0.3 / 8.3.1 | MIT | Interfaz y temario en es, ca y en | P4, S10 |
| Tests de lógica | `vitest` | 5.1.2 | MIT | Evaluación, puntuación, detección y temario | S11 |
| Tests en navegador | `@playwright/test` | 1.65.1 | Apache-2.0 | Flujos en Chromium, WebKit y Firefox. *(rev. 2)* El audio son sonidos generados por código que el micrófono simulado de Chromium reproduce (S11.1) | S11 |
| Base de datos en los tests *(rev. 2)* | `fake-indexeddb` | 6.2.8 | Apache-2.0 | IndexedDB en memoria para los tests de Vitest | S11 |
| HTTPS en desarrollo *(rev. 2)* | `@vitejs/plugin-basic-ssl` | 2.3.0 | MIT | Certificado propio para probar en el móvil con micrófono (§7) | S9 |
| Tests de pantallas y hooks *(rev. 3)* | `@testing-library/react` y `@testing-library/dom` | 16.3.3 y 10.4.2 | MIT | Montar hooks y pantallas en los tests de Vitest | S11 |
| DOM en los tests *(rev. 3)* | `jsdom` | 31.0.1 | MIT | Navegador simulado para esos tests | S11 |
| Tests de reglas de Firestore *(V3.1)* | `@firebase/rules-unit-testing` y `firebase-tools` | 6.0.0 y 15.38.1 | MIT (`firebase-tools`) y Apache-2.0 (`@firebase/rules-unit-testing`) | Probar las reglas de seguridad contra el emulador de Firestore (`firebase-tools` lo arranca y lo apaga) | S14 |
| Publicación | `wrangler` | 4.168.0 | MIT o Apache-2.0 | Subir la compilación a Cloudflare Pages desde GitHub Actions | P5, S12 |

**Entorno del equipo:** Node.js 24.22.3 y npm 11.19.1. En GitHub Actions se usa la misma versión de Node.

## 3. Cómo encajan

- **Audio:** el micrófono entra por la Web Audio API en un AudioWorklet, que corre aparte de la interfaz. Allí `pitchy` saca el tono y aubio los ataques. Cada librería va envuelta en un módulo propio (`audio/pitch`, `audio/onset`, más adelante `audio/chords`), para poder cambiarla sin tocar el resto. La calibración del retardo se aplica en ese mismo punto.
  - *(rev. 2)* cómo quedó en V1:
    - el AudioWorklet solo junta el sonido en **bloques de 256 muestras** y marca cada uno con el reloj de audio del instante de su primera muestra; los bloques pasan a la app;
    - `pitchy` y aubio corren en la app, no en el worklet: así el worklet no carga librerías y los dos módulos se prueban sin navegador. Con bloques de 256 muestras van de sobra; si en el Android no llegan, se pasan al worklet o a un *worker*;
    - el micrófono se pide sin cancelación de eco, sin supresión de ruido y sin ganancia automática, para no deformar el sonido de la guitarra;
    - el retardo calibrado se descuenta en el motor del modo actuación, al comparar cada nota con su instante esperado.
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
    features/          pantallas por funcionalidad (afinador, calibración, juego, temario...)
    juego/             lógica de la vista de juego: escucha, motores de práctica y actuación, pista con PixiJS (rev. 2: antes `game/`)
    contenido/         carga y validación del temario (rev. 2)
    evaluacion/        reglas de business-logic: nota, ritmo, puntuación, práctica y progreso (rev. 2)
    comun/             utilidades pequeñas sin dependencias (rev. 2)
    pwa/               aviso de versión nueva (rev. 2)
    notation/          envoltorio de alphaTab (llega en su slice)
    audio/
      captura/         micrófono y AudioWorklet (rev. 2: antes `worklet/`)
      pitch/           módulo propio de tono (pitchy)
      onset/           módulo propio de ataques (aubio)
      afinador/        lectura del afinador (rev. 2)
      calibracion/     calibración del retardo (rev. 2)
    midi/              entrada por Web MIDI (llega en su slice)
    data/              esquema de Dexie y acceso a datos
    sync/              Firebase: sesión y sincronización del progreso (llega en V1.28)
    i18n/              configuración de i18next
  tests/
    e2e/               tests de Playwright (rev. 2: con sonidos generados por código, S11.1; no hay grabaciones)
  .env.example         nombres de las variables, sin valores
```

Los tests de Vitest van junto al código que prueban (`*.test.ts`). La estructura se crea poco a poco, con cada slice: no se crean carpetas vacías.

## 5. Comandos

Todos se lanzan desde la raíz del repositorio.

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala exactamente las versiones de `package-lock.json` |
| `npm run dev` | Servidor de desarrollo con recarga al guardar |
| `npm run dev:movil` | *(rev. 2)* Igual, por HTTPS y accesible desde el móvil en la misma wifi (§7) |
| `npm run typecheck` | Comprueba los tipos de TypeScript |
| `npm test` | Tests de lógica con Vitest |
| `npm run test:e2e` | Tests en navegador con Playwright (Chromium, WebKit y Firefox) |
| `npm run test:reglas` | *(V3.1)* Tests de las reglas de Firestore contra el emulador. Necesita Java 21 o superior (mínimo que exige `firebase-tools` 15.38.1) |
| `npm run build` | Compila la app para publicar, en `dist/` |
| `npm run preview` | Sirve la compilación en local, con la PWA y el modo sin conexión activos |

La primera vez, Playwright necesita sus navegadores: `npx playwright install`.

*(rev. 2)* En este PC, los e2e de WebKit se lanzan con un solo proceso (`npx playwright test --project=webkit --workers=1`): con varios se queda sin memoria.

## 6. Integración continua y publicación

- **`ci.yml`, en cada PR:** `npm ci`, `typecheck`, `npm test`, `npm run test:reglas` *(V3.1; con Java 25 de Temurin)*, `npm run build` y `test:e2e`. Si algo falla, la PR no se fusiona.
- **`deploy.yml`, al fusionar en `main`:** repite los tests y publica `dist/` en Cloudflare Pages con `wrangler`.
  *(rev. 3, S12.1)* Cómo quedó:
  - `main` se publica en producción y **cada rama que se sube**, como vista previa (`<rama>.solfa-955.pages.dev`), para probar un slice en los móviles antes de fusionarlo;
  - compila en una máquina **sin secretos** (tipos, Vitest y `vite build`) y publica desde otra que solo recibe la compilación y el token;
  - las acciones de GitHub van fijadas por SHA, también en `ci.yml`, y Dependabot propone una PR al mes con las nuevas; npm y `wrangler` se suben a mano.
- **Secretos de GitHub** (los creas tú; nunca van en el código ni en `docs/`): `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. *(rev. 3)* El token solo tiene *Cloudflare Pages: Edit* y caduca. La configuración web de Firebase va en **variables** del repositorio (`VITE_FIREBASE_*`), porque no es secreta (§7).
- ~~**Cloudflare Access** protege la web publicada para que solo entres tú (P5).~~ *(rev. 3, P5.1)* **Sin Access:** pedía activar Zero Trust con una tarjeta. La web se publica abierta, sin indexar, y `public/_headers` añade cabeceras de seguridad (`nosniff`, `X-Frame-Options`, `Permissions-Policy` con el micrófono solo para la app, COOP compatible con la ventana de Google) y una CSP en modo solo informe.

## 7. Configuración y secretos

- La configuración web de Firebase se pasa con variables `VITE_FIREBASE_*` en un `.env` local, que está en `.gitignore`. El repositorio lleva un `.env.example` con los nombres y sin valores.
- Esa configuración no es secreta (acaba en el navegador): lo que protege tus datos son las reglas de seguridad de Firebase, que solo dejan entrar a tu cuenta.
- **Probar en el móvil en desarrollo:** el micrófono solo funciona con HTTPS. *(rev. 2)* Decidido en V1.10: `npm run dev:movil` sirve por HTTPS con un certificado propio (`@vitejs/plugin-basic-ssl`), solo en ese modo. El móvil pide aceptar el certificado la primera vez. **Úsalo solo en la wifi de casa:** escucha en todas las redes del PC.

## 8. Riesgos y comprobaciones del primer slice

- **Retardo y precisión del audio,** sobre todo en iOS: se miden con tu guitarra en tus dispositivos antes de construir encima.
- **`aubiojs`:** el paquete de npm no se actualiza desde 2022 y no declara licencia ni repositorio. Antes de instalarlo se comprueba su origen y su licencia. Si no está claro, se para y se pregunta.
- **`pitchy`:** sin cambios desde 2024. Es pequeño y estable, pero se mide con grabaciones reales (S4).
- **`basic-pitch`** depende de TensorFlow.js 3, más antiguo que la versión actual. Se revisa al empezar su slice, junto con su rendimiento en móviles (S6).
- **TypeScript 7** es el compilador nuevo y reescrito. Al instalar se comprueba que Vite, Vitest y el resto de herramientas lo aceptan. Si alguna no lo hace, se para y se pregunta.
- ~~**Cloudflare Access con la PWA**~~ *(rev. 3)* Sin Access (P5.1): **la web es pública**. Lo que protege tus datos son las reglas de Firestore (solo tu `uid`, V3), la clave de Firebase restringida a tus dominios y una alerta de presupuesto en Google Cloud.
- **Inicio de sesión con Google en la PWA de iOS** (S8).
- *(rev. 2)* **Licencia de aubio:** aubio es GPL-3.0. Para uso personal no hay problema, pero **antes de publicar la app** hay que decidir si se cumple la GPL o se cambia de detector de ataques. *(rev. 4, S5.2)* **Solfa es GPL-3.0-or-later** (`LICENSE` y `package.json`). Se puede vender, pero quien reciba la app tiene derecho al código y a redistribuirlo. Falta ofrecer el código (el repositorio es privado) y un aviso de licencia en la app. Todas las demás dependencias (MIT y Apache-2.0) son compatibles con GPL-3.
- *(rev. 2)* **Política de seguridad de contenido (CSP):** el renderizador WebGL de PixiJS usa `new Function`. Si se añade una CSP, hay que importar `pixi.js/unsafe-eval`. *(rev. 3)* Hay una CSP en modo solo informe con `'unsafe-eval'` (PixiJS) y `'wasm-unsafe-eval'` (aubio). En la vista previa no da avisos en el primer uso, Ajustes ni el juego; falta comprobarla al entrar con Google y con el micrófono antes de hacerla obligatoria.

## 9. Dudas surgidas al escribir este documento

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| S14 | **Base de datos de Firebase para el progreso** | Cloud Firestore / Realtime Database | Cloud Firestore: guarda documentos por usuario con reglas de seguridad claras, funciona sin conexión y cabe de sobra en el plan gratuito | ✅ **Cloud Firestore**, con reglas que solo dejan leer y escribir a tu cuenta |

## 10. Revisiones

| Rev. | Fecha | Cambio | Motivo |
|---|---|---|---|
| 1 | 2026-11-26 | §3: el progreso va en un documento raíz por usuario con subcolecciones, no en un único documento | M7: un documento de Firestore admite como máximo 1 MiB |
| 4 (APROBADA) | 2026-12-02 | §8: Solfa pasa a GPL-3.0-or-later por aubio (S5.2) | Decisión de licencia al cerrar V1 |
| 3 (APROBADA) | 2026-12-02 | §2: `@testing-library/react`, `@testing-library/dom` y `jsdom` para tests de pantallas y hooks; §6: publicación por rama (S12.1), compilar sin secretos, acciones por SHA y Dependabot, Firebase en variables, sin Access (P5.1) con cabeceras y CSP en modo informe; §8: riesgos de la web pública y de la CSP | Lo decidido al publicar V1 y en su limpieza (V1.9, V1.L4–V1.L6) |
| 2 (APROBADA) | 2026-11-28 | §2: `aubiojs` instalado, `fake-indexeddb` y `@vitejs/plugin-basic-ssl` añadidos, tests con sonidos generados; §3: cómo quedó el audio (bloques en el worklet, análisis en la app, micrófono sin procesar, retardo en el motor); §4: estructura real del repositorio; §5 y §7: `dev:movil` por HTTPS y WebKit con un proceso; §8: riesgos de la GPL de aubio y de la CSP con PixiJS | Lo aprendido al programar el primer slice (V1) |
