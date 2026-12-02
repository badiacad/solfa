import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CLICS_CALIBRACION, type ResultadoCalibracion } from '../../audio/calibracion/calibracion.ts'
import type { ProgresoCalibracion } from '../../audio/calibracion/sesion.ts'
import { hashDe } from '../../app/rutas.ts'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { AFINACION_ESTANDAR } from '../../contenido/generar.ts'
import { nombreNota } from '../../contenido/notas.ts'
import { useNombresNotas } from '../../i18n/useNombresNotas.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { FOCO, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import { useCalibracion } from './useCalibracion.ts'

const AFINACION = AFINACION_ESTANDAR[INSTRUMENTO_ACTUAL] ?? []
/** Cuerdas de la 6.ª (grave) a la 1.ª (aguda), como en el afinador. */
const CUERDAS_DE_GRAVE_A_AGUDA = AFINACION.map((_, indice) => AFINACION.length - indice)
const ORDEN_PUNTOS = Array.from({ length: CLICS_CALIBRACION }, (_, i) => i)

function Cabecera({ titulo, texto }: { titulo: string; texto: string }) {
  const { t } = useTranslation()
  return (
    <>
      <div className="flex h-tactil items-center justify-between">
        <EtiquetaSeccion>{t('calibracion.antesDeTocar')}</EtiquetaSeccion>
        <a href={hashDe('inicio')} aria-label={t('calibracion.cerrar')} className={unirClases('-mr-2.5 flex size-tactil items-center justify-center text-texto', FOCO)}>
          <Icono nombre="cerrar" tamano={20} trazo={1.8} />
        </a>
      </div>
      <h1 className="mt-5 mb-2 font-titulos text-titulo1 font-medium">{titulo}</h1>
      <p className="m-0 text-cuerpo text-texto-suave">{texto}</p>
    </>
  )
}

