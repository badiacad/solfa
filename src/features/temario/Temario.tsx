import { useTranslation } from 'react-i18next'
import { hashDeLeccion, hashDePrueba } from '../../app/rutas.ts'
import { PORCENTAJE } from '../../comun/numeros.ts'
import { ID_PRUEBA_ACTUAL } from '../../contenido/catalogoActual.ts'
import { useTextosLecciones } from '../../contenido/useTextosLecciones.ts'
import { BarraProgreso, Estrellas, Tarjeta } from '../../ui/Bloques.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import type { LeccionEnTemario } from './resumen.ts'
import { useTemario } from './useTemario.ts'

import { GRADO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'

/** En el primer slice solo existe el grado 1; los siguientes se muestran bloqueados (maqueta P5). */
const GRADOS_SIGUIENTES = [GRADO_ACTUAL + 1, GRADO_ACTUAL + 2] as const
const TAMANO_ESTRELLA_FILA = 16

function IndicadorEstado({ fila }: { fila: LeccionEnTemario }) {
  const { t } = useTranslation()
  if (fila.estado === 'superada') {
    return (
      <span role="img" aria-label={t('temario.superada')} className="flex size-icono-fila shrink-0 items-center justify-center rounded-full bg-correcto text-sobre-correcto">
        <Icono nombre="marca" tamano={16} trazo={3} />
      </span>
    )
  }
  if (fila.estado === 'abierta') {
    return (
      <span aria-hidden="true" className="flex size-icono-fila shrink-0 items-center justify-center rounded-full bg-acento text-sobre-acento">
        <Icono nombre="reproducir" tamano={14} trazo={0} className="fill-current" />
      </span>
    )
  }
  return (
    <span role="img" aria-label={t('temario.bloqueada')} className="flex size-icono-fila shrink-0 items-center justify-center rounded-full border border-borde-fuerte">
      <Icono nombre="candado" tamano={14} trazo={1.8} />
    </span>
  )
}

function FilaLeccion({ fila }: { fila: LeccionEnTemario }) {
  const { t } = useTranslation()
  const { textosLeccion } = useTextosLecciones()
  const titulo = textosLeccion(fila.leccion.id)?.titulo ?? fila.leccion.id
  const numero = t('temario.leccion', { numero: fila.leccion.orden })
  const contenido = (
    <>
      <IndicadorEstado fila={fila} />
      <span className="flex flex-1 flex-col">
        <span className={unirClases('text-secundario', fila.estado === 'abierta' ? 'font-semibold text-acento-texto' : 'text-texto-suave')}>
          {fila.estado === 'abierta' ? t('temario.enCurso', { leccion: numero }) : numero}
        </span>
        <span className="text-cuerpo font-semibold">{titulo}</span>
      </span>
      {fila.estado !== 'bloqueada' && (
        <Estrellas conseguidas={fila.estrellas} tamano={TAMANO_ESTRELLA_FILA} etiqueta={etiquetaEstrellas(t)} />
      )}
    </>
  )

  if (fila.estado === 'bloqueada') {
    return <li className="flex items-center gap-3.5 border-b border-borde py-3 text-texto-inactivo">{contenido}</li>
  }
  return (
    <li>
      <a
        href={hashDeLeccion(fila.leccion.id)}
        className={unirClases(
          'flex items-center gap-3.5 text-texto no-underline',
          FOCO,
          fila.estado === 'abierta' ? '-mx-3.5 my-1.5 rounded-tarjeta border-2 border-acento bg-superficie px-3.5 py-3' : 'border-b border-borde py-3',
        )}
      >
        {contenido}
      </a>
    </li>
  )
}

/** P5 · Temario: grados, progreso del grado y lecciones con su estado (maqueta `Temario`). */
export function Temario() {
  const { t } = useTranslation()
  const resumen = useTemario()
  if (!resumen) return null
  const total = resumen.lecciones.length

  return (
    <section className="flex flex-col gap-4">
      <header>
        <h1 className="m-0 font-titulos text-titulo1 font-medium">{t('navegacion.temario')}</h1>
        <p className="mt-1 mb-0 text-secundario text-texto-suave">{t('temario.subtitulo')}</p>
      </header>

      <nav aria-label={t('temario.grados')} className="flex gap-2">
        <span aria-current="page" className="flex h-10 shrink-0 items-center rounded-full bg-acento px-4 font-semibold text-sobre-acento">
          {t('temario.grado', { numero: GRADO_ACTUAL })}
        </span>
        {GRADOS_SIGUIENTES.map((grado) => (
          <span key={grado} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-borde-fuerte px-3.5 text-texto-inactivo">
            <Icono nombre="candado" tamano={13} trazo={2} />
            {t('temario.grado', { numero: grado })}
          </span>
        ))}
      </nav>

      <Tarjeta className="flex items-center gap-3.5 p-4">
        <div className="flex flex-1 flex-col gap-1">
          <span className="font-titulos text-titulo2 font-medium">{t('temario.grado', { numero: GRADO_ACTUAL })}</span>
          <BarraProgreso porcentaje={total > 0 ? (resumen.superadas / total) * PORCENTAJE : 0} etiqueta={t('temario.progresoGrado')} />
          <span className="text-secundario text-texto-suave">{t('temario.superadas', { superadas: resumen.superadas, total })}</span>
        </div>
        {/* Con todo el grado superado, la prueba de nivel ya no tiene sentido. */}
        {resumen.superadas < total && (
          <a href={hashDePrueba(ID_PRUEBA_ACTUAL)} className={unirClases('text-right text-cuerpo leading-snug font-semibold text-acento-texto no-underline', FOCO)}>
            {t('temario.yaSabes')}
            <br />
            {t('temario.pruebaNivel')}
          </a>
        )}
      </Tarjeta>

      <ol className="m-0 list-none p-0">
        {resumen.lecciones.map((fila) => (
          <FilaLeccion key={fila.leccion.id} fila={fila} />
        ))}
      </ol>
    </section>
  )
}
