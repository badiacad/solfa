import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hashDeLeccion } from '../../app/rutas.ts'
import { nombreNota } from '../../contenido/notas.ts'
import type { NotaEsperada } from '../../data/esquema.ts'
import { consejoDe } from '../../juego/consejo.ts'
import { TEMPO_MAXIMO } from '../../juego/motorPractica.ts'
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
import { ResumenPractica } from './ResumenPractica.tsx'
import { usePractica, type FinalPractica, type VistaPractica } from './usePractica.ts'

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

function Superpuesto({ vista, alEmpezar }: { vista: VistaPractica; alEmpezar: () => void }) {
  const { t } = useTranslation()
  if (vista.fase === 'tocando' && vista.esperada) return <TeEspero esperada={vista.esperada} ultimaOida={vista.ultimaOida} />
  if (vista.fase === 'tocando' || vista.fase === 'guardando' || vista.fase === 'terminado') return null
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

interface PropsPractica {
  datos: DatosEjercicio
  tempoInicial: number
  alCambiarModo: (modo: ModoJuego) => void
  /** Con el intento ya guardado (o sin poder guardarlo): la vista de juego pasa al resumen (P8). */
  alTerminar: (final: FinalPractica) => void
}

function PartidaPractica({ datos, tempoInicial, alCambiarModo, alTerminar }: PropsPractica) {
  const { t } = useTranslation()
  const { vista, empezar, cambiarTempo, alternarPausa, leerPista } = usePractica(datos.id, datos.lista, tempoInicial)
  const final = vista.fase === 'terminado' ? vista.final : null
  useEffect(() => {
    if (final) alTerminar(final)
  }, [final, alTerminar])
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
        <Superpuesto vista={vista} alEmpezar={() => void empezar()} />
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

type Final = { modo: 'actuacion'; datos: FinalActuacion } | { modo: 'practica'; datos: FinalPractica }

/** P7 · Vista de juego (ui.md §4, maquetas `Juego-Practica`, `Juego-Actuacion` y `Juego-PC`). Sin menú: solo salir. */
export function Juego({ id, actuacion = false }: { id: string; actuacion?: boolean }) {
  const { t } = useTranslation()
  const datos = useEjercicio(id)
  // Repetir o cambiar de modo crea una partida nueva desde cero (motor, oyente y micrófono).
  const [partida, setPartida] = useState(0)
  const [modo, setModo] = useState<ModoJuego>(actuacion ? 'actuacion' : 'practica')
  const [tempoPractica, setTempoPractica] = useState(TEMPO_MAXIMO)
  // Al acabar, el resultado o el resumen (P8) sustituyen a la vista de juego, en cualquier orientación.
  const [final, setFinal] = useState<Final | null>(null)
  const nuevaPartida = useCallback((nuevoModo: ModoJuego, tempo: number = TEMPO_MAXIMO) => {
    setModo(nuevoModo)
    setTempoPractica(tempo)
    setFinal(null)
    setPartida((n) => n + 1)
  }, [])
  const alTerminarActuacion = useCallback((datosFinal: FinalActuacion) => setFinal({ modo: 'actuacion', datos: datosFinal }), [])
  const alTerminarPractica = useCallback((datosFinal: FinalPractica) => setFinal({ modo: 'practica', datos: datosFinal }), [])
  if (datos === undefined) return null
  if (datos === null) return <Aviso datos={null} texto={t('juego.noExiste')} />
  if (datos.estadoLeccion === 'bloqueada') return <Aviso datos={datos} texto={t('leccion.bloqueada')} />
  if (final?.modo === 'actuacion') return <Resultado datos={datos} final={final.datos} alRepetir={() => nuevaPartida('actuacion')} />
  if (final?.modo === 'practica') {
    return (
      <ResumenPractica
        datos={datos}
        final={final.datos}
        alPracticar={(tempo) => nuevaPartida('practica', tempo)}
        alPasarActuacion={() => nuevaPartida('actuacion')}
      />
    )
  }

  return (
    <>
      {/* En el móvil se toca en horizontal (U5): en vertical se pide girarlo. */}
      <section className="hidden min-h-dvh flex-col items-center justify-center gap-3 p-margen-movil text-center portrait:max-lg:flex">
        <Icono nombre="girar" tamano={40} trazo={1.6} className="text-acento-texto" />
        <p className="m-0 text-cuerpo">{t('juego.girar')}</p>
      </section>
      <section className="flex h-dvh flex-col portrait:max-lg:hidden">
        {modo === 'practica' ? (
          <PartidaPractica key={partida} datos={datos} tempoInicial={tempoPractica} alCambiarModo={setModo} alTerminar={alTerminarPractica} />
        ) : (
          <PartidaActuacion key={partida} datos={datos} alCambiarModo={setModo} alTerminar={alTerminarActuacion} />
        )}
      </section>
    </>
  )
}
