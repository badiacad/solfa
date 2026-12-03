import { RadioGroup } from 'radix-ui'
import type { ReactNode } from 'react'
import { FOCO, TRANSICION, unirClases } from '../../ui/clases.ts'
import { Icono } from '../../ui/Icono.tsx'

export interface Opcion<V extends string> {
  valor: V
  contenido: ReactNode
  /** Si la opción todavía no existe ("Llega más adelante"), se muestra desactivada. */
  desactivada?: boolean
}

interface OpcionesProps<V extends string> {
  etiqueta: string
  opciones: readonly Opcion<V>[]
  valor: V | undefined
  alCambiar: (valor: V) => void
  /** Rejilla de 2 columnas (instrumentos) o lista (idiomas, itinerarios, objetivos). */
  forma?: 'lista' | 'rejilla'
}

const TAMANO_MARCA = 14
const TRAZO_MARCA = 3

/** Marca de la opción elegida: arriba a la derecha en la rejilla y centrada a la derecha en la lista. */
function Marca({ forma }: { forma: 'lista' | 'rejilla' }) {
  return (
    <span
      className={unirClases(
        'absolute flex size-6 items-center justify-center rounded-full bg-acento text-sobre-acento',
        forma === 'rejilla' ? 'top-2.5 right-2.5' : 'top-1/2 right-4 -translate-y-1/2',
      )}
    >
      <Icono nombre="marca" tamano={TAMANO_MARCA} trazo={TRAZO_MARCA} />
    </span>
  )
}

/** Elección de una opción con tarjetas grandes (maquetas P1), accesible como grupo de radio (Radix). */
export function Opciones<V extends string>({ etiqueta, opciones, valor, alCambiar, forma = 'lista' }: OpcionesProps<V>) {
  return (
    <RadioGroup.Root
      aria-label={etiqueta}
      value={valor ?? ''}
      onValueChange={(nuevo) => {
        // Radix ya impide elegir las desactivadas; buscar la opción además da el valor con su tipo.
        const elegida = opciones.find((opcion) => opcion.valor === nuevo && !opcion.desactivada)
        if (elegida) alCambiar(elegida.valor)
      }}
      className={forma === 'rejilla' ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-3'}
    >
      {opciones.map((opcion) => (
        <RadioGroup.Item
          key={opcion.valor}
          value={opcion.valor}
          disabled={opcion.desactivada}
          className={unirClases(
            'relative flex rounded-tarjeta text-left text-texto',
            TRANSICION,
            FOCO,
            forma === 'rejilla' ? 'h-42 flex-col items-center justify-center gap-2' : 'min-h-16 items-center gap-3 px-4 py-3',
            opcion.desactivada
              ? 'cursor-not-allowed border border-dashed border-borde-fuerte text-texto-inactivo'
              : 'border border-borde bg-superficie data-[state=checked]:border-2 data-[state=checked]:border-acento',
          )}
        >
          {opcion.contenido}
          <RadioGroup.Indicator asChild>
            <Marca forma={forma} />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
