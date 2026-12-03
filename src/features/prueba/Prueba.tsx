import { useTranslation } from 'react-i18next'
import { hashDeJuegoPrueba } from '../../app/rutas.ts'
import { useTextosLecciones } from '../../contenido/useTextosLecciones.ts'
import { Boton } from '../../ui/Boton.tsx'
import { Icono } from '../../ui/Icono.tsx'
import { CabeceraTemario, ListaEjercicios } from '../leccion/Piezas.tsx'
import { usePrueba, type DatosPrueba } from './usePrueba.ts'

function ContenidoPrueba({ datos }: { datos: DatosPrueba }) {
  const { t } = useTranslation()
  const { nombreEjercicio } = useTextosLecciones()
  const { prueba, ejercicios, progreso, conseguida } = datos
  const leccionDe = new Map(ejercicios.map((ejercicio) => [ejercicio.id, ejercicio.leccion]))

  return (
    <>
      <h1 className="mt-3.5 mb-0 font-titulos text-portada font-medium">{t('prueba.titulo', { grado: prueba.grado })}</h1>
      <p className="mt-3 mb-0 font-titulos text-cita text-texto-suave italic">{t('prueba.explicacion', { estrellas: '★'.repeat(prueba.objetivoEstrellas) })}</p>
      {conseguida && (
        <p role="status" className="mt-3 mb-0 flex items-center gap-2 text-secundario font-semibold text-correcto">
          <Icono nombre="marca" tamano={16} trazo={2.6} />
          {t('prueba.conseguida')}
        </p>
      )}

      <h2 className="mt-5.5 mb-1 font-titulos text-titulo2 font-medium">{t('leccion.ejercicios')}</h2>
      <ListaEjercicios
        elementos={prueba.elementos}
        progreso={progreso}
        nombre={(id) => nombreEjercicio(leccionDe.get(id) ?? '', id)}
        accion={(id, nombre) => (
          <Boton asChild variante="texto" className="shrink-0">
            <a href={hashDeJuegoPrueba(id)} aria-label={t('prueba.tocarEjercicio', { nombre })}>
              {t('prueba.tocar')}
            </a>
          </Boton>
        )}
      />
    </>
  )
}

/** Prueba de nivel del grado: con el diseño de la pantalla de Lección (V2-D7), sin diagrama. */
export function Prueba({ id }: { id: string }) {
  const { t } = useTranslation()
  const datos = usePrueba(id)
  if (datos === undefined) return null

  return (
    <section className="flex min-h-full flex-col">
      <CabeceraTemario />
      {datos === null ? <p className="text-texto-suave">{t('prueba.noExiste')}</p> : <ContenidoPrueba datos={datos} />}
    </section>
  )
}
