import { FOCO, unirClases } from './clases.ts'
import { Icono } from './Icono.tsx'

interface PropsCabeceraVolver {
  /** Hash al que lleva la flecha (`hashDe(...)`). */
  destino: string
  /** Texto accesible de la flecha. */
  etiqueta: string
  /** Texto visible junto a la flecha. */
  texto: string
}

/** Cabecera de las pantallas interiores: flecha para volver a la pantalla de origen y su nombre. */
export function CabeceraVolver({ destino, etiqueta, texto }: PropsCabeceraVolver) {
  return (
    <div className="flex h-tactil items-center">
      <a href={destino} aria-label={etiqueta} className={unirClases('-ml-2.5 flex size-tactil items-center justify-center text-texto', FOCO)}>
        <Icono nombre="atras" trazo={1.8} />
      </a>
      <span className="text-secundario text-texto-suave">{texto}</span>
    </div>
  )
}
