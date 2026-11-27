import type { HTMLAttributes, ReactNode } from 'react'
import { PORCENTAJE } from '../comun/numeros.ts'
import { ESTRELLAS_MAXIMAS } from '../evaluacion/reglas.ts'
import { unirClases } from './clases.ts'


/** Limita el valor al rango; un valor no numérico (NaN, infinito) cuenta como el mínimo. */
function limitar(valor: number, minimo: number, maximo: number): number {
  if (!Number.isFinite(valor)) return minimo
  return Math.min(maximo, Math.max(minimo, valor))
}

export function Tarjeta({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={unirClases('rounded-tarjeta border border-borde bg-superficie', className)} {...props} />
}

export function EtiquetaSeccion({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={unirClases('text-etiqueta font-semibold tracking-etiqueta text-dorado-texto uppercase', className)}
      {...props}
    />
  )
}

export interface BarraProgresoProps {
  /** Porcentaje de 0 a 100; fuera de ese rango se limita. */
  porcentaje: number
  /** Texto accesible, por ejemplo "Objetivo de hoy". */
  etiqueta: string
  /** Valor para el lector de pantalla si el porcentaje no basta (por ejemplo "Compás 3 de 4"). */
  texto?: string
}

export function BarraProgreso({ porcentaje, etiqueta, texto }: BarraProgresoProps) {
  const valor = Math.round(limitar(porcentaje, 0, PORCENTAJE))
  return (
    <div
      role="progressbar"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={PORCENTAJE}
      aria-valuenow={valor}
      aria-valuetext={texto}
      className="h-barra rounded-full bg-borde"
    >
      <div className="h-barra rounded-full bg-acento" style={{ width: `${valor}%` }} />
    </div>
  )
}

const TAMANO_ESTRELLA_PX = 22
const GROSOR_CONTORNO_ESTRELLA = 1.4
const PUNTOS_ESTRELLA = '12 3 14.8 8.8 21 9.6 16.5 14 17.6 20.2 12 17.2 6.4 20.2 7.5 14 3 9.6 9.2 8.8'

export interface EstrellasProps {
  /** Estrellas conseguidas, de 0 a 3; fuera de ese rango se limita. */
  conseguidas: number
  /** Texto accesible; recibe las estrellas ya limitadas. */
  etiqueta: (conseguidas: number) => string
  tamano?: number
}

export function Estrellas({ conseguidas, etiqueta, tamano = TAMANO_ESTRELLA_PX }: EstrellasProps) {
  // Las estrellas son enteras: 2,7 cuenta como 2 (la tercera no se ha ganado).
  const total = limitar(Math.floor(conseguidas), 0, ESTRELLAS_MAXIMAS)
  return (
    <div role="img" aria-label={etiqueta(total)} className="flex gap-1">
      {Array.from({ length: ESTRELLAS_MAXIMAS }, (_, indice) => {
        const llena = indice < total
        return (
          <svg
            key={indice}
            width={tamano}
            height={tamano}
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={llena ? 'fill-dorado' : 'fill-none stroke-estrella-vacia'}
            strokeWidth={llena ? undefined : GROSOR_CONTORNO_ESTRELLA}
          >
            <polygon points={PUNTOS_ESTRELLA} />
          </svg>
        )
      })}
    </div>
  )
}

export interface FilaListaProps {
  icono: ReactNode
  titulo: string
  detalle?: string
  bloqueada?: boolean
}

/** Fila de lista con icono redondo, título y detalle. Para que sea un enlace, envolverla en uno. */
export function FilaLista({ icono, titulo, detalle, bloqueada = false }: FilaListaProps) {
  return (
    <div
      className={unirClases(
        'flex items-center gap-4 border-b border-borde py-3',
        bloqueada ? 'text-texto-inactivo' : 'text-texto',
      )}
      aria-disabled={bloqueada || undefined}
    >
      <span
        className={unirClases(
          'flex size-icono-fila shrink-0 items-center justify-center rounded-full',
          bloqueada ? 'border border-borde-fuerte' : 'bg-acento-suave text-acento',
        )}
        aria-hidden="true"
      >
        {icono}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-cuerpo font-semibold">{titulo}</span>
        {detalle && <span className={unirClases('text-secundario', !bloqueada && 'text-texto-suave')}>{detalle}</span>}
      </span>
    </div>
  )
}
