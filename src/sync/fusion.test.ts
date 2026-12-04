import { describe, expect, it } from 'vitest'
import type {
  Ajuste,
  EstadisticaDia,
  ProgresoElemento,
  ProgresoLeccion,
  PuntoDebil,
} from '../data/esquema.ts'
import {
  fusionarAjustes,
  fusionarEstadisticas,
  fusionarProgresoElementos,
  fusionarProgresoLecciones,
  fusionarPuntosDebiles,
  type PuntosDebilesPorDispositivo,
} from './fusion.ts'

// ---- Generador con semilla fija (mulberry32) ----

const SEMILLA = 20261203
const CASOS = 200

function crearAzar(semilla: number) {
  let estado = semilla >>> 0
  const siguiente = () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const entero = (maximo: number) => Math.floor(siguiente() * maximo)
  const elegir = <T>(valores: readonly T[]): T => valores[entero(valores.length)]
  const quiza = <T>(valor: () => T): T | undefined => (siguiente() < 0.5 ? valor() : undefined)
  return { entero, elegir, quiza }
}
type Azar = ReturnType<typeof crearAzar>

const FECHAS = ['2026-01-01T10:00:00Z', '2026-02-01T10:00:00Z', '2026-03-01T10:00:00Z']
const DISPOSITIVOS = ['d1', 'd2', 'd3']
const INSTRUMENTOS = ['gtr', 'baj'] as const
const TIPOS = ['nota', 'ritmo'] as const
const PROPIO = 'd1'

/** Lista de hasta `max` elementos con claves únicas, generados con `crear(indice)`. */
function lista<T>(azar: Azar, max: number, crear: (i: number) => T): T[] {
  return Array.from({ length: azar.entero(max + 1) }, (_, i) => crear(i))
}

function elementoAleatorio(azar: Azar, i: number): ProgresoElemento {
  const superado = azar.entero(2) === 1
  const superadoEn = superado ? azar.quiza(() => azar.elegir(FECHAS)) : undefined
  return {
    elemento: `e${i}`,
    instrumento: azar.elegir(INSTRUMENTOS),
    mejorPuntuacion: azar.entero(101),
    mejoresEstrellas: azar.entero(4),
    superado,
    ...(superadoEn === undefined ? {} : { superadoEn }),
    cambiadoEn: azar.elegir(FECHAS),
  }
}

function leccionAleatoria(azar: Azar, i: number): ProgresoLeccion {
  const superada = azar.entero(2) === 1
  const superadaEn = superada ? azar.quiza(() => azar.elegir(FECHAS)) : undefined
  const como = superada ? azar.quiza(() => azar.elegir(['leccion', 'prueba'] as const)) : undefined
  return {
    leccion: `l${i}`,
    instrumento: azar.elegir(INSTRUMENTOS),
    superada,
    ...(superadaEn === undefined ? {} : { superadaEn }),
    ...(como === undefined ? {} : { como }),
  }
}

function estadisticasAleatorias(azar: Azar): EstadisticaDia[] {
  const vistas = new Set<string>()
  const resultado: EstadisticaDia[] = []
  const cantidad = azar.entero(8)
  for (let i = 0; i < cantidad; i++) {
    const fecha = azar.elegir(['2026-01-01', '2026-01-02', '2026-01-03'])
    const dispositivo = azar.elegir(DISPOSITIVOS)
    if (vistas.has(fecha + dispositivo)) continue
    vistas.add(fecha + dispositivo)
    resultado.push({ fecha, dispositivo, minutos: azar.entero(120) })
  }
  return resultado
}

function puntosAleatorios(azar: Azar): PuntosDebilesPorDispositivo {
  const resultado: PuntosDebilesPorDispositivo = {}
  for (const dispositivo of DISPOSITIVOS) {
    if (azar.entero(3) === 0) continue
    resultado[dispositivo] = lista(azar, 3, (i): PuntoDebil => {
      const instrumento = azar.elegir(INSTRUMENTOS)
      const tipo = azar.elegir(TIPOS)
      const elemento = `c${i + 1}t${azar.entero(5)}`
      return {
        id: `${instrumento}.${tipo}.${elemento}`,
        instrumento,
        tipo,
        elemento,
        veces: azar.entero(6),
        ultimaVez: azar.elegir(FECHAS),
      }
    })
  }
  return resultado
}

function ajustesAleatorios(azar: Azar): Ajuste[] {
  return lista(azar, 4, (i) => ({
    clave: `a${i}`,
    valor: azar.elegir([true, false, 'es', 'ca', 3, { x: 1 }, null]),
    cambiadoEn: azar.elegir(FECHAS),
  }))
}

