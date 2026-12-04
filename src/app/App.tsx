import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { primerUsoHecho, type Ajustes as ValoresAjustes } from '../data/ajustes.ts'
import { useAjustes } from '../data/useAjustes.ts'
import { PrimerUso } from '../features/primer-uso/PrimerUso.tsx'
import { Afinador } from '../features/afinador/Afinador.tsx'
import { Ajustes } from '../features/ajustes/Ajustes.tsx'
import { Calibracion } from '../features/calibracion/Calibracion.tsx'
import { Juego } from '../features/juego/Juego.tsx'
import { Inicio } from '../features/inicio/Inicio.tsx'
import { Leccion } from '../features/leccion/Leccion.tsx'
import { FichaObra } from '../features/repertorio/FichaObra.tsx'
import { Repertorio } from '../features/repertorio/Repertorio.tsx'
import { Prueba } from '../features/prueba/Prueba.tsx'
import { Temario } from '../features/temario/Temario.tsx'
import { useSincronizarAlVolverOnline } from '../sync/usePedirSincronizacion.ts'
import { aplicarTema } from '../ui/tema.ts'
import { BarraInferior, MenuLateral } from './Navegacion.tsx'
import { useRuta, type Pantalla, type Ruta } from './rutas.ts'

/**
 * Pantallas que aún no existen: "Llega más adelante" (ui.md §8). El ejercicio llega con V1.24; progreso en V5. En V1,
 * Herramientas es el afinador, la única herramienta.
 */
const PANTALLAS_FUTURAS: ReadonlySet<Pantalla> = new Set(['progreso'])

function ContenidoProvisional({ pantalla }: { pantalla: Pantalla }) {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-2">
      <h1 className="m-0 font-titulos text-portada font-medium">{t(`navegacion.${pantalla}`)}</h1>
      {PANTALLAS_FUTURAS.has(pantalla) && <p className="m-0 text-texto-suave">{t('comun.llegaMasAdelante')}</p>}
    </section>
  )
}

function PantallaActual({ ruta }: { ruta: Ruta }) {
  if (ruta.pantalla === 'inicio') return <Inicio />
  if (ruta.pantalla === 'ajustes') return <Ajustes />
  if (ruta.pantalla === 'temario') return <Temario />
  if (ruta.pantalla === 'repertorio') return <Repertorio />
  if (ruta.pantalla === 'obra' && ruta.obra) return <FichaObra key={ruta.obra} id={ruta.obra} />
  if (ruta.pantalla === 'herramientas') return <Afinador />
  if (ruta.pantalla === 'leccion' && ruta.leccion) return <Leccion key={ruta.leccion} id={ruta.leccion} />
  if (ruta.pantalla === 'prueba' && ruta.prueba) return <Prueba key={ruta.prueba} id={ruta.prueba} />
  return <ContenidoProvisional pantalla={ruta.pantalla} />
}

/** Marco de la app: menú lateral en el PC, barra inferior en el móvil y la pantalla actual. */
export function Marco() {
  const ruta = useRuta()
  const pantalla = ruta.pantalla
  // La prueba de sonido y la calibración ocupan toda la pantalla, sin menú (maqueta `Calibracion`).
  if (pantalla === 'calibracion') return <Calibracion />
  // La vista de juego tampoco tiene menú: solo la flecha para salir (ui.md §5).
  if (pantalla === 'juego' && ruta.ejercicio) {
    const modoPrueba = ruta.modoPrueba === true
    return <Juego key={`${ruta.ejercicio}/${ruta.actuacion ? 'a' : 'p'}/${modoPrueba ? 'x' : ''}`} id={ruta.ejercicio} actuacion={ruta.actuacion === true} modoPrueba={modoPrueba} />
  }
  return (
    <div className="flex min-h-dvh">
      <MenuLateral actual={pantalla} />
      {/* Abajo deja sitio a la barra inferior del móvil; en el PC no hay barra. */}
      <main className="flex-1 px-margen-movil pt-5 pb-[calc(var(--spacing-barra-inferior)+var(--spacing-margen-movil))] lg:px-margen-pc lg:py-margen-pc">
        <PantallaActual ruta={ruta} />
      </main>
      <BarraInferior actual={pantalla} />
    </div>
  )
}

/** Aplica el idioma guardado en los ajustes (si lo hay) en lugar del detectado. */
function useIdiomaGuardado(idioma: string | undefined) {
  const { i18n } = useTranslation()
  useEffect(() => {
    if (idioma && i18n.resolvedLanguage !== idioma) void i18n.changeLanguage(idioma)
  }, [idioma, i18n])
}

/** Fija el tema guardado en `<html data-tema>` (U2); en automático, sigue al dispositivo. */
function useTemaGuardado(tema: ValoresAjustes['tema'] | undefined) {
  useEffect(() => aplicarTema(document.documentElement, tema), [tema])
}

/** Primer uso la primera vez (U10); después, la app con su navegación. */
export function App() {
  const ajustes = useAjustes()
  useIdiomaGuardado(ajustes?.idioma)
  useTemaGuardado(ajustes?.tema)
  useSincronizarAlVolverOnline()

  if (ajustes === undefined) return null
  return primerUsoHecho(ajustes) ? <Marco /> : <PrimerUso />
}
