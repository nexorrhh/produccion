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
import { MESES_HISTORICOS } from '../lib/ventanas'
import { fmtHs, fmtPct } from '../lib/formato'
import { FiltroTipo } from './FiltroTipo'

const HORIZONTES = [3, 6, 12]
const SIN_DATO = { esperadas: 0, trabajadas: 0 }

function fmtDiaMes(fechaISO) {
  const [, mes, dia] = fechaISO.split('-').map(Number)
  return `${dia}/${mes}`
}

// Cada mes se muestra según dónde cae respecto de hoy:
// - pasado: horas reales de Tango (trabajadas sin extras / esperadas);
// - en curso: lo real hasta la última sincronización + lo proyectado para
//   los días hábiles que faltan;
// - futuro: proyección (jornada × días hábiles, menos ausentismo).
export function Capacidad({ empleados, mapaClasif, resolverJornada, ausentismo, real, ultimaFechaHoras, feriados, feriadosSet }) {
  const actual = periodoActual()
  const [desde, setDesde] = useState(actual)
  const [cantidad, setCantidad] = useState(6)
  const [aplicarAusentismo, setAplicarAusentismo] = useState(true)
  const [tipo, setTipo] = useState('')
  const [abierto, setAbierto] = useState(null)

  const opcionesDesde = useMemo(() => mesesDesde(sumarMeses(actual, -MESES_HISTORICOS), 16), [actual])
  const meses = useMemo(() => mesesDesde(desde, cantidad), [desde, cantidad])

  const porPuesto = useMemo(
    () => capacidadPorPuesto({ empleados, resolverJornada, ausentismo, aplicarAusentismo }),
    [empleados, resolverJornada, ausentismo, aplicarAusentismo]
  )

  const columnas = useMemo(
    () =>
      meses.map((p) => {
        const dias = diasHabilesDelMes(p, feriadosSet)
        const clase = p < actual ? 'real' : p === actual ? 'curso' : 'futuro'
        return {
          periodo: p,
          clase,
          dias,
          // En el mes en curso solo se proyectan los días posteriores al
          // último que trajo Tango; lo anterior ya es real.
          restantes: clase === 'curso' ? dias.filter((f) => !ultimaFechaHoras || f > ultimaFechaHoras) : dias,
          feriados: feriadosHabilesDelMes(p, feriados),
        }
      }),
    [meses, actual, feriados, feriadosSet, ultimaFechaHoras]
  )

  const filas = useMemo(() => {
    const puestos = new Set(porPuesto.keys())
    // Puestos que hoy no tienen gente activa pero sí horas reales en los
    // meses visibles (personas que ya se fueron).
    real.forEach((porMes, puesto) => {
      if (columnas.some((c) => c.clase !== 'futuro' && porMes.has(c.periodo))) puestos.add(puesto)
    })

    return [...puestos]
      .filter((puesto) => !tipo || tipoPuesto(puesto, mapaClasif) === tipo)
      .map((puesto) => {
        const cap = porPuesto.get(puesto)
        const porDiaTeorica = cap?.porDiaTeorica || [0, 0, 0, 0, 0, 0, 0]
        const porDiaDisponible = cap?.porDiaDisponible || porDiaTeorica
        return {
          puesto,
          personas: cap?.personas || [],
          ausentismo: cap?.ausentismo || 0,
          porDiaTeorica,
          porMes: columnas.map((c) => ({
            ...(c.clase === 'futuro' ? SIN_DATO : real.get(puesto)?.get(c.periodo) || SIN_DATO),
            teoricas: c.clase === 'real' ? 0 : horasEnDias(porDiaTeorica, c.restantes),
            disponibles: c.clase === 'real' ? 0 : horasEnDias(porDiaDisponible, c.restantes),
          })),
        }
      })
      .sort(
        (a, b) =>
          horasPorSemana(b.porDiaTeorica) - horasPorSemana(a.porDiaTeorica) ||
          b.porMes.reduce((s, m) => s + m.trabajadas, 0) - a.porMes.reduce((s, m) => s + m.trabajadas, 0)
      )
  }, [porPuesto, real, columnas, tipo, mapaClasif])

  const totales = columnas.map((_, i) =>
    filas.reduce(
      (t, f) => {
        const m = f.porMes[i]
        return {
          esperadas: t.esperadas + m.esperadas,
          trabajadas: t.trabajadas + m.trabajadas,
          teoricas: t.teoricas + m.teoricas,
          disponibles: t.disponibles + m.disponibles,
        }
      },
      { esperadas: 0, trabajadas: 0, teoricas: 0, disponibles: 0 }
    )
  )
  const personas = filas.reduce((s, f) => s + f.personas.length, 0)
  const estimadas = filas.reduce((s, f) => s + f.personas.filter((p) => p.estimada).length, 0)

  // Los KPIs hablan del mes en curso si está en el rango; si no, del primero.
  const iRef = Math.max(0, columnas.findIndex((c) => c.clase === 'curso'))
  const colRef = columnas[iRef]
  const totRef = totales[iRef]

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
          <span className="pf-kpi-label">Días hábiles · {fmtPeriodo(colRef.periodo)}</span>
          <b>{colRef.dias.length}</b>
          <span className="pf-kpi-sub">
            {colRef.clase === 'curso'
              ? `quedan ${colRef.restantes.length} por cumplir`
              : colRef.feriados.length
                ? `${colRef.feriados.length} feriado(s) en semana`
                : 'sin feriados en semana'}
          </span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Personas activas</span>
          <b>{personas}</b>
          <span className="pf-kpi-sub">{estimadas ? `${estimadas} con jornada estimada` : 'jornada de cada uno según Tango'}</span>
        </div>
        <KpisMes col={colRef} tot={totRef} ultimaFechaHoras={ultimaFechaHoras} aplicarAusentismo={aplicarAusentismo} />
      </div>

      <p className="pf-leyenda">
        <span className="pf-tag pf-tag-real">real</span> meses cerrados: horas trabajadas sin extras, de las esperadas
        según Tango. <span className="pf-tag pf-tag-curso">en curso</span> lo trabajado hasta
        {ultimaFechaHoras ? ` el ${fmtDiaMes(ultimaFechaHoras)}` : ' la última sincronización'} y, en azul, lo que queda
        por cumplir. <span className="pf-tag">proyectado</span> horas disponibles
        {aplicarAusentismo ? ' (descontando ausentismo histórico)' : ''}, de las teóricas (jornada × días hábiles).
      </p>

      <div className="pf-tabla-scroll">
        <table className="pf-tabla pf-tabla-matriz">
          <thead>
            <tr>
              <th>Puesto</th>
              {columnas.map((c) => (
                <th key={c.periodo} className={claseCol(c)}>
                  {fmtPeriodoCorto(c.periodo)}
                  <span className={'pf-tag pf-tag-col' + (c.clase === 'futuro' ? '' : ` pf-tag-${c.clase}`)}>
                    {c.clase === 'real' ? 'real' : c.clase === 'curso' ? 'en curso' : 'proyectado'}
                  </span>
                </th>
              ))}
            </tr>
            <tr className="pf-fila-dias">
              <td>Días hábiles</td>
              {columnas.map((c) => (
                <td
                  key={c.periodo}
                  className={claseCol(c)}
                  title={c.feriados.map((f) => `${fmtFecha(f.fecha)} — ${f.descripcion}`).join('\n') || 'Sin feriados en semana'}
                >
                  {c.dias.length}
                  {c.clase === 'curso' && <span className="pf-feriado-marca pf-texto-azul">quedan {c.restantes.length}</span>}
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
                    <td key={i} className={claseCol(columnas[i])}>
                      <Celda clase={columnas[i].clase} m={m} aplicarAusentismo={aplicarAusentismo} />
                    </td>
                  ))}
                </tr>
                {abierto === f.puesto && (
                  <tr className="pf-fila-detalle">
                    <td colSpan={columnas.length + 1}>
                      {f.personas.length ? (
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
                      ) : (
                        <span className="pf-gris">Hoy no hay personal activo en este puesto; solo tiene horas reales de meses pasados.</span>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            <tr className="pf-fila-total">
              <td>Total</td>
              {totales.map((t, i) => (
                <td key={i} className={claseCol(columnas[i])}>
                  <Celda clase={columnas[i].clase} m={t} aplicarAusentismo={aplicarAusentismo} />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="pf-nota">
        Horas de lunes a viernes, sin sábados ni horas extra. Las vacaciones futuras no están planificadas en ningún
        sistema, así que no se descuentan aparte (el ausentismo histórico no las incluye). En los meses reales cada
        persona se cuenta en su puesto actual.
      </p>
    </div>
  )
}

function claseCol(c) {
  return c.clase === 'curso' ? 'pf-col-actual' : c.clase === 'real' ? 'pf-col-real' : ''
}

function Celda({ clase, m, aplicarAusentismo }) {
  if (clase === 'real') {
    if (!m.esperadas && !m.trabajadas) return <span className="pf-gris" title="Sin horas registradas en Tango">—</span>
    return (
      <>
        <b>{fmtHs(m.trabajadas)}</b>
        <span className="pf-celda-sub">de {fmtHs(m.esperadas)} esperadas</span>
      </>
    )
  }
  if (clase === 'curso') {
    if (!m.esperadas && !m.trabajadas) {
      return (
        <span title="Este puesto no tiene horas registradas en Tango este mes">
          <span className="pf-gris">sin registro en Tango</span>
          <span className="pf-celda-sub pf-texto-azul">+ {fmtHs(m.disponibles)} a cumplir</span>
        </span>
      )
    }
    return (
      <span title={`Real: ${fmtHs(m.trabajadas)} de ${fmtHs(m.esperadas)} esperadas\nA cumplir: ${fmtHs(m.disponibles)} (${fmtHs(m.teoricas)} teóricas)\nTotal estimado del mes: ${fmtHs(m.trabajadas + m.disponibles)}`}>
        <b>{fmtHs(m.trabajadas)}</b>
        <span className="pf-celda-sub">de {fmtHs(m.esperadas)} esperadas</span>
        <span className="pf-celda-sub pf-texto-azul">+ {fmtHs(m.disponibles)} a cumplir</span>
      </span>
    )
  }
  return (
    <>
      <b>{fmtHs(m.disponibles)}</b>
      {aplicarAusentismo && <span className="pf-celda-sub">de {fmtHs(m.teoricas)} teóricas</span>}
    </>
  )
}

function KpisMes({ col, tot, ultimaFechaHoras, aplicarAusentismo }) {
  const corto = fmtPeriodoCorto(col.periodo)
  const cumplimiento = tot.esperadas > 0 ? tot.trabajadas / tot.esperadas : 0

  if (col.clase === 'real') {
    return (
      <>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Horas esperadas · {corto}</span>
          <b>{fmtHs(tot.esperadas)}</b>
          <span className="pf-kpi-sub">según Tango</span>
        </div>
        <div className="pf-kpi pf-kpi-destacado">
          <span className="pf-kpi-label">Horas trabajadas · {corto}</span>
          <b>{fmtHs(tot.trabajadas)}</b>
          <span className="pf-kpi-sub">{fmtPct(cumplimiento)} de las esperadas · sin extras</span>
        </div>
      </>
    )
  }
  if (col.clase === 'curso') {
    return (
      <>
        <div className="pf-kpi">
          <span className="pf-kpi-label">
            Trabajadas · {corto}
            {ultimaFechaHoras ? ` al ${fmtDiaMes(ultimaFechaHoras)}` : ''}
          </span>
          <b>{fmtHs(tot.trabajadas)}</b>
          <span className="pf-kpi-sub">
            de {fmtHs(tot.esperadas)} esperadas ({fmtPct(cumplimiento)}) · sin extras
          </span>
        </div>
        <div className="pf-kpi pf-kpi-destacado">
          <span className="pf-kpi-label">A cumplir · resto de {corto}</span>
          <b>{fmtHs(tot.disponibles)}</b>
          <span className="pf-kpi-sub">
            {col.restantes.length} días hábiles · total estimado {fmtHs(tot.trabajadas + tot.disponibles)}
          </span>
        </div>
      </>
    )
  }
  return (
    <>
      <div className="pf-kpi">
        <span className="pf-kpi-label">Horas teóricas · {corto}</span>
        <b>{fmtHs(tot.teoricas)}</b>
        <span className="pf-kpi-sub">jornada × días hábiles</span>
      </div>
      <div className="pf-kpi pf-kpi-destacado">
        <span className="pf-kpi-label">Horas disponibles · {corto}</span>
        <b>{fmtHs(tot.disponibles)}</b>
        <span className="pf-kpi-sub">
          {aplicarAusentismo && tot.teoricas > 0
            ? `descontando ${fmtPct(1 - tot.disponibles / tot.teoricas)} de ausentismo`
            : 'sin descontar ausentismo'}
        </span>
      </div>
    </>
  )
}