/** Comprueba conmutativa, asociativa e idempotente con `CASOS` ternas aleatorias. */
function propiedadesAlgebraicas<T>(
  nombre: string,
  generar: (azar: Azar) => T,
  fusionar: (a: T, b: T) => T,
  vacio: T,
) {
  describe(`propiedades de ${nombre}`, () => {
    const azar = crearAzar(SEMILLA)
    const ternas = Array.from({ length: CASOS }, () => [generar(azar), generar(azar), generar(azar)] as const)

    it('es conmutativa', () => {
      for (const [a, b] of ternas) expect(fusionar(a, b)).toStrictEqual(fusionar(b, a))
    })
    it('es asociativa', () => {
      for (const [a, b, c] of ternas) {
        expect(fusionar(fusionar(a, b), c)).toStrictEqual(fusionar(a, fusionar(b, c)))
      }
    })
    it('es idempotente', () => {
      for (const [a, b] of ternas) {
        expect(fusionar(a, a)).toStrictEqual(fusionar(a, vacio))
        const ab = fusionar(a, b)
        expect(fusionar(ab, ab)).toStrictEqual(ab)
      }
    })
  })
}

const vacioLista: never[] = []

// ---- Elementos ----

describe('fusionarProgresoElementos', () => {
  const base: ProgresoElemento = {
    elemento: 'e1', instrumento: 'gtr', mejorPuntuacion: 50, mejoresEstrellas: 1,
    superado: false, cambiadoEn: FECHAS[0],
  }

  it('toma la mayor puntuación y estrellas, y el cambio más reciente', () => {
    const [r] = fusionarProgresoElementos(
      [base],
      [{ ...base, mejorPuntuacion: 80, mejoresEstrellas: 0, cambiadoEn: FECHAS[2] }],
    )
    expect(r).toMatchObject({ mejorPuntuacion: 80, mejoresEstrellas: 1, cambiadoEn: FECHAS[2] })
  })

  it('si está superado en un lado, queda superado con la fecha más antigua', () => {
    const [r] = fusionarProgresoElementos(
      [{ ...base, superado: true, superadoEn: FECHAS[2] }],
      [{ ...base, superado: true, superadoEn: FECHAS[1] }],
    )
    expect(r).toMatchObject({ superado: true, superadoEn: FECHAS[1] })
    const [s] = fusionarProgresoElementos([base], [{ ...base, superado: true, superadoEn: FECHAS[2] }])
    expect(s).toMatchObject({ superado: true, superadoEn: FECHAS[2] })
  })

  it('une elementos distintos ordenados por clave y no muta las entradas', () => {
    const a = [{ ...base, elemento: 'e2' }]
    const b = [{ ...base, elemento: 'e1' }]
    const copiaA = structuredClone(a)
    const r = fusionarProgresoElementos(a, b)
    expect(r.map((e) => e.elemento)).toEqual(['e1', 'e2'])
    expect(a).toStrictEqual(copiaA)
    expect(r).not.toBe(a)
  })

  it('con instrumentos distintos queda el menor, en los dos sentidos', () => {
    const gtr = { ...base, instrumento: 'gtr' as const }
    const baj = { ...base, instrumento: 'baj' as const }
    expect(fusionarProgresoElementos([gtr], [baj])[0].instrumento).toBe('baj')
    expect(fusionarProgresoElementos([baj], [gtr])[0].instrumento).toBe('baj')
  })

  it('con listas vacías devuelve una lista vacía', () => {
    expect(fusionarProgresoElementos(vacioLista, vacioLista)).toEqual([])
  })

  propiedadesAlgebraicas(
    'elementos',
    (azar) => lista(azar, 4, (i) => elementoAleatorio(azar, i)),
    fusionarProgresoElementos,
    [],
  )

  it('lo superado en cualquier lado sigue superado y la fecha no sube; ninguna marca baja', () => {
    const azar = crearAzar(SEMILLA + 1)
    for (let n = 0; n < CASOS; n++) {
      const a = lista(azar, 4, (i) => elementoAleatorio(azar, i))
      const b = lista(azar, 4, (i) => elementoAleatorio(azar, i))
      const r = fusionarProgresoElementos(a, b)
      for (const origen of [...a, ...b]) {
        const f = r.find((e) => e.elemento === origen.elemento)!
        expect(f.mejorPuntuacion).toBeGreaterThanOrEqual(origen.mejorPuntuacion)
        expect(f.mejoresEstrellas).toBeGreaterThanOrEqual(origen.mejoresEstrellas)
        if (origen.superado) expect(f.superado).toBe(true)
        if (origen.superado && origen.superadoEn) {
          expect(f.superadoEn).toBeDefined()
          expect(f.superadoEn! <= origen.superadoEn).toBe(true)
        }
      }
    }
  })
})

