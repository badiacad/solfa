# Spec: Stack tecnológico de Solfa

| Campo | Valor |
|---|---|
| Feature | Definir el stack tecnológico |
| Tarea | (sin Jira) |
| Estado | APROBADO (2026-11-25) |
| Rama | `docs/spec-stack` |
| Depende de | Spec del producto (`docs/specs/producto-solfa.md`, aprobada el 2026-11-25) |
| Fecha | 2026-11-25 |

## 1. Contexto

La spec del producto fija lo que el stack tiene que hacer posible:

| Necesidad | Sale de |
|---|---|
| App web instalable (PWA) que funcione sin conexión en Android, iOS y Windows | D6 |
| Audio del micrófono en tiempo real: tono, ataques y calibración del retardo | §3.1 |
| MIDI en Android y Windows (no en iOS) | §3.1, D6 |
| Vista de juego fluida (notas que avanzan) en móvil y PC | §3.2 |
| Partitura, tablatura y letra, e importar Guitar Pro, MusicXML y MIDI | §3.2, §3.5 |
| Acompañamiento sonoro de las canciones | §3.2 |
| Catálogo y progreso guardados en el dispositivo; progreso sincronizado con Firebase | §3.7, P1 |
| Publicación en Cloudflare Pages con Cloudflare Access | P5 |
| Textos en español, catalán e inglés | P4 |
| Desarrollo por vertical slices, probando cada entrega | D10 |

En el equipo ya están instalados Node.js 24.22.3 y npm 11.

## 2. Objetivo

Elegir cada pieza del stack, con su motivo, y dejarlo escrito en `docs/tech-stack.md`: piezas, versiones, estructura del repositorio y comandos para compilar, probar y publicar.

Criterio: con `tech-stack.md` aprobado se puede empezar el primer slice (guitarra con notas sueltas) sin decidir nada técnico por el camino.

## 3. Alcance

- Lenguaje, framework de la interfaz y herramienta de compilación.
- Sistema de diseño de la interfaz (estilos y componentes), para cumplir D11.
- Dibujo de la vista de juego.
- Motor de partituras, tablaturas, importación y reproducción.
- Detección de tono y de ataques en el primer slice, y el candidato para acordes en slices posteriores.
- MIDI, almacenamiento local, PWA y modo sin conexión.
- Firebase: inicio de sesión y base de datos para el progreso.
- Traducciones.
- Tests, integración continua y publicación en Cloudflare Pages.
- Estructura de carpetas del repositorio y comandos.

## 4. No alcance

- El modelo de datos detallado (va en `domain-model.md`).
- La interfaz y el diseño (van en `ui.md`).
- Las reglas de evaluación: cuándo una nota cuenta como acertada, tolerancias y puntuación (van en `business-logic.md`).
- Los troceos del primer slice (van en `roadmap.md`).

## 5. Ficheros

| Fichero | Qué es |
|---|---|
| `docs/specs/stack-tecnologico.md` y `.html` | Esta spec. El `.html` no se sube |
| `docs/tech-stack.md` y `.html` | Documento final, cuando estén resueltas las dudas |
| `docs/context.md` | Se actualiza con cada duda resuelta |

## 6. Riesgos

- **Retardo y precisión del audio en el navegador, sobre todo en iOS.** Lo que se elija para el audio hay que medirlo con tu guitarra en tus dispositivos en el primer slice, antes de construir encima.
- **Detectar varias notas a la vez:** la opción más sólida es un modelo de aprendizaje automático en el navegador. Puede ser lento en móviles modestos, y se medirá en su slice.
- **Licencias de las librerías:** algunas librerías de audio tienen licencias muy restrictivas (por ejemplo AGPL). Para uso personal no es un problema, pero conviene preferir licencias permisivas por si el uso cambia.
- **Dependencia de servicios gratuitos** (Firebase y Cloudflare): sus planes gratuitos y sus condiciones pueden cambiar. El progreso debe poder exportarse (§3.7 del producto).
- **Versiones:** se fijan exactas al instalar, consultando la última estable de cada pieza en ese momento, y se anotan en `tech-stack.md`. No se escriben de memoria.

## 7. Dudas (se preguntan de una en una)

