import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe, hashDeJuego } from '../../app/rutas.ts'
import { useTextosObras } from '../../contenido/useTextosObras.ts'
import type { ControlSonido, EstadoSonido } from '../../notation/sonido.ts'
import { Boton } from '../../ui/Boton.tsx'
import { EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { CabeceraVolver } from '../../ui/CabeceraVolver.tsx'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { detalleObra } from './detalleObra.ts'
import { PartituraObra } from './PartituraObra.tsx'
import { SonidoObra } from './SonidoObra.tsx'
import { usePreferenciasSonido } from './usePreferenciasSonido.ts'
import { useObra } from './useRepertorio.ts'

const TAMANO_ESTRELLA_FICHA = 16

interface DestinosObra {
  practica: string
  actuacion: string
}

/** Práctica y Actuación: abren la obra en la vista de juego. */
export function AccionesObra({ destinos }: { destinos: DestinosObra }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-start gap-3">
      <Boton asChild variante="secundario">
        <a href={destinos.practica}>{t('repertorio.partitura.practica')}</a>
      </Boton>
      <Boton asChild variante="principal">
        <a href={destinos.actuacion}>{t('repertorio.partitura.actuacion')}</a>
      </Boton>
    </div>
  )
}

/**
 * Ficha de una obra (V4-D12): título, autor, lección sugerida, estrellas, sonido (V4.8b1) y registro de licencia.
 * Una obra desconocida lleva a Repertorio.
 */
export function FichaObra({ id }: { id: string }) {
  const { t } = useTranslation()
  const { textosObra } = useTextosObras()
  const obra = useObra(id)
  const [sonido, setSonido] = useState<ControlSonido>()
  const [estadoSonido, setEstadoSonido] = useState<EstadoSonido>()
  const preferencias = usePreferenciasSonido()
  const desconocida = obra === null
  useEffect(() => {
    if (desconocida) window.location.replace(hashDe('repertorio'))
  }, [desconocida])
  if (!obra) return null
  const textos = textosObra(obra.nombre)

  return (
    <section className="flex flex-col gap-4 lg:gap-5">
      <CabeceraVolver destino={hashDe('repertorio')} etiqueta={t('repertorio.volver')} texto={t('navegacion.repertorio')} />
      {/* En el PC, Práctica y Actuación van a la derecha del título (maqueta `Partitura-PC`). */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <header className="flex flex-col gap-1">
          <h1 className="m-0 font-titulos text-titulo1 font-medium">{textos?.titulo ?? obra.nombre}</h1>
          <p className="m-0 text-secundario text-texto-suave">{textos?.autor ?? ''}</p>
          <div className="flex items-center gap-2 text-secundario text-texto-suave">
            <span>{detalleObra(t, obra)}</span>
            <span aria-hidden="true">·</span>
            <Estrellas conseguidas={obra.estrellas} tamano={TAMANO_ESTRELLA_FICHA} etiqueta={etiquetaEstrellas(t)} />
          </div>
        </header>
        <AccionesObra destinos={{ practica: hashDeJuego(obra.id), actuacion: hashDeJuego(obra.id, true) }} />
      </div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:flex-1">
          <PartituraObra
            alListo={setSonido}
            archivoId={obra.archivoOriginal}
            sonido={{ volumenAcompanamiento: preferencias.volumenAcompanamiento, sueneMiParte: preferencias.sueneMiParte }}
            alCambiarSonido={setEstadoSonido}
          />
        </div>
        <div className="flex flex-col gap-4 lg:w-80 lg:shrink-0">
          <SonidoObra
            estado={estadoSonido}
            volumen={preferencias.volumenAcompanamiento}
            sueneMiParte={preferencias.sueneMiParte}
            alCambiarVolumen={preferencias.cambiarVolumen}
            alCambiarMiParte={preferencias.cambiarMiParte}
            alAlternar={() => sonido?.alternar()}
          />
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
        </div>
      </div>
    </section>
  )
}
