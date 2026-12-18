import { cimometV2 } from '../../../app/cimometV2Client'
import { traerPorIds, traerTodo } from './paginado'
import { cargarFoto } from './useFoto'
import { cargarFotoProduccion } from './fotoProduccion'

// Inspecciones de Calidad de las OT activas. SOLO LECTURA.
//   inspecciones            -> estado ACTUAL por (subpieza, proceso de calidad)
//   historial_inspecciones  -> cada cambio de estado (para contar rechazos)
//   inspecciones_end + historial_inspecciones_end -> END (LP / UT / RX)
// procesos de calidad (verificado): cd (después de armado), ap (después de
// soldadura), pint (después de pintura).
export async function cargarFotoCalidad() {
  const prod = await cargarFoto('produccion', cargarFotoProduccion)
  const subIds = [...prod.unidades.keys()]
  const otIds = prod.ots.map((o) => o.id)
  const procesoPorId = new Map(prod.procesos.map((p) => [p.id, p.codigo]))

  const [actuales, historial, endActuales, endHistorial, tiposEnd] = await Promise.all([
    traerPorIds(subIds, (lote) =>
      cimometV2
        .from('inspecciones')
        .select('id, subpieza_id, proceso_id, estado, actualizado_en')
        .in('subpieza_id', lote)
        .order('id')
    ),
    otIds.length
      ? traerTodo(() =>
          cimometV2
            .from('historial_inspecciones')
            .select('id, subpieza_id, proceso_id, ot_id, estado_anterior, estado_nuevo, fecha_cambio')
            .in('ot_id', otIds)
            .order('id')
        )
      : [],
    traerPorIds(subIds, (lote) =>
      cimometV2
        .from('inspecciones_end')
        .select('id, subpieza_id, tipo_end_id, estado, updated_at')
        .in('subpieza_id', lote)
        .order('id')
    ),
    traerTodo(() =>
      cimometV2
        .from('historial_inspecciones_end')
        .select('id, fecha, estado_anterior, estado_nuevo, inspeccion:inspecciones_end(subpieza_id, tipo_end_id)')
        .order('id')
    ),
    cimometV2.from('tipos_end').select('id, codigo, nombre').then((r) => {
      if (r.error) throw r.error
      return r.data
    }),
  ])

  return {
    actuales: actuales.map((i) => ({
      subpiezaId: i.subpieza_id,
      proceso: procesoPorId.get(i.proceso_id),
      estado: i.estado,
      fecha: i.actualizado_en,
    })),
    historial: historial.map((h) => ({
      subpiezaId: h.subpieza_id,
      proceso: procesoPorId.get(h.proceso_id),
      anterior: h.estado_anterior,
      nuevo: h.estado_nuevo,
      fecha: h.fecha_cambio,
    })),
    endActuales: endActuales.map((e) => ({
      subpiezaId: e.subpieza_id,
      tipo: e.tipo_end_id,
      estado: e.estado,
      fecha: e.updated_at,
    })),
    endHistorial: endHistorial
      .filter((h) => h.inspeccion && prod.unidades.has(h.inspeccion.subpieza_id))
      .map((h) => ({
        subpiezaId: h.inspeccion.subpieza_id,
        tipo: h.inspeccion.tipo_end_id,
        anterior: h.estado_anterior,
        nuevo: h.estado_nuevo,
        fecha: h.fecha,
      })),
    tiposEnd: new Map(tiposEnd.map((t) => [t.id, t])),
  }
}
