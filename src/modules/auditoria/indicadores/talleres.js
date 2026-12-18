// Planta propia vs talleres externos, sobre las OT activas.
// piezas.fabricante_id dice quién fabrica cada pieza (fabricantes.es_externo).
// Avance medido igual que en el resto (kg × % de avances_produccion).

const ETAPAS_TALLER = ['armado', 'soldadura', 'pintura']

export function analizarTalleres({ prod, calidad }) {
  const porFab = new Map()
  const fila = (fabId) => {
    if (!porFab.has(fabId)) {
      const f = prod.fabricantes.get(fabId)
      porFab.set(fabId, {
        fabricante: f || { id: fabId, nombre: `Fabricante #${fabId}`, es_externo: true },
        kg: 0,
        unidades: 0,
        ots: new Set(),
        hecho: Object.fromEntries(ETAPAS_TALLER.map((e) => [e, 0])),
        despachadoKg: 0,
        inspecciones: 0,
        rechazos: 0,
        ultimaCarga: null,
      })
    }
    return porFab.get(fabId)
  }

  for (const [subId, u] of prod.unidades) {
    const f = fila(u.fabricanteId)
    f.kg += u.peso
    f.unidades++
    f.ots.add(u.otId)
    if (prod.despachadas.has(subId)) f.despachadoKg += u.peso
  }
  for (const a of prod.avances) {
    if (!ETAPAS_TALLER.includes(a.proceso) || !a.porcentaje) continue
    const u = prod.unidades.get(a.subpiezaId)
    if (!u) continue
    const f = fila(u.fabricanteId)
    f.hecho[a.proceso] += (u.peso * a.porcentaje) / 100
    if (!f.ultimaCarga || a.fecha > f.ultimaCarga) f.ultimaCarga = a.fecha
  }
  if (calidad) {
    for (const h of [...calidad.historial, ...calidad.endHistorial]) {
      if (!['approved', 'rejected', 'partial'].includes(h.nuevo)) continue
      const u = prod.unidades.get(h.subpiezaId)
      if (!u) continue
      const f = fila(u.fabricanteId)
      f.inspecciones++
      if (h.nuevo === 'rejected') f.rechazos++
    }
  }

  return [...porFab.values()]
    .filter((f) => f.unidades > 0)
    .map((f) => ({
      ...f,
      ots: [...f.ots].map((id) => prod.ots.find((o) => o.id === id)).filter(Boolean),
      pct: Object.fromEntries(ETAPAS_TALLER.map((e) => [e, f.kg ? f.hecho[e] / f.kg : null])),
      pctDespachado: f.kg ? f.despachadoKg / f.kg : null,
      tasaRechazo: f.inspecciones ? f.rechazos / f.inspecciones : null,
    }))
    .sort((a, b) => (a.fabricante.es_externo === b.fabricante.es_externo ? b.kg - a.kg : a.fabricante.es_externo ? 1 : -1))
}
