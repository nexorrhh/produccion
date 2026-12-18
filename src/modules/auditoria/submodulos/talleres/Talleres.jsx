import { Barra, EstadoChip, Nota, Seccion, TablaWrap } from '../../componentes/Basicos'
import { fmtCant, fmtFecha, fmtPct } from '../../indicadores/formato'

export function Talleres({ ind }) {
  const { talleres } = ind
  return (
    <Seccion
      titulo="Planta propia vs talleres externos"
      descripcion="Cuánto se le dio a cada fabricante en las OT activas, cuánto avanzó y cómo le fue en Calidad. Sirve para decidir qué conviene tercerizar y a quién."
    >
      <TablaWrap>
        <thead>
          <tr>
            <th>Fabricante</th>
            <th className="num">Asignado</th>
            <th>OT</th>
            <th>Armado</th>
            <th>Soldadura</th>
            <th className="num">Rechazos</th>
            <th>Última carga de avance</th>
          </tr>
        </thead>
        <tbody>
          {talleres.map((f) => (
            <tr key={f.fabricante.id}>
              <td>
                <b>{f.fabricante.nombre}</b>
                <div className="au-sub">{f.fabricante.es_externo ? 'Externo' : 'Planta propia'}</div>
              </td>
              <td className="num">{f.kg ? fmtCant(f.kg) : `${f.unidades} u.`}</td>
              <td>{f.ots.map((o) => o.numero).join(', ')}</td>
              <td className="au-celda-barra">
                <Barra valor={f.pct.armado} titulo={`Armado ${fmtPct(f.pct.armado)}`} />
                <span>{fmtPct(f.pct.armado)}</span>
              </td>
              <td className="au-celda-barra">
                <Barra valor={f.pct.soldadura} titulo={`Soldadura ${fmtPct(f.pct.soldadura)}`} />
                <span>{fmtPct(f.pct.soldadura)}</span>
              </td>
              <td className="num">
                {f.inspecciones ? (
                  <>
                    {f.rechazos} / {f.inspecciones}
                    <div className="au-sub">{fmtPct(f.tasaRechazo, 1)}</div>
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td>
                {f.ultimaCarga ? (
                  fmtFecha(f.ultimaCarga)
                ) : (
                  <EstadoChip estado={f.fabricante.es_externo ? 'alerta' : 'neutro'} texto="Nunca se cargó avance" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TablaWrap>
      <Nota tipo="aviso">
        Falta para comparar de verdad: el <b>precio por kg</b> que cobra cada taller (para ponerlo al lado del costo de
        hacerlo en planta) y la <b>fecha prometida</b> de cada envío. Un taller sin avance cargado puede estar trabajando
        bien: lo que falta es que alguien registre su avance en cimomet-v2.
      </Nota>
    </Seccion>
  )
}
