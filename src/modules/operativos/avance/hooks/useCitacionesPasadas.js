import { useEffect, useState } from 'react'
import { supabase } from '../../../../app/supabaseClient'
import { diaLocal } from '../lib/calculoAvance'

// Operativos ya hechos (fecha <= hoy), el más reciente primero, para elegir
// cuál analizar. Solo lectura.
export function useCitacionesPasadas() {
  const [citaciones, setCitaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelado = false
    async function cargar() {
      try {
        const { data, error: err } = await supabase
          .from('citaciones')
          .select('id, fecha, tipo, dia_semana, estado, citacion_detalle(count)')
          .lte('fecha', diaLocal(new Date()))
          .order('fecha', { ascending: false })
          .limit(40)
        if (err) throw err
        if (!cancelado) setCitaciones(data || [])
      } catch (e) {
        if (!cancelado) setError('No se pudieron leer las citaciones: ' + e.message)
      } finally {
        if (!cancelado) setCargando(false)
      }
    }
    cargar()
    return () => {
      cancelado = true
    }
  }, [])

  return { citaciones, cargando, error }
}
