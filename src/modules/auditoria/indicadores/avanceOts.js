// Núcleo compartido por casi todos los submódulos: cuánto de cada OT está
// hecho en cada etapa de la cadena productiva.
//
// Cadena (procesos.orden_sugerido, verificado): Armado → CD → Soldadura → AP
// → Pintura → PINT → Despacho. Armado/Soldadura/Pintura se miden por el %
// cargado en avances_produccion; CD/AP/PINT por inspección aprobada; Despacho
// por despacho_items activos.
//
// Medida: kg (peso_unit de cada unidad). Si la OT no tiene pesos cargados
// (pasa con las de tanques) se mide en unidades.

import { UMBRALES } from './umbrales'

export const ETAPAS = [
  { codigo: 'armado', label: 'Armado', tipo: 'avance' },
  { codigo: 'cd', label: 'Calidad CD', tipo: 'inspeccion' },
  { codigo: 'soldadura', label: 'Soldadura', tipo: 'avance' },
  { codigo: 'ap', label: 'Calidad AP', tipo: 'inspeccion' },
  { codigo: 'pintura', label: 'Pintura', tipo: 'avance' },
  { codigo: 'pint', label: 'Calidad PINT', tipo: 'inspeccion' },
  { codigo: 'despacho', label: 'Despachado', tipo: 'despacho' },
]

export const PROCESOS_FABRICACION = ['armado', 'soldadura']

const AVANCE_DUDOSO = UMBRALES.avanceDudoso

export function medirOts(prod, calidad = null) {
  const porOt = new Map()
  for (const ot of prod.ots) {
    porOt.set(ot.id, { ot, totalKg: 0, unidades: 0, hecho: {}, medida: 'kg', total: 0 })
  }
  for (const u of prod.unidades.values()) {
    const m = porOt.get(u.otId)
    if (!m) continue
    m.totalKg += u.peso
    m.unidades += 1
  }
  for (const m of porOt.values()) {
    m.medida = m.totalKg > 0 ? 'kg' : 'u'
    m.total = m.medida === 'kg' ? m.totalKg : m.unidades
    ETAPAS.forEach((e) => (m.hecho[e.codigo] = 0))
  }
  const peso = (u, m) => (m.medida === 'kg' ? u.peso : 1)

  for (const a of prod.avances) {
    const u = prod.unidades.get(a.subpiezaId)
    const m = u && porOt.get(u.otId)
    if (!m || !(a.proceso in m.hecho) || !a.porcentaje) continue
    m.hecho[a.proceso] += (peso(u, m) * a.porcentaje) / 100
  }
  if (calidad) {
    for (const i of calidad.actuales) {
      if (i.estado !== 'approved') continue
      const u = prod.unidades.get(i.subpiezaId)
      const m = u && porOt.get(u.otId)
      if (m && i.proceso in m.hecho) m.hecho[i.proceso] += peso(u, m)
    }
  }
  for (const subId of prod.despachadas.keys()) {
    const u = prod.unidades.get(subId)
    const m = u && porOt.get(u.otId)
    if (m) m.hecho.despacho += peso(u, m)
  }
  for (const m of porOt.values()) {
    m.pct = {}
    ETAPAS.forEach((e) => (m.pct[e.codigo] = m.total ? m.hecho[e.codigo] / m.total : 0))
    // Calidad no puede inspeccionar lo que no se fabricó: si la inspección
    // va muy por delante del avance cargado, el avance de esa OT no se está
    // cargando (pasa hoy en las OT de tanques) y sus indicadores no sirven.
    m.avanceDudoso = m.pct.cd - m.pct.armado > AVANCE_DUDOSO || m.pct.ap - m.pct.soldadura > AVANCE_DUDOSO
  }
  return porOt
}

// Cuánto se cargó en los últimos `dias` días por OT y proceso (misma
// medida). Limitación: es el estado actual de las unidades tocadas en la
// ventana, no la diferencia exacta (no hay historial de avances todavía).
export function cargadoEnVentana(prod, medicion, dias, procesos = PROCESOS_FABRICACION) {
  const desde = Date.now() - dias * 864e5
  const out = new Map()
  for (const a of prod.avances) {
    if (!procesos.includes(a.proceso) || !a.porcentaje) continue
    if (new Date(a.fecha).getTime() < desde) continue
    const u = prod.unidades.get(a.subpiezaId)
    const m = u && medicion.get(u.otId)
    if (!m) continue
    const k = u.otId
    if (!out.has(k)) out.set(k, Object.fromEntries(procesos.map((p) => [p, 0])))
    out.get(k)[a.proceso] += ((m.medida === 'kg' ? u.peso : 1) * a.porcentaje) / 100
  }
  return out
}
