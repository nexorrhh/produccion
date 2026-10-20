import { Fragment, useMemo, useState } from 'react'
import { periodoActual, sumarMeses, diasHabilesDesdeManana, fmtFecha } from '../lib/calendario'
import { capacidadPorPuesto, horasPorSemana } from '../lib/capacidad'
import { pendientesPorOperacion, agruparPorPuesto, sumarPendiente, fechaFinEstimada } from '../lib/carga'
import { fmtHs, fmtPct, fmtSemanas } from '../lib/formato'

// Horizonte máximo para buscar la fecha estimada de fin: si con la
// capacidad actual el pendiente no se termina en 3 años, se informa así.
const HORIZONTE_MESES = 36

export function CargaCapacidad({
  empleados,
  resolverJornada,
  ausentismo,
  feriadosSet,
  equivalencias,
  cargaOts,
  errorCargaOts,
  onIrAEquivalencias,
}) {
  const [aplicarAusentismo, setAplicarAusentismo] = useState(true)
  const [abierto, setAbierto] = useState(null)

  const filasOps = useMemo(() => pendientesPorOperacion(cargaOts), [cargaOts])
  const grupos = useMemo(() => agruparPorPuesto(filasOps, equivalencias), [filasOps, equivalencias])
  const capacidad = useMemo(
    () => capacidadPorPuesto({ empleados, resolverJornada, ausentismo, aplicarAusentismo }),
    [empleados, resolverJornada, ausentismo, aplicarAusentismo]
  )
  const dias = useMemo(
    () => diasHabilesDesdeManana(sumarMeses(periodoActual(), HORIZONTE_MESES), feriadosSet),
    [feriadosSet]
  )

  const filas = useMemo(() => {
    const lista = [...grupos.porPuesto.entries()].map(([puesto, ops]) => {
      const pendiente = sumarPendiente(ops)
      const cap = capacidad.get(puesto)
      const capSemanal = cap ? horasPorSemana(cap.porDiaDisponible) : 0
      return {
        puesto,
        ops: [...ops].sort((a, b) => b.pendiente - a.pendiente),
        pendiente,
        personas: cap?.personas.length || 0,
        capSemanal,
        semanas: capSemanal > 0 ? pendiente / capSemanal : Infinity,
        fin: cap && pendiente > 0 ? fechaFinEstimada(pendiente, cap.porDiaDisponible, dias) : null,
      }
    })
    return lista.filter((f) => f.pendiente > 0).sort((a, b) => b.semanas - a.semanas)
  }, [grupos, capacidad, dias])

  const porOt = useMemo(() => {
    const mapa = new Map()
    filasOps.forEach((f) => {
      if (!mapa.has(f.otId)) mapa.set(f.otId, { numero: f.numero, cliente: f.cliente, proyecto: f.proyecto, cot: 0, realiz: 0, pendiente: 0 })
      const o = mapa.get(f.otId)
      o.cot += f.cot
      o.realiz += Math.min(f.realiz, f.cot)
      o.pendiente += f.pendiente
    })
    return [...mapa.values()].sort((a, b) => b.pendiente - a.pendiente)
  }, [filasOps])

  if (errorCargaOts) {
    return <div className="pf-error">No se pudo leer el presupuesto de horas de cimomet-v2: {errorCargaOts}</div>
  }
  if (!filasOps.length) {
    return <div className="pf-vacio">No hay OTs vigentes con presupuesto de horas cargado en cimomet-v2.</div>
  }

  const maxSemanas = Math.max(1, ...filas.filter((f) => isFinite(f.semanas)).map((f) => f.semanas))
  const totalPropio = filas.reduce((s, f) => s + f.pendiente, 0)
  const pendienteExterno = sumarPendiente(grupos.externas)
  const pendienteSinAsignar = sumarPendiente(grupos.sinAsignar)
  const opsSinAsignar = [...new Set(grupos.sinAsignar.map((f) => f.operacion))]

  return (
    <div className="pf-carga">
      <div className="pf-filtros">
        <label className="pf-toggle">
          <input type="checkbox" checked={aplicarAusentismo} onChange={(e) => setAplicarAusentismo(e.target.checked)} />
          Descontar ausentismo histórico
        </label>
      </div>

      <div className="pf-kpis">
        <div className="pf-kpi">
          <span className="pf-kpi-label">OTs vigentes con presupuesto</span>
          <b>{porOt.length}</b>
          <span className="pf-kpi-sub">no archivadas en cimomet-v2</span>
        </div>
        <div className="pf-kpi pf-kpi-destacado">
          <span className="pf-kpi-label">Horas pendientes (propias)</span>
          <b>{fmtHs(totalPropio)}</b>
          <span className="pf-kpi-sub">cotizado − realizado</span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Talleres externos</span>
          <b>{fmtHs(pendienteExterno)}</b>
          <span className="pf-kpi-sub">no consume capacidad propia</span>
        </div>
        {pendienteSinAsignar > 0 && (
          <button className="pf-kpi pf-kpi-alerta" onClick={onIrAEquivalencias}>
            <span className="pf-kpi-label">Sin puesto asignado</span>
            <b>{fmtHs(pendienteSinAsignar)}</b>
            <span className="pf-kpi-sub">{opsSinAsignar.join(', ')} — definir equivalencia →</span>
          </button>
        )}
      </div>

      <div className="pf-seccion">
        <h3 className="pf-seccion-titulo">Carga vs capacidad por puesto</h3>
        <p className="pf-seccion-sub">
          Cuánto tiempo le lleva a cada puesto terminar lo pendiente de las OTs vigentes, con la gente que tiene hoy y
          saltando feriados. Arriba de todo, el cuello de botella.
        </p>
        <table className="pf-tabla">
          <thead>
            <tr>
              <th>Puesto</th>
              <th>Personas</th>
              <th>Pendiente</th>
              <th>Capacidad semanal</th>
              <th>Semanas de trabajo</th>
              <th>Terminaría</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <Fragment key={f.puesto}>
                <tr className="pf-fila-clic" onClick={() => setAbierto(abierto === f.puesto ? null : f.puesto)}>
                  <td>
                    <span className={'pf-chevron' + (abierto === f.puesto ? ' abierto' : '')}>▸</span>
                    <b>{f.puesto}</b>
                    {i === 0 && isFinite(f.semanas) && <span className="pf-chip-cuello">cuello de botella</span>}
                  </td>
                  <td>{f.personas || <span className="pf-texto-rojo">sin personal</span>}</td>
                  <td>{fmtHs(f.pendiente)}</td>
                  <td>{f.capSemanal > 0 ? fmtHs(f.capSemanal) : '—'}</td>
                  <td>
                    <div className="pf-barra-celda">
                      <div className="pf-barra-track">
                        <div
                          className="pf-barra-fill"
                          style={{ width: (isFinite(f.semanas) ? (f.semanas / maxSemanas) * 100 : 100) + '%' }}
                        />
                      </div>
                      <span>{fmtSemanas(f.semanas)}</span>
                    </div>
                  </td>
                  <td>{f.fin ? fmtFecha(f.fin) : f.capSemanal > 0 ? `+${HORIZONTE_MESES / 12} años` : '—'}</td>
                </tr>
                {abierto === f.puesto && (
                  <tr className="pf-fila-detalle">
                    <td colSpan={6}>
                      <table className="pf-tabla pf-tabla-interna">
                        <thead>
                          <tr>
                            <th>OT</th>
                            <th>Cliente</th>
                            <th>Operación</th>
                            <th>Cotizadas</th>
                            <th>Realizadas</th>
                            <th>Pendiente</th>
                          </tr>
                        </thead>
                        <tbody>
                          {f.ops.map((o) => (
                            <tr key={o.otId + '|' + o.operacion}>
                              <td>{o.numero}</td>
                              <td>{o.cliente || '—'}</td>
                              <td>{o.operacion}</td>
                              <td>{fmtHs(o.cot)}</td>
                              <td>
                                {fmtHs(o.realiz)}
                                {o.excedido && <span className="pf-chip-excedido">excedido</span>}
                              </td>
                              <td>
                                <b>{fmtHs(o.pendiente)}</b>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pf-seccion">
        <h3 className="pf-seccion-titulo">Pendiente por OT</h3>
        <table className="pf-tabla">
          <thead>
            <tr>
              <th>OT</th>
              <th>Cliente</th>
              <th>Proyecto</th>
              <th>Cotizadas</th>
              <th>Avance</th>
              <th>Pendiente</th>
            </tr>
          </thead>
          <tbody>
            {porOt.map((o) => (
              <tr key={o.numero}>
                <td>
                  <b>{o.numero}</b>
                </td>
                <td>{o.cliente || '—'}</td>
                <td>{o.proyecto || '—'}</td>
                <td>{fmtHs(o.cot)}</td>
                <td>
                  <div className="pf-barra-celda">
                    <div className="pf-barra-track">
                      <div className="pf-barra-fill pf-barra-avance" style={{ width: (o.cot > 0 ? (o.realiz / o.cot) * 100 : 0) + '%' }} />
                    </div>
                    <span>{fmtPct(o.cot > 0 ? o.realiz / o.cot : 0)}</span>
                  </div>
                </td>
                <td>
                  <b>{fmtHs(o.pendiente)}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="pf-nota">
        Supone que todo el personal del puesto trabaja en estas OTs y en ningún otro trabajo; si hay OTs vigentes
        sin presupuesto cargado en cimomet-v2, su carga no aparece acá. Avance y pendiente salen del mismo cálculo que
        el Cuadro de Horas de cimomet-v2.
      </p>
    </div>
  )
}
