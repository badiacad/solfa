import { ToggleGroup } from 'radix-ui'
import { FOCO, TRANSICION, unirClases } from './clases.ts'

export type FormaSelector = 'segmentado' | 'pastillas'

export interface OpcionSelector<V extends string> {
  valor: V
  etiqueta: string
  /** Opción que aún no existe ("Llega más adelante"): se ve apagada y no se puede elegir. */
  desactivada?: boolean
}

export interface SelectorProps<V extends string> {
  /** Nombre accesible del grupo, por ejemplo "Modo". */
  etiqueta: string
  opciones: readonly OpcionSelector<V>[]
  valor: V
  alCambiar: (valor: V) => void
  forma?: FormaSelector
}

const GRUPO: Record<FormaSelector, string> = {
  segmentado: 'inline-flex rounded-boton border border-borde-fuerte bg-superficie p-selector-relleno',
  pastillas: 'flex flex-wrap gap-2',
}

const OPCION_BASE = unirClases('text-cuerpo disabled:cursor-not-allowed disabled:text-texto-inactivo', TRANSICION, FOCO)

const OPCION: Record<FormaSelector, string> = {
  segmentado:
    'h-selector rounded-selector px-4 text-texto-suave data-[state=on]:bg-acento data-[state=on]:font-semibold data-[state=on]:text-sobre-acento',
  pastillas:
    'h-tactil min-w-pastilla rounded-full border border-borde-fuerte bg-superficie px-3 text-texto ' +
    'data-[state=on]:border-acento data-[state=on]:bg-acento-suave data-[state=on]:font-semibold data-[state=on]:text-acento-texto',
}

/** Elige una opción entre varias (segmentado o pastillas), con teclado y lector de pantalla. */
export function Selector<V extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  forma = 'segmentado',
}: SelectorProps<V>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={etiqueta}
      value={valor}
      onValueChange={(nuevo) => {
        // Radix envía "" al pulsar la opción activa: el selector nunca se queda vacío.
        const elegida = opciones.find((opcion) => opcion.valor === nuevo && !opcion.desactivada)
        if (elegida) alCambiar(elegida.valor)
      }}
      className={GRUPO[forma]}
    >
      {opciones.map((opcion) => (
        <ToggleGroup.Item
          key={opcion.valor}
          value={opcion.valor}
          disabled={opcion.desactivada}
          className={unirClases(OPCION_BASE, OPCION[forma])}
        >
          {opcion.etiqueta}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
