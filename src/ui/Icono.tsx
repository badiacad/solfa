import type { ReactNode } from 'react'

const TAMANO_ICONO = 22
const TRAZO_ICONO = 1.7

/** Trazos de los iconos de las maquetas (design/mockups/primer-slice/*.dc.html), en una cuadrícula de 24. */
const ICONOS = {
  inicio: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  temario: (
    <>
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <path d="M5 17a3 3 0 0 1 3-3h11" />
    </>
  ),
  repertorio: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  herramientas: (
    <>
      <path d="M9 3v7a3 3 0 0 0 6 0V3" />
      <path d="M12 13v8" />
    </>
  ),
  progreso: (
    <>
      <path d="M5 20V11" />
      <path d="M12 20V5" />
      <path d="M19 20v-6" />
    </>
  ),
  ajustes: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  atras: <path d="M15 5l-7 7 7 7" />,
  marca: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bajar: <path d="M12 5v14M6 13l6 6 6-6" />,
  subir: <path d="M12 19V5M6 11l6-6 6 6" />,
  reproducir: <path d="M8 5v14l11-7z" />,
  candado: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  pausa: <path d="M8 5v14M16 5v14" />,
  girar: (
    <>
      <rect x="7" y="2" width="10" height="16" rx="2" />
      <path d="M3 14a9 9 0 0 0 9 8M19 10a9 9 0 0 0-4-6" />
    </>
  ),
  atencion: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5v.01" />
    </>
  ),
  reloj: (
    <>
      <path d="M12 8v5l3 2" />
      <circle cx="12" cy="12" r="9" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type NombreIcono = keyof typeof ICONOS

interface IconoProps {
  nombre: NombreIcono
  tamano?: number
  trazo?: number
  className?: string
}

/** Icono de trazo del sistema de diseño (ui.md §3.5); siempre decorativo: el texto o `aria-label` da el significado. */
export function Icono({ nombre, tamano = TAMANO_ICONO, trazo = TRAZO_ICONO, className }: IconoProps) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={trazo}
      aria-hidden="true"
      className={className}
    >
      {ICONOS[nombre]}
    </svg>
  )
}
