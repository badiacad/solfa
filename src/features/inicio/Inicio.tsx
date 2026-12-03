import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDe, hashDeLeccion } from '../../app/rutas.ts'
import { useTextosLecciones } from '../../contenido/useTextosLecciones.ts'
import { useAjustes } from '../../data/useAjustes.ts'
import { BarraProgreso, EtiquetaSeccion, Estrellas, FilaLista, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import type { LeccionEnTemario } from '../temario/resumen.ts'
import { useTemario } from '../temario/useTemario.ts'
import { GRADO_ACTUAL, INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { nombreNota } from '../../contenido/notas.ts'
import { useNombresNotas } from '../../i18n/useNombresNotas.ts'
import { minutosPorDia, racha } from './racha.ts'
import { saludoDeHora } from './saludo.ts'
import { usePuntoDebil } from './usePuntoDebil.ts'
import { useEstadisticasInicio } from './useEstadisticasInicio.ts'

const TAMANO_ESTRELLA_TARJETA = 18
const TAMANO_ICONO_FILA = 18
const TRAZO_ICONO_FILA = 1.8

/** Cabecera del móvil: logotipo y acceso a perfil y ajustes (en el PC están en el menú lateral). */
function CabeceraMovil() {
  const { t } = useTranslation()
  return (
    <header className="-mt-1 mb-3 flex items-center justify-between lg:hidden">
      <div className="flex items-center gap-2.5">
        <Icono nombre="repertorio" className="text-acento" />
        <span className="font-titulos text-titulo1 font-semibold tracking-wide">{t('app.titulo')}</span>
      </div>
      <a
        href={hashDe('ajustes')}
        aria-label={t('navegacion.ajustes')}
        className={unirClases('flex size-tactil items-center justify-center rounded-full border border-borde-fuerte bg-superficie text-texto', FOCO)}
      >
        <Icono nombre="ajustes" tamano={20} trazo={1.6} />
      </a>
    </header>
  )
}

function TarjetaLeccion({ fila, total }: { fila: LeccionEnTemario; total: number }) {
  const { t } = useTranslation()
  const { textosLeccion } = useTextosLecciones()
  const { leccion } = fila
  return (
    <Tarjeta className="flex flex-col gap-2.5 p-5">
      <EtiquetaSeccion>{t('leccion.numero', { numero: leccion.orden, total })}</EtiquetaSeccion>
      <h2 className="m-0 font-titulos text-titulo1 font-medium">{textosLeccion(leccion.id)?.titulo ?? leccion.id}</h2>
      <div className="flex items-center justify-between">
        <span className="text-secundario text-texto-suave">
          {t('inicio.objetivo', { count: leccion.elementos.length })} {'★'.repeat(leccion.objetivoEstrellas)}
        </span>
        <Estrellas conseguidas={fila.estrellas} tamano={TAMANO_ESTRELLA_TARJETA} etiqueta={etiquetaEstrellas(t)} />
      </div>
      <Boton asChild className="mt-1.5 lg:self-start lg:px-7">
        <a href={hashDeLeccion(leccion.id)}>
          <Icono nombre="reproducir" tamano={16} trazo={0} className="fill-current" />
          {t('inicio.continuar')}
        </a>
      </Boton>
    </Tarjeta>
  )
}

const PORCENTAJE_COMPLETO = 100

/** Minutos de hoy frente al objetivo diario y racha de días seguidos cumpliéndolo (R-STAT-2). */
export function ObjetivoYRacha({ objetivo, reloj }: { objetivo: number; reloj?: () => Date }) {
  const { t } = useTranslation()
  const estadisticas = useEstadisticasInicio(reloj)
  if (!estadisticas) return null

  const { hoy, filas } = estadisticas
  const porDia = minutosPorDia(filas)
  const minutosExactos = porDia.get(hoy) ?? 0
  const minutosHoy = Math.floor(minutosExactos)
  const dias = racha(porDia, objetivo, hoy)
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tarjeta className="flex flex-col gap-2 p-4">
        <span className="text-secundario text-texto-suave">{t('inicio.hoy.etiqueta')}</span>
        <span className="font-titulos text-titulo1 leading-none">
          {minutosHoy} <span className="text-secundario text-texto-suave">{t('inicio.hoy.de', { objetivo })}</span>
        </span>
        <BarraProgreso porcentaje={(minutosExactos / objetivo) * PORCENTAJE_COMPLETO} etiqueta={t('inicio.hoy.etiqueta')} />
      </Tarjeta>
      <Tarjeta className="flex flex-col gap-2 p-4">
        <span className="text-secundario text-texto-suave">{t('inicio.racha.etiqueta')}</span>
        <span className="font-titulos text-titulo1 leading-none">
          {dias} <span className="text-secundario text-texto-suave">{t('inicio.racha.dias', { count: dias })}</span>
        </span>
      </Tarjeta>
    </div>
  )
}

/** Fila informativa del punto débil principal (sin enlace: los ejercicios generados llegan en V5). */
export function FilaPuntoDebil() {
  const { t } = useTranslation()
  const nombres = useNombresNotas()
  const punto = usePuntoDebil()
  if (!punto) return null
  return (
    <FilaLista
      icono={<Icono nombre="reloj" tamano={TAMANO_ICONO_FILA} trazo={TRAZO_ICONO_FILA} />}
      titulo={t('inicio.puntoDebil.titulo', { nota: nombreNota(punto.nota, nombres), cuerda: punto.cuerda })}
      detalle={t(`inicio.puntoDebil.detalle.${punto.tipo}`)}
    />
  )
}

/** P4 · Inicio: saludo, la lección que toca y qué practicar (maquetas `Inicio` e `Inicio-PC`). */
export function Inicio({ ahora: ahoraFijo }: { ahora?: Date }) {
  const { t } = useTranslation()
  const ajustes = useAjustes()
  const temario = useTemario()
  // Mismo origen de hora para el saludo y el bloque de objetivo; estable mientras `ahoraFijo` no cambie.
  const reloj = useCallback(() => ahoraFijo ?? new Date(), [ahoraFijo])
  if (!ajustes || !temario) return null

  const ahora = reloj()
  const itinerario = ajustes.itinerario ? t(`primerUso.itinerario.${ajustes.itinerario}.nombre`) : ''
  return (
    <section className="flex flex-col gap-5 lg:max-w-3xl">
      <CabeceraMovil />
      <div>
        <h1 className="m-0 font-titulos text-portada font-medium lg:text-portada-pc">{t(`inicio.saludo.${saludoDeHora(ahora.getHours())}`)}</h1>
        <p className="mt-1.5 mb-0 text-secundario text-texto-suave">
          {itinerario} · {t(`primerUso.instrumento.nombres.${INSTRUMENTO_ACTUAL}`)} · {t('temario.grado', { numero: GRADO_ACTUAL })}
        </p>
      </div>

      {temario.enCurso ? (
        <TarjetaLeccion fila={temario.enCurso} total={temario.lecciones.length} />
      ) : (
        <Tarjeta className="p-5">
          <p className="m-0 font-titulos text-cita italic">{t('inicio.gradoTerminado')}</p>
        </Tarjeta>
      )}

      <ObjetivoYRacha objetivo={ajustes.objetivoDiario} reloj={reloj} />

      <section className="flex flex-col">
        <h2 className="mt-0 mb-1.5 font-titulos text-titulo2 font-medium">{t('inicio.paraPracticar')}</h2>
        <a href={hashDe('herramientas')} className={unirClases('no-underline', FOCO)}>
          <FilaLista
            icono={<Icono nombre="herramientas" tamano={TAMANO_ICONO_FILA} trazo={TRAZO_ICONO_FILA} />}
            titulo={t('inicio.afinar.titulo')}
            detalle={t('inicio.afinar.detalle')}
          />
        </a>
        <FilaPuntoDebil />
      </section>
    </section>
  )
}
