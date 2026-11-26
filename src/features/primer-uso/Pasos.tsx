import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  IDIOMAS_AJUSTE,
  INSTRUMENTOS_AJUSTE,
  ITINERARIOS,
  OBJETIVOS_DIARIOS_MIN,
  type Ajustes,
} from '../../data/ajustes.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { Icono } from '../../ui/Icono.tsx'
import { Opciones } from './Opciones.tsx'

export type Idioma = NonNullable<Ajustes['idioma']>
export type Instrumento = NonNullable<Ajustes['instrumento']>
export type Itinerario = NonNullable<Ajustes['itinerario']>
export type Objetivo = Ajustes['objetivoDiario']

/** En el primer slice solo hay guitarra y el itinerario de exámenes graduados (R1; conservatorio en su fase). */
export const INSTRUMENTOS_DISPONIBLES: readonly Instrumento[] = [INSTRUMENTO_ACTUAL]
export const ITINERARIOS_DISPONIBLES: readonly Itinerario[] = ['graduados']

const TAMANO_LOGO_BIENVENIDA = 40
const TAMANO_DIBUJO_INSTRUMENTO = 56

/** Trazos de los instrumentos de la maqueta P1 (cuadrícula de 48). */
const DIBUJO_INSTRUMENTO: Record<Instrumento, ReactNode> = {
  gtr: (
    <>
      <path d="M30 6l6 6M33 9L22 20" />
      <path d="M22 20c-3-2-8-1-10 2-2 2-1 5-3 7-3 3-2 8 1 11s8 4 11 1c2-2 5-1 7-3 3-2 4-7 2-10" />
      <circle cx="18" cy="30" r="3" />
      <path d="M14 36l-2 2" />
    </>
  ),
  baj: (
    <>
      <path d="M34 4l6 6M37 7L22 22" />
      <path d="M22 22c-3-2-8-1-10 2-2 2-1 5-3 7-3 3-2 8 1 11s8 4 11 1c2-2 5-1 7-3 3-2 4-7 2-10" />
      <circle cx="18" cy="32" r="3" />
    </>
  ),
  pno: (
    <>
      <rect x="6" y="12" width="36" height="24" rx="2" />
      <path d="M14 12v24M22 12v24M30 12v24M38 12v24" />
      <path d="M11 12v14M19 12v14M27 12v14M35 12v14" strokeWidth="3" />
    </>
  ),
  voz: (
    <>
      <rect x="18" y="6" width="12" height="22" rx="6" />
      <path d="M12 22a12 12 0 0 0 24 0M24 34v8M18 42h12" />
    </>
  ),
}

export function Bienvenida() {
  const { t } = useTranslation()
  return (
    <div className="mt-12 flex flex-col items-center gap-2.5 text-center">
      <Icono nombre="repertorio" tamano={TAMANO_LOGO_BIENVENIDA} className="text-acento" />
      <span className="font-titulos text-titulo1 font-semibold tracking-wide">{t('app.titulo')}</span>
      <p className="m-0 font-titulos text-cita text-texto-suave italic">{t('primerUso.bienvenida')}</p>
    </div>
  )
}

interface PasoProps<V> {
  valor: V
  alCambiar: (valor: V) => void
}

export function OpcionesIdioma({ valor, alCambiar, detectado }: PasoProps<Idioma> & { detectado: string }) {
  const { t } = useTranslation()
  return (
    <Opciones
      etiqueta={t('primerUso.idioma.etiqueta')}
      valor={valor}
      alCambiar={alCambiar}
      opciones={IDIOMAS_AJUSTE.map((idioma) => ({
        valor: idioma,
        contenido: (
          <span className="flex flex-1 flex-col items-start pr-8 text-cuerpo font-semibold">
            {t(`primerUso.idioma.nombres.${idioma}`)}
            {idioma === detectado && (
              <span className="text-secundario font-normal text-texto-suave">{t('primerUso.idioma.detectado')}</span>
            )}
          </span>
        ),
      }))}
    />
  )
}

export function OpcionesInstrumento({ valor, alCambiar }: PasoProps<Instrumento>) {
  const { t } = useTranslation()
  return (
    <Opciones
      forma="rejilla"
      etiqueta={t('primerUso.instrumento.etiqueta')}
      valor={valor}
      alCambiar={alCambiar}
      opciones={INSTRUMENTOS_AJUSTE.map((instrumento) => {
        const disponible = INSTRUMENTOS_DISPONIBLES.includes(instrumento)
        return {
          valor: instrumento,
          desactivada: !disponible,
          contenido: (
            <>
              <svg
                width={TAMANO_DIBUJO_INSTRUMENTO}
                height={TAMANO_DIBUJO_INSTRUMENTO}
                viewBox="0 0 48 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
                className={disponible ? 'text-acento' : undefined}
              >
                {DIBUJO_INSTRUMENTO[instrumento]}
              </svg>
              <span className="text-cita font-semibold">{t(`primerUso.instrumento.nombres.${instrumento}`)}</span>
              {!disponible && <span className="text-secundario">{t('comun.llegaMasAdelante')}</span>}
            </>
          ),
        }
      })}
    />
  )
}

export function OpcionesItinerario({ valor, alCambiar }: PasoProps<Itinerario>) {
  const { t } = useTranslation()
  return (
    <Opciones
      etiqueta={t('primerUso.itinerario.etiqueta')}
      valor={valor}
      alCambiar={alCambiar}
      opciones={ITINERARIOS.map((itinerario) => {
        const disponible = ITINERARIOS_DISPONIBLES.includes(itinerario)
        return {
          valor: itinerario,
          desactivada: !disponible,
          contenido: (
            <span className="flex flex-col gap-1 py-2 pr-8">
              <span className="text-etiqueta font-semibold tracking-etiqueta text-dorado-texto uppercase">
                {t(`primerUso.itinerario.${itinerario}.etiqueta`)}
              </span>
              <span className="font-titulos text-titulo2">{t(`primerUso.itinerario.${itinerario}.nombre`)}</span>
              <span className="text-secundario text-texto-suave">
                {disponible ? t(`primerUso.itinerario.${itinerario}.texto`) : t('comun.llegaMasAdelante')}
              </span>
            </span>
          ),
        }
      })}
    />
  )
}

export function OpcionesObjetivo({ valor, alCambiar }: PasoProps<Objetivo>) {
  const { t } = useTranslation()
  return (
    <Opciones
      etiqueta={t('primerUso.objetivo.etiqueta')}
      valor={String(valor)}
      alCambiar={(texto) => {
        const elegido = OBJETIVOS_DIARIOS_MIN.find((minutos) => String(minutos) === texto)
        if (elegido !== undefined) alCambiar(elegido)
      }}
      opciones={OBJETIVOS_DIARIOS_MIN.map((minutos) => ({
        valor: String(minutos),
        contenido: (
          <span className="text-cuerpo">
            <strong>{t('primerUso.objetivo.minutos', { minutos })}</strong> · {t(`primerUso.objetivo.nivel.${minutos}`)}
          </span>
        ),
      }))}
    />
  )
}
