import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { leerAfinador, posicionEnEscala, type LecturaAfinador } from '../../audio/afinador/afinador.ts'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { nombreCientifico, nombreNota } from '../../contenido/notas.ts'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, TRANSICION, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import { Selector } from '../../ui/Selector.tsx'
import { useAfinador } from './useAfinador.ts'

type Modo = 'auto' | 'cuerda'

const AFINACION = AFINACION_ESTANDAR[INSTRUMENTO_ACTUAL] ?? []
/** Cuerdas de la 6.ª (grave) a la 1.ª (aguda), como en la maqueta. */
const CUERDAS_DE_GRAVE_A_AGUDA = AFINACION.map((_, indice) => AFINACION.length - indice)
const CENTRO_ESCALA = 50
const MARCAS_ESCALA = [0, 25, CENTRO_ESCALA, 75, 100] as const
const DECIMALES_HZ = 1
const PORCENTAJE = 100

function useNombres() {
  const { t } = useTranslation()
  return t('notas.nombres', { returnObjects: true }) as string[]
}

/** Escala de −50 a +50 cents con la aguja; la franja central es "afinada" (maqueta P3). */
function Escala({ lectura }: { lectura: LecturaAfinador | null }) {
  const { t } = useTranslation()
  const etiqueta = lectura ? t('afinador.desviacion', { count: Math.abs(lectura.cents), estado: t(`afinador.estado.${lectura.estado}`) }) : t('afinador.sinNota')
  return (
    <div role="img" aria-label={etiqueta} className="relative h-17.5">
      <div className="absolute inset-x-0 top-8.5 h-0.5 bg-nota-pasada" />
      <div className="absolute top-4.5 left-1/2 h-8.5 w-7.5 -translate-x-1/2 rounded-md bg-dorado/20" />
      {MARCAS_ESCALA.map((marca) => (
        <div
          key={marca}
          aria-hidden="true"
          className={unirClases('absolute -translate-x-1/2', marca === CENTRO_ESCALA ? 'top-5.5 h-6.5 w-0.5 bg-dorado' : 'top-7 h-3.5 w-px bg-texto-inactivo')}
          style={{ left: `${marca}%` }}
        />
      ))}
      {lectura && (
        <div
          aria-hidden="true"
          data-testid="aguja"
          className={unirClases('absolute top-1 h-15.5 w-1 -translate-x-1/2 rounded-sm', lectura.estado === 'afinada' ? 'bg-correcto' : 'bg-acento', TRANSICION)}
          style={{ left: `${posicionEnEscala(lectura.cents) * PORCENTAJE}%` }}
        />
      )}
      <span aria-hidden="true" className="absolute top-13 left-0 text-etiqueta text-texto-suave">−50</span>
      <span aria-hidden="true" className="absolute top-13 left-1/2 -translate-x-1/2 text-etiqueta text-texto-suave">0</span>
      <span aria-hidden="true" className="absolute top-13 right-0 text-etiqueta text-texto-suave">+50</span>
    </div>
  )
}

/** Cents con signo tipográfico: +6, −6, 0. */
function formatearCents(cents: number): string {
  if (cents > 0) return `+${cents}`
  return cents < 0 ? `−${Math.abs(cents)}` : '0'
}

type Sentido = 'afinada' | 'grave' | 'aguda'

function sentidoDe(lectura: LecturaAfinador): Sentido {
  if (lectura.estado === 'afinada') return 'afinada'
  return lectura.cents < 0 ? 'grave' : 'aguda'
}

const ICONO_SENTIDO = { afinada: 'marca', grave: 'bajar', aguda: 'subir' } as const

function TextoEstado({ lectura }: { lectura: LecturaAfinador | null }) {
  const { t } = useTranslation()
  if (!lectura) return <p className="mt-3.5 mb-0 text-center text-cita text-texto-suave">{t('afinador.tocaUnaCuerda')}</p>
  const sentido = sentidoDe(lectura)
  const estado = t(`afinador.estado.${lectura.estado}`)
  return (
    <>
      <p className={unirClases('mt-3.5 mb-0 flex items-center justify-center gap-1.5 text-cita font-semibold', sentido === 'afinada' ? 'text-correcto' : 'text-aviso')}>
        <Icono nombre={ICONO_SENTIDO[sentido]} tamano={16} trazo={2.6} />
        {t('afinador.lectura', { estado, cents: formatearCents(lectura.cents) })}
      </p>
      {/* Solo se anuncia el estado, no los cents, que cambian decenas de veces por segundo. */}
      <span role="status" className="sr-only">
        {estado}
      </span>
      <p className="mt-1 mb-0 text-center text-secundario text-texto-suave">{t(`afinador.consejo.${sentido}`)}</p>
    </>
  )
}

interface PropsCuerdas {
  actual: number | undefined
  /** En modo por cuerda los botones eligen (aria-pressed); en automático solo marcan la cuerda detectada. */
  eligiendo: boolean
  afinadas: ReadonlySet<number>
  alElegir: (cuerda: number) => void
}

