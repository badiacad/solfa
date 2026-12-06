import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe, hashDeLeccion, hashDeObra, hashDePrueba } from '../../app/rutas.ts'
import type { MotivoFallo } from '../../audio/captura/captura.ts'
import { useTextosLecciones } from '../../contenido/useTextosLecciones.ts'
import type { ListaNotas } from '../../data/esquema.ts'
import { ICONO_CATEGORIA, TONO_CATEGORIA, type CategoriaResultado, type TonoCategoria } from '../../juego/categoria.ts'
import { EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { Icono } from '../../ui/Icono.tsx'
import { Selector } from '../../ui/Selector.tsx'
import type { RelojJuego } from '../../juego/acompanamiento.ts'
import { Acompanamiento } from './Acompanamiento.tsx'
import { useAvisoInicio } from './AvisoInicio.ts'
import { esObra, type DatosJuego } from './useEjercicio.ts'

/** Piezas comunes a los dos modos de la vista de juego. */

export const BOTON_REDONDO = unirClases(
  'flex size-tactil items-center justify-center rounded-full border border-borde-fuerte bg-superficie text-titulo2 text-texto',
  FOCO,
)

/** Clase de color de cada tono (ui.md §4.1), el mismo que usa la pista. */
const CLASE_TONO: Readonly<Record<TonoCategoria, string>> = {
  correcto: 'text-correcto',
  aviso: 'text-aviso',
  inactivo: 'text-texto-inactivo',
}

/** Icono de un resultado con su color (leyenda y pantalla de resultado); el texto lo pone quien lo usa. */
export function IconoCategoria({ categoria }: { categoria: CategoriaResultado }) {
  return (
    <span aria-hidden="true" className={unirClases('font-semibold', CLASE_TONO[TONO_CATEGORIA[categoria]])}>
      {ICONO_CATEGORIA[categoria]}
    </span>
  )
}

/** Dónde se vuelve al salir: a la ficha si es una obra; a la prueba de nivel si el ejercicio se tocó desde ella; si no, a su lección. */
export function hashDeSalida(datos: DatosJuego): string {
  if (esObra(datos)) return hashDeObra(datos.id)
  return datos.pruebaId ? hashDePrueba(datos.pruebaId) : hashDeLeccion(datos.leccion)
}

/** Clave de la etiqueta de salida: volver a la obra, a la prueba de nivel o a la lección. */
export function claveDeSalida(datos: DatosJuego): 'juego.volverObra' | 'juego.volverPrueba' | 'juego.volverLeccion' {
  if (esObra(datos)) return 'juego.volverObra'
  return datos.pruebaId ? 'juego.volverPrueba' : 'juego.volverLeccion'
}

/** Cabecera de las pantallas de fin de ejercicio (P8): qué fue y cerrar, que vuelve a la obra, a la lección (o a la prueba). */
export function CabeceraCierre({ etiqueta, datos }: { etiqueta: string; datos: DatosJuego }) {
  const { t } = useTranslation()
  return (
    <div className="flex h-tactil items-center justify-between">
      <EtiquetaSeccion>{etiqueta}</EtiquetaSeccion>
      <a href={hashDeSalida(datos)} aria-label={t(claveDeSalida(datos))} className={unirClases('-mr-2.5 flex size-tactil items-center justify-center text-texto', FOCO)}>
        <Icono nombre="cerrar" tamano={20} trazo={1.8} />
      </a>
    </div>
  )
}

/** Enlace a la calibración, para los avisos de "sin calibrar" (R-CAL-4). */
export function EnlaceCalibrar() {
  const { t } = useTranslation()
  return (
    <a href={hashDe('calibracion')} className={unirClases('font-semibold text-acento-texto underline', FOCO)}>
      {t('ajustes.calibrar')}
    </a>
  )
}

/** Tempo (el primero de la lista) y número de compases, para la cabecera y el pie. */
export function medidasDe(lista: ListaNotas): { ppm: number; compases: number } {
  return { ppm: lista.tempo[0]?.ppm ?? 0, compases: Math.max(1, ...lista.notas.map((nota) => nota.compas)) }
}

interface PropsEmpezar {
  /** Qué va a pasar en este modo. */
  texto: string
  /** Fase de la partida: pidiendo el micrófono, con error o sin empezar. */
  fase: string
  /** Por qué falló el micrófono (solo cuenta en la fase de error). */
  motivo?: MotivoFallo
  alEmpezar: () => void
}

/** Antes de tocar: qué va a pasar, para qué es el micrófono y, si falló, por qué (ui.md §7). */
export function PantallaEmpezar({ texto, fase, motivo, alEmpezar }: PropsEmpezar) {
  const { t } = useTranslation()
  const pidiendo = fase === 'pidiendo'
  const aviso = useAvisoInicio()
  return (
    <Centrado>
      <p className="m-0 text-cuerpo text-texto-suave">{texto}</p>
      <p className="m-0 text-secundario text-texto-suave">{t('comun.microfono.explicacion')}</p>
      {fase === 'error' && motivo && (
        <p role="alert" className="m-0 text-cuerpo font-semibold text-aviso">
          {t(`afinador.error.${motivo}`)}
        </p>
      )}
      {aviso && (
        <div className="flex flex-col items-center [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:gap-2">
          <p role="status" className="m-0 text-secundario text-texto-suave">
            {aviso.texto}
          </p>
          <Boton variante="texto" onClick={aviso.alAceptar}>
            {t('juego.aceptarAviso')}
          </Boton>
        </div>
      )}
      <Boton onClick={alEmpezar} disabled={pidiendo}>
        {t(pidiendo ? 'comun.microfono.pidiendo' : 'juego.empezar')}
      </Boton>
    </Centrado>
  )
}

export type ModoJuego = 'practica' | 'actuacion'

interface PropsCabecera {
  datos: DatosJuego
  modo: ModoJuego
  alCambiarModo: (modo: ModoJuego) => void
  children?: ReactNode
}

const TAMANO_ESTRELLA_CABECERA = 14

/** Cabecera de la vista de juego: salir, nombre del ejercicio o título de la obra (con sus estrellas), modo (práctica o actuación) y lo que añada cada modo. */
export function Cabecera({ datos, modo, alCambiarModo, children }: PropsCabecera) {
  const { t } = useTranslation()
  const { nombreEjercicio } = useTextosLecciones()
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-borde px-4">
      <a href={hashDeSalida(datos)} aria-label={t('juego.salir')} className={unirClases('flex size-tactil items-center justify-center text-texto', FOCO)}>
        <Icono nombre="atras" tamano={22} trazo={1.8} />
      </a>
      <div className="flex min-w-0 flex-col">
        {esObra(datos) ? (
          <>
            <h1 className="m-0 truncate font-titulos text-titulo2 leading-tight font-medium">{datos.titulo}</h1>
            <Estrellas conseguidas={datos.estrellas} tamano={TAMANO_ESTRELLA_CABECERA} etiqueta={etiquetaEstrellas(t)} />
          </>
        ) : (
          <>
            <h1 className="m-0 truncate font-titulos text-titulo2 leading-tight font-medium">{nombreEjercicio(datos.leccion, datos.id)}</h1>
            <span className="text-etiqueta text-texto-suave">{t('juego.donde', { leccion: datos.numeroLeccion, numero: datos.numero, total: datos.total })}</span>
          </>
        )}
      </div>
      <div className="ml-auto">
        {/* La prueba de nivel solo se toca en actuación: sin selector de modo. */}
        {(esObra(datos) || !datos.pruebaId) && (
          <Selector<ModoJuego>
            etiqueta={t('juego.modo')}
            opciones={[
              { valor: 'practica', etiqueta: t('juego.practica') },
              { valor: 'actuacion', etiqueta: t('juego.actuacion') },
            ]}
            valor={modo}
            alCambiar={alCambiarModo}
          />
        )}
      </div>
      {children}
    </header>
  )
}

/** Tarjeta centrada sobre la pista (antes de empezar, al terminar). Con poco alto (móvil horizontal, ≤480 px) se compacta; si aun así no cabe, se desplaza. */
export function Centrado({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-4 [@media(max-height:480px)]:p-2">
      <Tarjeta className="flex max-h-full max-w-md flex-col items-center gap-3 overflow-y-auto px-6 py-5 text-center shadow-sm [@media(max-height:480px)]:gap-1 [@media(max-height:480px)]:py-2">
        {children}
      </Tarjeta>
    </div>
  )
}


/**
 * Zona central de la vista de juego, común a práctica y actuación: la pista (`children`) y, si se toca una obra, el
 * acompañamiento con su panel «Sonido» y la tira de partitura (solo el PC). Los ejercicios del temario no llevan nada de eso.
 */
export function ZonaJuego({ datos, leerReloj, children }: { datos: DatosJuego; leerReloj: () => RelojJuego; children: ReactNode }) {
  if (!esObra(datos)) return <div className="relative flex min-h-0 flex-1">{children}</div>
  return (
    <Acompanamiento archivo={datos.archivo} leerReloj={leerReloj}>
      {children}
    </Acompanamiento>
  )
}
