import { Fragment, useState } from 'react'
import { Barra, EstadoChip, Kpi, Nota, Seccion, TablaWrap } from '../../componentes/Basicos'
import { fmtCant, fmtDinero, fmtFecha, fmtNum, fmtPct } from '../../indicadores/formato'

const LABEL = { armado: 'Armado', soldadura: 'Soldadura', pintura: 'Pintura' }

export function HorasCotizacion({ ind }) {
  const { horas, rendimiento, ultimaCargaHoras } = ind
  const [abierta, setAbierta] = useState(null)

  return (
    <>
      <div className="au-kpis">
        {['armado', 'soldadura'].map((p) => (
          <Kpi
            key={p}
            titulo={`${LABEL[p]}: horas por tonelada`}
            valor={`${fmtNum(rendimiento[p]?.hsPorTonelada)} hs/t`}
            detalle={`Cotizado: ${fmtNum(rendimiento[p]?.hsPorToneladaCot)} hs/t (promedio de OT activas con horas cotizadas)`}
            estado={
              rendimiento[p]?.hsPorTonelada && rendimiento[p]?.hsPorToneladaCot
                ? rendimiento[p].hsPorTonelada > rendimiento[p].hsPorToneladaCot * 1.15
                  ? 'critico'
                  : rendimiento[p].hsPorTonelada > rendimiento[p].hsPorToneladaCot * 1.05
                    ? 'alerta'
                    : 'bien'
                : 'neutro'
            }
          />
        ))}
      </div>

      <Seccion
        titulo="Horas consumidas vs avance físico"
        descripcion="La barra es el avance físico; la línea vertical, el % de horas cotizadas ya consumido. Si la línea está a la derecha de la barra, la OT gasta más horas de las que avanza."
      >
        <TablaWrap>
          <thead>
            <tr>
              <th>OT</th>
              <th>Proceso</th>
              <th className="num">Hs cotizadas</th>
              <th className="num">Hs reales</th>
              <th>Avance vs horas</th>
              <th className="num">Desvío</th>
              <th className="num">Hs/t real</th>
              <th className="num">Hs/t cotizado</th>
              <th className="num" title="Horas con las que terminaría si sigue al mismo rendimiento">
                Proyección al terminar
              </th>
            </tr>
          </thead>
          <tbody>
            {horas.map((h) =>
              h.filas.map((f, i) => (
                <tr key={h.ot.id + f.proceso} className={i === 0 ? 'au-fila-grupo' : ''}>
                  {i === 0 && (
                    <td rowSpan={h.filas.length}>
                      <b>{h.ot.etiqueta}</b>
                      {h.ot.cliente && <div className="au-sub">{h.ot.cliente}</div>}
                    </td>
                  )}
                  <td>{LABEL[f.proceso]}</td>
                  <td className="num">{fmtNum(f.cot)}</td>
                  <td className="num">{fmtNum(f.real)}</td>
                  <td className="au-celda-barra-larga">
                    <Barra
                      valor={f.avance}
                      marca={f.consumido}
                      titulo={`Avance ${fmtPct(f.avance)} · horas consumidas ${fmtPct(f.consumido)}`}
                    />
                    <span className="au-sub">
                      {fmtPct(f.avance)} avance · {fmtPct(f.consumido)} hs
                    </span>
                  </td>
                  <td className="num">
                    {f.desvio == null ? '—' : <EstadoChip estado={f.estado} texto={fmtPct(f.desvio, 0, { signo: true })} />}
                  </td>
                  <td className="num">{fmtNum(f.hsTReal)}</td>
                  <td className="num">{fmtNum(f.hsTCot)}</td>
                  <td className="num">
                    {fmtNum(f.proyeccionFinal)}
                    {f.proyeccionFinal && f.cot ? (
                      <div className="au-sub">{fmtPct(f.proyeccionFinal / f.cot - 1, 0, { signo: true })} vs cotizado</div>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TablaWrap>
        <Nota>
          Horas reales al {fmtFecha(ultimaCargaHoras?.fecha_carga)} (última importación del Capataz); avance físico de hoy. Si
          las horas están viejas el desvío sale más favorable de lo que es. En OT de tanques (sin pesos) no se calculan
          hs/t.
        </Nota>
      </Seccion>

      <Seccion titulo="Cotización y horas totales por OT" descripcion="Tocá una OT para ver todas sus operaciones.">
        <TablaWrap>
          <thead>
            <tr>
              <th>OT</th>
              <th className="num">Kg en sistema</th>
              <th className="num">Hs cotizadas</th>
              <th className="num">Hs reales</th>
              <th className="num">Consumido</th>
              <th>Cotización comercial</th>
              <th className="num">Monto / t</th>
            </tr>
          </thead>
          <tbody>
            {horas.map((h) => (
              <Fragment key={h.ot.id}>
                <tr className="au-fila-click" onClick={() => setAbierta(abierta === h.ot.id ? null : h.ot.id)}>
                  <td>
                    {abierta === h.ot.id ? '▾' : '▸'} <b>{h.ot.etiqueta}</b>
                  </td>
                  <td className="num">{h.medida === 'kg' ? fmtCant(h.totalKg) : 'sin pesos'}</td>
                  <td className="num">{fmtNum(h.total.cot)}</td>
                  <td className="num">{fmtNum(h.total.real)}</td>
                  <td className="num">{h.total.cot ? fmtPct(h.total.real / h.total.cot) : '—'}</td>
                  <td>
                    {h.cotizacion ? (
                      <>
                        {fmtDinero(h.cotizacion.monto_adjudicado ?? h.cotizacion.monto_cotizado, h.cotizacion.moneda)}
                        <div className="au-sub">
                          {h.cotizacion.adjudicado === 1 ? 'Adjudicado' : 'Cotizado'}
                          {h.cotizacion.toneladas ? ` · ${fmtNum(h.cotizacion.toneladas, 1)} t cotizadas` : ''}
                        </div>
                      </>
                    ) : (
                      <EstadoChip estado="neutro" texto="Sin vincular" />
                    )}
                  </td>
                  <td className="num">{h.montoPorTonelada ? fmtDinero(h.montoPorTonelada, h.cotizacion.moneda) : '—'}</td>
                </tr>
                {abierta === h.ot.id &&
                  h.operaciones.map((o) => (
                    <tr key={h.ot.id + o.nombre} className="au-fila-detalle">
                      <td className="au-sub">{o.nombre}</td>
                      <td />
                      <td className="num">{fmtNum(o.cot)}</td>
                      <td className="num">{fmtNum(o.real)}</td>
                      <td className="num">{o.cot ? fmtPct(o.real / o.cot) : '—'}</td>
                      <td colSpan={2} />
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </TablaWrap>
        <Nota tipo="aviso">
          Falta el <b>costo de la hora</b> para pasar esto a pesos y estimar rentabilidad. No está en ninguna base conectada
          (ni cimomet-v2 ni Legajos). Cuando se defina dónde vive ese dato, el desvío de horas se convierte en $ directamente.
        </Nota>
      </Seccion>
    </>
  )
}
