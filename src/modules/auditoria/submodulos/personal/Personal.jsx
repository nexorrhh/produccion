import { Barra, EstadoChip, Kpi, Nota, Seccion, TablaWrap } from '../../componentes/Basicos'
import { fmtCant, fmtFecha, fmtNum, fmtPct } from '../../indicadores/formato'
import { UMBRALES } from '../../indicadores/umbrales'

const LABEL = { armado: 'Armado', soldadura: 'Soldadura' }

function nombreMes(periodo) {
  return new Date(periodo.slice(0, 10) + 'T00:00:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
}

export function Personal({ ind }) {
  const { dependencia, ausentismo, cartera } = ind

  return (
    <>
      <Seccion
        titulo="Capacidad vs trabajo en cartera"
        descripcion={`Horas que faltan para terminar lo adjudicado (OT activas) y lo que se está cotizando, contra las horas que dio la dotación actual en ${nombreMes(cartera.mesCerrado || '2000-01-01')}.`}
      >
        <div className="au-kpis">
          {cartera.filas.map((f) => (
            <Kpi
              key={f.proceso}
              titulo={`${LABEL[f.proceso]}: cartera`}
              valor={`${fmtNum(f.mesesCartera, 1)} meses`}
              detalle={`${fmtNum(f.pendienteT, 1)} t pendientes · capacidad ≈ ${fmtNum(f.capacidadTMes)} t/mes (${f.dotacion} personas, ${fmtNum(f.capacidadMes)} hs/mes a ${fmtNum(f.hsPorTonelada)} hs/t)`}
              estado={f.mesesCartera == null ? 'neutro' : f.mesesCartera < 1 ? 'alerta' : 'bien'}
            />
          ))}
          {cartera.filas.map((f) => (
            <Kpi
              key={f.proceso + 'cot'}
              titulo={`${LABEL[f.proceso]}: si se gana el ${fmtPct(cartera.escenario)} de lo cotizado`}
              valor={`+${fmtNum(f.mesesCotizando, 1)} meses`}
              detalle={`${fmtNum(cartera.escenarioT)} t de ${fmtNum(cartera.cotizandoT)} t en cotizaciones abiertas`}
            />
          ))}
        </div>
        <Nota tipo="aviso">
          Cotizaciones abiertas = estado &quot;Cotizado&quot;, sin adjudicar, con fecha límite en los últimos 6 meses (última
          revisión de cada una). Se excluyeron {cartera.dudosas.length} con tonelaje imposible (más de{' '}
          {fmtNum(UMBRALES.toneladasMaxCotizacion)} t, probablemente cargado en kg) y {cartera.sinTonelaje} sin tonelaje. El
          tonelaje cotizado puede incluir montaje u obra civil. El escenario de adjudicación ({fmtPct(cartera.escenario)}) es
          un supuesto a definir.
        </Nota>
        {cartera.dudosas.length > 0 && (
          <details className="au-details">
            <summary>Ver cotizaciones excluidas por tonelaje dudoso</summary>
            <ul>
              {cartera.dudosas.map((c) => (
                <li key={c.id}>
                  {c.cliente} — {c.nombre} — {fmtNum(c.toneladas)} &quot;t&quot; ({fmtFecha(c.fecha_limite)})
                </li>
              ))}
            </ul>
          </details>
        )}
      </Seccion>

      <Seccion
        titulo="Dependencia de personas"
        descripcion={`Quién hizo el avance de los últimos ${UMBRALES.diasDependencia} días según las asignaciones. Si pocas personas explican casi todo, faltar una frena el proceso — es donde conviene capacitar backups (cruzar con Polivalencia).`}
      >
        <div className="au-dos-col">
          {Object.entries(dependencia).map(([p, d]) => (
            <div key={p}>
              <div className="au-col-titulo">
                {LABEL[p]} <EstadoChip estado={d.estado} />
              </div>
              <p className="au-sub">
                {d.personas} personas con avance asignado · {d.n80} explican el 80% · solo el{' '}
                {fmtPct(d.coberturaAsignacion)} del avance tenía persona asignada
              </p>
              <TablaWrap>
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Participación</th>
                    <th className="num">Avance</th>
                  </tr>
                </thead>
                <tbody>
                  {d.ranking.slice(0, 10).map((r) => (
                    <tr key={r.personal?.id}>
                      <td>{r.personal?.nombre || '—'}</td>
                      <td className="au-celda-barra-larga">
                        <Barra valor={r.share} titulo={`${fmtPct(r.share)} del avance asignado`} />
                        <span className="au-sub">{fmtPct(r.share)}</span>
                      </td>
                      <td className="num">{fmtCant(r.kg)}</td>
                    </tr>
                  ))}
                </tbody>
              </TablaWrap>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion
        titulo="Costo del ausentismo en toneladas"
        descripcion="Horas de ausencia de armadores y soldadores (Tango) ÷ horas que lleva hacer una tonelada en ese proceso = toneladas que no se hicieron."
      >
        <TablaWrap>
          <thead>
            <tr>
              <th>Mes</th>
              <th className="num">Hs ausencia armado</th>
              <th className="num">% de hs esperadas</th>
              <th className="num">t de armado perdidas</th>
              <th className="num">Hs ausencia soldadura</th>
              <th className="num">% de hs esperadas</th>
              <th className="num">t de soldadura perdidas</th>
            </tr>
          </thead>
          <tbody>
            {ausentismo.map((a) => (
              <tr key={a.periodo}>
                <td style={{ textTransform: 'capitalize' }}>{nombreMes(a.periodo)}</td>
                <td className="num">{fmtNum(a.armado.aus)}</td>
                <td className="num">{fmtPct(a.pctAusencia.armado, 1)}</td>
                <td className="num">{fmtNum(a.toneladas.armado, 1)}</td>
                <td className="num">{fmtNum(a.soldadura.aus)}</td>
                <td className="num">{fmtPct(a.pctAusencia.soldadura, 1)}</td>
                <td className="num">{fmtNum(a.toneladas.soldadura, 1)}</td>
              </tr>
            ))}
          </tbody>
        </TablaWrap>
        <Nota>El mes en curso es parcial (hasta la última sincronización con Tango).</Nota>
      </Seccion>
    </>
  )
}
