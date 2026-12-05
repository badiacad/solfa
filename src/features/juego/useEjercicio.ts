import { useLiveQuery } from 'dexie-react-hooks'
import { INSTRUMENTO_ACTUAL } from '../../contenido/catalogoActual.ts'
import { instrumentoDeId, nombreDeObra } from '../../contenido/ids.ts'
import { useTextosObras } from '../../contenido/useTextosObras.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import type { ListaNotas } from '../../data/esquema.ts'
import type { EstadoLeccion } from '../../evaluacion/progreso.ts'
import { listaValida } from '../../juego/listaValida.ts'
import { useTemario } from '../temario/useTemario.ts'

export interface DatosEjercicio {
  tipo: 'ejercicio'
  id: string
  leccion: string
  /** Número de la lección en el temario (1, 2, 3…). */
  numeroLeccion: number
  /** Posición del ejercicio en su lección (1, 2, 3…) y cuántos tiene. */
  numero: number
  total: number
  estadoLeccion: EstadoLeccion
  /** Objetivo de la lección en estrellas (R-PROG-2). */
  objetivo: number
  /** Siguiente ejercicio de la lección, si lo hay. */
  siguiente?: string
  lista: ListaNotas
  /** Solo si se toca desde la prueba de nivel: su id (para volver a ella y no bloquear por la lección). */
  pruebaId?: string
}

/** Obra tocada en la vista de juego: sin lección, sin bloqueo y sin «siguiente» (V4-D4: libre, sus estrellas no desbloquean nada). */
export interface DatosObra {
  tipo: 'obra'
  id: string
  titulo: string
  /** Grado de la obra (el de su elemento). */
  grado: number
  /** Mejores estrellas conseguidas en la obra. */
  estrellas: number
  lista: ListaNotas
  /** Id en `archivos` del MusicXML de la obra, para el acompañamiento (V4.8b2); sin él se toca en silencio. */
  archivo?: string
}

/** Lo que se toca en la vista de juego: un ejercicio (de lección o de la prueba) o una obra. */
export type DatosJuego = DatosEjercicio | DatosObra

export function esObra(datos: DatosJuego): datos is DatosObra {
  return datos.tipo === 'obra'
}

/**
 * Ejercicio de la vista de juego con su lección y su lista de notas; `null` si no existe en el temario o no tiene
 * una lista válida, `undefined` mientras se lee. El estado de la lección sirve para no dejar tocar uno bloqueado (R-PROG).
 * Con `pruebaId` (ejercicio tocado desde la prueba de nivel) se devuelve en los datos para no aplicar ese bloqueo,
 * pero solo si la prueba existe en la base y el ejercicio es de ella.
 */
export function useEjercicio(id: string, pruebaId?: string): DatosEjercicio | null | undefined {
  const base = useBase()
  const temario = useTemario()
  const lectura = useLiveQuery(async () => {
    const lista = (await base.listasNotas.get(id)) ?? null
    // El modo prueba solo vale si el ejercicio pertenece a la prueba guardada en la base.
    const prueba = pruebaId ? await base.pruebasNivel.get(pruebaId) : undefined
    return { lista, enPrueba: prueba?.elementos.includes(id) ?? false }
  }, [base, id, pruebaId])
  if (lectura === undefined || temario === undefined) return undefined
  const { lista, enPrueba } = lectura
  const fila = temario.lecciones.find((l) => l.leccion.elementos.includes(id))
  if (!fila || !lista || !listaValida(lista)) return null
  const numero = fila.leccion.elementos.indexOf(id) + 1
  return {
    tipo: 'ejercicio',
    id,
    leccion: fila.leccion.id,
    numeroLeccion: fila.leccion.orden,
    numero,
    total: fila.leccion.elementos.length,
    estadoLeccion: fila.estado,
    objetivo: fila.leccion.objetivoEstrellas,
    siguiente: fila.leccion.elementos[numero],
    lista,
    ...(pruebaId && enPrueba && { pruebaId }),
  }
}

/**
 * Obra de la vista de juego con su título, grado y lista de notas y sus mejores estrellas; `null` si no existe, no es una
 * obra, es de otro instrumento (su intento no podría sincronizarse) o no tiene una lista válida; `undefined` mientras se lee.
 * La lista se lee aparte del progreso: guardar un intento no la cambia de identidad (no se reconstruye la pista).
 */
export function useObra(id: string): DatosObra | null | undefined {
  const base = useBase()
  const { textosObra } = useTextosObras()
  const nombre = nombreDeObra(id)
  const propia = nombre !== null && instrumentoDeId(id) === INSTRUMENTO_ACTUAL
  const obra = useLiveQuery(async () => {
    if (!propia) return null
    const elemento = await base.elementos.get(id)
    if (elemento?.tipo !== 'obra') return null
    const lista = await base.listasNotas.get(elemento.listaNotas)
    return lista && listaValida(lista) ? { grado: elemento.grado, lista, archivo: elemento.archivoOriginal } : null
  }, [base, id, propia])
  const estrellas = useLiveQuery(async () => (await base.progresoElementos.get(id))?.mejoresEstrellas ?? 0, [base, id])
  if (obra === undefined || estrellas === undefined) return undefined
  if (obra === null || nombre === null) return null
  return { tipo: 'obra', id, titulo: textosObra(nombre)?.titulo ?? nombre, grado: obra.grado, estrellas, lista: obra.lista, archivo: obra.archivo }
}
