import { PROCESOS, procesoDePuesto } from '../lib/calculoAvance'

function pct(n, { signo = false } = {}) {
  if (!n || Math.abs(n) < 0.05) return '—'
  const txt = n.toLocaleString('es-AR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + '%'
  return signo && n > 0 ? '+' + txt : txt
}

function diaCorto(fechaISO) {
  const d = new Date(fechaISO + 'T00:00:00')
  return {
    dow: d.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', ''),
    dm: d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }),
  }
}

function resumenCitados(citados) {
  const presentes = citados.filter((c) => c.situacion === 'Presente').length
  const porProceso = {}
  citados.forEach((c) => {
    const p = procesoDePuesto(c.puesto) || 'otros'
    porProceso[p] = (porProceso[p] || 0) + 1
  })
  const partes = [
    porProceso.armado && `${porProceso.armado} armado`,
    porProceso.soldadura && `${porProceso.soldadura} soldadura`,
    porProceso.pintura && `${porProceso.pintura} pintura`,
    porProceso.otros && `${porProceso.otros} otros`,
  ].filter(Boolean)
  return `${citados.length} citados (${presentes} presentes) · ${partes.join(' · ')}`
}

export function TarjetaOt({ datos }) {
  const { ot, citados, estadoActual, dias, comparativa, diasHabilesDespues, personas, usarKg } = datos

  return (
    <section className="av-ot">
      <header className="av-ot-header">
        <div>
          <h3 className="av-ot-titulo">
            OT {ot.numero}
            {ot.cliente ? ` — ${ot.cliente}` : ''}
          </h3>
          <div className="av-ot-sub">{resumenCitados(citados)}</div>
        </div>
        <div className="av-estado">
          {PROCESOS.map((p) => (
            <span key={p.codigo} className="av-chip" title="Avance total actual de la OT en este proceso">
              {p.label} <b>{Math.round(estadoActual[p.codigo] || 0)}%</b>
            </span>
          ))}
        </div>
      </header>

      <h4 className="av-subtitulo">¿Se movió más de lo normal?</h4>
      <div className="av-tabla-wrap">
        <table className="av-tabla">
          <thead>
            <tr>
              <th>Proceso</th>
              <th className="num" title="Promedio por día hábil de los 5 días hábiles previos">
                Ritmo normal / día hábil
              </th>
              <th className="num" title="Todo lo cargado desde el día del operativo hasta hoy (o 7 días)">
                Cargado desde el operativo
              </th>
              <th className="num" title={`Ritmo normal × ${diasHabilesDespues} días hábiles posteriores`}>
                Esperado sin operativo
              </th>
              <th className="num">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {PROCESOS.map((p) => {
              const c = comparativa[p.codigo]
              return (
                <tr key={p.codigo}>
                  <td>{p.label}</td>
                  <td className="num">{pct(c.antesProm)}</td>
                  <td className="num">{pct(c.despuesTotal)}</td>
                  <td className="num">{pct(c.esperado)}</td>
                  <td className={'num ' + (c.exceso > 0.05 ? 'pos' : c.exceso < -0.05 ? 'neg' : '')}>
                    {pct(c.exceso, { signo: true })}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h4 className="av-subtitulo">Avance cargado por día (% de la OT{usarKg ? ', ponderado por peso' : ''})</h4>
      <div className="av-tabla-wrap">
        <table className="av-tabla av-dias">
          <thead>
            <tr>
              <th>Proceso</th>
              {dias.map((d) => {
                const { dow, dm } = diaCorto(d.fecha)
                return (
                  <th key={d.fecha} className={'num' + (d.esOperativo ? ' op' : '') + (d.habil ? '' : ' finde')}>
                    <div>{dow}</div>
                    <div>{dm}</div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {PROCESOS.map((p) => (
              <tr key={p.codigo}>
                <td>{p.label}</td>
                {dias.map((d) => {
                  const v = d.porProceso?.[p.codigo]
                  return (
                    <td
                      key={d.fecha}
                      className={'num' + (d.esOperativo ? ' op' : '') + (d.habil ? '' : ' finde')}
                      title={v ? `${v.unidades} unidades cargadas` : ''}
                    >
                      {v ? pct(v.pct) : '—'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="av-subtitulo">Citados a esta OT</h4>
      <div className="av-tabla-wrap">
        <table className="av-tabla">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Puesto</th>
              <th>Asistencia</th>
              <th className="num" title="Posiciones de esta OT que tuvo asignadas desde el operativo">
                Posiciones asignadas
              </th>
              <th className="num" title="Unidades con avance cargado desde el operativo en piezas que tenía asignadas">
                Unidades con avance
              </th>
              <th className="num">% de la OT</th>
            </tr>
          </thead>
          <tbody>
            {[...personas]
              .sort((a, b) => b.pct - a.pct || a.nombre.localeCompare(b.nombre))
              .map((p) => (
                <tr key={p.nombre} className={p.situacion === 'Ausente' ? 'ausente' : ''}>
                  <td>
                    {p.nombre}
                    {!p.encontrado && <span className="av-tag">no está en cimomet-v2</span>}
                  </td>
                  <td>{p.puesto}</td>
                  <td>{p.situacion || '—'}</td>
                  <td className="num">{p.posiciones || '—'}</td>
                  <td className="num">{p.unidades || '—'}</td>
                  <td className="num">{pct(p.pct)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