function Pie({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-3 pt-8">{children}</div>
}

/** Antes de pedir el micrófono: para qué se usa y, si falló, por qué (ui.md §7). */
function Inicio({ pidiendo, motivo, alEmpezar }: { pidiendo: boolean; motivo?: string; alEmpezar: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <Cabecera titulo={t('calibracion.titulo')} texto={t('calibracion.porQue')} />
      <p className="mt-4 mb-0 text-cuerpo text-texto-suave">{t('calibracion.pasos')}</p>
      <p className="mt-4 mb-0 text-secundario text-texto-suave">{t('comun.microfono.explicacion')}</p>
      {motivo && (
        <p role="alert" className="mt-4 mb-0 text-cuerpo font-semibold text-aviso">
          {t(motivo === 'guardar' ? 'calibracion.errorGuardar' : `afinador.error.${motivo}`)}
        </p>
      )}
      <Pie>
        <Boton onClick={alEmpezar} disabled={pidiendo}>
          {t(pidiendo ? 'comun.microfono.pidiendo' : motivo ? 'comun.microfono.reintentar' : 'comun.microfono.empezar')}
        </Boton>
        <Boton variante="texto" asChild>
          <a href={hashDe('inicio')}>{t('calibracion.ahoraNo')}</a>
        </Boton>
      </Pie>
    </>
  )
}

function PruebaSonido({ cuerdas, alSeguir }: { cuerdas: ReadonlySet<number>; alSeguir: () => void }) {
  const { t } = useTranslation()
  const nombres = useNombresNotas()
  return (
    <>
      <Cabecera titulo={t('calibracion.pruebaSonido.titulo')} texto={t('calibracion.pruebaSonido.texto')} />
      <ul aria-label={t('afinador.cuerdas')} className="mt-10 grid list-none grid-cols-6 gap-2 p-0">
        {CUERDAS_DE_GRAVE_A_AGUDA.map((cuerda) => {
          const nota = nombreNota(AFINACION[cuerda - 1]!, nombres)
          const oida = cuerdas.has(cuerda)
          return (
            <li
              key={cuerda}
              aria-label={t(oida ? 'calibracion.pruebaSonido.oida' : 'calibracion.pruebaSonido.pendiente', { cuerda, nota })}
              className={unirClases(
                'flex h-pastilla flex-col items-center justify-center gap-0.5 rounded-boton border font-titulos text-titulo2',
                oida ? 'border-correcto bg-superficie text-texto' : 'border-borde-fuerte bg-superficie text-texto-inactivo',
              )}
            >
              {nota}
              {oida && <Icono nombre="marca" tamano={12} trazo={3} className="text-correcto" />}
            </li>
          )
        })}
      </ul>
      <p role="status" className="mt-3 mb-0 text-center text-secundario text-texto-suave">
        {t('calibracion.pruebaSonido.cuenta', { oidas: cuerdas.size, total: AFINACION.length })}
      </p>
      <Pie>
        <Boton onClick={alSeguir}>{t('calibracion.pruebaSonido.seguir')}</Boton>
      </Pie>
    </>
  )
}

/** El clic actual en grande y un punto por clic (maqueta `Calibracion`). */
function Calibrando({ progreso, alRepetir }: { progreso: ProgresoCalibracion; alRepetir: () => void }) {
  const { t } = useTranslation()
  const { clicsSonados, recogidas } = progreso
  const preparando = clicsSonados === 0
  return (
    <>
      <Cabecera titulo={t('calibracion.titulo')} texto={t('calibracion.porQue')} />
      <div className="mt-10 flex flex-col items-center gap-5.5">
        <div
          role="img"
          aria-label={preparando ? t('calibracion.preparate') : t('calibracion.clicDe', { clic: clicsSonados, total: CLICS_CALIBRACION })}
          className="flex size-37.5 items-center justify-center rounded-full border-2 border-dorado shadow-anillo"
        >
          <span className="flex size-27 flex-col items-center justify-center rounded-full bg-acento text-sobre-acento">
            <span className="font-titulos text-portada leading-none">{preparando ? '…' : clicsSonados}</span>
            <span className="text-etiqueta font-semibold tracking-etiqueta uppercase">{t(preparando ? 'calibracion.listos' : 'calibracion.ahora')}</span>
          </span>
        </div>
        <div role="img" aria-label={t('calibracion.recogidas', { recogidas, total: CLICS_CALIBRACION })} className="flex gap-2.5">
          {ORDEN_PUNTOS.map((i) => (
            <span
              key={i}
              className={unirClases(
                'size-3.5 rounded-full',
                i < recogidas ? 'bg-acento' : i === recogidas ? 'border-2 border-acento' : 'border border-estrella-vacia',
              )}
            />
          ))}
        </div>
        <p className="m-0 text-center font-titulos text-cita">{t('calibracion.instruccion')}</p>
        <p className="m-0 text-secundario text-texto-suave">{t('calibracion.palmada')}</p>
      </div>
      <Pie>
        <Tarjeta className="flex flex-col gap-px px-4 py-3.5">
          <span className="text-secundario font-semibold">{t('calibracion.microfono')}</span>
          <span className="text-etiqueta text-texto-suave">{t('calibracion.seGuarda')}</span>
        </Tarjeta>
        <Boton variante="secundario" onClick={alRepetir}>
          {t('calibracion.repetir')}
        </Boton>
      </Pie>
    </>
  )
}

function Resultado({ resultado, alRepetir }: { resultado: ResultadoCalibracion; alRepetir: () => void }) {
  const { t } = useTranslation()
  const { valida } = resultado
  return (
    <>
      <Cabecera titulo={t('calibracion.titulo')} texto={t('calibracion.porQue')} />
      <div role="status" className="mt-10 flex flex-col items-center gap-3 text-center">
        <Icono nombre={valida ? 'marca' : 'atencion'} tamano={40} trazo={2.4} className={valida ? 'text-correcto' : 'text-aviso'} />
        <p className="m-0 font-titulos text-titulo2">
          {valida ? t('calibracion.resultado.valida', { ms: Math.round(resultado.retardoMs) }) : t(`calibracion.resultado.${resultado.motivo ?? 'irregular'}`)}
        </p>
        {valida && <p className="m-0 text-secundario text-texto-suave">{t('calibracion.resultado.guardada')}</p>}
      </div>
      <Pie>
        {valida ? (
          <>
            <Boton asChild>
              <a href={hashDe('inicio')}>{t('calibracion.resultado.terminar')}</a>
            </Boton>
            <Boton variante="texto" onClick={alRepetir}>
              {t('calibracion.repetir')}
            </Boton>
          </>
        ) : (
          <Boton variante="secundario" onClick={alRepetir}>
            {t('calibracion.repetir')}
          </Boton>
        )}
      </Pie>
    </>
  )
}

/** P2 · Prueba de sonido y calibración del retardo, tras el primer uso y desde ajustes (S11.1, R-CAL). */
export function Calibracion() {
  const { estado, empezar, calibrar } = useCalibracion()
  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-margen-movil pt-5 pb-7">
      {(estado.fase === 'inicio' || estado.fase === 'pidiendo' || estado.fase === 'error') && (
        <Inicio pidiendo={estado.fase === 'pidiendo'} motivo={estado.fase === 'error' ? estado.motivo : undefined} alEmpezar={() => void empezar()} />
      )}
      {estado.fase === 'pruebaSonido' && <PruebaSonido cuerdas={estado.cuerdas} alSeguir={() => void calibrar()} />}
      {estado.fase === 'calibrando' && <Calibrando progreso={estado.progreso} alRepetir={() => void calibrar()} />}
      {estado.fase === 'resultado' && <Resultado resultado={estado.resultado} alRepetir={() => void calibrar()} />}
    </section>
  )
}
