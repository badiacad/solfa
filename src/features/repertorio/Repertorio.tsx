import { useTranslation } from 'react-i18next'
import { hashDe, hashDeObra } from '../../app/rutas.ts'
import { GRADO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { useTextosObras } from '../../contenido/useTextosObras.ts'
import type { TextosObra } from '../../contenido/textos.ts'
import { Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { Icono } from '../../ui/Icono.tsx'
import { detalleObra, type ObraEnRepertorio } from './detalleObra.ts'
import { useRepertorio } from './useRepertorio.ts'

const TAMANO_ESTRELLA_FILA = 16
const GRADOS_SIGUIENTES = [GRADO_ACTUAL + 1] as const

function FilaObra({ obra, textos }: { obra: ObraEnRepertorio; textos: TextosObra | undefined }) {
  const { t } = useTranslation()
  return (
    <li>
      <a
        href={hashDeObra(obra.id)}
        className={unirClases('flex min-h-tactil items-center gap-3.5 rounded-tarjeta border border-borde bg-superficie px-3.5 py-2.5 text-texto no-underline', FOCO)}
      >
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-acento-suave text-acento-texto">
          <Icono nombre="repertorio" tamano={20} trazo={1.7} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-titulos text-titulo2 leading-tight font-medium">{textos?.titulo ?? obra.nombre}</span>
          <span className="text-secundario text-texto-suave">{textos?.autor ?? ''}</span>
          <span className="text-etiqueta text-texto-suave">{detalleObra(t, obra)}</span>
        </span>
        <Estrellas conseguidas={obra.estrellas} tamano={TAMANO_ESTRELLA_FILA} etiqueta={etiquetaEstrellas(t)} />
      </a>
    </li>
  )
}

/** P10 · Repertorio: las obras del grado, libres, con su autor, lección sugerida, compás y estrellas (maqueta `Main`). */
export function Repertorio() {
  const { t } = useTranslation()
  const obras = useRepertorio()
  const { textosObra } = useTextosObras()

  return (
    <section className="flex flex-col gap-4">
      <header>
        <h1 className="m-0 font-titulos text-titulo1 font-medium">{t('navegacion.repertorio')}</h1>
        <p className="mt-1 mb-0 text-secundario text-texto-suave">{t('repertorio.subtitulo', { grado: t('temario.grado', { numero: GRADO_ACTUAL }) })}</p>
      </header>

      <nav aria-label={t('temario.grados')} className="flex gap-2">
        <a href={hashDe('repertorio')} aria-current="page" className={unirClases('flex h-10 shrink-0 items-center rounded-full bg-acento px-4 font-semibold text-sobre-acento no-underline', FOCO)}>
          {t('temario.grado', { numero: GRADO_ACTUAL })}
        </a>
        {GRADOS_SIGUIENTES.map((grado) => (
          <span key={grado} className="flex h-10 shrink-0 items-center rounded-full border border-borde-fuerte px-3.5 text-texto-inactivo">
            {t('repertorio.gradoMasAdelante', { numero: grado })}
          </span>
        ))}
      </nav>

      {obras === undefined ? (
        <Tarjeta aria-hidden="true" className="h-20" />
      ) : obras.length === 0 ? (
        <Tarjeta className="p-4">
          <p className="m-0 text-texto-suave">{t('repertorio.vacio')}</p>
        </Tarjeta>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {obras.map((obra) => (
            <FilaObra key={obra.id} obra={obra} textos={textosObra(obra.nombre)} />
          ))}
        </ul>
      )}

      <p className="m-0 text-secundario text-texto-suave">{t('repertorio.pie')}</p>
    </section>
  )
}
