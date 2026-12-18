import { cimometV2 } from '../../../app/cimometV2Client'
import { supabase } from '../../../app/supabaseClient'
import { traerTodo } from './paginado'
import { cargarFoto } from './useFoto'
import { cargarFotoProduccion } from './fotoProduccion'

// Horas cotizadas y reales por OT/operación (cimomet-v2) + cotizaciones del
// tablero comercial (base "Legajos", tabla comercial_cotizaciones). SOLO
// LECTURA en las dos.
//
// horas_realizadas es un ACUMULADO por operación que se pisa en cada
// importación del Capataz (horas_ultima_carga dice cuándo fue la última).
export async function cargarFotoHoras() {
  const prod = await cargarFoto('produccion', cargarFotoProduccion)
  const otIds = prod.ots.map((o) => o.id)
  const numeros = [...new Set(prod.ots.map((o) => o.numero))]

  const [presupuestadas, realizadas, ultimaCarga, cotizacionesOt, pipeline, estados] = await Promise.all([
    otIds.length
      ? traerTodo(() =>
          cimometV2.from('horas_presupuestadas').select('ot_id, nombre, hs_cot, hs_manual').in('ot_id', otIds).order('id')
        )
      : [],
    otIds.length
      ? traerTodo(() =>
          cimometV2
            .from('horas_realizadas')
            .select('ot_id, nombre_operacion, hs_acumuladas, ultima_actualizacion')
            .in('ot_id', otIds)
            .order('id')
        )
      : [],
    cimometV2
      .from('horas_ultima_carga')
      .select('fecha_carga, nombre_archivo')
      .order('fecha_carga', { ascending: false })
      .limit(1)
      .then((r) => {
        if (r.error) throw r.error
        return r.data?.[0] || null
      }),
    numeros.length
      ? traerTodo(() =>
          supabase
            .from('comercial_cotizaciones')
            .select('id, nombre, cliente, ot, toneladas, monto_cotizado, monto_adjudicado, moneda, adjudicado')
            .in('ot', numeros)
            .order('id')
        )
      : [],
    // Cotizaciones enviadas que siguen abiertas (estado "Cotizado", sin
    // adjudicar) con fecha límite en los últimos 6 meses — carga potencial.
    traerTodo(() => {
      const desde = new Date()
      desde.setMonth(desde.getMonth() - 6)
      return supabase
        .from('comercial_cotizaciones')
        .select(
          'id, nombre, cliente, toneladas, monto_cotizado, moneda, fecha_limite, estado_id, adjudicado, revision, cotizacion_original_id'
        )
        .eq('adjudicado', 0)
        .gte('fecha_limite', desde.toISOString().slice(0, 10))
        .order('id')
    }),
    supabase
      .from('comercial_catalogo_estado')
      .select('id, codigo, nombre')
      .then((r) => {
        if (r.error) throw r.error
        return r.data
      }),
  ])

  return {
    presupuestadas,
    realizadas,
    ultimaCarga,
    cotizacionesOt,
    pipeline,
    estadosComerciales: new Map(estados.map((e) => [e.id, e])),
  }
}
