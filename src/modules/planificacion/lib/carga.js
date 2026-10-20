import { diaSemana } from './calendario'

export function normOperacion(s) {
  return (s || '').trim().toUpperCase()
}

// Mismo cálculo que el Cuadro de Horas de cimomet-v2 (CuadroHoras.js):
// realizado = horas acumuladas del Excel de Capataz + ajuste manual, y
// pendiente = cotizado − realizado. Así lo que se ve acá coincide con lo
// que producción ve en cimomet-v2. Una operación excedida no resta carga
// (pendiente 0), pero se marca.
export function pendientesPorOperacion({ ots, presupuestadas, realizadas }) {
  const otPorId = new Map(ots.map((o) => [o.id, o]))
  const realPorOtOp = new Map()
  realizadas.forEach((r) => {
    realPorOtOp.set(r.ot_id + '|' + normOperacion(r.nombre_operacion), Number(r.hs_acumuladas) || 0)
  })

  const filas = []
  presupuestadas.forEach((p) => {
    const ot = otPorId.get(p.ot_id)
    if (!ot) return
    const operacion = normOperacion(p.nombre)
    const cot = Number(p.hs_cot) || 0
    const realiz = (realPorOtOp.get(p.ot_id + '|' + operacion) || 0) + (Number(p.hs_manual) || 0)
    filas.push({
      otId: ot.id,
      numero: ot.numero,
      cliente: ot.cliente,
      proyecto: ot.proyecto,
      operacion,
      cot,
      realiz,
      pendiente: Math.max(0, cot - realiz),
      excedido: realiz > cot,
    })
  })
  return filas
}

export function agruparPorPuesto(filas, equivalencias) {
  const eqPorOp = new Map(equivalencias.map((e) => [e.operacion, e]))
  const porPuesto = new Map()
  const externas = []
  const sinAsignar = []

  filas.forEach((f) => {
    const eq = eqPorOp.get(f.operacion)
    if (eq?.externo) externas.push(f)
    else if (eq?.puesto) {
      if (!porPuesto.has(eq.puesto)) porPuesto.set(eq.puesto, [])
      porPuesto.get(eq.puesto).push(f)
    } else sinAsignar.push(f)
  })
  return { porPuesto, externas, sinAsignar }
}

export function sumarPendiente(filas) {
  return filas.reduce((s, f) => s + f.pendiente, 0)
}

// Primer día hábil (desde mañana, saltando feriados) en que la capacidad
// acumulada del puesto cubre su pendiente. null si no alcanza dentro del
// horizonte de días recibido.
export function fechaFinEstimada(pendiente, porDiaDisponible, diasHabiles) {
  if (pendiente <= 0) return null
  let acum = 0
  for (const f of diasHabiles) {
    acum += porDiaDisponible[diaSemana(f)]
    if (acum >= pendiente) return f
  }
  return null
}
