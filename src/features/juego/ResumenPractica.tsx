import { useTranslation } from 'react-i18next'
import { nombreNota } from '../../contenido/notas.ts'
import type { ErrorRepetido } from '../../evaluacion/practica.ts'
import { TRASTES_MAXIMOS_CONSEJO } from '../../juego/consejo.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { Icono } from '../../ui/Icono.tsx'
import { CabeceraCierre } from './Comunes.tsx'
import type { DatosEjercicio } from './useEjercicio.ts'
import type { FinalPractica } from './usePractica.ts'

const MS_POR_MINUTO = 60_000
const PORCENTAJE = 100

type CambioTempo = 'baja' | 'sube' | 'mantiene'

function cambioDeTempo(actual: number, sugerido: number): CambioTempo {
  if (sugerido < actual) return 'baja'
  return sugerido > actual ? 'sube' : 'mantiene'
}

function useNombres() {
  const { t } = useTranslation()
  return t('notas.nombres', { returnObjects: true }) as string[]
}

/** Tempo sugerido para la próxima vez (R-PRAC-4) y por qué. */
function TempoSugerido({ final }: { final: FinalPractica }) {
  const { t } = useTranslation()
  const sugerido = final.resumen.tempoSugeridoPorcentaje
  const clave = cambioDeTempo(final.tempoPorcentaje, sugerido)
  return (
    <Tarjeta className="mt-5.5 flex items-center gap-3.5 px-4.5 py-4">
      <span className="flex size-tactil shrink-0 items-center justify-center rounded-full bg-acento-suave text-acento-texto">
        <Icono nombre="reloj" tamano={20} trazo={1.8} />
      </span>
      <span className="flex flex-col gap-0.5">
        <EtiquetaSeccion>{t('resumen.tempoSugerido')}</EtiquetaSeccion>
        <span className="font-titulos text-titulo2">{t(`resumen.tempo.${clave}`, { porcentaje: sugerido })}</span>
        <span className="text-secundario text-texto-suave">
          {t(`resumen.motivo.${clave}`, { count: final.resumen.notasFalladas, total: final.totalNotas })}
        </span>
      </span>
    </Tarjeta>
  )
}

/** Los compases con más fallos, con una barra relativa al que más tiene (maqueta `Resumen-Practica`). */
function CompasesFallados({ final }: { final: FinalPractica }) {
  const { t } = useTranslation()
  const compases = final.resumen.compasesMasFallados
  const maximo = compases[0]?.fallos ?? 0
  if (maximo === 0) return null
  return (
    <section className="mt-4.5">
      <h2 className="mt-0 mb-2.5 font-titulos text-titulo2 font-medium">{t('resumen.dondeFallaste')}</h2>
      <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
        {compases.map(({ compas, fallos }) => (
          <li key={compas} className="flex items-center gap-3 text-secundario">
            <span className="w-19">{t('resumen.compas', { compas })}</span>
            <span aria-hidden="true" className="h-2 flex-1 rounded-full bg-borde">
              <span className="block h-2 rounded-full bg-aviso" style={{ width: `${(fallos / maximo) * PORCENTAJE}%` }} />
            </span>
            <span className="w-16 text-right tabular-nums">{t('resumen.fallos', { count: fallos })}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Trastes en la cuerda de la nota esperada y de la que sonó, si caben en la posición de la mano. */
function trastesDe(error: ErrorRepetido): { esperado: number; oido: number } | null {
  const traste = error.trasteEsperado
  if (traste === undefined) return null
  const oido = traste + error.midiOido - error.midiEsperado
  return oido >= 0 && Math.abs(oido - traste) <= TRASTES_MAXIMOS_CONSEJO ? { esperado: traste, oido } : null
}

/** El error que más se repite: qué suena en lugar de qué (maqueta `Resumen-Practica`). */
function ErrorQueSeRepite({ error }: { error: ErrorRepetido }) {
  const { t } = useTranslation()
  const nombres = useNombres()
  const trastes = trastesDe(error)
  const notas = { oida: nombreNota(error.midiOido, nombres), esperada: nombreNota(error.midiEsperado, nombres) }
  const texto = trastes ? t('resumen.tocasEnTraste', { ...notas, ...trastes }) : t('resumen.tocas', notas)
  return (
    <section className="mt-5 border-t border-borde pt-3.5">
      <h2 className="mt-0 mb-1.5 font-titulos text-titulo2 font-medium">{t('resumen.seRepite')}</h2>
      <p className="m-0 flex items-center gap-2 text-cuerpo">
        <Icono nombre="cerrar" tamano={16} trazo={2.6} className="shrink-0 text-aviso" />
        {texto}
      </p>
    </section>
  )
}

interface PropsResumen {
  datos: DatosEjercicio
  final: FinalPractica
  alPracticar: (tempoPorcentaje: number) => void
  alPasarActuacion: () => void
}

/** P8 · Resumen de la práctica (maqueta `Resumen-Practica`, R-PRAC-4): sin nota, solo pistas para mejorar. */
export function ResumenPractica({ datos, final, alPracticar, alPasarActuacion }: PropsResumen) {
  const { t } = useTranslation()
  const minutos = Math.round(final.duracionMs / MS_POR_MINUTO)
  const sugerido = final.resumen.tempoSugeridoPorcentaje
  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-margen-movil pt-5 pb-7">
      <CabeceraCierre etiqueta={t('resumen.titulo', { numero: datos.numero })} leccion={datos.leccion} />
      <h1 className="mt-5 mb-1.5 font-titulos text-titulo1 font-medium">{t('resumen.terminada')}</h1>
      <p className="m-0 text-cuerpo text-texto-suave">
        {minutos < 1 ? t('resumen.menosDeUnMinuto') : t('resumen.minutos', { count: minutos })} · {t('resumen.sinNota')}
      </p>

      <TempoSugerido final={final} />
      <CompasesFallados final={final} />
      {final.repetido && <ErrorQueSeRepite error={final.repetido} />}
      {!final.guardado && (
        <p role="status" className="mt-4 mb-0 text-secundario font-semibold text-aviso">
          {t('resultado.sinGuardar')}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2.5 pt-8">
        <Boton onClick={() => alPracticar(sugerido)}>{t('resumen.practicarAl', { porcentaje: sugerido })}</Boton>
        <Boton variante="secundario" onClick={alPasarActuacion}>
          {t('resumen.pasarActuacion')}
        </Boton>
      </div>
    </section>
  )
}
