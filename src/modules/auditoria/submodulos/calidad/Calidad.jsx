import { EstadoChip, Kpi, Nota, Seccion, TablaWrap, Vacio } from '../../componentes/Basicos'
import { fmtCant, fmtNum, fmtPct } from '../../indicadores/formato'
import { UMBRALES } from '../../indicadores/umbrales'

export function Calidad({ ind }) {
  const { porProceso, porEnd, porOt, retrabajo, soldadores } = ind.calidad
  const enUso = porProceso.filter((p) => p.enUso)
  const sinUso = porProceso.filter((p) => !p.enUso)

  return (
    <>
      <div className="au-kpis">
        {enUso.map((p) => (
          <Kpi
            key={p.codigo}
            titulo={`Rechazo ${p.label} (${UMBRALES.diasCalidadReciente} días)`}
            valor={fmtPct(p.reciente.tasa, 1)}
            detalle={`${p.reciente.rechazos} rechazos en ${p.reciente.resultados} inspecciones · ${p.pendientes} pendientes (${fmtCant(p.kgPendientes)})`}
            estado={p.reciente.estado}
          />
        ))}
        <Kpi
          titulo="Retrabajo"
          valor={fmtCant(retrabajo.kg)}
          detalle={`${retrabajo.unidades} unidades rechazadas y después aprobadas · ${retrabajo.rechazosAbiertos} rechazos sin resolver`}
          estado={retrabajo.rechazosAbiertos > 0 ? 'alerta' : 'bien'}
        />
      </div>

      <Seccion titulo="Ensayos no destructivos (END)">
        <TablaWrap>
          <thead>
            <tr>
              <th>Ensayo</th>
              <th className="num">Inspecciones</th>
              <th className="num">Rechazos</th>
              <th className="num">Tasa</th>
              <th className="num">Pendientes</th>
            </tr>
          </thead>
          <tbody>
            {porEnd
              .filter((e) => e.resultados || e.pendientes)
              .map((e) => (
                <tr key={e.id}>
                  <td>{e.nombre}</td>
                  <td className="num">{e.resultados}</td>
                  <td className="num">{e.rechazos}</td>
                  <td className="num">
                    <EstadoChip estado={e.estado} texto={fmtPct(e.tasa, 1)} />
                  </td>
                  <td className="num">{e.pendientes}</td>
                </tr>
              ))}
          </tbody>
        </TablaWrap>
      </Seccion>

      <Seccion titulo="Rechazos por OT" descripcion="Todas las inspecciones (CD, AP y END) de cada OT activa desde que empezó.">
        {porOt.length === 0 ? (
          <Vacio>Sin inspecciones.</Vacio>
        ) : (
          <TablaWrap>
            <thead>
              <tr>
                <th>OT</th>
                <th className="num">Inspecciones</th>
                <th className="num">Rechazos</th>
                <th className="num">Tasa</th>
              </tr>
            </thead>
            <tbody>
              {porOt.map((o) => (
                <tr key={o.ot.id}>
                  <td>{o.ot.etiqueta}</td>
                  <td className="num">{o.resultados}</td>
                  <td className="num">{o.rechazos}</td>
                  <td className="num">
                    <EstadoChip estado={o.estado} texto={fmtPct(o.tasa, 1)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TablaWrap>
        )}
      </Seccion>

      <Seccion
        titulo="Calidad de soldadura por soldador"
        descripcion="Inspecciones AP y END de piezas que cada soldador tenía asignadas antes de la inspección."
      >
        {soldadores.length === 0 ? (
          <Vacio>Todavía no hay inspecciones sobre piezas con soldador asignado.</Vacio>
        ) : (
          <TablaWrap>
            <thead>
              <tr>
                <th>Soldador</th>
                <th>Estampa</th>
                <th className="num">Inspecciones</th>
                <th className="num">Rechazos</th>
                <th className="num">Tasa</th>
              </tr>
            </thead>
            <tbody>
              {soldadores.map((s) => (
                <tr key={s.personal?.id}>
                  <td>{s.personal?.nombre || '—'}</td>
                  <td>{s.personal?.estampa || '—'}</td>
                  <td className="num">{s.inspecciones}</td>
                  <td className="num">{s.rechazos}</td>
                  <td className="num">
                    <EstadoChip estado={s.estado} texto={fmtPct(s.tasa, 0)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TablaWrap>
        )}
        <Nota>
          Las asignaciones existen desde noviembre 2026, así que por ahora hay pocas inspecciones por soldador: no sacar
          conclusiones sobre una persona con menos de {fmtNum(20)} inspecciones.
        </Nota>
      </Seccion>

      {sinUso.length > 0 && (
        <Nota tipo="aviso">
          Sin resultados cargados nunca (control no usado en cimomet-v2, sus &quot;pendientes&quot; son solo filas creadas):{' '}
          {sinUso.map((p) => p.label).join(', ')}. Falta además registrar las <b>horas de reparación</b> para pasar el
          retrabajo a horas o pesos.
        </Nota>
      )}
    </>
  )
}