// ---- Lecciones ----

describe('fusionarProgresoLecciones', () => {
  const base: ProgresoLeccion = { leccion: 'l1', instrumento: 'gtr', superada: false }

  it('si está superada en un lado, queda superada con la fecha más antigua y su forma', () => {
    const [r] = fusionarProgresoLecciones(
      [{ ...base, superada: true, superadaEn: FECHAS[2], como: 'leccion' }],
      [{ ...base, superada: true, superadaEn: FECHAS[1], como: 'prueba' }],
    )
    expect(r).toStrictEqual({ ...base, superada: true, superadaEn: FECHAS[1], como: 'prueba' })
  })

  it('con la misma fecha, `como` es "leccion"', () => {
    const a: ProgresoLeccion = { ...base, superada: true, superadaEn: FECHAS[0], como: 'prueba' }
    const b: ProgresoLeccion = { ...a, como: 'leccion' }
    expect(fusionarProgresoLecciones([a], [b])[0].como).toBe('leccion')
    expect(fusionarProgresoLecciones([b], [a])[0].como).toBe('leccion')
  })

  it('superada en un solo lado: conserva sus datos', () => {
    const superada: ProgresoLeccion = { ...base, superada: true, superadaEn: FECHAS[1], como: 'prueba' }
    expect(fusionarProgresoLecciones([base], [superada])).toStrictEqual([superada])
  })

  it('con instrumentos distintos queda el menor, en los dos sentidos', () => {
    const gtr: ProgresoLeccion = { ...base, instrumento: 'gtr' }
    const baj: ProgresoLeccion = { ...base, instrumento: 'baj' }
    expect(fusionarProgresoLecciones([gtr], [baj])[0].instrumento).toBe('baj')
    expect(fusionarProgresoLecciones([baj], [gtr])[0].instrumento).toBe('baj')
  })

  it('sin superar en ningún lado, sigue sin superar', () => {
    expect(fusionarProgresoLecciones([base], [base])).toStrictEqual([base])
  })

  propiedadesAlgebraicas(
    'lecciones',
    (azar) => lista(azar, 4, (i) => leccionAleatoria(azar, i)),
    fusionarProgresoLecciones,
    [],
  )

  it('lo superado en cualquier lado sigue superado y la fecha no sube', () => {
    const azar = crearAzar(SEMILLA + 2)
    for (let n = 0; n < CASOS; n++) {
      const a = lista(azar, 4, (i) => leccionAleatoria(azar, i))
      const b = lista(azar, 4, (i) => leccionAleatoria(azar, i))
      const r = fusionarProgresoLecciones(a, b)
      for (const origen of [...a, ...b]) {
        const f = r.find((l) => l.leccion === origen.leccion)!
        if (origen.superada) {
          expect(f.superada).toBe(true)
          if (origen.superadaEn) {
            expect(f.superadaEn).toBeDefined()
            expect(f.superadaEn! <= origen.superadaEn).toBe(true)
          }
        }
      }
    }
  })
})

// ---- Estadísticas ----

describe('fusionarEstadisticas', () => {
  it('se queda con el mayor contador de cada fecha y dispositivo', () => {
    const r = fusionarEstadisticas(
      [{ fecha: '2026-01-01', dispositivo: 'd1', minutos: 10 }],
      [
        { fecha: '2026-01-01', dispositivo: 'd1', minutos: 25 },
        { fecha: '2026-01-01', dispositivo: 'd2', minutos: 5 },
      ],
    )
    expect(r).toStrictEqual([
      { fecha: '2026-01-01', dispositivo: 'd1', minutos: 25 },
      { fecha: '2026-01-01', dispositivo: 'd2', minutos: 5 },
    ])
  })

  it('ordena por fecha y luego por dispositivo, sin mutar', () => {
    const a = [{ fecha: '2026-01-02', dispositivo: 'd1', minutos: 1 }]
    const copia = structuredClone(a)
    const r = fusionarEstadisticas(a, [{ fecha: '2026-01-01', dispositivo: 'd9', minutos: 1 }])
    expect(r.map((e) => e.fecha)).toEqual(['2026-01-01', '2026-01-02'])
    expect(a).toStrictEqual(copia)
  })

  it('con la misma fecha ordena los dispositivos d1, d2', () => {
    const d1 = { fecha: '2026-01-01', dispositivo: 'd1', minutos: 1 }
    const d2 = { fecha: '2026-01-01', dispositivo: 'd2', minutos: 2 }
    expect(fusionarEstadisticas([d2], [d1])).toStrictEqual([d1, d2])
    expect(fusionarEstadisticas([d1], [d2])).toStrictEqual([d1, d2])
  })

  propiedadesAlgebraicas('estadísticas', estadisticasAleatorias, fusionarEstadisticas, [])

  it('ningún contador baja', () => {
    const azar = crearAzar(SEMILLA + 3)
    for (let n = 0; n < CASOS; n++) {
      const a = estadisticasAleatorias(azar)
      const b = estadisticasAleatorias(azar)
      const r = fusionarEstadisticas(a, b)
      for (const o of [...a, ...b]) {
        const f = r.find((e) => e.fecha === o.fecha && e.dispositivo === o.dispositivo)!
        expect(f.minutos).toBeGreaterThanOrEqual(o.minutos)
      }
    }
  })
})

