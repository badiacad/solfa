import { useEffect, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe } from '../../app/rutas.ts'
import { useTextosObras } from '../../contenido/useTextosObras.ts'
import { Boton, type VarianteBoton } from '../../ui/Boton.tsx'
import { EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { CabeceraVolver } from '../../ui/CabeceraVolver.tsx'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { detalleObra } from './detalleObra.ts'
import { PartituraObra } from './PartituraObra.tsx'
import { useObra } from './useRepertorio.ts'

const TAMANO_ESTRELLA_FICHA = 16

interface DestinosObra {
  practica?: string
  actuacion?: string
}

/** Práctica y Actuación: un botón sin destino está desactivado y un único aviso explica por qué (docs/ui.md §8). */
export function AccionesObra({ destinos = {} }: { destinos?: DestinosObra }) {
  const { t } = useTranslation()
  const idAviso = useId()
  const acciones: { clave: keyof DestinosObra; variante: VarianteBoton; texto: string }[] = [
    { clave: 'practica', variante: 'secundario', texto: t('repertorio.partitura.practica') },
    { clave: 'actuacion', variante: 'principal', texto: t('repertorio.partitura.actuacion') },
  ]
  const hayDesactivadas = acciones.some(({ clave }) => !destinos[clave])

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start gap-3">
        {acciones.map(({ clave, variante, texto }) => {
          const destino = destinos[clave]
          return destino ? (
            <a key={clave} href={destino}>
              <Boton variante={variante}>{texto}</Boton>
            </a>
          ) : (
            <Boton key={clave} variante={variante} disabled aria-describedby={idAviso}>
              {texto}
            </Boton>
          )
        })}
      </div>
      {hayDesactivadas && (
        <span id={idAviso} className="text-secundario text-texto-suave">
          {t('repertorio.partitura.llegaMasAdelante')}
        </span>
      )}
    </div>
  )
}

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
    <section className="flex flex-col gap-4 lg:gap-5">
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
      <AccionesObra />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:flex-1">
          <PartituraObra archivoId={obra.archivoOriginal} />
        </div>
        <Tarjeta className="flex flex-col gap-2 p-4 lg:w-80 lg:shrink-0">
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
      </div>
    </section>
  )
}
