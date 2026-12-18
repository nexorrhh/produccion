import { Barra, EstadoChip, Nota, Seccion, TablaWrap, Vacio } from '../../componentes/Basicos'
import { fmtCant, fmtFecha, fmtPct } from '../../indicadores/formato'
import { UMBRALES } from '../../indicadores/umbrales'

const LABEL = { armado: 'Armado', soldadura: 'Soldadura' }

export function Entregas({ ind }) {
  const { entregas, cuellos } = ind
  const maxTramo = Math.max(1, ...cuellos.tramos.map((t) => t.kg))

  return (
    <>
      <Seccion
        titulo="¿Llegamos con las entregas?"
        descripcion={`Lo que falta de armado y soldadura ÷ el ritmo de las últimas ${UMBRALES.diasRitmo / 7} semanas = fecha estimada de fin de fabricación. Se compara con la fecha comprometida.`}
      >
        <TablaWrap>
          <thead>
            <tr>
              <th>OT</th>
              <th>Estado</th>
              <th>Comprometida</th>
              <th>Estimada</th>
              <th>Proceso</th>
              <th className="num">Avance</th>
              <th className="num">Falta</th>
              <th className="num">Ritmo / semana</th>
              <th className="num" title="Ritmo semanal necesario para llegar a la fecha comprometida">
                Ritmo necesario
              </th>
            </tr>
          </thead>
          <tbody>
            {entregas.map((e) =>
              ['armado', 'soldadura'].map((p, i) => {
                const pp = e.porProceso[p]
                const insuf = pp.ritmoNecesario != null && pp.ritmoSemanal < pp.ritmoNecesario
                return (
                  <tr key={e.ot.id + p} className={i === 0 ? 'au-fila-grupo' : ''}>
                    {i === 0 && (
                      <>
                        <td rowSpan={2}>
                          <b>{e.ot.etiqueta}</b>
                          {e.ot.cliente && <div className="au-sub">{e.ot.cliente}</div>}
                        </td>
                        <td rowSpan={2}>
                          <EstadoChip estado={e.estado.clave} texto={e.estado.texto} />
                        </td>
                        <td rowSpan={2}>{fmtFecha(e.ot.fechaComprometida)}</td>
                        <td rowSpan={2}>{fmtFecha(e.fechaEstimada)}</td>
                      </>
                    )}
                    <td>{LABEL[p]}</td>
                    <td className="num au-celda-barra">
                      <Barra valor={e.pct[p]} titulo={`${LABEL[p]} ${fmtPct(e.pct[p])}`} />
                      <span>{fmtPct(e.pct[p])}</span>
                    </td>
                    <td className="num">{fmtCant(pp.pendiente, e.medida)}</td>
                    <td className="num">{pp.ritmoSemanal ? fmtCant(pp.ritmoSemanal, e.medida) : '—'}</td>
                    <td className={'num' + (insuf ? ' au-neg' : '')}>
                      {pp.ritmoNecesario != null ? fmtCant(pp.ritmoNecesario, e.medida) : '—'}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </TablaWrap>
        <Nota>
          El ritmo sale de lo cargado en cimomet-v2 en las últimas semanas. Como solo se guarda el último % de cada unidad,
          es aproximado; y si no se cargó avance en ese período la OT queda &quot;sin ritmo&quot; aunque se haya trabajado.
          Pintura no entra en el pronóstico porque hoy no se carga su % en cimomet-v2.
        </Nota>
      </Seccion>

      <Seccion
        titulo="Cuello de botella"
        descripcion="Material que ya pasó una etapa y está esperando la siguiente. Donde más se acumula es donde falta capacidad (gente, inspección o movimiento)."
      >
        {cuellos.tramos.length === 0 ? (
          <Vacio>No hay suficientes etapas con datos para calcularlo.</Vacio>
        ) : (
          <TablaWrap>
            <thead>
              <tr>
                <th>Hecho</th>
                <th>Esperando</th>
                <th>Detenido</th>
                <th className="num">Toneladas</th>
                <th>OT principales</th>
              </tr>
            </thead>
            <tbody>
              {cuellos.tramos.map((t) => (
                <tr key={t.desde.codigo} className={cuellos.principal === t ? 'au-fila-destacada' : ''}>
                  <td>{t.desde.label}</td>
                  <td>
                    {t.hacia.label}
                    {cuellos.principal === t && (
                      <>
                        {' '}
                        <EstadoChip estado="alerta" texto="Cuello principal" />
                      </>
                    )}
                  </td>
                  <td className="au-celda-barra-larga">
                    <Barra valor={t.kg / maxTramo} titulo={`${fmtCant(t.kg)} esperando ${t.hacia.label}`} />
                  </td>
                  <td className="num">{fmtCant(t.kg)}</td>
                  <td>
                    {t.porOt
                      .slice(0, 3)
                      .map((x) => `${x.ot.etiqueta} ${fmtCant(x.kg)}`)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </TablaWrap>
        )}
        {cuellos.sinDatos.length > 0 && (
          <Nota>
            Sin datos cargados en ninguna OT activa (no se consideran): {cuellos.sinDatos.map((e) => e.label).join(', ')}.
          </Nota>
        )}
      </Seccion>
    </>
  )
}
