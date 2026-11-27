import { cimometV2 } from '../../../app/cimometV2Client'
import { traerPorIds, traerTodo } from './paginado'

// Foto del estado de producción de las OT activas (no archivadas) de
// cimomet-v2. SOLO LECTURA. Columnas verificadas contra la base real el
// 25/11/2026.
//
// Fecha comprometida: se usa ots.fecha_entrega_global y, si está vacía,
// ots.fecha_potencial (hoy es la única cargada en las OT activas).
export async function cargarFotoProduccion() {
  if (!cimometV2) throw new Error('Falta configurar la conexión a cimomet-v2.')

  const [{ data: otsRaw, error: eOts }, { data: procesos, error: eProc }, { data: fabricantes, error: eFab }] =
    await Promise.all([
      cimometV2
        .from('ots')
        .select(
          'id, numero, tipo, kg_neto, fecha_entrega_global, fecha_potencial, horas_archivada, proyecto:proyectos(nombre, cliente:clientes(nombre))'
        )
        .eq('archivada', false),
      cimometV2.from('procesos').select('id, codigo, nombre, area, orden_sugerido'),
      cimometV2.from('fabricantes').select('id, nombre, es_externo'),
    ])
  if (eOts) throw eOts
  if (eProc) throw eProc
  if (eFab) throw eFab

  const ots = otsRaw
    .map((o) => ({
      id: o.id,
      numero: o.numero,
      tipo: o.tipo,
      etiqueta: `OT ${o.numero}${o.tipo ? ' ' + o.tipo : ''}`,
      cliente: o.proyecto?.cliente?.nombre || null,
      kgNeto: Number(o.kg_neto) || null,
      fechaComprometida: o.fecha_entrega_global || o.fecha_potencial || null,
    }))
    .sort((a, b) => a.numero.localeCompare(b.numero, 'es', { numeric: true }))
  const otIds = ots.map((o) => o.id)
  const procesoPorId = new Map(procesos.map((p) => [p.id, p.codigo]))

  const piezasRaw = otIds.length
    ? await traerTodo(() =>
        cimometV2
          .from('piezas')
          .select('id, ot_id, pos, denom, qty, peso_unit, fabricante_id, subpiezas(id)')
          .in('ot_id', otIds)
          .eq('es_borrador', false)
          .order('id')
      )
    : []

  const piezas = new Map()
  const unidades = new Map() // subpiezaId -> { piezaId, otId, peso, fabricanteId }
  for (const p of piezasRaw) {
    const peso = Number(p.peso_unit) || 0
    piezas.set(p.id, { id: p.id, otId: p.ot_id, pos: p.pos, denom: p.denom, qty: p.qty, peso, fabricanteId: p.fabricante_id })
    for (const s of p.subpiezas || []) unidades.set(s.id, { piezaId: p.id, otId: p.ot_id, peso, fabricanteId: p.fabricante_id })
  }

  const subIds = [...unidades.keys()]
  const [avancesRaw, asignaciones, personal, despachados] = await Promise.all([
    traerPorIds(subIds, (lote) =>
      cimometV2
        .from('avances_produccion')
        .select('id, subpieza_id, proceso_id, porcentaje, actualizado_en')
        .in('subpieza_id', lote)
        .order('id')
    ),
    otIds.length
      ? traerTodo(() =>
          cimometV2
            .from('asignaciones')
            .select('id, ot_id, pieza_id, pos, proceso, personal_id, asignado_en, quitado_en')
            .in('ot_id', otIds)
            .order('id')
        )
      : [],
    traerTodo(() => cimometV2.from('personal').select('id, legajo, nombre, puesto, estampa, activo').order('id')),
    traerPorIds(subIds, (lote) =>
      cimometV2
        .from('despacho_items')
        .select('id, subpieza_id, activo, despacho:despachos(fecha, activo)')
        .in('subpieza_id', lote)
        .eq('activo', true)
        .order('id')
    ),
  ])

  const avances = avancesRaw.map((a) => ({
    subpiezaId: a.subpieza_id,
    proceso: procesoPorId.get(a.proceso_id),
    porcentaje: a.porcentaje || 0,
    fecha: a.actualizado_en,
  }))

  const despachadas = new Map() // subpiezaId -> fecha
  despachados.forEach((d) => {
    if (d.despacho?.activo !== false) despachadas.set(d.subpieza_id, d.despacho?.fecha || null)
  })

  return {
    cargadoEn: new Date().toISOString(),
    ots,
    procesos,
    fabricantes: new Map(fabricantes.map((f) => [f.id, f])),
    piezas,
    unidades,
    avances,
    asignaciones,
    personal: new Map(personal.map((p) => [p.id, p])),
    despachadas,
  }
}
