import { useEffect, useRef, useState } from 'react'
import { ajustesAlphaTab, type Disposicion } from './ajustes.ts'
import { marcasDePista } from './marcas.ts'
import type { MarcaTira } from '../juego/posicionTira.ts'
import { alCambiarTema } from '../ui/tema.ts'
import { cargarAlphaTab, type MotorAlphaTab } from './cargar.ts'
import { crearSonido, type ControlSonido, type EstadoSonido, type PreferenciasSonido, type SonidoEnganchado } from './sonido.ts'

export interface PartituraProps {
  /** Contenido MusicXML: texto o bytes (un `.musicxml` o `.mxl` leído tal cual). */
  musicXml: string | ArrayBuffer
  /** Para los tests: sustituye la carga real de alphaTab. */
  cargarMotor?: () => Promise<MotorAlphaTab>
  /** Se llama si alphaTab no carga o no entiende el archivo. */
  alFallar?: (error: Error) => void
  /** Se llama cuando termina de dibujar. */
  alDibujar?: () => void
  /** Volumen del acompañamiento y si suena tu parte; se aplican al sonar y en cuanto cambian. */
  sonido?: PreferenciasSonido
  /** Estado del sonido: `inactivo` tras el primer dibujo (ya se puede escuchar) y después cada cambio. */
  alCambiarSonido?: (estado: EstadoSonido) => void
  /** Entrega el control del sonido (reproducir, parar, ir a un pulso, velocidad) en cuanto alphaTab está creado. */
  alListo?: (control: ControlSonido) => void
  /** `pagina` (por defecto) o `horizontal`: una sola línea, para la tira de la vista de juego (V4.9). */
  disposicion?: Disposicion
  /** Con cada dibujo, dónde ha quedado cada nota de tu pista (la primera). Solo la pide la tira (V4.9). */
  alMarcar?: (marcas: MarcaTira[]) => void
}

const aBytes = (datos: string | ArrayBuffer): Uint8Array => (typeof datos === 'string' ? new TextEncoder().encode(datos) : new Uint8Array(datos))

interface Avisos {
  alFallar?: (error: Error) => void
  alDibujar?: () => void
  alCambiarSonido?: (estado: EstadoSonido) => void
  alListo?: (control: ControlSonido) => void
  alMarcar?: (marcas: MarcaTira[]) => void
}

/** Una API de alphaTab creada: `cargar` dibuja una partitura y `destruir` suelta todo (workers y reproductor incluidos). */
interface ApiViva {
  cargar: (datos: string | ArrayBuffer) => void
  sonido: SonidoEnganchado
  destruir: () => void
}

/**
 * Crea la API de alphaTab sobre `elemento` y engancha sus avisos, el sonido y el cambio de tema (se vuelven a leer los
 * tokens). El redibujado por tema solo ocurre si hay una partitura cargada.
 */
function crearApi(
  elemento: HTMLElement,
  { AlphaTabApi, fuenteNotacion }: MotorAlphaTab,
  avisos: { current: Avisos },
  alDibujar: () => void,
  disposicion: Disposicion,
): ApiViva {
  const api = new AlphaTabApi(elemento, ajustesAlphaTab(elemento, fuenteNotacion, disposicion))
  let hayPartitura = false
  let dibujadaAlgunaVez = false
  // Antes de `load`: así el programa de las pistas se fuerza al cargar cada partitura.
  const sonido = crearSonido(api, (estado) => avisos.current.alCambiarSonido?.(estado))
  const quitarDibujo = api.postRenderFinished.on(() => {
    alDibujar()
    avisos.current.alDibujar?.()
    const pista = api.score?.tracks[0]
    const buscador = api.boundsLookup
    if (pista && buscador && avisos.current.alMarcar) avisos.current.alMarcar(marcasDePista(pista, buscador))
    if (!dibujadaAlgunaVez) avisos.current.alCambiarSonido?.('inactivo')
    dibujadaAlgunaVez = true
  })
  // Con el reproductor creado, un fallo es del sonido y no tira la partitura; antes, es de la partitura.
  const quitarError = api.error.on((error) => {
    if (!sonido.atenderError(error)) avisos.current.alFallar?.(error)
  })
  const dejarDeOirTema = alCambiarTema(() => {
    api.settings.fillFromJson(ajustesAlphaTab(elemento, fuenteNotacion, disposicion))
    api.updateSettings()
    if (hayPartitura) api.render()
  })
  return {
    cargar: (datos) => {
      hayPartitura = api.load(aBytes(datos))
    },
    sonido,
    destruir: () => {
      sonido.destruir()
      quitarDibujo()
      quitarError()
      dejarDeOirTema()
      api.destroy()
    },
  }
}

