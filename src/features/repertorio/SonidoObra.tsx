import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { PASO_VOLUMEN, VOLUMENES_ACOMPANAMIENTO, type Ajustes } from '../../data/ajustes.ts'
import type { EstadoSonido } from '../../notation/sonido.ts'
import { Boton } from '../../ui/Boton.tsx'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Icono } from '../../ui/Icono.tsx'

const VOLUMEN_MINIMO = VOLUMENES_ACOMPANAMIENTO[0]
const VOLUMEN_MAXIMO = VOLUMENES_ACOMPANAMIENTO[VOLUMENES_ACOMPANAMIENTO.length - 1]

export type Volumen = Ajustes['volumenAcompanamiento']

export interface SonidoObraProps extends ControlesSonidoProps {
  /** `undefined` mientras la partitura no está dibujada: aún no se puede escuchar. */
  estado: EstadoSonido | undefined
  alAlternar: () => void
}

const esVolumen = (valor: number): valor is Volumen => (VOLUMENES_ACOMPANAMIENTO as readonly number[]).includes(valor)

/** Fila de la tarjeta: etiqueta a la izquierda y control a la derecha (maquetas `Partitura-Movil` y `Partitura-PC`). */
const FILA = 'flex min-h-14 items-center gap-3'

export interface ControlesSonidoProps {
  volumen: Volumen
  sueneMiParte: boolean
  alCambiarVolumen: (volumen: Volumen) => void
  alCambiarMiParte: (suena: boolean) => void
}

/** Volumen del acompañamiento y «Que suene mi parte»: en la ficha y en el panel «Sonido» de la vista de juego (V4.8b2). */
export function ControlesSonido({ volumen, sueneMiParte, alCambiarVolumen, alCambiarMiParte }: ControlesSonidoProps) {
  const { t } = useTranslation()
  const idVolumen = useId()
  const idMiParte = useId()
  return (
    <>
      <div className={`${FILA} border-b border-borde`}>
        <label htmlFor={idVolumen} className="flex-1">
          {t('repertorio.sonido.acompanamiento')}
        </label>
        <input
          id={idVolumen}
          type="range"
          min={VOLUMEN_MINIMO}
          max={VOLUMEN_MAXIMO}
          step={PASO_VOLUMEN}
          value={volumen}
          onChange={(evento) => {
            const valor = Number(evento.target.value)
            if (esVolumen(valor)) alCambiarVolumen(valor)
          }}
          className="w-36 accent-acento lg:w-30"
        />
        <span className="w-10 text-right text-secundario text-texto-suave">{t('repertorio.sonido.porcentaje', { valor: volumen })}</span>
      </div>
      <div className={FILA}>
        <label htmlFor={idMiParte} className="flex flex-1 flex-col">
          <span>{t('repertorio.sonido.miParte')}</span>
          <span className="text-secundario text-texto-suave lg:hidden">{t('repertorio.sonido.miParteAyuda')}</span>
        </label>
        <input
          id={idMiParte}
          type="checkbox"
          role="switch"
          checked={sueneMiParte}
          onChange={(evento) => alCambiarMiParte(evento.target.checked)}
          className="h-6 w-11 accent-acento"
        />
      </div>
    </>
  )
}

/** Tarjeta «Sonido» de la ficha: volumen del acompañamiento, «Que suene mi parte» y «Escuchar la obra». */
export function SonidoObra({ estado, alAlternar, ...controles }: SonidoObraProps) {
  const { t } = useTranslation()
  const sonando = estado === 'sonando'
  const sePuedeAlternar = estado === 'inactivo' || estado === 'parado' || sonando

  return (
    <Tarjeta role="region" aria-label={t('repertorio.sonido.titulo')} className="flex flex-col px-4 py-1 lg:px-5">
      <EtiquetaSeccion className="mt-3 mb-1 hidden lg:block">{t('repertorio.sonido.titulo')}</EtiquetaSeccion>
      <ControlesSonido {...controles} />
      <Boton variante="secundario" className="mt-1 mb-3 w-full" disabled={!sePuedeAlternar} onClick={alAlternar}>
        <Icono nombre={sonando ? 'pausa' : 'reproducir'} />
        {estado === 'cargando' ? t('repertorio.sonido.preparando') : sonando ? t('repertorio.sonido.pausar') : t('repertorio.sonido.escuchar')}
      </Boton>
      {estado === 'error' && (
        <p role="status" className="m-0 mb-3 text-secundario text-texto-suave">
          {t('repertorio.sonido.error')}
        </p>
      )}
    </Tarjeta>
  )
}
