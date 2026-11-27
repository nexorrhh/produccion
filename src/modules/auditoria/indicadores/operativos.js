import { analizarOt, buscarPersonal, numeroDeOt, procesoDePuesto, ventanaDelOperativo } from '../../../app/lib/avanceOperativo'
import { claveEmpleado } from './confiabilidad'
import { hoyISO } from '../datos/paginado'

// Retorno de cada operativo: horas trabajadas ese día (Tango) contra el
// avance "de más" que tuvieron sus OT respecto del ritmo normal (mismo
// cálculo que Operativos > Avance de OT, ver src/app/lib/avanceOperativo.js).
// Es PRELIMINAR por las mismas razones: el avance no se carga en el día.

export function analizarOperativos({ prod, rrhh, rendimiento }) {
  const hoy = hoyISO()

  const personalPorLegajo = new Map()
  for (const p of prod.personal.values()) {
    const k = String(p.legajo)
    if (!personalPorLegajo.has(k)) personalPorLegajo.set(k, [])
    personalPorLegajo.get(k).push(p)
  }
  const unidadesPorOt = new Map()
  for (const [id, u] of prod.unidades) {
    if (!unidadesPorOt.has(u.otId)) unidadesPorOt.set(u.otId, new Map())
    unidadesPorOt.get(u.otId).set(id, u)
  }
  const avancesPorOt = new Map()
  for (const a of prod.avances) {
    const u = prod.unidades.get(a.subpiezaId)
    if (!u) continue
    if (!avancesPorOt.has(u.otId)) avancesPorOt.set(u.otId, [])
    avancesPorOt.get(u.otId).push(a)
  }
  const horasDelDia = new Map() // fecha -> Map(claveEmpleado -> hs)
  for (const d of rrhh.detalle) {
    if (!horasDelDia.has(d.fecha)) horasDelDia.set(d.fecha, new Map())
    const m = horasDelDia.get(d.fecha)
    const k = claveEmpleado(d.legajo, d.empresa)
    m.set(k, (m.get(k) || 0) + (Number(d.hs_trabajadas) || 0))
  }

  // kg por hora "normal" de planta, para comparar
  const kgHoraNormal = {}
  for (const p of ['armado', 'soldadura']) {
    const h = rendimiento?.[p]?.hsPorTonelada
    kgHoraNormal[p] = h ? 1000 / h : null
  }

  return rrhh.citaciones.map((c) => {
    const ventana = ventanaDelOperativo(c.fecha, hoy)
    const horas = horasDelDia.get(c.fecha) || new Map()
    const citados = (c.citacion_detalle || []).map((d) => {
      const proceso = procesoDePuesto(d.desc_puesto)
      return {
        nombre: d.apellido_y_nombre,
        puesto: d.desc_puesto,
        situacion: d.situacion,
        numeroOt: d.ot ? numeroDeOt(d.ot) : null,
        proceso,
        hs: horas.get(claveEmpleado(d.legajo, d.empresa)) || 0,
        personal: buscarPersonal(personalPorLegajo, d.legajo, d.apellido_y_nombre),
      }
    })

    const numeros = [...new Set(citados.map((x) => x.numeroOt).filter(Boolean))]
    const ots = []
    for (const n of numeros) {
      for (const ot of prod.ots.filter((o) => o.numero === n)) {
        const unidades = unidadesPorOt.get(ot.id)
        if (!unidades?.size) continue
        const r = analizarOt({
          unidades,
          avances: avancesPorOt.get(ot.id) || [],
          asignaciones: prod.asignaciones.filter((a) => a.ot_id === ot.id),
          citados: citados.filter((x) => x.numeroOt === n),
          ventana,
        })
        const kgDe = (pct) => (r.usarKg ? (pct / 100) * r.base : null)
        const exceso = { armado: r.comparativa.armado.exceso, soldadura: r.comparativa.soldadura.exceso }
        ots.push({
          ot,
          usarKg: r.usarKg,
          exceso,
          excesoKg: { armado: kgDe(exceso.armado), soldadura: kgDe(exceso.soldadura) },
        })
      }
    }

    const hsProd = { armado: 0, soldadura: 0 }
    citados.forEach((x) => {
      if (x.numeroOt && (x.proceso === 'armado' || x.proceso === 'soldadura')) hsProd[x.proceso] += x.hs
    })
    const excesoKg = { armado: 0, soldadura: 0 }
    ots.forEach((o) => {
      if (!o.usarKg) return
      excesoKg.armado += Math.max(0, o.excesoKg.armado || 0)
      excesoKg.soldadura += Math.max(0, o.excesoKg.soldadura || 0)
    })
    const kgHoraOperativo = {}
    for (const p of ['armado', 'soldadura']) kgHoraOperativo[p] = hsProd[p] > 0 ? excesoKg[p] / hsProd[p] : null

    return {
      id: c.id,
      fecha: c.fecha,
      tipo: c.tipo,
      citados: citados.length,
      presentes: citados.filter((x) => x.situacion === 'Presente').length,
      sinOt: citados.filter((x) => !x.numeroOt).length,
      hsTotal: citados.reduce((s, x) => s + x.hs, 0),
      hsProd,
      ots,
      excesoKg,
      kgHoraOperativo,
      kgHoraNormal,
      // ventana todavía abierta: puede seguir entrando avance del operativo
      abierto: ventana.despues.length < 8,
      // Pasadas ~3 semanas, las unidades de esa ventana ya se volvieron a
      // tocar y su avance "se mudó" a otra fecha: el exceso tiende a 0.
      confiable: (new Date(hoy + 'T00:00:00') - new Date(c.fecha + 'T00:00:00')) / 864e5 <= 21,
      sinOtCargada: numeros.length === 0,
    }
  })
}