const comoError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)))

/**
 * Dibuja un MusicXML con pentagrama y tablatura, con los colores del tema (se redibuja al cambiar de tema).
 * El sonido se prepara solo al pedirlo (con el control que entrega `alListo`). La API de alphaTab se crea una vez y se
 * destruye al desmontar; al cambiar `musicXml` solo se carga otra partitura. `musicXml` debe ser estable (mismo valor,
 * misma identidad): un `ArrayBuffer` nuevo en cada render recargaría la partitura en cada render.
 * El estado del sonido no se reinicia al cambiar de partitura en la misma instancia: cada obra monta su propia
 * `Partitura` (la ficha remonta con `key` por obra, src/app/App.tsx).
 */
export function Partitura({ musicXml, cargarMotor = cargarAlphaTab, alFallar, alDibujar, sonido, alCambiarSonido, alListo, disposicion = 'pagina', alMarcar }: PartituraProps) {
  const contenedor = useRef<HTMLDivElement>(null)
  // Los avisos y la carga del motor se leen en el momento de usarlos: cambiar su identidad no reinicia alphaTab.
  const avisos = useRef<Avisos>({ alFallar, alDibujar, alCambiarSonido, alListo, alMarcar })
  const motor = useRef(cargarMotor)
  // La disposición se fija al crear la API: cambiarla después no redibuja.
  const disposicionInicial = useRef(disposicion)
  useEffect(() => {
    avisos.current = { alFallar, alDibujar, alCambiarSonido, alListo, alMarcar }
    motor.current = cargarMotor
  })
  const [dibujada, setDibujada] = useState(false)
  const [api, setApi] = useState<ApiViva | null>(null)

  useEffect(() => {
    const elemento = contenedor.current
    if (!elemento) return
    let cancelado = false
    let viva: ApiViva | null = null

    motor
      .current()
      .then((cargado) => {
        if (cancelado) return
        viva = crearApi(elemento, cargado, avisos, () => setDibujada(true), disposicionInicial.current)
        setApi(viva)
      })
      .catch((error: unknown) => {
        if (!cancelado) avisos.current.alFallar?.(comoError(error))
      })

    return () => {
      cancelado = true
      viva?.destruir()
      setApi(null)
    }
  }, [])

  useEffect(() => {
    if (!api) return
    setDibujada(false)
    api.cargar(musicXml)
  }, [api, musicXml])

  useEffect(() => {
    if (!api) return
    // Solo el control de la pantalla: aplicar, atender errores y destruir son del envoltorio.
    const { alternar, parar, irAPulso, velocidad } = api.sonido
    avisos.current.alListo?.({ alternar, parar, irAPulso, velocidad })
  }, [api])

  const volumenAcompanamiento = sonido?.volumenAcompanamiento
  const sueneMiParte = sonido?.sueneMiParte
  useEffect(() => {
    if (api && volumenAcompanamiento !== undefined && sueneMiParte !== undefined) api.sonido.aplicar({ volumenAcompanamiento, sueneMiParte })
  }, [api, volumenAcompanamiento, sueneMiParte])

  return <div ref={contenedor} data-dibujada={dibujada} className="text-texto" />
}
