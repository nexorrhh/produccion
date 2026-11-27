import { EstadoChip, Nota, Seccion, TablaWrap } from '../../componentes/Basicos'
import { fmtCant, fmtFecha, fmtNum } from '../../indicadores/formato'

// Horas de cada operativo (Tango) contra el avance "de más" de sus OT.
// El detalle por persona de un operativo está en Operativos > Avance de OT.
export function RetornoOperativos({ ind }) {
  const { operativos, rendimiento } = ind
  const hsT = (o) => {
    const t = (o.excesoKg.armado + o.excesoKg.soldadura) / 1000
    const hs = o.hsProd.armado + o.hsProd.soldadura
    return t > 0.05 && hs > 0 ? hs / t : null
  }

  return (
    <>
      <Seccion
        titulo="¿Rinden los operativos?"
        descripcion="Para cada operativo: horas que se trabajaron ese día y cuánto avanzaron sus OT por encima del ritmo normal (semana anterior) en los días siguientes. Las horas por tonelada extra se comparan con el rendimiento normal de planta."
      >
        <TablaWrap>
          <thead>
            <tr>
              <th>Fecha</th>
              <th className="num">Citados</th>
              <th className="num">Presentes</th>
              <th className="num">Hs trabajadas</th>
              <th className="num" title="Horas de armadores y soldadores citados a una OT">
                Hs arm. + sold.
              </th>
              <th>OT</th>
              <th className="num">Armado de más</th>
              <th className="num">Soldadura de más</th>
              <th className="num" title="Horas de armado+soldadura del operativo ÷ toneladas de más">
                Hs por t extra
              </th>
              <th>Lectura</th>
            </tr>
          </thead>
          <tbody>
            {operativos.map((o) => {
              const h = hsT(o)
              return (
                <tr key={o.id}>
                  <td>
                    {fmtFecha(o.fecha)}
                    <div className="au-sub">{o.tipo}</div>
                  </td>
                  <td className="num">{o.citados}</td>
                  <td className="num">{o.presentes}</td>
                  <td className="num">{fmtNum(o.hsTotal)}</td>
                  <td className="num">{fmtNum(o.hsProd.armado + o.hsProd.soldadura)}</td>
                  <td>{o.ots.map((x) => x.ot.numero).join(', ') || '—'}</td>
                  <td className="num">{o.ots.length ? fmtCant(o.excesoKg.armado) : '—'}</td>
                  <td className="num">{o.ots.length ? fmtCant(o.excesoKg.soldadura) : '—'}</td>
                  <td className="num">{fmtNum(h)}</td>
                  <td>
                    {o.sinOtCargada ? (
                      <EstadoChip estado="neutro" texto="Sin OT en la citación" />
                    ) : o.abierto ? (
                      <EstadoChip estado="neutro" texto="En curso (puede seguir entrando avance)" />
                    ) : !o.confiable ? (
                      <EstadoChip estado="neutro" texto="Muy viejo para medir" />
                    ) : h == null ? (
                      <EstadoChip estado="alerta" texto="No se nota en el avance" />
                    ) : (
                      <EstadoChip estado="bien" texto="Se nota en el avance" />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </TablaWrap>
        <Nota>
          Referencia de planta: armado {fmtNum(rendimiento.armado?.hsPorTonelada)} hs/t, soldadura{' '}
          {fmtNum(rendimiento.soldadura?.hsPorTonelada)} hs/t. Un operativo con muchas menos horas por tonelada extra que la
          referencia casi seguro tiene avance de días normales cargado junto (el avance no se carga el mismo día). Pasadas ~3
          semanas las unidades se vuelven a tocar y el dato se pierde: por eso los operativos viejos figuran como &quot;muy
          viejo para medir&quot;. Para que esto sea preciso hace falta el historial de avances en cimomet-v2.
        </Nota>
      </Seccion>
    </>
  )
}
