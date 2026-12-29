import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../../app/auth/useAuth'
import { useConsulta } from '../hooks/useConsulta'
import { cargarHorasOtRecientes, cargarPuestosSinOt, guardarPuestoSinOt } from '../hooks/datos'
import { agruparHorasSinOt, proyectarSinOt, normSinTildes } from '../lib/horasSinOt'
import { periodoActual, sumarMeses, fmtPeriodo, fmtPeriodoCorto } from '../lib/calendario'
import { MESES_PROYECCION_SIN_OT } from '../lib/ventanas'
import { fmtHs } from '../lib/formato'
import { Loader } from '../../../app/components/Loader'

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0)

// Horas sin OT de los quincenales: cuántas son esperables (puestos que por su tarea no cargan
// OT) y cuántas hay que revisar, y el mínimo proyectado de los próximos meses. La lista de
// puestos se edita acá mismo y la comparte Tablero_RRHH.
export function HorasSinOT({ empleados, todosEmpleados, mapaClasif, resolverJornada, ausentismo, feriadosSet, mostrarToast }) {
  const horas = useConsulta(cargarHorasOtRecientes, [])
  const puestos = useConsulta(cargarPuestosSinOt, [])

  const activos = useMemo(() => puestos.data.filter((p) => p.activo), [puestos.data])
  const esPuestoSinOt = useMemo(() => {
    const set = new Set(activos.map((p) => normSinTildes(p.puesto)))
    return (puesto) => set.has(normSinTildes(puesto))
  }, [activos])

  const porMes = useMemo(
    () => agruparHorasSinOt({ filas: horas.data, todosEmpleados, mapaClasif, esPuestoSinOt }),
    [horas.data, todosEmpleados, mapaClasif, esPuestoSinOt]
  )
  const meses = useMemo(() => [...porMes.keys()].sort(), [porMes])
  const [mes, setMes] = useState('')
  useEffect(() => {
    if (meses.length && !meses.includes(mes)) setMes(meses[meses.length - 1])
  }, [meses, mes])

  const actual = periodoActual()
  const mesesReales = [-3, -2, -1].map((n) => sumarMeses(actual, n))
  const mesesProy = Array.from({ length: MESES_PROYECCION_SIN_OT }, (_, i) => sumarMeses(actual, i))
  const proyeccion = useMemo(
    () => proyectarSinOt({ empleados, resolverJornada, ausentismo, feriadosSet, esPuestoSinOt, meses: mesesProy }),
    // mesesProy depende solo del mes en curso
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [empleados, resolverJornada, ausentismo, feriadosSet, esPuestoSinOt, actual]
  )

  if (!horas.listo || !puestos.listo) return <Loader texto="Cargando horas de Capataz…" />
  if (horas.error) return <div className="pf-error">No se pudieron leer las horas de Capataz: {horas.error}</div>
  if (puestos.error) {
    return (
      <div className="pf-error">
        No se pudo leer la lista de puestos que no cargan OT ({puestos.error}). ¿Ya se corrió la migración 0019 en
        Supabase?
      </div>
    )
  }
  if (!meses.length || !mes) return <div className="pf-vacio">No hay horas de Capataz cargadas en los últimos meses.</div>

  const m = porMes.get(mes)
  const listaPuestos = activos.map((p) => p.puesto).join(', ') || 'ninguno'

  return (
    <div className="pf-hso">
      <p className="pf-leyenda">
        Solo personal quincenal, con las horas que se cargan en Capataz. <b>Esperadas</b>: horas sin OT de los puestos
        que por su tarea no cargan OT ({listaPuestos}). <b>A revisar</b>: horas sin OT del resto de los puestos, que
        deberían ir a una OT o tener un motivo.
      </p>

      <div className="pf-filtros">
        <label className="pf-campo">
          <span>Mes</span>
          <select className="pf-select" value={mes} onChange={(e) => setMes(e.target.value)}>
            {[...meses].reverse().map((p) => (
              <option key={p} value={p}>
                {fmtPeriodo(p)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pf-kpis">
        <div className="pf-kpi">
          <span className="pf-kpi-label">Horas cargadas</span>
          <b>{fmtHs(m.total)}</b>
          <span className="pf-kpi-sub">
            {fmtHs(m.conOT)} con OT ({pct(m.conOT, m.total)}%)
          </span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Sin OT</span>
          <b>{fmtHs(m.sinOT)}</b>
          <span className="pf-kpi-sub">{pct(m.sinOT, m.total)}% de las horas cargadas</span>
        </div>
        <div className="pf-kpi">
          <span className="pf-kpi-label">Esperadas (puestos sin OT)</span>
          <b>{fmtHs(m.esperadas)}</b>
          <span className="pf-kpi-sub">{pct(m.esperadas, m.sinOT)}% de las horas sin OT</span>
        </div>
        <div className="pf-kpi pf-kpi-destacado">
          <span className="pf-kpi-label">A revisar</span>
          <b>{fmtHs(m.revisar)}</b>
          <span className="pf-kpi-sub">{pct(m.revisar, m.total)}% de las horas cargadas</span>
        </div>
      </div>

      <ARevisar m={m} mes={mes} />

      <section className="pf-seccion">
        <div className="pf-seccion-titulo">Mes a mes</div>
        <div className="pf-tabla-scroll">
          <table className="pf-tabla pf-hso-tabla">
            <thead>
              <tr>
                <th>Mes</th>
                <th>Horas cargadas</th>
                <th>Con OT</th>
                <th>Sin OT</th>
                <th>Esperadas</th>
                <th>A revisar</th>
                <th>% a revisar</th>
              </tr>
            </thead>
            <tbody>
              {[...meses].reverse().map((p) => {
                const x = porMes.get(p)
                return (
                  <tr key={p}>
                    <td>{fmtPeriodo(p)}</td>
                    <td>{fmtHs(x.total)}</td>
                    <td>{fmtHs(x.conOT)}</td>
                    <td>{fmtHs(x.sinOT)}</td>
                    <td>{fmtHs(x.esperadas)}</td>
                    <td>
                      <b>{fmtHs(x.revisar)}</b>
                    </td>
                    <td>{pct(x.revisar, x.total)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Minimo
        activos={activos}
        porMes={porMes}
        proyeccion={proyeccion}
        mesesReales={mesesReales}
        mesesProy={mesesProy}
        actual={actual}
      />

      <EditorPuestos
        puestos={puestos.data}
        empleados={empleados}
        recargar={puestos.recargar}
        mostrarToast={mostrarToast}
      />
    </div>
  )
}

function ARevisar({ m, mes }) {
  const lista = [...m.revisarPorPuesto.entries()].sort((a, b) => b[1].horas - a[1].horas)
  return (
    <section className="pf-seccion">
      <div className="pf-seccion-titulo">A revisar en {fmtPeriodo(mes)}: horas sin OT por puesto</div>
      {!lista.length ? (
        <p className="pf-seccion-sub">Este mes no hay horas sin OT fuera de los puestos que no cargan OT.</p>
      ) : (
        <div className="pf-hso-lista">
          {lista.map(([puesto, p]) => {
            const tareas = [...p.tareas.entries()].sort((a, b) => b[1] - a[1])
            const personas = [...p.personas.entries()].sort((a, b) => b[1] - a[1])
            return (
              <details key={puesto} className="pf-hso-puesto">
                <summary>
                  <span className="pf-hso-caret" aria-hidden="true">
                    ▸
                  </span>
                  <b>{puesto}</b>
                  <span className="pf-barra-track">
                    <span className="pf-barra-fill pf-hso-fill" style={{ width: pct(p.horas, lista[0][1].horas) + '%' }} />
                  </span>
                  <b>{fmtHs(p.horas)}</b>
                  <span className="pf-gris">{pct(p.horas, m.revisar)}%</span>
                </summary>
                <div className="pf-hso-detalle">
                  <p className="pf-hso-sub">En qué tarea</p>
                  <div className="pf-hso-chips">
                    {tareas.map(([t, h]) => (
                      <span key={t} className="pf-hso-chip">
                        {t} <b>{fmtHs(h)}</b>
                      </span>
                    ))}
                  </div>
                  <p className="pf-hso-sub">Quién ({personas.length})</p>
                  <div className="pf-hso-chips">
                    {personas.map(([n, h]) => (
                      <span key={n} className="pf-hso-chip">
                        {n} <b>{fmtHs(h)}</b>
                      </span>
                    ))}
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      )}
    </section>
  )
}

function Minimo({ activos, porMes, proyeccion, mesesReales, mesesProy, actual }) {
  const real = (k, mes) => porMes.get(mes)?.esperadasPorPuesto.get(k) || 0
  const proy = (k, mes) => proyeccion.get(k)?.porMes.get(mes) || 0
  const claves = activos.map((p) => normSinTildes(p.puesto))
  const suma = (fn, mes) => claves.reduce((s, k) => s + fn(k, mes), 0)

  return (
    <section className="pf-seccion">
      <div className="pf-seccion-titulo">Mínimo de horas sin OT: puestos que no cargan OT</div>
      <div className="pf-tabla-scroll">
        <table className="pf-tabla pf-hso-tabla">
          <thead>
            <tr>
              <th>Puesto</th>
              {mesesReales.map((p) => (
                <th key={p}>
                  {fmtPeriodoCorto(p)}
                  <span className="pf-tag pf-tag-col pf-tag-real">real</span>
                </th>
              ))}
              {mesesProy.map((p) => (
                <th key={p}>
                  {fmtPeriodoCorto(p)}
                  <span className={'pf-tag pf-tag-col' + (p === actual ? ' pf-tag-curso' : '')}>
                    {p === actual ? 'en curso' : 'proyectado'}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activos.map((p, i) => {
              const k = claves[i]
              return (
                <tr key={p.puesto}>
                  <td>
                    <b>{p.puesto}</b> <span className="pf-gris">· {proyeccion.get(k)?.personas || 0} pers.</span>
                  </td>
                  {mesesReales.map((mes) => (
                    <td key={mes}>{fmtHs(real(k, mes))}</td>
                  ))}
                  {mesesProy.map((mes) => (
                    <td key={mes} className="pf-texto-azul">
                      {fmtHs(proy(k, mes))}
                      {mes === actual && <span className="pf-celda-sub pf-gris">real hasta hoy {fmtHs(real(k, mes))}</span>}
                    </td>
                  ))}
                </tr>
              )
            })}
            <tr className="pf-fila-total">
              <td>Mínimo sin OT</td>
              {mesesReales.map((mes) => (
                <td key={mes}>{fmtHs(suma(real, mes))}</td>
              ))}
              {mesesProy.map((mes) => (
                <td key={mes} className="pf-texto-azul">
                  {fmtHs(suma(proy, mes))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="pf-nota">
        Real: horas sin OT cargadas en Capataz por las personas de ese puesto (según su puesto actual). Proyectado:
        capacidad del puesto en los días hábiles del mes (jornada de cada persona según Tango, menos el ausentismo
        histórico), la misma cuenta que la pestaña Capacidad.
      </p>
    </section>
  )
}

// La lista se comparte con Tablero_RRHH: lo que se cambie acá se ve también allá.
function EditorPuestos({ puestos, empleados, recargar, mostrarToast }) {
  const { user } = useAuth()
  const [guardando, setGuardando] = useState(false)
  const activos = puestos.filter((p) => p.activo)
  const yaActivos = new Set(activos.map((p) => normSinTildes(p.puesto)))
  const disponibles = [...new Set(empleados.map((e) => (e.desc_puesto || '').trim()).filter(Boolean))]
    .filter((p) => !yaActivos.has(normSinTildes(p)))
    .sort((a, b) => a.localeCompare(b, 'es'))

  async function cambiar(puesto, activo) {
    setGuardando(true)
    try {
      await guardarPuestoSinOt(puesto, activo, user)
      await recargar()
      mostrarToast(activo ? `${puesto} agregado` : `${puesto} quitado`, 'ok')
    } catch (err) {
      mostrarToast(err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="pf-seccion">
      <div className="pf-seccion-titulo">Puestos que no cargan OT</div>
      <p className="pf-seccion-sub">
        Sus horas sin OT cuentan como esperadas. Esta lista también la usa el Tablero de RRHH.
      </p>
      <div className="pf-hso-chips">
        {activos.map((p) => (
          <span key={p.puesto} className="pf-hso-chip">
            {p.puesto}
            <button
              className="pf-btn-quitar"
              title={`Quitar ${p.puesto}`}
              aria-label={`Quitar ${p.puesto}`}
              disabled={guardando}
              onClick={() => cambiar(p.puesto, false)}
            >
              ✕
            </button>
          </span>
        ))}
        <select
          className="pf-select"
          value=""
          disabled={guardando}
          aria-label="Agregar un puesto"
          onChange={(e) => e.target.value && cambiar(e.target.value, true)}
        >
          <option value="">+ Agregar puesto…</option>
          {disponibles.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>
    </section>
  )
}
