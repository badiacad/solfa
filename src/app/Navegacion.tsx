import { useTranslation } from 'react-i18next'
import { FOCO, TRANSICION, unirClases } from '../ui/clases.ts'
import { Icono } from '../ui/Icono.tsx'
import { hashDe, seccionDe, SECCIONES, type Pantalla, type Seccion } from './rutas.ts'

const TAMANO_LOGOTIPO = 24

function Logotipo() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-2.5 px-3.5 pb-7">
      <span className="text-acento">
        <Icono nombre="repertorio" tamano={TAMANO_LOGOTIPO} />
      </span>
      <span className="font-titulos text-titulo1 font-semibold tracking-wide">{t('app.titulo')}</span>
    </div>
  )
}

interface EnlaceSeccionProps {
  pantalla: Seccion | 'ajustes'
  actual: Pantalla
  /** Clases de la forma (menú lateral o barra inferior). */
  forma: string
  /** Clases según esté activa o no. */
  activa: string
  inactiva: string
}

/** Enlace a una sección con su icono y su texto; marca la actual con `aria-current`. */
function EnlaceSeccion({ pantalla, actual, forma, activa, inactiva }: EnlaceSeccionProps) {
  const { t } = useTranslation()
  const esActual = pantalla === seccionDe(actual)
  return (
    <a
      href={hashDe(pantalla)}
      aria-current={esActual ? 'page' : undefined}
      className={unirClases(forma, 'no-underline', TRANSICION, FOCO, esActual ? activa : inactiva)}
    >
      <Icono nombre={pantalla} />
      {t(`navegacion.${pantalla}`)}
    </a>
  )
}

interface NavegacionProps {
  actual: Pantalla
}

const ENLACE_LATERAL = {
  forma: 'flex h-12 items-center gap-3.5 rounded-boton px-3.5 text-cuerpo',
  activa: 'bg-acento-suave font-semibold text-acento-texto',
  inactiva: 'text-texto hover:bg-acento-suave',
}

/** Menú lateral del PC (≥ 1024 px): logotipo, las 5 secciones y "Perfil y ajustes" abajo (U4). */
export function MenuLateral({ actual }: NavegacionProps) {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('navegacion.etiqueta')}
      className="hidden w-menu-lateral shrink-0 flex-col gap-1 border-r border-borde bg-superficie px-5 py-7 lg:flex"
    >
      <Logotipo />
      {SECCIONES.map((seccion) => (
        <EnlaceSeccion key={seccion} pantalla={seccion} actual={actual} {...ENLACE_LATERAL} />
      ))}
      <div className="mt-auto">
        <EnlaceSeccion pantalla="ajustes" actual={actual} {...ENLACE_LATERAL} />
      </div>
    </nav>
  )
}

/** Barra inferior del móvil (< 1024 px): las 5 secciones con icono y texto (U4). */
export function BarraInferior({ actual }: NavegacionProps) {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('navegacion.etiqueta')}
      // En el iPhone instalado, deja libre la zona del indicador de inicio (safe-area).
      className="fixed inset-x-0 bottom-0 grid h-barra-inferior grid-cols-5 border-t border-borde bg-superficie pb-[max(--spacing(2),env(safe-area-inset-bottom))] lg:hidden"
    >
      {SECCIONES.map((seccion) => (
        <EnlaceSeccion
          key={seccion}
          pantalla={seccion}
          actual={actual}
          forma="flex flex-col items-center justify-center gap-1 text-etiqueta"
          activa="font-semibold text-acento-texto"
          inactiva="text-texto-suave"
        />
      ))}
    </nav>
  )
}
