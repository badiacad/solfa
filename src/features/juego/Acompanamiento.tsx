import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { crearControladorAcompanamiento, type ControladorAcompanamiento, type RelojJuego } from '../../juego/acompanamiento.ts'
import type { ControlSonido, EstadoSonido } from '../../notation/sonido.ts'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Boton } from '../../ui/Boton.tsx'
import { ControlesSonido } from '../repertorio/SonidoObra.tsx'
import { ERROR_LECTURA, useArchivoObra } from '../repertorio/useArchivoObra.ts'
import { usePreferenciasSonido } from '../repertorio/usePreferenciasSonido.ts'
import { ContextoAvisoInicio, type ContextoInicio } from './AvisoInicio.ts'
import { TiraPartitura, TiraSinPartitura } from './TiraPartitura.tsx'

interface PropsAcompanamiento {
  /** Id en `archivos` del MusicXML de la obra; sin él no hay acompañamiento. */
  archivo: string | undefined
  /** El reloj de la partida, leído en cada fotograma (V4-D8: la vista de juego manda). */
  leerReloj: () => RelojJuego
  /** La pista de la partida: ocupa el alto sobrante y, en el PC, la tira de partitura va debajo. */
  children?: ReactNode
}

/**
 * El aviso de fallo, si sale con la partida en marcha, va abajo a la izquierda. En el PC la tira ocupa el pie de la zona
 * (150 px y su margen): el aviso sube para no taparla.
 */
const CLASE_AVISO =
  'absolute bottom-2 left-12 flex max-w-sm flex-col items-start rounded-boton bg-superficie px-3 py-1.5 text-secundario text-texto-suave shadow-sm lg:bottom-44'

/** V4-D19/D21: lo aceptado vale hasta cerrar la app (`sessionStorage`) y en cualquier obra. */
const CLAVE_AVISO_AURICULARES = 'solfa.avisoAuriculares'
const ACEPTADO = '1'

/** Sin `sessionStorage` (o si lanza), el aviso sale siempre y no pasa nada más. */
function leerAvisoAceptado(almacen: () => Storage = () => sessionStorage): boolean {
  try {
    return almacen().getItem(CLAVE_AVISO_AURICULARES) === ACEPTADO
  } catch {
    return false
  }
}

function guardarAvisoAceptado(almacen: () => Storage = () => sessionStorage): void {
  try {
    almacen().setItem(CLAVE_AVISO_AURICULARES, ACEPTADO)
  } catch {
    // Sin almacenamiento: el aviso solo se oculta mientras la vista siga abierta.
  }
}

/**
 * Zona de una obra en la vista de juego: la pista, el acompañamiento y la tira de partitura.
 *
 * Acompañamiento (V4.8b2): la 2.ª guitarra (V4-D3) suena con la partida, con el volumen y «Que suene mi parte» de los
 * ajustes. Solo es sonido: la evaluación no lo ve. El reproductor es el de la `Partitura` de la tira (V4.9, V4-D18): una
 * sola instancia de alphaTab, que dibuja solo tu pista pero genera el MIDI de las dos. En el PC es la tira visible bajo
 * la pista; en el móvil, la misma partitura fuera de la pantalla, solo para el sonido (`TiraPartitura`).
 * Se prepara al abrir la vista, para que el sonido esté listo al empezar. Si falla, se avisa y se toca en silencio.
 *
 * En el PC va el panel «Sonido» a la derecha (maqueta `Juego-PC-Tira`); en el móvil, en horizontal, no cabe sin tapar
 * la pista: allí valen las preferencias elegidas en la ficha.
 * Un aviso breve (V4-D16) recomienda auriculares mientras el sonido no falla; no bloquea nada. Si falla, lo sustituye el
 * aviso de que se toca sin acompañamiento.
 */
