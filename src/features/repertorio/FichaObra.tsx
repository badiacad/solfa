import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe } from '../../app/rutas.ts'
import { useTextosObras } from '../../contenido/useTextosObras.ts'
import { EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { CabeceraVolver } from '../../ui/CabeceraVolver.tsx'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { detalleObra } from './detalleObra.ts'
import { useObra } from './useRepertorio.ts'

const TAMANO_ESTRELLA_FICHA = 16

/** Ficha de una obra (V4-D12): título, autor, lección sugerida, estrellas y registro de licencia. Una obra desconocida lleva a Repertorio. */
export function FichaObra({ id }: { id: string }) {
  const { t } = useTranslation()
  const { textosObra } = useTextosObras()
  const obra = useObra(id)
  const desconocida = obra === null
  useEffect(() => {
    if (desconocida) window.location.replace(hashDe('repertorio'))
  }, [desconocida])
  if (!obra) return null
  const textos = textosObra(obra.nombre)

  return (
    <section className="flex flex-col gap-4">
      <CabeceraVolver destino={hashDe('repertorio')} etiqueta={t('repertorio.volver')} texto={t('navegacion.repertorio')} />
      <header className="flex flex-col gap-1">
        <h1 className="m-0 font-titulos text-titulo1 font-medium">{textos?.titulo ?? obra.nombre}</h1>
        <p className="m-0 text-secundario text-texto-suave">{textos?.autor ?? ''}</p>
        <div className="flex items-center gap-2 text-secundario text-texto-suave">
          <span>{detalleObra(t, obra)}</span>
          <span aria-hidden="true">·</span>
          <Estrellas conseguidas={obra.estrellas} tamano={TAMANO_ESTRELLA_FICHA} etiqueta={etiquetaEstrellas(t)} />
        </div>
      </header>
      <Tarjeta className="flex flex-col gap-2 p-4">
        <EtiquetaSeccion>{t('repertorio.licenciaYOrigen')}</EtiquetaSeccion>
        <p className="m-0">
          <span className="font-semibold">{t('repertorio.fuente')}: </span>
          {obra.fuente}
        </p>
        <p className="m-0">
          <span className="font-semibold">{t('repertorio.licencia')}: </span>
          {obra.licencia}
        </p>
      </Tarjeta>
    </section>
  )
}
