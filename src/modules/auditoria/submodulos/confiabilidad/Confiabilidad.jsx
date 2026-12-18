import { Barra, EstadoChip, Nota, Seccion, TablaWrap } from '../../componentes/Basicos'
import { fmtFecha, fmtNum } from '../../indicadores/formato'

export function Confiabilidad({ ind }) {
  const { general, estado, indicadores } = ind.confiabilidad
  const maestros = indicadores.find((i) => i.clave === 'maestros')
  const dias = indicadores.find((i) => i.clave === 'dias')

  return (
    <>
      <Seccion
        titulo="Índice de confiabilidad de los datos"
        descripcion="Antes de mirar cualquier otro tablero: ¿se está cargando bien y a tiempo? Cada punto se puede mejorar con disciplina de carga, sin sistemas nuevos."
        acciones={
          <div className="au-indice">
            <span className="au-indice-valor">{general == null ? '—' : fmtNum(general)}</span>
            <span className="au-indice-de">/100</span>
            <EstadoChip estado={estado} />
          </div>
        }
      >
        <div className="au-conf-lista">
          {indicadores.map((i) => (
            <div key={i.clave} className="au-conf-item">
              <div className="au-conf-cabecera">
                <span className="au-conf-titulo">{i.titulo}</span>
                <EstadoChip estado={i.estado} texto={i.puntaje == null ? 'Sin dato' : fmtNum(i.puntaje) + '/100'} />
              </div>
              <Barra valor={(i.puntaje || 0) / 100} titulo={`${i.titulo}: ${fmtNum(i.puntaje)} de 100`} />
              <div className="au-conf-valor">{i.valor}</div>
              <div className="au-conf-expl">{i.explicacion}</div>
            </div>
          ))}
        </div>
      </Seccion>

      {dias?.detalle?.length > 0 && (
        <Seccion titulo="Días con gente trabajando y sin ninguna carga de avance">
          <p className="au-seccion-desc">{dias.detalle.map(fmtFecha).join(' · ')}</p>
        </Seccion>
      )}

      {maestros?.detalle?.length > 0 && (
        <Seccion titulo="Datos que faltan en las OT activas" descripcion="Sin estos datos, Entregas y Horas no se pueden calcular para esa OT.">
          <TablaWrap>
            <thead>
              <tr>
                <th>OT</th>
                <th>Fecha comprometida</th>
                <th>Pesos de piezas</th>
                <th>Horas cotizadas</th>
                <th>Cotización comercial</th>
              </tr>
            </thead>
            <tbody>
              {maestros.detalle.map((c) => (
                <tr key={c.ot.id}>
                  <td>
                    {c.ot.etiqueta}
                    {c.ot.cliente ? ` — ${c.ot.cliente}` : ''}
                  </td>
                  {[c.fecha, c.peso, c.horasCot, c.cotizacion].map((ok, i) => (
                    <td key={i}>
                      <EstadoChip estado={ok ? 'bien' : 'critico'} texto={ok ? 'Cargado' : 'Falta'} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </TablaWrap>
          <Nota>
            La cotización se vincula por el campo &quot;OT&quot; del tablero comercial. La fecha comprometida es{' '}
            <i>fecha de entrega global</i> o, si está vacía, <i>fecha potencial</i> de la OT en cimomet-v2.
          </Nota>
        </Seccion>
      )}
    </>
  )
}