export function Acompanamiento({ archivo, leerReloj, children }: PropsAcompanamiento) {
  const { t } = useTranslation()
  const contenido = useArchivoObra(archivo)
  const preferencias = usePreferenciasSonido()
  const [estado, setEstado] = useState<EstadoSonido>()
  const [fallida, setFallida] = useState(false)
  const [auricularesAceptado, setAuricularesAceptado] = useState(() => leerAvisoAceptado())
  // V4-D22: el aviso de fallo solo se oculta en esta vista, no se guarda.
  const [falloAceptado, setFalloAceptado] = useState(false)
  // V4-D23: mientras la tarjeta de inicio está en pantalla, los avisos van en ella y no encima de la pista.
  const [enInicio, setEnInicio] = useState(false)
  const controlador = useRef<ControladorAcompanamiento | null>(null)
  const lector = useRef(leerReloj)
  useEffect(() => {
    lector.current = leerReloj
  }, [leerReloj])

  const alListo = useCallback((control: ControlSonido) => {
    controlador.current = crearControladorAcompanamiento(control)
  }, [])
  // El controlador recibe el estado al momento (no tras pintar), para no repetir una orden con un estado viejo.
  // Tras un fallo alphaTab ya está destruido: el bucle no debe seguir dando órdenes a su reproductor.
  const alFallar = useCallback(() => {
    controlador.current = null
    setFallida(true)
  }, [])
  const alCambiarSonido = useCallback((nuevo: EstadoSonido) => {
    controlador.current?.alCambiarEstado(nuevo)
    setEstado(nuevo)
  }, [])

  useEffect(() => {
    let fotograma = 0
    const bucle = () => {
      controlador.current?.actualizar(lector.current())
      fotograma = requestAnimationFrame(bucle)
    }
    fotograma = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(fotograma)
  }, [])

  const aceptarAuriculares = useCallback(() => {
    guardarAvisoAceptado()
    setAuricularesAceptado(true)
  }, [])
  const aceptarFallo = useCallback(() => setFalloAceptado(true), [])

  const registrarInicio = useCallback(() => {
    setEnInicio(true)
    return () => setEnInicio(false)
  }, [])

  const sinArchivo = contenido === null || contenido === ERROR_LECTURA
  const sinSonido = sinArchivo || fallida || estado === 'error'

  const pendiente = sinSonido ? !falloAceptado : !auricularesAceptado
  const textoAviso = t(sinSonido ? 'juego.sinAcompanamiento' : 'juego.auriculares')
  const alAceptarAviso = sinSonido ? aceptarFallo : aceptarAuriculares
  const contextoInicio = useMemo<ContextoInicio>(
    () => ({ aviso: pendiente ? { texto: textoAviso, alAceptar: alAceptarAviso } : null, registrarInicio }),
    [pendiente, textoAviso, alAceptarAviso, registrarInicio],
  )

  const hayPartitura = contenido !== null && contenido !== undefined && contenido !== ERROR_LECTURA && !fallida

  return (
    <ContextoAvisoInicio.Provider value={contextoInicio}>
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {children}
          {hayPartitura && (
            <TiraPartitura
              musicXml={contenido}
              leerReloj={leerReloj}
              estado={estado}
              sonido={{ volumenAcompanamiento: preferencias.volumenAcompanamiento, sueneMiParte: preferencias.sueneMiParte }}
              alListo={alListo}
              alCambiarSonido={alCambiarSonido}
              alFallar={alFallar}
            />
          )}
          {contenido !== undefined && !hayPartitura && <TiraSinPartitura />}
        </div>
        {/* Solo el aviso de fallo con la partida en marcha: el de auriculares y el previo al inicio van en la tarjeta de inicio. */}
        {pendiente && sinSonido && !enInicio && (
          <div className={CLASE_AVISO}>
            <p role="status" className="m-0">
              {textoAviso}
            </p>
            <Boton variante="texto" className="-ml-4" onClick={aceptarFallo}>
              {t('juego.aceptarAviso')}
            </Boton>
          </div>
        )}

        <aside className="hidden w-80 shrink-0 py-6 pr-6 lg:block">
          <Tarjeta role="region" aria-label={t('repertorio.sonido.titulo')} className="flex flex-col px-5 py-1">
            <EtiquetaSeccion className="mt-3 mb-1">{t('repertorio.sonido.titulo')}</EtiquetaSeccion>
            <ControlesSonido
              volumen={preferencias.volumenAcompanamiento}
              sueneMiParte={preferencias.sueneMiParte}
              alCambiarVolumen={preferencias.cambiarVolumen}
              alCambiarMiParte={preferencias.cambiarMiParte}
            />
          </Tarjeta>
        </aside>
      </div>
    </ContextoAvisoInicio.Provider>
  )
}