// ---- Puntos débiles ----

describe('fusionarPuntosDebiles', () => {
  const punto = (veces: number, ultimaVez: string, id = 'gtr.nota.e1'): PuntoDebil => ({
    id, instrumento: 'gtr', tipo: 'nota', elemento: 'e1', veces, ultimaVez,
  })

  it('une dispositivos distintos', () => {
    const r = fusionarPuntosDebiles({ d2: [punto(1, FECHAS[0])] }, { d1: [punto(2, FECHAS[0])] }, 'd9')
    expect(Object.keys(r)).toEqual(['d1', 'd2'])
  })

  it('la lista propia vacía borra la remota', () => {
    expect(fusionarPuntosDebiles({ d1: [] }, { d1: [punto(1, FECHAS[2])] }, 'd1').d1).toStrictEqual([])
  })

  it('la lista propia ausente cuenta como vacía', () => {
    expect(fusionarPuntosDebiles({}, { d1: [punto(1, FECHAS[2])] }, 'd1').d1).toStrictEqual([])
  })

  it('la lista propia gana aunque la remota sea más reciente', () => {
    const propia = [punto(5, FECHAS[0])]
    expect(fusionarPuntosDebiles({ d1: propia }, { d1: [punto(1, FECHAS[2])] }, 'd1').d1).toStrictEqual(propia)
  })

  it('conserva la lista remota de otro dispositivo', () => {
    const ajena = [punto(3, FECHAS[1])]
    const r = fusionarPuntosDebiles({ d1: [] }, { d2: ajena }, 'd1')
    expect(r.d2).toStrictEqual(ajena)
    expect(r.d1).toStrictEqual([])
  })

  it('en otro dispositivo gana la lista remota, aunque sea más antigua', () => {
    const local = [punto(1, FECHAS[2])]
    const remota = [punto(5, FECHAS[0])]
    expect(fusionarPuntosDebiles({ d2: local }, { d2: remota }, 'd1').d2).toStrictEqual(remota)
  })

  it('otro dispositivo vacía su lista en remoto: el resultado la tiene vacía', () => {
    expect(fusionarPuntosDebiles({ d2: [punto(1, FECHAS[2])] }, { d2: [] }, 'd1').d2).toStrictEqual([])
  })

  it('otro dispositivo quita su punto más reciente: no reaparece', () => {
    const viejo = punto(1, FECHAS[0], 'gtr.nota.e1')
    const reciente = punto(1, FECHAS[2], 'gtr.nota.e2')
    const r = fusionarPuntosDebiles({ d2: [viejo, reciente] }, { d2: [viejo] }, 'd1')
    expect(r.d2).toStrictEqual([viejo])
  })

  it('un dispositivo ajeno solo en local se conserva', () => {
    const ajena = [punto(2, FECHAS[1])]
    const r = fusionarPuntosDebiles({ d2: ajena }, {}, 'd1')
    expect(r.d2).toStrictEqual(ajena)
  })

  it('ordena cada lista por id y no muta las entradas', () => {
    const entrada = { d1: [punto(1, FECHAS[0], 'gtr.nota.e2'), punto(1, FECHAS[0], 'gtr.nota.e1')] }
    const copia = structuredClone(entrada)
    const r = fusionarPuntosDebiles(entrada, {}, 'd1')
    expect(r.d1.map((p) => p.id)).toEqual(['gtr.nota.e1', 'gtr.nota.e2'])
    expect(entrada).toStrictEqual(copia)
  })

  it('el resultado no comparte referencias con las entradas', () => {
    const local = { d1: [punto(1, FECHAS[0])] }
    const remoto = { d2: [punto(2, FECHAS[1])] }
    const copiaLocal = structuredClone(local)
    const copiaRemoto = structuredClone(remoto)
    const r = fusionarPuntosDebiles(local, remoto, 'd1')
    r.d1[0].veces = 99
    r.d2[0].veces = 99
    expect(local).toStrictEqual(copiaLocal)
    expect(remoto).toStrictEqual(copiaRemoto)
  })

  it('una clave __proto__ es un dispositivo más y no cambia el prototipo', () => {
    const entrada = JSON.parse('{"__proto__": []}') as PuntosDebilesPorDispositivo
    const r = fusionarPuntosDebiles({}, entrada, 'd1')
    expect(Object.getPrototypeOf(r)).toBeNull()
    expect(Object.keys(r)).toEqual(['__proto__'])
    expect(Object.hasOwn(r, '__proto__')).toBe(true)
    expect(({} as Record<string, unknown>).veces).toBeUndefined()
  })

  describe('propiedades de puntos débiles', () => {
    const azar = crearAzar(SEMILLA)
    const pares = Array.from({ length: CASOS }, () => [puntosAleatorios(azar), puntosAleatorios(azar)] as const)
    const ordenada = (puntos: PuntoDebil[]) => [...puntos].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))

    it('es idempotente: f(x, x, p) = x', () => {
      for (const [x, y] of pares) {
        for (const a of [x, y]) {
          const r = fusionarPuntosDebiles(a, a, PROPIO)
          expect(r).toStrictEqual(fusionarPuntosDebiles(r, r, PROPIO))
          for (const [dispositivo, puntos] of Object.entries(a)) {
            expect(r[dispositivo]).toStrictEqual(ordenada(puntos))
          }
        }
      }
    })

    it('la lista propia es la local y las ajenas son las remotas cuando existen', () => {
      for (const [local, remoto] of pares) {
        const r = fusionarPuntosDebiles(local, remoto, PROPIO)
        if (local[PROPIO] || remoto[PROPIO]) expect(r[PROPIO]).toStrictEqual(ordenada(local[PROPIO] ?? []))
        else expect(r[PROPIO]).toBeUndefined()
        for (const dispositivo of DISPOSITIVOS.filter((d) => d !== PROPIO)) {
          const esperada = remoto[dispositivo] ?? local[dispositivo]
          if (esperada) expect(r[dispositivo]).toStrictEqual(ordenada(esperada))
          else expect(r[dispositivo]).toBeUndefined()
        }
      }
    })
  })
})

