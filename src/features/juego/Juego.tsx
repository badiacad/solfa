import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDeLeccion } from '../../app/rutas.ts'
import { nombreNota } from '../../contenido/notas.ts'
import type { NotaEsperada } from '../../data/esquema.ts'
import { consejoDe } from '../../juego/consejo.ts'
import type { UltimaOida } from '../../juego/motorPractica.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'
import { BOTON_REDONDO, Cabecera, Centrado, type ModoJuego } from './Comunes.tsx'
import { Lienzo } from './Lienzo.tsx'
import { PartidaActuacion } from './PartidaActuacion.tsx'
import { Resultado } from './Resultado.tsx'
import type { FinalActuacion } from './useActuacion.ts'
import { useEjercicio, type DatosEjercicio } from './useEjercicio.ts'
import { usePractica, type VistaPractica } from './usePractica.ts'

const PORCENTAJE = 100
function useNombres() {
  const { t } = useTranslation()
  return t('notas.nombres', { returnObjects: true }) as string[]
}

/** "Te espero": la nota que falta y, si ha sonado otra, cuál y qué hacer (maqueta `Juego-Practica`). */
function TeEspero({ esperada, ultimaOida }: { esperada: NotaEsperada; ultimaOida: UltimaOida | null }) {
  const { t } = useTranslation()
  const nombres = useNombres()
  const fallida = ultimaOida && ultimaOida.resultado !== 'correcta' && ultimaOida.esperada.i === esperada.i ? ultimaOida : null
  const consejo = fallida && consejoDe(esperada.midi, fallida.midi)
  return (
    // En el móvil, como en la maqueta, bajo la 1.ª cuerda; en el PC, abajo a la derecha (allí iría el panel lateral).
    <Tarjeta className="absolute top-24 left-48 flex w-80 flex-col gap-1.5 px-4 py-3.5 shadow-sm lg:top-auto lg:right-6 lg:bottom-6 lg:left-auto">
      <EtiquetaSeccion>{t('juego.teEspero')}</EtiquetaSeccion>
      <span className="font-titulos text-titulo2">
        {t('juego.nota', { nota: nombreNota(esperada.midi, nombres), cuerda: esperada.cuerda, traste: esperada.traste })}
      </span>
      {fallida && consejo && (
        <span role="status" className="flex items-center gap-1.5 text-secundario font-semibold text-aviso">
          <Icono nombre="cerrar" tamano={14} trazo={2.6} />
          {t('juego.haSonado', { nota: nombreNota(fallida.midi, nombres) })}
          {consejo.tipo === 'subir' || consejo.tipo === 'bajar'
            ? `: ${t(`juego.consejo.${consejo.tipo}`, { count: consejo.trastes })}`
            : consejo.tipo !== 'otra' && `: ${t(`juego.consejo.${consejo.tipo}`)}`}
        </span>
      )}
    </Tarjeta>
  )
}

