import { useTranslation } from 'react-i18next'
import { hashDe, hashDeJuego } from '../../app/rutas.ts'
import { nombreNota, posicionesDeLeccion, type PosicionNota } from '../../contenido/notas.ts'
import { nombreEjercicio, textosLeccion } from '../../contenido/textos.ts'
import { EtiquetaSeccion, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import { useLeccion, type DatosLeccion } from './useLeccion.ts'

const TAMANO_ESTRELLA_EJERCICIO = 16
/** Nombres de las cuerdas al aire, de la 1.ª (aguda) a la 6.ª, como en la vista de juego. */
const NOMBRE_CUERDA = ['e', 'B', 'G', 'D', 'A', 'E'] as const

/** Diagrama de la lección: las posiciones que usa, sobre sus cuerdas (maqueta P6). */
function Diagrama({ posiciones }: { posiciones: PosicionNota[] }) {
  const { t } = useTranslation()
  const nombres = t('notas.nombres', { returnObjects: true }) as string[]
  const cuerdas = [...new Set(posiciones.map((p) => p.cuerda))].sort((a, b) => a - b)
  const descripcion = posiciones
    .map((p) => t('leccion.posicion', { cuerda: p.cuerda, traste: p.traste, nota: nombreNota(p.midi, nombres) }))
    .join('; ')

  return (
    <Tarjeta className="mt-4.5 px-4 pt-3.5 pb-2.5">
      <figure role="img" aria-label={descripcion} className="m-0 flex flex-col gap-3">
        {cuerdas.map((cuerda) => (
          <div key={cuerda} aria-hidden="true" className="flex items-center gap-3">
            <span className="w-3 font-titulos text-texto-inactivo italic">{NOMBRE_CUERDA[cuerda - 1]}</span>
            <div className="relative flex flex-1 items-center gap-8 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-texto-inactivo">
              {posiciones
                .filter((p) => p.cuerda === cuerda)
                .map((p) => (
                  <span key={`${p.cuerda}-${p.traste}`} className="relative flex items-center gap-1.5">
                    <span className="flex size-7.5 items-center justify-center rounded-full bg-acento font-semibold text-sobre-acento">{p.traste}</span>
                    <span className="bg-superficie pr-1 font-titulos text-secundario">{nombreNota(p.midi, nombres)}</span>
                  </span>
                ))}
            </div>
          </div>
        ))}
      </figure>
    </Tarjeta>
  )
}

/** Primer ejercicio que aún no llega al objetivo; si todos llegan, el primero (para repasar). */
export function siguienteEjercicio(datos: DatosLeccion): string | undefined {
  const { elementos, objetivoEstrellas } = datos.fila.leccion
  return elementos.find((id) => (datos.progreso.get(id)?.mejoresEstrellas ?? 0) < objetivoEstrellas) ?? elementos[0]
}

function ListaEjercicios({ datos, siguiente }: { datos: DatosLeccion; siguiente: string | undefined }) {
  const { t } = useTranslation()
  const { leccion } = datos.fila
  return (
    <ol className="m-0 list-none p-0">
      {leccion.elementos.map((id, indice) => {
        const progreso = datos.progreso.get(id)
        const esSiguiente = id === siguiente
        return (
          <li key={id} className="flex items-center gap-3 border-b border-borde py-2.75">
            <span className={unirClases('w-4.5 font-titulos text-cita', esSiguiente ? 'text-acento-texto' : 'text-texto-suave')}>{indice + 1}</span>
            <span className={unirClases('flex-1 text-cuerpo', esSiguiente && 'font-semibold')}>{nombreEjercicio(leccion.id, id)}</span>
            {progreso ? (
              <Estrellas conseguidas={progreso.mejoresEstrellas} tamano={TAMANO_ESTRELLA_EJERCICIO} etiqueta={(n) => t('comun.estrellas', { count: n })} />
            ) : (
              <span className="text-secundario text-texto-suave">{t('leccion.sinHacer')}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function ContenidoLeccion({ datos }: { datos: DatosLeccion }) {
  const { t } = useTranslation()
  const { leccion, estado } = datos.fila
  const textos = textosLeccion(leccion.id)
  const siguiente = siguienteEjercicio(datos)
  const numeroSiguiente = siguiente ? leccion.elementos.indexOf(siguiente) + 1 : 0

  return (
    <>
      <EtiquetaSeccion className="mt-3.5">{t('leccion.numero', { numero: leccion.orden, total: datos.total })}</EtiquetaSeccion>
      <h1 className="mt-1.5 mb-0 font-titulos text-portada font-medium">{textos?.titulo ?? leccion.id}</h1>
      <p className="mt-3 mb-0 font-titulos text-cita text-texto-suave italic">{textos?.explicacion}</p>
      <Diagrama posiciones={posicionesDeLeccion(datos.listas)} />

      <h2 className="mt-5.5 mb-1 font-titulos text-titulo2 font-medium">{t('leccion.ejercicios')}</h2>
      <ListaEjercicios datos={datos} siguiente={siguiente} />

      <p className="mt-3.5 mb-0 flex items-center gap-2.5 text-secundario text-texto-suave">
        <span aria-hidden="true" className="text-titulo2 leading-none text-dorado">★</span>
        <span>
          {t('leccion.objetivo', { count: leccion.elementos.length })}{' '}
          <strong className="text-texto">{'★'.repeat(leccion.objetivoEstrellas)}</strong>
        </span>
      </p>

      <div className="mt-auto pt-6">
        {estado === 'bloqueada' ? (
          <p className="m-0 text-center text-secundario text-texto-suave">{t('leccion.bloqueada')}</p>
        ) : (
          siguiente && (
            <Boton asChild className="w-full">
              <a href={hashDeJuego(siguiente)}>
                <Icono nombre="reproducir" tamano={16} trazo={0} className="fill-current" />
                {t('leccion.seguir', { numero: numeroSiguiente })}
              </a>
            </Boton>
          )
        )}
      </div>
    </>
  )
}

/** P6 · Lección: explicación, diagrama, ejercicios con sus estrellas y botón para seguir (maqueta `Leccion`). */
export function Leccion({ id }: { id: string }) {
  const { t } = useTranslation()
  const datos = useLeccion(id)
  if (datos === undefined) return null

  return (
    <section className="flex min-h-full flex-col">
      <div className="flex h-tactil items-center">
        <a href={hashDe('temario')} aria-label={t('leccion.volver')} className={unirClases('-ml-2.5 flex size-tactil items-center justify-center text-texto', FOCO)}>
          <Icono nombre="atras" trazo={1.8} />
        </a>
        <span className="text-secundario text-texto-suave">{t('temario.grado', { numero: 1 })}</span>
      </div>
      {datos === null ? <p className="text-texto-suave">{t('leccion.noExiste')}</p> : <ContenidoLeccion datos={datos} />}
    </section>
  )
}