| # | Duda | Opciones | Recomendación | Estado |
|---|---|---|---|---|
| S1 | **Lenguaje y framework de la interfaz** | TypeScript + React / TypeScript + Svelte / TypeScript + Vue / TypeScript sin framework | TypeScript + React, compilado con Vite: el ecosistema más grande y el que más librerías de música tiene | ✅ **TypeScript + React**, compilado con **Vite** |
| S2 | **Dibujo de la vista de juego** | Canvas 2D / WebGL con PixiJS / DOM y SVG | WebGL con PixiJS: 60 fotogramas por segundo en móviles, con Canvas 2D de respaldo | ✅ **WebGL con PixiJS**, con acabado visual profesional (D11) |
| S3 | **Partituras, tablaturas e importación** | alphaTab (Guitar Pro 3–7, MusicXML, tablatura, partitura, letra y reproducción) / OpenSheetMusicDisplay + VexFlow (solo MusicXML) / Propio | alphaTab: cubre en una pieza la importación, el dibujo, la letra y el sonido | ✅ **alphaTab**, con su estilo ajustado al sistema de diseño (D11) |
| S4 | **Detección de tono de notas sueltas** | Algoritmo propio (YIN o MPM) en un AudioWorklet / Librería pequeña (por ejemplo `pitchy`) en un AudioWorklet / Essentia.js (licencia AGPL) | Librería pequeña de licencia permisiva dentro de un AudioWorklet, envuelta en un módulo propio para poder cambiarla | ✅ **Librería pequeña de licencia permisiva** (candidata: `pitchy`, MPM, MIT) **dentro de un AudioWorklet**, envuelta en un módulo propio; se mide con grabaciones reales en el primer slice |
| S5 | **Detección de ataques (ritmo)** | Propia (flujo espectral) / Librería | Propia y sencilla, con pruebas sobre grabaciones reales | ✅ **Con librería**, dentro del AudioWorklet y envuelta en un módulo propio. Qué librería: S5.1 |
| S5.1 | **Librería de ataques** | aubio (`aubiojs`, WebAssembly, GPL-3.0) / Essentia.js (WebAssembly, AGPL-3.0) / Meyda (MIT; da el flujo espectral, pero decidir el ataque queda de nuestra mano) | aubio: especializada en ataques, ligera y fácil de llevar al AudioWorklet; su licencia no afecta al uso personal | ✅ **aubio** (`aubiojs`, WebAssembly, GPL-3.0) dentro del AudioWorklet, envuelta en el módulo propio de S5. La GPL-3.0 se revisa si el uso deja de ser personal |
| S6 | **Detección de acordes y de varias notas** (slices posteriores) | Modelo `basic-pitch` de Spotify en el navegador (licencia Apache-2.0) / Cromagramas propios / Decidirlo en su slice | Decidirlo en su slice, con `basic-pitch` como primer candidato a medir | ✅ **`basic-pitch`** (Spotify, Apache-2.0) en el navegador, envuelto en un módulo propio. Su rendimiento en móviles se mide al empezar el slice de acordes |
| S7 | **Almacenamiento local** | IndexedDB con Dexie / IndexedDB sin librería / localStorage | IndexedDB con Dexie: aguanta el catálogo y el progreso, y permite consultas | ✅ **IndexedDB con Dexie**: catálogo, canciones importadas, progreso y ajustes |
| S8 | **Inicio de sesión en Firebase** | Cuenta de Google / Correo y contraseña / Enlace por correo | Cuenta de Google: sin contraseñas nuevas, y funciona en los tres dispositivos | ✅ **Cuenta de Google**; las reglas de seguridad solo dejan entrar a tu cuenta. En el primer slice se comprueba en la PWA instalada en iOS |
| S9 | **PWA y modo sin conexión** | `vite-plugin-pwa` (Workbox) / *Service worker* escrito a mano | `vite-plugin-pwa`: estándar con Vite y fácil de mantener | ✅ **`vite-plugin-pwa`** (Workbox): manifiesto, caché sin conexión (también WebAssembly y modelos) y aviso de actualizaciones. Su encaje con Cloudflare Access se comprueba en el primer slice (P5) |
| S10 | **Traducciones** | i18next / FormatJS (react-intl) / Propio | i18next: maduro, con plurales y carga por idioma | ✅ **i18next** con `react-i18next`, para la interfaz y el temario en es, ca y en; cada idioma se carga cuando hace falta y queda disponible sin conexión |
| S11 | **Tests** | Vitest + Playwright / Jest + Playwright / Solo Vitest | Vitest para la lógica y Playwright para los flujos en navegador; el audio se prueba con grabaciones guardadas, nunca con el micrófono en vivo | ✅ **Vitest** para la lógica y **Playwright** para los flujos en Chromium, WebKit y Firefox; el audio, siempre con grabaciones guardadas inyectadas como micrófono |
| S13 | **Sistema de diseño de la interfaz** (D11) | Tailwind CSS + componentes accesibles (shadcn/ui sobre Radix) / Librería completa (Mantine o MUI) / CSS propio | Tailwind + shadcn/ui: un aspecto propio, cuidado y coherente, sin el aire genérico de las librerías completas | ✅ **Tailwind CSS + shadcn/ui** (sobre Radix), con un sistema de diseño propio definido antes de la primera pantalla (D11) |
| S12 | **Integración continua y publicación** | GitHub Actions publicando en Cloudflare Pages / Integración de Cloudflare con GitHub / Publicación a mano | GitHub Actions: tests en cada PR y publicación al fusionar en `main` | ✅ **GitHub Actions**: Vitest y Playwright en cada PR, y publicación en Cloudflare Pages al fusionar en `main`. El token de Cloudflare lo guarda el usuario como secreto de GitHub |
| S14 | **Base de datos de Firebase para el progreso** (surgió al escribir `tech-stack.md`) | Cloud Firestore / Realtime Database | Cloud Firestore: documentos por usuario, reglas claras, sin conexión y dentro del plan gratuito | ✅ **Cloud Firestore** |

## 8. Criterio de aceptación

- Las dudas S1–S13 están resueltas y anotadas aquí y en `docs/context.md`.
- `docs/tech-stack.md` y su HTML están escritos y aprobados, con piezas, versiones fijadas al instalar, estructura del repositorio y comandos.
- La spec pasa de borrador a APROBADO, en el `.md` y en el `.html`.