function Superpuesto({ vista, alEmpezar, alRepetir, leccion }: { vista: VistaPractica; alEmpezar: () => void; alRepetir: () => void; leccion: string }) {
  const { t } = useTranslation()
  if (vista.fase === 'tocando' && vista.esperada) return <TeEspero esperada={vista.esperada} ultimaOida={vista.ultimaOida} />
  if (vista.fase === 'terminado') {
    return (
      <Centrado>
        <Icono nombre="marca" tamano={32} trazo={2.4} className="text-correcto" />
        <p role="status" className="m-0 font-titulos text-titulo2">
          {t('juego.terminado')}
        </p>
        <p className="m-0 text-secundario text-texto-suave">{t('juego.fallos', { count: new Set(vista.fallos.map((f) => f.i)).size })}</p>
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
  if (vista.fase === 'tocando') return null
  return (
    <Centrado>
      <p className="m-0 text-cuerpo text-texto-suave">{t('juego.antes')}</p>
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

function PartidaPractica({ datos, alRepetir, alCambiarModo }: { datos: DatosEjercicio; alRepetir: () => void; alCambiarModo: (modo: ModoJuego) => void }) {
  const { t } = useTranslation()
  const { vista, empezar, cambiarTempo, alternarPausa, leerPista } = usePractica(datos.lista)
  const ppm = datos.lista.tempo[0]?.ppm ?? 0
  const compases = Math.max(1, ...datos.lista.notas.map((nota) => nota.compas))
  const compasActual = vista.esperada?.compas ?? compases
  const tocando = vista.fase === 'tocando'

  return (
    <>
      <Cabecera datos={datos} modo="practica" alCambiarModo={alCambiarModo}>
        <button
          type="button"
          aria-label={t(vista.pausado ? 'juego.seguir' : 'juego.pausa')}
          disabled={!tocando}
          onClick={alternarPausa}
          className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}
        >
          <Icono nombre={vista.pausado ? 'reproducir' : 'pausa'} tamano={18} trazo={2} />
        </button>
      </Cabecera>

      <div className="relative min-h-0 flex-1 overflow-hidden px-4">
        <Lienzo lista={datos.lista} leer={leerPista} etiqueta={t('juego.pista')} />
        <Superpuesto vista={vista} alEmpezar={() => void empezar()} alRepetir={alRepetir} leccion={datos.leccion} />
      </div>

      <footer className="flex h-16 shrink-0 items-center gap-3.5 border-t border-borde px-5">
        <div role="group" aria-label={t('juego.tempo')} className="flex items-center gap-1">
          <button type="button" aria-label={t('juego.bajarTempo')} disabled={!tocando} onClick={() => cambiarTempo(-1)} className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}>
            −
          </button>
          <span className="w-24 text-center text-cuerpo tabular-nums">
            {t('juego.tempoValor', { ppm: Math.round((ppm * vista.tempoPorcentaje) / PORCENTAJE), porcentaje: vista.tempoPorcentaje })}
          </span>
          <button type="button" aria-label={t('juego.subirTempo')} disabled={!tocando} onClick={() => cambiarTempo(1)} className={unirClases(BOTON_REDONDO, 'disabled:opacity-50')}>
            +
          </button>
        </div>
        <span className="ml-auto text-etiqueta text-texto-suave">{t('juego.estado', { compas: compasActual, total: compases })}</span>
      </footer>
    </>
  )
}

function Aviso({ datos, texto }: { datos: DatosEjercicio | null; texto: string }) {
  const { t } = useTranslation()
  return (
    <section className="flex min-h-dvh flex-col items-center justify-center gap-4 p-margen-movil text-center">
      <p className="m-0 text-cuerpo text-texto-suave">{texto}</p>
      {datos && (
        <Boton asChild variante="secundario">
          <a href={hashDeLeccion(datos.leccion)}>{t('juego.volverLeccion')}</a>
        </Boton>
      )}
    </section>
  )
}

/** P7 · Vista de juego (ui.md §4, maquetas `Juego-Practica`, `Juego-Actuacion` y `Juego-PC`). Sin menú: solo salir. */
export function Juego({ id, actuacion = false }: { id: string; actuacion?: boolean }) {
  const { t } = useTranslation()
  const datos = useEjercicio(id)
  // Repetir o cambiar de modo crea una partida nueva desde cero (motor, oyente y micrófono).
  const [partida, setPartida] = useState(0)
  const [modo, setModo] = useState<ModoJuego>(actuacion ? 'actuacion' : 'practica')
  // Al acabar una actuación, la pantalla de resultado (P8) sustituye a la vista de juego, en cualquier orientación.
  const [final, setFinal] = useState<FinalActuacion | null>(null)
  const repetir = useCallback(() => {
    setFinal(null)
    setPartida((n) => n + 1)
  }, [])
  if (datos === undefined) return null
  if (datos === null) return <Aviso datos={null} texto={t('juego.noExiste')} />
  if (datos.estadoLeccion === 'bloqueada') return <Aviso datos={datos} texto={t('leccion.bloqueada')} />
  if (final) return <Resultado datos={datos} final={final} alRepetir={repetir} />

  return (
    <>
      {/* En el móvil se toca en horizontal (U5): en vertical se pide girarlo. */}
      <section className="hidden min-h-dvh flex-col items-center justify-center gap-3 p-margen-movil text-center portrait:max-lg:flex">
        <Icono nombre="girar" tamano={40} trazo={1.6} className="text-acento-texto" />
        <p className="m-0 text-cuerpo">{t('juego.girar')}</p>
      </section>
      <section className="flex h-dvh flex-col portrait:max-lg:hidden">
        {modo === 'practica' ? (
          <PartidaPractica key={partida} datos={datos} alRepetir={repetir} alCambiarModo={setModo} />
        ) : (
          <PartidaActuacion key={partida} datos={datos} alCambiarModo={setModo} alTerminar={setFinal} />
        )}
      </section>
    </>
  )
}
