import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe } from '../../app/rutas.ts'
import { GRADO_ACTUAL } from '../../contenido/catalogoActual.ts'
import type { ProgresoElemento } from '../../data/esquema.ts'
import { Estrellas } from '../../ui/Bloques.tsx'
import { CabeceraVolver } from '../../ui/CabeceraVolver.tsx'
import { unirClases } from '../../ui/clases.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'

const TAMANO_ESTRELLA_EJERCICIO = 16

/** Cabecera de la pantalla de una lección o de la prueba: flecha para volver al temario y el grado. */
export function CabeceraTemario() {
  const { t } = useTranslation()
  return <CabeceraVolver destino={hashDe('temario')} etiqueta={t('leccion.volver')} texto={t('temario.grado', { numero: GRADO_ACTUAL })} />
}

interface PropsListaEjercicios {
  elementos: readonly string[]
  progreso: ReadonlyMap<string, ProgresoElemento>
  siguiente?: string
  /** Nombre del ejercicio en el idioma en uso. */
  nombre: (id: string) => string
  /** Lo que se añade al final de cada fila (en la prueba, el botón «Tocar»). */
  accion?: (id: string, nombre: string) => ReactNode
}

/** Lista numerada de ejercicios con sus estrellas; la comparten la lección (P6) y la prueba de nivel. */
export function ListaEjercicios({ elementos, progreso, siguiente, nombre, accion }: PropsListaEjercicios) {
  const { t } = useTranslation()
  return (
    <ol className="m-0 list-none p-0">
      {elementos.map((id, indice) => {
        const mejor = progreso.get(id)
        const esSiguiente = id === siguiente
        return (
          <li key={id} className="flex items-center gap-3 border-b border-borde py-2.75">
            <span className={unirClases('w-4.5 font-titulos text-cita', esSiguiente ? 'text-acento-texto' : 'text-texto-suave')}>{indice + 1}</span>
            <span className={unirClases('flex-1 text-cuerpo', esSiguiente && 'font-semibold')}>{nombre(id)}</span>
            {mejor ? (
              <Estrellas conseguidas={mejor.mejoresEstrellas} tamano={TAMANO_ESTRELLA_EJERCICIO} etiqueta={etiquetaEstrellas(t)} />
            ) : (
              <span className="text-secundario text-texto-suave">{t('leccion.sinHacer')}</span>
            )}
            {accion?.(id, nombre(id))}
          </li>
        )
      })}
    </ol>
  )
}
