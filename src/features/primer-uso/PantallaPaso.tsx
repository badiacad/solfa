import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Boton } from '../../ui/Boton.tsx'
import { unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'

export const PASOS = 4

function Progreso({ paso }: { paso: number }) {
  const { t } = useTranslation()
  return (
    <div role="img" aria-label={t('primerUso.paso', { paso, total: PASOS })} className="flex flex-1 gap-1.5">
      {Array.from({ length: PASOS }, (_, indice) => (
        <span key={indice} className={unirClases('h-1 flex-1 rounded-full', indice < paso ? 'bg-acento' : 'bg-borde')} />
      ))}
    </div>
  )
}

interface PantallaPasoProps {
  paso: number
  titulo: string
  texto: string
  children: ReactNode
  pie: ReactNode
  /** Sin `alVolver` (primer paso) no hay flecha de atrás. */
  alVolver?: () => void
  /** Contenido entre el progreso y el título (la bienvenida del primer paso). */
  cabecera?: ReactNode
}

/** Estructura común de cada paso del primer uso (maquetas P1): progreso, título, explicación, opciones y pie. */
export function PantallaPaso({ paso, titulo, texto, children, pie, alVolver, cabecera }: PantallaPasoProps) {
  const { t } = useTranslation()
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-margen-movil pt-5 pb-7">
      <div className="flex h-tactil items-center gap-2.5">
        {alVolver && (
          <Boton variante="texto" aria-label={t('primerUso.atras')} onClick={alVolver} className="-ml-2.5 size-tactil px-0 text-texto">
            <Icono nombre="atras" trazo={1.8} />
          </Boton>
        )}
        <Progreso paso={paso} />
      </div>
      {cabecera}
      <h1 className={unirClases('mb-1.5 font-titulos text-titulo1 font-medium', cabecera ? 'mt-11' : 'mt-9')}>{titulo}</h1>
      <p className="mt-0 mb-6 text-secundario text-texto-suave">{texto}</p>
      {children}
      <div className="mt-auto flex flex-col gap-2 pt-6">{pie}</div>
    </main>
  )
}
