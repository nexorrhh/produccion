import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useConsulta } from '../hooks/useConsulta'
import { cargarHorasSinOt } from '../hooks/datos'
import { fmtMes } from '../lib/fechas'

const VACIO = { filas: [], empleados: [], clasif: [], puestosSinOt: [] }
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase()
const fmtHs = (v) => Math.round(Number(v) || 0).toLocaleString('es-AR') + ' h'
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0)

// Resumen del último mes con horas de Capataz: cuántas horas sin OT "a revisar" hay (las que no
// son de puestos que no cargan OT) y qué puestos concentran más. El detalle completo está en
// Planificación → Horas sin OT; mismo criterio (quincenales, sin filas anómalas).
function resumir({ filas, empleados, clasif, puestosSinOt }) {
  const puestoDe = new Map(empleados.map((e) => [e.empresa + '|' + Number(e.legajo), (e.desc_puesto || '').trim()]))
  const tipo = new Map(clasif.map((c) => [norm(c.desc_puesto), c.tipo]))
  const sinOt = new Set(puestosSinOt.map(norm))
  const mes = filas.reduce((m, f) => (String(f.periodo).slice(0, 7) > m ? String(f.periodo).slice(0, 7) : m), '')
  const r = { mes, total: 0, sinOT: 0, esperadas: 0, revisar: 0, porPuesto: new Map() }
  filas.forEach((f) => {
    if (f.anomalo || String(f.periodo).slice(0, 7) !== mes) return
    const puesto = puestoDe.get(f.empresa + '|' + Number(f.legajo)) || 'Sin puesto en legajos'
    if (tipo.get(norm(puesto)) === 'mensual') return
    const h = Number(f.horas) || 0
    r.total += h
    if (f.ot) return
    r.sinOT += h
    if (sinOt.has(norm(puesto))) r.esperadas += h
    else {
      r.revisar += h
      r.porPuesto.set(puesto, (r.porPuesto.get(puesto) || 0) + h)
    }
  })
  return r
}

export function BloqueHorasSinOt() {
  const datos = useConsulta(cargarHorasSinOt, VACIO)
  const r = useMemo(() => resumir(datos.data), [datos.data])
  const top = [...r.porPuesto.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)

  return (
    <section className="ini-bloque">
      <h2 className="ini-bloque-titulo">
        Horas sin OT{r.mes ? ` · ${fmtMes(r.mes)}` : ''}{' '}
        <Link className="ini-link" to="/planificacion">Ver detalle en Planificación →</Link>
      </h2>
      {!datos.listo ? (
        <p className="ini-gris">Cargando horas de Capataz…</p>
      ) : datos.error ? (
        <p className="ini-error">No se pudieron leer las horas sin OT: {datos.error}</p>
      ) : !r.mes ? (
        <p className="ini-gris">Todavía no hay horas de Capataz cargadas este mes ni el anterior.</p>
      ) : (
        <>
          <div className="ini-kpis">
            <div className="ini-kpi">
              <span>Sin OT</span>
              <b>{fmtHs(r.sinOT)}</b>
              <small>{pct(r.sinOT, r.total)}% de {fmtHs(r.total)} cargadas</small>
            </div>
            <div className="ini-kpi">
              <span>Esperadas</span>
              <b>{fmtHs(r.esperadas)}</b>
              <small>puestos que no cargan OT</small>
            </div>
            <div className="ini-kpi ini-kpi-alerta">
              <span>A revisar</span>
              <b>{fmtHs(r.revisar)}</b>
              <small>{pct(r.revisar, r.total)}% de las horas cargadas</small>
            </div>
          </div>
          {top.length > 0 && (
            <p className="ini-gris ini-top">
              Concentran más: {top.map(([p, h]) => `${p} ${fmtHs(h)}`).join(' · ')}
            </p>
          )}
        </>
      )}
    </section>
  )
}
