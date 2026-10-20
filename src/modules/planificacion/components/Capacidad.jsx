import { Fragment, useMemo, useState } from 'react'
import {
  periodoActual,
  sumarMeses,
  mesesDesde,
  fmtPeriodo,
  fmtPeriodoCorto,
  fmtFecha,
  diasHabilesDelMes,
  feriadosHabilesDelMes,
} from '../lib/calendario'
import { tipoPuesto } from '../lib/puestos'
import { capacidadPorPuesto, horasEnDias, horasPorSemana } from '../lib/capacidad'
import { describirJornada, horasSemanales } from '../lib/jornadas'
import { fmtHs, fmtPct } from '../lib/formato'
import { FiltroTipo } from './FiltroTipo'

const HORIZONTES = [3, 6, 12]

export function Capacidad({ empleados, mapaClasif, resolverJornada, ausentismo, feriados, feriadosSet }) {
  const actual = periodoActual()
  const [desde, setDesde] = useState(actual)
  const [cantidad, setCantidad] = useState(6)
  const [aplicarAusentismo, setAplicarAusentismo] = useState(true)
  const [tipo, setTipo] = useState('')
  const [abierto, setAbierto] = useState(null)

  const opcionesDesde = useMemo(() => mesesDesde(sumarMeses(actual, -3), 16), [actual])
  const meses = useMemo(() => mesesDesde(desde, cantidad), [desde, cantidad])

  const filtrados = useMemo(
    () => empleados.filter((e) => !tipo || tipoPuesto(e.desc_puesto, mapaClasif) === tipo),
    [empleados, mapaClasif, tipo]
  )

  const porPuesto = useMemo(
    () => capacidadPorPuesto({ empleados: filtrados, resolverJornada, ausentismo, aplicarAusentismo }),
    [filtrados, resolverJornada, ausentismo, aplicarAusentismo]
  )

  const columnas = useMemo(
    () =>
      meses.map((p) => ({
        periodo: p,
        dias: diasHabilesDelMes(p, feriadosSet),
        feriados: feriadosHabilesDelMes(p, feriados),
      })),
    [meses, feriados, feriadosSet]
  )

  const filas = useMemo(() => {
    return [...porPuesto.values()]
      .map((g) => ({
        ...g,
        porMes: columnas.map((c) => ({
          teoricas: horasEnDias(g.porDiaTeorica, c.dias),
          disponibles: horasEnDias(g.porDiaDisponible, c.dias),
        })),
      }))
      .sort((a, b) => horasPorSemana(b.porDiaTeorica) - horasPorSemana(a.porDiaTeorica))
  }, [porPuesto, columnas])

  const totales = columnas.map((_, i) => ({
    teoricas: filas.reduce((s, f) => s + f.porMes[i].teoricas, 0),
    disponibles: filas.reduce((s, f) => s + f.porMes[i].disponibles, 0),
  }))
  const personas = filas.reduce((s, f) => s + f.personas.length, 0)
  const estimadas = filas.reduce((s, f) => s + f.personas.filter((p) => p.estimada).length, 0)
  const primerMes = totales[0] || { teoricas: 0, disponibles: 0 }
  const ausAplicado = primerMes.teoricas > 0 ? 1 - primerMes.disponibles / primerMes.teoricas : 0

  return (
    <div className="pf-capacidad">
      <div className="pf-filtros">
        <label className="pf-campo">
          Desde
          <select className="pf-select" value={desde} onChange={(e) => setDesde(e.target.value)}>
            {opcionesDesde.map((p) => (
              <option key={p} value={p}>
                {fmtPeriodo(p)}
                {p === actual ? ' (actual)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="pf-campo">
          Meses
          <select className="pf-select" value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>
            {HORIZONTES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <FiltroTipo valor={tipo} onCambiar={setTipo} />
        <label className="pf-toggle">
          <input type="checkbox" checked={aplicarAusentismo} onChange={(e) => setAplicarAusentismo(e.target.checked)} />
          Descontar ausentismo histórico
        </label>
      </div>

      <div className="pf-kpis">
        <div className="pf-kpi">
          <span className="pf-kpi-label">Días hábiles · {fmtPeriodo(meses[0])}</span>
          <b>{columnas[0]?.dias.length ?? 0}</b>
          <span className="pf-kpi-sub">
            {columnas[0]?.feriados.length ? `${columnas[0].feriados.length} feriado(s) en semana` : 'sin feriados en semana'}
          </span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Personas</span>
          <b>{personas}</b>
          <span className="pf-kpi-sub">{estimadas ? `${estimadas} con jornada estimada` : 'jornada de cada uno según Tango'}</span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Horas teóricas · {fmtPeriodoCorto(meses[0])}</span>
          <b>{fmtHs(primerMes.teoricas)}</b>
          <span className="pf-kpi-sub">jornada × días hábiles</span>
        </div>
        <div className="pf-kpi pf-kpi-destacado">
          <span className="pf-kpi-label">Horas disponibles · {fmtPeriodoCorto(meses[0])}</span>
          <b>{fmtHs(primerMes.disponibles)}</b>
          <span className="pf-kpi-sub">
            {aplicarAusentismo ? `descontando ${fmtPct(ausAplicado)} de ausentismo` : 'sin descontar ausentismo'}
          </span>
        </div>
      </div>

      {aplicarAusentismo && (
        <p className="pf-leyenda">
          <b>Número grande:</b> horas disponibles (lo que se espera trabajar, descontando el ausentismo histórico de cada
          puesto). <span className="pf-gris">Número chico:</span> horas teóricas (jornada × días hábiles, si nadie
          faltara).
        </p>
      )}

      <div className="pf-tabla-scroll">
        <table className="pf-tabla pf-tabla-matriz">
          <thead>
            <tr>
              <th>Puesto</th>
              {columnas.map((c) => (
                <th key={c.periodo} className={c.periodo === actual ? 'pf-col-actual' : ''}>
                  {fmtPeriodoCorto(c.periodo)}
                </th>
              ))}
            </tr>
            <tr className="pf-fila-dias">
              <td>Días hábiles</td>
              {columnas.map((c) => (
                <td
                  key={c.periodo}
                  title={c.feriados.map((f) => `${fmtFecha(f.fecha)} — ${f.descripcion}`).join('\n') || 'Sin feriados en semana'}
                >
                  {c.dias.length}
                  {c.feriados.length > 0 && <span className="pf-feriado-marca">{c.feriados.length} fer.</span>}
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <Fragment key={f.puesto}>
                <tr className="pf-fila-clic" onClick={() => setAbierto(abierto === f.puesto ? null : f.puesto)}>
                  <td>
                    <span className={'pf-chevron' + (abierto === f.puesto ? ' abierto' : '')}>▸</span>
                    <b>{f.puesto}</b> <span className="pf-gris">· {f.personas.length}</span>
                    {aplicarAusentismo && f.ausentismo > 0 && <span className="pf-gris"> · aus. {fmtPct(f.ausentismo)}</span>}
                  </td>
                  {f.porMes.map((m, i) => (
                    <td key={i} className={columnas[i].periodo === actual ? 'pf-col-actual' : ''}>
                      <b>{fmtHs(m.disponibles)}</b>
                      {aplicarAusentismo && <span className="pf-celda-sub">de {fmtHs(m.teoricas)} teóricas</span>}
                    </td>
                  ))}
                </tr>
                {abierto === f.puesto && (
                  <tr className="pf-fila-detalle">
                    <td colSpan={columnas.length + 1}>
                      <ul className="pf-personas">
                        {f.personas.map((p) => (
                          <li key={p.empresa + '|' + p.legajo}>
                            <span>{p.apellido_y_nombre}</span>
                            <span className="pf-gris">{describirJornada(p.jornada) || 'sin jornada'}</span>
                            <b>{horasSemanales(p.jornada)} h/sem</b>
                            {p.estimada && (
                              <span className="pf-chip-estimada" title="Sin historial en Tango: se usa la jornada típica del puesto">
                                estimada
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            <tr className="pf-fila-total">
              <td>Total</td>
              {totales.map((t, i) => (
                <td key={i}>
                  <b>{fmtHs(t.disponibles)}</b>
                  {aplicarAusentismo && <span className="pf-celda-sub">de {fmtHs(t.teoricas)} teóricas</span>}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="pf-nota">
        Horas de lunes a viernes, sin sábados ni horas extra. Las vacaciones futuras no están planificadas en ningún
        sistema, así que no se descuentan aparte (el ausentismo histórico no las incluye).
      </p>
    </div>
  )
}
