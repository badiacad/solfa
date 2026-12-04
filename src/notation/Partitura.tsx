import { useEffect, useRef, useState } from 'react'
import { ajustesAlphaTab } from './ajustes.ts'
import { alCambiarTema } from '../ui/tema.ts'
import { cargarAlphaTab, type MotorAlphaTab } from './cargar.ts'

export interface PartituraProps {
  /** Contenido MusicXML: texto o bytes (un `.musicxml` o `.mxl` leído tal cual). */
  musicXml: string | ArrayBuffer
  /** Para los tests: sustituye la carga real de alphaTab. */
  cargarMotor?: () => Promise<MotorAlphaTab>
  /** Se llama si alphaTab no carga o no entiende el archivo. */
  alFallar?: (error: Error) => void
  /** Se llama cuando termina de dibujar. */
  alDibujar?: () => void
}

const aBytes = (datos: string | ArrayBuffer): Uint8Array => (typeof datos === 'string' ? new TextEncoder().encode(datos) : new Uint8Array(datos))

interface Avisos {
  alFallar?: (error: Error) => void
  alDibujar?: () => void
}

/** Una API de alphaTab creada: `cargar` dibuja una partitura y `destruir` suelta todo (workers incluidos). */
interface ApiViva {
  cargar: (datos: string | ArrayBuffer) => void
  destruir: () => void
}

/**
 * Crea la API de alphaTab sobre `elemento` y engancha sus avisos y el cambio de tema (se vuelven a leer los tokens).
 * El redibujado por tema solo ocurre si hay una partitura cargada.
 */
function crearApi(elemento: HTMLElement, { AlphaTabApi, fuenteNotacion }: MotorAlphaTab, avisos: { current: Avisos }, alDibujar: () => void): ApiViva {
  const api = new AlphaTabApi(elemento, ajustesAlphaTab(elemento, fuenteNotacion))
  let hayPartitura = false
  const quitarDibujo = api.postRenderFinished.on(() => {
    alDibujar()
    avisos.current.alDibujar?.()
  })
  const quitarError = api.error.on((error) => avisos.current.alFallar?.(error))
  const dejarDeOirTema = alCambiarTema(() => {
    api.settings.fillFromJson(ajustesAlphaTab(elemento, fuenteNotacion))
    api.updateSettings()
    if (hayPartitura) api.render()
  })
  return {
    cargar: (datos) => {
      hayPartitura = api.load(aBytes(datos))
    },
    destruir: () => {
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
 * Solo dibuja: el sonido llega en otro troceo. La API de alphaTab se crea una vez y se destruye al desmontar; al
 * cambiar `musicXml` solo se carga otra partitura. `musicXml` debe ser estable (mismo valor, misma identidad): un
 * `ArrayBuffer` nuevo en cada render recargaría la partitura en cada render.
 */
export function Partitura({ musicXml, cargarMotor = cargarAlphaTab, alFallar, alDibujar }: PartituraProps) {
  const contenedor = useRef<HTMLDivElement>(null)
  // Los avisos y la carga del motor se leen en el momento de usarlos: cambiar su identidad no reinicia alphaTab.
  const avisos = useRef<Avisos>({ alFallar, alDibujar })
  const motor = useRef(cargarMotor)
  useEffect(() => {
    avisos.current = { alFallar, alDibujar }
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
        viva = crearApi(elemento, cargado, avisos, () => setDibujada(true))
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

  return <div ref={contenedor} data-dibujada={dibujada} className="text-texto" />
}
