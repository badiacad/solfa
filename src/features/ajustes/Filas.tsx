import type { ReactNode } from 'react'
import { EtiquetaSeccion, Tarjeta } from '../../ui/Bloques.tsx'
import { Selector, type SelectorProps } from '../../ui/Selector.tsx'

/** Bloque de Ajustes con su título. */
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="m-0">
        <EtiquetaSeccion>{titulo}</EtiquetaSeccion>
      </h2>
      <Tarjeta className="flex flex-col divide-y divide-borde">{children}</Tarjeta>
    </section>
  )
}

/** Fila de Ajustes: etiqueta a la izquierda y control a la derecha; `apagada` para lo que aún no se puede usar. */
export function Fila({ etiqueta, children, apagada = false }: { etiqueta: string; children: ReactNode; apagada?: boolean }) {
  return (
    <div className={`flex min-h-14 flex-wrap items-center justify-between gap-3 px-4 py-2 ${apagada ? 'text-texto-inactivo' : ''}`}>
      <span className="text-cuerpo">{etiqueta}</span>
      {children}
    </div>
  )
}

/** Fila con un selector: la misma etiqueta nombra la fila y el grupo de opciones (lector de pantalla). */
export function FilaSelector<V extends string>(props: SelectorProps<V>) {
  return (
    <Fila etiqueta={props.etiqueta}>
      <Selector {...props} />
    </Fila>
  )
}

/** Aviso de error accesible; `enFila` añade el relleno cuando va dentro de una tarjeta de filas. */
export function Aviso({ children, enFila = false }: { children: ReactNode; enFila?: boolean }) {
  return (
    <p role="alert" className={`m-0 text-secundario text-aviso ${enFila ? 'px-4 py-2' : ''}`}>
      {children}
    </p>
  )
}
