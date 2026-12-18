import { ESTADOS_ASISTENCIA } from '../lib/reglasAsistencia'
import { fechaCorta } from '../lib/clasificarAsistencia'
import '../asistencia.css'

// Marcas de las últimas citaciones, de la más vieja a la más reciente.
// conFechas: muestra la fecha debajo de cada marca (para la ventana de
// aprobación); si no, la fecha queda en el tooltip.
export function MarcasAsistencia({ historial, conFechas = false }) {
  if (!historial.length) return null
  return (
    <span className={'asis-marcas' + (conFechas ? ' con-fechas' : '')}>
      {historial.map((h) => {
        const texto = `${h.tipo || 'Operativo'} ${fechaCorta(h.fecha)}: ${h.presente ? 'vino' : 'faltó'}`
        return (
          <span key={h.fecha} className="asis-marca" title={texto}>
            <span className={h.presente ? 'asis-vino' : 'asis-falto'} aria-label={texto}>
              {h.presente ? '✓' : '✕'}
            </span>
            {conFechas && <span className="asis-marca-fecha">{fechaCorta(h.fecha)}</span>}
          </span>
        )
      })}
    </span>
  )
}

export function ChipAsistencia({ estado }) {
  return <span className={'asis-chip asis-' + estado}>{ESTADOS_ASISTENCIA[estado].label}</span>
}

// Lo que va al lado de cada nombre en la tabla de Citar.
export function IndicadorAsistencia({ asistencia, cargando }) {
  if (cargando) return <span className="asis-cargando">…</span>
  return (
    <span className="asis-indicador">
      <ChipAsistencia estado={asistencia.estado} />
      <MarcasAsistencia historial={asistencia.historial} />
    </span>
  )
}