// ---- Ajustes ----

describe('fusionarAjustes', () => {
  it('gana el cambio más reciente, clave a clave', () => {
    const r = fusionarAjustes(
      [
        { clave: 'idioma', valor: 'es', cambiadoEn: FECHAS[0] },
        { clave: 'tema', valor: 'claro', cambiadoEn: FECHAS[2] },
      ],
      [
        { clave: 'idioma', valor: 'ca', cambiadoEn: FECHAS[1] },
        { clave: 'tema', valor: 'oscuro', cambiadoEn: FECHAS[0] },
      ],
    )
    expect(r).toStrictEqual([
      { clave: 'idioma', valor: 'ca', cambiadoEn: FECHAS[1] },
      { clave: 'tema', valor: 'claro', cambiadoEn: FECHAS[2] },
    ])
  })

  it('con el mismo cambiadoEn gana el valor de menor JSON.stringify', () => {
    const a: Ajuste = { clave: 'k', valor: 'b', cambiadoEn: FECHAS[0] }
    const b: Ajuste = { clave: 'k', valor: 'a', cambiadoEn: FECHAS[0] }
    expect(fusionarAjustes([a], [b])).toStrictEqual([b])
    expect(fusionarAjustes([b], [a])).toStrictEqual([b])
  })

  it('no muta las entradas', () => {
    const a = [{ clave: 'k', valor: { x: 1 }, cambiadoEn: FECHAS[0] }]
    const copia = structuredClone(a)
    fusionarAjustes(a, [{ clave: 'k', valor: 2, cambiadoEn: FECHAS[1] }])
    expect(a).toStrictEqual(copia)
  })

  it('el resultado no comparte referencias con las entradas', () => {
    const a = [{ clave: 'k', valor: { x: 1 }, cambiadoEn: FECHAS[2] }]
    const b = [{ clave: 'k', valor: 2, cambiadoEn: FECHAS[0] }]
    const copiaA = structuredClone(a)
    const [r] = fusionarAjustes(a, b)
    ;(r.valor as { x: number }).x = 99
    r.clave = 'otra'
    expect(a).toStrictEqual(copiaA)
  })

  propiedadesAlgebraicas('ajustes', ajustesAleatorios, fusionarAjustes, [])
})
