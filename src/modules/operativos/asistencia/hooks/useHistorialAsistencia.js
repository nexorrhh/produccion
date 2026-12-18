import { useEffect, useState } from 'react'
import { supabase } from '../../../../app/supabaseClient'
import { clasificarAsistencia } from '../lib/clasificarAsistencia'
import { SITUACION_AUSENTE, SITUACION_PRESENTE } from '../lib/reglasAsistencia'

// La API devuelve como máximo 1000 filas por pedido — se lee en tandas.
const TANDA = 1000

async function leerAsistenciasAnteriores(fecha) {
  const filas = []
  for (let desde = 0; ; desde += TANDA) {
    const { data, error } = await supabase
      .from('citacion_detalle')
      .select('id,legajo,empresa,situacion,citaciones!inner(fecha,tipo)')
      .lt('citaciones.fecha', fecha)
      .in('situacion', [SITUACION_PRESENTE, SITUACION_AUSENTE])
      .order('id')
      .range(desde, desde + TANDA - 1)
    if (error) throw error
    for (const d of data || []) {
      filas.push({
        legajo: d.legajo,
        empresa: d.empresa,
        situacion: d.situacion,
        fecha: d.citaciones.fecha,
        tipo: d.citaciones.tipo,
      })
    }
    if (!data || data.length < TANDA) break
  }
  return filas
}

// Asistencia de cada persona en sus últimas citaciones ANTERIORES a
// `fecha` (la citación que se está armando/aprobando no cuenta). Solo lee
// `citaciones` / `citacion_detalle`; la asistencia la marca Tablero_RRHH.
export function useHistorialAsistencia(fecha) {
  const [estado, setEstado] = useState({ mapa: {}, cargando: true, error: null })

  useEffect(() => {
    if (!fecha) return
    let cancelado = false
    setEstado((prev) => ({ ...prev, cargando: true, error: null }))
    leerAsistenciasAnteriores(fecha)
      .then((filas) => {
        if (!cancelado) setEstado({ mapa: clasificarAsistencia(filas), cargando: false, error: null })
      })
      .catch((err) => {
        if (!cancelado) setEstado({ mapa: {}, cargando: false, error: err.message || String(err) })
      })
    return () => {
      cancelado = true
    }
  }, [fecha])

  return estado
}
