import { useTranslation } from 'react-i18next'
import { hashDe, hashDeLeccion } from '../../app/rutas.ts'
import { GRADO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { ICONO_CATEGORIA, LEYENDA, TONO_CATEGORIA, type TonoCategoria } from '../../juego/categoria.ts'
import { BarraProgreso, Estrellas } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { unirClases } from '../../ui/clases.ts'
import { etiquetaEstrellas } from '../../ui/estrellas.ts'
import { Cabecera, Centrado, type ModoJuego } from './Comunes.tsx'
import { Lienzo } from './Lienzo.tsx'
import { useActuacion, type VistaActuacion } from './useActuacion.ts'
import type { DatosEjercicio } from './useEjercicio.ts'

const PORCENTAJE = 100
const TAMANO_ESTRELLA_RESULTADO = 28

/** Clase de color de cada tono (ui.md §4.1), el mismo que usa la pista. */
const CLASE_TONO: Readonly<Record<TonoCategoria, string>> = {
  correcto: 'text-correcto',
  aviso: 'text-aviso',
  inactivo: 'text-texto-inactivo',
}

/** Sin calibración (R-CAL-4) el ✓ no dice "a tiempo", solo "acierto": la leyenda lo explica así. */
function Leyenda({ ritmoPuntuado }: { ritmoPuntuado: boolean | null }) {
  const { t } = useTranslation()
  const categorias = ritmoPuntuado === false ? LEYENDA.map((categoria) => (categoria === 'aTiempo' ? 'acierto' : categoria)) : LEYENDA
  return (
    <ul aria-label={t('juego.leyenda')} className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-etiqueta text-texto-suave">
      {categorias.map((categoria) => (
        <li key={categoria} className="flex items-center gap-1">
          <span aria-hidden="true" className={unirClases('font-semibold', CLASE_TONO[TONO_CATEGORIA[categoria]])}>
            {ICONO_CATEGORIA[categoria]}
          </span>
          {t(`juego.resultado.${categoria}`)}
        </li>
      ))}
    </ul>
  )
}

/** Al terminar: puntuación, estrellas y desglose (la pantalla de resultado completa, P8, llega con V1.26). */
function Final({ vista, alRepetir, leccion }: { vista: VistaActuacion; alRepetir: () => void; leccion: string }) {
  const { t } = useTranslation()
  const puntuacion = vista.puntuacion
  if (!puntuacion) return null
  return (
    <Centrado>
      <p role="status" className="m-0 font-titulos text-portada">
        {t('juego.puntuacion', { total: puntuacion.total })}
      </p>
      <Estrellas conseguidas={puntuacion.estrellas} tamano={TAMANO_ESTRELLA_RESULTADO} etiqueta={etiquetaEstrellas(t)} />
      <p className="m-0 text-secundario text-texto-suave">
        {puntuacion.ritmoPuntuado
          ? t('juego.desglose', { notas: puntuacion.notas, ritmo: puntuacion.ritmo })
          : t('juego.desgloseSinRitmo', { notas: puntuacion.notas })}
      </p>
      <div className="flex gap-3">
        <Boton variante="secundario" onClick={alRepetir}>
          {t('juego.repetir')}
        </Boton>
        <Boton asChild>
          <a href={hashDeLeccion(leccion)}>{t('juego.volverLeccion')}</a>
        </Boton>
      </div>
    </Centrado>
  )
}

function Empezar({ vista, alEmpezar }: { vista: VistaActuacion; alEmpezar: () => void }) {
  const { t } = useTranslation()
  return (
    <Centrado>
      <p className="m-0 text-cuerpo text-texto-suave">{t('juego.antesActuacion')}</p>
      <p className="m-0 text-secundario text-texto-suave">{t('afinador.explicacion')}</p>
      {vista.fase === 'error' && vista.motivo && (
        <p role="alert" className="m-0 text-cuerpo font-semibold text-aviso">
          {t(`afinador.error.${vista.motivo}`)}
        </p>
      )}
      <Boton onClick={alEmpezar} disabled={vista.fase === 'pidiendo'}>
        {t(vista.fase === 'pidiendo' ? 'afinador.pidiendo' : 'juego.empezar')}
      </Boton>
    </Centrado>
  )
}

/** Sin calibración válida el ritmo no puntúa (R-CAL-4): se avisa y se ofrece calibrar. */
function AvisoCalibracion() {
  const { t } = useTranslation()
  return (
    // Abajo a la derecha: arriba taparía las notas de la 1.ª cuerda, la más usada en el grado 1.
    <p role="status" className="absolute right-4 bottom-2 m-0 flex items-center gap-2 rounded-boton bg-superficie px-3 py-1.5 text-secundario text-aviso shadow-sm">
      {t('juego.sinCalibrar')}
      <a href={hashDe('calibracion')} className="font-semibold text-acento-texto underline">
        {t('ajustes.calibrar')}
      </a>
    </p>
  )
}

/** P7 · Vista de juego en modo actuación (maqueta `Juego-Actuacion`): la pista no se para y cada nota se puntúa. */
export function PartidaActuacion({ datos, alRepetir, alCambiarModo }: { datos: DatosEjercicio; alRepetir: () => void; alCambiarModo: (modo: ModoJuego) => void }) {
  const { t } = useTranslation()
  const { vista, empezar, leerPista } = useActuacion(datos.lista, GRADO_ACTUAL)
  const ppm = datos.lista.tempo[0]?.ppm ?? 0
  const compases = Math.max(1, ...datos.lista.notas.map((nota) => nota.compas))

  return (
    <>
      <Cabecera datos={datos} modo="actuacion" alCambiarModo={alCambiarModo}>
        <span className="text-secundario text-texto-suave tabular-nums">{t('juego.tempoActuacion', { ppm })}</span>
      </Cabecera>

      <div className="relative min-h-0 flex-1 overflow-hidden px-4">
        <Lienzo lista={datos.lista} leer={leerPista} etiqueta={t('juego.pista')} actuacion />
        {vista.ritmoPuntuado === false && vista.fase === 'tocando' && <AvisoCalibracion />}
        {vista.fase === 'terminado' && <Final vista={vista} alRepetir={alRepetir} leccion={datos.leccion} />}
        {vista.fase !== 'tocando' && vista.fase !== 'terminado' && <Empezar vista={vista} alEmpezar={() => void empezar()} />}
      </div>

      <footer className="flex h-16 shrink-0 items-center gap-5 border-t border-borde px-5">
        <div className="flex w-48 shrink-0 flex-col gap-1">
          <span className="text-etiqueta text-texto-suave">{t('juego.compasDe', { compas: vista.compas, total: compases })}</span>
          <BarraProgreso
            porcentaje={vista.fase === 'terminado' ? PORCENTAJE : ((vista.compas - 1) / compases) * PORCENTAJE}
            etiqueta={t('juego.progreso')}
            texto={t('juego.compasDe', { compas: vista.compas, total: compases })}
          />
        </div>
        <div className="ml-auto">
          <Leyenda ritmoPuntuado={vista.ritmoPuntuado} />
        </div>
      </footer>
    </>
  )
}