function BotonesCuerdas({ actual, eligiendo, afinadas, alElegir }: PropsCuerdas) {
  const { t } = useTranslation()
  const nombres = useNombres()
  return (
    <section className="mt-8.5">
      <div role="group" aria-label={t('afinador.cuerdas')} className="grid grid-cols-6 gap-2">
        {CUERDAS_DE_GRAVE_A_AGUDA.map((cuerda) => {
          const nota = nombreNota(AFINACION[cuerda - 1]!, nombres)
          const esActual = cuerda === actual
          const afinada = afinadas.has(cuerda)
          return (
            <button
              key={cuerda}
              type="button"
              aria-pressed={eligiendo ? esActual : undefined}
              aria-current={!eligiendo && esActual ? 'true' : undefined}
              aria-label={t(afinada ? 'afinador.cuerdaAfinada' : 'afinador.cuerda', { cuerda, nota })}
              onClick={() => alElegir(cuerda)}
              className={unirClases(
                'flex h-pastilla flex-col items-center justify-center gap-0.5 rounded-boton font-titulos text-titulo2',
                esActual ? 'border-2 border-acento bg-acento-suave text-acento-texto' : 'border border-borde-fuerte bg-superficie text-texto',
                TRANSICION,
                FOCO,
              )}
            >
              {nota}
              {afinada && <Icono nombre="marca" tamano={12} trazo={3} className="text-correcto" />}
            </button>
          )
        })}
      </div>
      <p className="mt-2.5 mb-0 text-center text-etiqueta text-texto-suave">{t('afinador.ordenCuerdas')}</p>
    </section>
  )
}

function NotaGrande({ lectura, hz }: { lectura: LecturaAfinador | null; hz: number | null }) {
  const { t, i18n } = useTranslation()
  const nombres = useNombres()
  const formato = new Intl.NumberFormat(i18n.resolvedLanguage, { minimumFractionDigits: DECIMALES_HZ, maximumFractionDigits: DECIMALES_HZ })
  return (
    <section className="mt-10 flex min-h-31 flex-col items-center">
      <span className="font-titulos text-nota font-medium">{lectura ? nombreNota(lectura.midiObjetivo, nombres) : '—'}</span>
      {lectura && hz !== null && (
        <span className="mt-1 text-cuerpo text-texto-suave tabular-nums">
          {t('afinador.detalle', { nota: nombreCientifico(lectura.midiObjetivo), cuerda: lectura.cuerda, hz: formato.format(hz) })}
        </span>
      )}
    </section>
  )
}

/** Antes de escuchar: para qué se usa el micrófono, el botón que lo pide y, si falló, por qué (ui.md §7). */
function PedirMicrofono({ pidiendo, motivo, alPedir }: { pidiendo: boolean; motivo?: string; alPedir: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="mt-10 flex flex-col items-center gap-4 text-center">
      <p className="m-0 max-w-sm text-cuerpo text-texto-suave">{t('afinador.explicacion')}</p>
      {motivo && (
        <p role="alert" className="m-0 max-w-sm text-cuerpo font-semibold text-aviso">
          {t(`afinador.error.${motivo}`)}
        </p>
      )}
      <Boton onClick={alPedir} disabled={pidiendo}>
        {t(pidiendo ? 'afinador.pidiendo' : motivo ? 'afinador.reintentar' : 'afinador.empezar')}
      </Boton>
    </section>
  )
}

/** P3 · Afinador (maqueta `Afinador`): nota, escala de cents, texto y cuerdas, en automático o por cuerda. */
export function Afinador() {
  const { t } = useTranslation()
  const { estado, empezar } = useAfinador()
  const [modo, setModo] = useState<Modo>('auto')
  const [cuerdaElegida, setCuerdaElegida] = useState(CUERDAS_DE_GRAVE_A_AGUDA[0]!)
  const [afinadas, setAfinadas] = useState<ReadonlySet<number>>(new Set())

  const hz = estado.fase === 'escuchando' ? estado.hz : null
  const lectura = hz === null ? null : leerAfinador(hz, AFINACION, modo === 'cuerda' ? cuerdaElegida : undefined)
  const cuerdaAfinada = lectura?.estado === 'afinada' ? lectura.cuerda : undefined
  useEffect(() => {
    if (cuerdaAfinada !== undefined) setAfinadas((previas) => (previas.has(cuerdaAfinada) ? previas : new Set(previas).add(cuerdaAfinada)))
  }, [cuerdaAfinada])

  const elegirCuerda = (cuerda: number) => {
    setModo('cuerda')
    setCuerdaElegida(cuerda)
  }

  return (
    <section className="flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-titulos text-portada font-medium">{t('afinador.titulo')}</h1>
        <Selector<Modo>
          etiqueta={t('afinador.deteccion')}
          opciones={[
            { valor: 'auto', etiqueta: t('afinador.automatico') },
            { valor: 'cuerda', etiqueta: t('afinador.porCuerda') },
          ]}
          valor={modo}
          alCambiar={setModo}
        />
      </header>
      <p className="mt-1.5 mb-0 text-secundario text-texto-suave">{t('afinador.instrumento')}</p>

      {estado.fase === 'escuchando' ? (
        <>
          <NotaGrande lectura={lectura} hz={hz} />
          <section className="mt-8.5">
            <Escala lectura={lectura} />
            <TextoEstado lectura={lectura} />
          </section>
        </>
      ) : (
        <PedirMicrofono pidiendo={estado.fase === 'pidiendo'} motivo={estado.fase === 'error' ? estado.motivo : undefined} alPedir={() => void empezar()} />
      )}

      <BotonesCuerdas actual={modo === 'cuerda' ? cuerdaElegida : lectura?.cuerda} eligiendo={modo === 'cuerda'} afinadas={afinadas} alElegir={elegirCuerda} />
    </section>
  )
}
