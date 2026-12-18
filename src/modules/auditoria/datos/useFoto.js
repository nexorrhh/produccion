import { useCallback, useEffect, useState } from 'react'

// Cache a nivel módulo: cada "foto" (producción, calidad, horas, RRHH) se
// carga una vez por sesión y la comparten todos los submódulos de
// Auditoría — pasar de una pestaña a otra no vuelve a consultar. "Actualizar"
// la invalida.
const cache = new Map()

export function cargarFoto(clave, loader, { forzar = false } = {}) {
  if (forzar || !cache.has(clave)) {
    const p = loader().catch((e) => {
      cache.delete(clave)
      throw e
    })
    cache.set(clave, p)
  }
  return cache.get(clave)
}

export function invalidarFotos() {
  cache.clear()
}

// Carga varias fotos a la vez y devuelve { datos: {clave: valor}, cargando, error, recargar }.
export function useFotos(loaders) {
  const claves = Object.keys(loaders).join('|')
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: '' })

  const cargar = useCallback(
    async (forzar = false) => {
      setEstado((s) => ({ ...s, cargando: true, error: '' }))
      try {
        const entradas = await Promise.all(
          Object.entries(loaders).map(async ([k, fn]) => [k, await cargarFoto(k, fn, { forzar })])
        )
        setEstado({ datos: Object.fromEntries(entradas), cargando: false, error: '' })
      } catch (e) {
        setEstado({ datos: null, cargando: false, error: e.message || String(e) })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [claves]
  )

  useEffect(() => {
    cargar(false)
  }, [cargar])

  return { ...estado, recargar: () => cargar(true) }
}
