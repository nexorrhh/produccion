import { tipoPuesto } from './puestos'
import { capacidadPorPuesto, horasEnDias } from './capacidad'
import { diasHabilesDelMes } from './calendario'

// Horas sin OT de los quincenales (Capataz), separadas en "esperadas" (puestos que por su
// tarea no cargan OT, tabla produccion_puestos_sin_ot) y "a revisar" (el resto). Mismo
// criterio que Tablero_RRHH → Horas por OT → Horas sin OT.

export const SIN_PUESTO = 'Sin puesto en legajos'

// Los puestos se comparan sin importar mayúsculas ni tildes ("Camion" = "Camión").
export function normSinTildes(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase()
}

// El legajo viene como número en unas tablas y como texto en otras.
const clave = (empresa, legajo) => empresa + '|' + Number(legajo)

function sumar(mapa, k, v) {
  mapa.set(k, (mapa.get(k) || 0) + v)
}

// Por mes ('YYYY-MM'): cargadas, con OT, sin OT, esperadas y a revisar, con el detalle por
// puesto. Se excluyen las filas anómalas (+16 h en un día) y las del personal mensual, que no
// usa Capataz de forma habitual (mismo criterio que Horas por OT).
export function agruparHorasSinOt({ filas, todosEmpleados, mapaClasif, esPuestoSinOt }) {
  const puestoDe = new Map(todosEmpleados.map((e) => [clave(e.empresa, e.legajo), (e.desc_puesto || '').trim()]))
  const meses = new Map()
  filas.forEach((f) => {
    if (f.anomalo) return
    const puesto = puestoDe.get(clave(f.empresa, f.legajo)) || SIN_PUESTO
    if (tipoPuesto(puesto, mapaClasif) === 'mensual') return
    const mes = String(f.periodo).slice(0, 7)
    if (!meses.has(mes)) {
      meses.set(mes, { total: 0, conOT: 0, sinOT: 0, esperadas: 0, revisar: 0, esperadasPorPuesto: new Map(), revisarPorPuesto: new Map() })
    }
    const m = meses.get(mes)
    const horas = Number(f.horas) || 0
    m.total += horas
    if (f.ot) {
      m.conOT += horas
      return
    }
    m.sinOT += horas
    if (esPuestoSinOt(puesto)) {
      m.esperadas += horas
      sumar(m.esperadasPorPuesto, normSinTildes(puesto), horas)
      return
    }
    m.revisar += horas
    if (!m.revisarPorPuesto.has(puesto)) m.revisarPorPuesto.set(puesto, { horas: 0, tareas: new Map(), personas: new Map() })
    const p = m.revisarPorPuesto.get(puesto)
    p.horas += horas
    sumar(p.tareas, f.operacion || 'Sin operación', horas)
    sumar(p.personas, f.nombre || `Legajo ${f.legajo}`, horas)
  })
  return meses
}

// Mínimo proyectado de horas sin OT por puesto (clave normalizada) y mes: la capacidad del
// puesto (jornada de cada persona según Tango, menos el ausentismo histórico) en los días
// hábiles del mes — la misma cuenta que la pestaña Capacidad.
export function proyectarSinOt({ empleados, resolverJornada, ausentismo, feriadosSet, esPuestoSinOt, meses }) {
  const cap = capacidadPorPuesto({
    empleados: empleados.filter((e) => esPuestoSinOt(e.desc_puesto)),
    resolverJornada,
    ausentismo,
    aplicarAusentismo: true,
  })
  const porPuesto = new Map()
  cap.forEach((g) => {
    const k = normSinTildes(g.puesto)
    if (!porPuesto.has(k)) porPuesto.set(k, { personas: 0, porMes: new Map() })
    const x = porPuesto.get(k)
    x.personas += g.personas.length
    meses.forEach((mes) => sumar(x.porMes, mes, horasEnDias(g.porDiaDisponible, diasHabilesDelMes(mes, feriadosSet))))
  })
  return porPuesto
}
