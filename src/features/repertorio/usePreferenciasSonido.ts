import { useEffect, useRef, useState } from 'react'
import { ajustesPorDefecto, guardarAjustes, type Ajustes } from '../../data/ajustes.ts'
import { useBase } from '../../data/BaseContexto.tsx'
import { useAjustes } from '../../data/useAjustes.ts'
import { usePedirSincronizacion } from '../../sync/usePedirSincronizacion.ts'

type ValoresSonido = Pick<Ajustes, 'volumenAcompanamiento' | 'sueneMiParte'>

export interface PreferenciasGuardadas extends ValoresSonido {
  cambiarVolumen: (volumen: ValoresSonido['volumenAcompanamiento']) => void
  cambiarMiParte: (suena: boolean) => void
}

/**
 * Lo elegido en esta pantalla que aún no se ve en `ajustes`. `escribiendo` guarda las claves de cada escritura sin terminar;
 * terminadas, vale hasta que llegan unos ajustes nuevos (`escritoCon` son los que había al terminar).
 */
interface Elegidas {
  valores: Partial<ValoresSonido>
  /** Claves de cada escritura sin terminar. */
  escribiendo: Array<Array<keyof ValoresSonido>>
  escritoCon?: Ajustes | undefined
}

/** Mientras se leen los ajustes (y si no se pueden leer), los valores por defecto: 70 % y tu parte callada. */
const POR_DEFECTO = ajustesPorDefecto()

const quitarUna = (escrituras: Elegidas['escribiendo'], claves: Array<keyof ValoresSonido>) => {
  const indice = escrituras.indexOf(claves)
  return escrituras.filter((_, i) => i !== indice)
}

const vigentes = (elegidas: Elegidas | undefined, ajustes: Ajustes | undefined): elegidas is Elegidas =>
  elegidas !== undefined && (elegidas.escribiendo.length > 0 || elegidas.escritoCon === ajustes)

/**
 * Volumen del acompañamiento y «Que suene mi parte», guardados en los ajustes (y sincronizados como el resto).
 * El valor sale de los ajustes, que se actualizan solos (también con lo que llega al sincronizar). Lo elegido aquí se
 * ve al momento, sin esperar a la base (el deslizador no salta mientras se arrastra), solo hasta que su escritura
 * termina y los ajustes lo traen. Si no se puede guardar, se vuelve a lo guardado y se anota en la consola.
 */
export function usePreferenciasSonido(): PreferenciasGuardadas {
  const base = useBase()
  const ajustes = useAjustes()
  const pedirSincronizacion = usePedirSincronizacion()
  const [elegidas, setElegidas] = useState<Elegidas>()
  const ultimosAjustes = useRef(ajustes)
  useEffect(() => {
    ultimosAjustes.current = ajustes
  })

  const terminar = (claves: Array<keyof ValoresSonido>, guardado: boolean) =>
    setElegidas((previas) => {
      if (!previas) return previas
      const escribiendo = quitarUna(previas.escribiendo, claves)
      if (escribiendo.length > 0) {
        if (guardado) return { ...previas, escribiendo }
        // Falló: las claves de esta escritura vuelven a lo guardado, salvo las que otra escritura pendiente también cambia.
        const pendientes = new Set(escribiendo.flat())
        const valores = { ...previas.valores }
        for (const clave of claves) if (!pendientes.has(clave)) delete valores[clave]
        return { ...previas, valores, escribiendo }
      }
      return guardado ? { ...previas, escribiendo, escritoCon: ultimosAjustes.current } : undefined
    })

  const guardar = (cambios: Partial<ValoresSonido>) => {
    const claves = Object.keys(cambios) as Array<keyof ValoresSonido>
    setElegidas((previas) => {
      const valores = vigentes(previas, ultimosAjustes.current) ? previas.valores : {}
      return { valores: { ...valores, ...cambios }, escribiendo: [...(previas?.escribiendo ?? []), claves] }
    })
    guardarAjustes(base, cambios).then(
      (hubo) => {
        terminar(claves, true)
        if (hubo) pedirSincronizacion()
      },
      (error: unknown) => {
        terminar(claves, false)
        console.error('No se han podido guardar las preferencias de sonido', error)
      },
    )
  }

  const locales = vigentes(elegidas, ajustes) ? elegidas.valores : {}
  return {
    volumenAcompanamiento: locales.volumenAcompanamiento ?? ajustes?.volumenAcompanamiento ?? POR_DEFECTO.volumenAcompanamiento,
    sueneMiParte: locales.sueneMiParte ?? ajustes?.sueneMiParte ?? POR_DEFECTO.sueneMiParte,
    cambiarVolumen: (volumenAcompanamiento) => guardar({ volumenAcompanamiento }),
    cambiarMiParte: (sueneMiParte) => guardar({ sueneMiParte }),
  }
}
