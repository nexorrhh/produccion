import { Link } from 'react-router-dom'
import { useConsulta } from '../hooks/useConsulta'
import { cargarOperativos } from '../hooks/datos'
import { fmtDiaLargo, proximoSabado } from '../lib/fechas'

const ESTADO = {
  pendiente_validacion: { texto: 'Pendiente de validar', clase: 'ini-chip-amarillo' },
  validada: { texto: 'Validado', clase: 'ini-chip-verde' },
  rechazada: { texto: 'Rechazado', clase: 'ini-chip-rojo' },
}

const convocado = (d) => d.situacion !== 'No convocado' && (d.turno_manana || d.turno_tarde)

// El próximo operativo (o aviso de que falta cargarlo) y la asistencia de los últimos.
export function BloqueOperativos() {
  const ops = useConsulta(cargarOperativos, { proximos: [], ultimos: [] })

  return (
    <section className="ini-bloque">
      <h2 className="ini-bloque-titulo">
        Operativos <Link className="ini-link" to="/operativos">Ir a Operativos →</Link>
      </h2>
      {!ops.listo ? (
        <p className="ini-gris">Cargando operativos…</p>
      ) : ops.error ? (
        <p className="ini-error">No se pudieron leer los operativos: {ops.error}</p>
      ) : (
        <>
          <Proximos proximos={ops.data.proximos} />
          <Ultimos ultimos={ops.data.ultimos} />
        </>
      )}
    </section>
  )
}

function Proximos({ proximos }) {
  const sabado = proximoSabado()
  const haySabado = proximos.some((c) => c.fecha === sabado)
  return (
    <div className="ini-ops-proximos">
      {!haySabado && (
        <div className="ini-estado ini-estado-falta">
          <b>Todavía no se cargó el operativo del {fmtDiaLargo(sabado)}.</b>
        </div>
      )}
      {proximos.map((c) => {
        const est = ESTADO[c.estado] || { texto: c.estado || 'Sin estado', clase: '' }
        const convocados = (c.citacion_detalle || []).filter(convocado).length
        return (
          <div key={c.id} className="ini-op">
            <div>
              <b className="ini-op-fecha">{fmtDiaLargo(c.fecha)}</b>
              <span className="ini-gris"> · {convocados} convocados</span>
              <div className="ini-gris ini-op-quien">
                {c.creado_por_nombre ? `Cargado por ${c.creado_por_nombre}` : ''}
                {c.validado_por_nombre ? ` · validado por ${c.validado_por_nombre}` : ''}
              </div>
              {c.estado === 'rechazada' && c.comentario_rechazo && <div className="ini-motivo">{c.comentario_rechazo}</div>}
            </div>
            <span className={'ini-chip ' + est.clase}>{est.texto}</span>
          </div>
        )
      })}
    </div>
  )
}

function Ultimos({ ultimos }) {
  if (!ultimos.length) return null
  return (
    <div>
      <p className="ini-sub">Asistencia de los últimos operativos</p>
      <table className="ini-tabla">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Convocados</th>
            <th>Vinieron</th>
            <th>Faltaron</th>
            <th>Cumplimiento</th>
          </tr>
        </thead>
        <tbody>
          {ultimos.map((u) => (
            <tr key={u.fecha}>
              <td>{fmtDiaLargo(u.fecha)}</td>
              <td>{u.convocados}</td>
              <td>{u.presentes}</td>
              <td className={u.ausentes ? 'ini-rojo' : ''}>{u.ausentes}</td>
              <td>
                <b>{Math.round(Number(u.pct_cumplimiento) || 0)}%</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
