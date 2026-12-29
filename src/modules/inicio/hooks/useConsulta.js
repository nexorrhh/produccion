// Copia propia del módulo (CLAUDE.md §6: no importar código de otro módulo).
import { useCallback, useEffect, useState } from 'react'

// `cargar` tiene que ser una función estable (definida a nivel de módulo),
// si no se recarga en cada render.
// `listo` pasa a true la primera vez que termina (bien o mal) y no vuelve a
// false: las recargas posteriores (ej. después de editar un feriado) no
// deben volver a tapar la pantalla con el spinner.
export function useConsulta(cargar, inicial) {
  const [data, setData] = useState(inicial)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    setError('')
    try {
      setData(await cargar())
    } catch (e) {
      setError(e?.message || String(e))
    } finally {
      setListo(true)
    }
  }, [cargar])

  useEffect(() => {
    recargar()
  }, [recargar])

  return { data, listo, error, recargar }
}
