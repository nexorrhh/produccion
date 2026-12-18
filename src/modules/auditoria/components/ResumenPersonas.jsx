import { SECTORES } from '../lib/fuentesAuditoria'

const LABEL = new Map(SECTORES.map((s) => [s.key, s.label]))

function kg(n) {
  return Math.round(n).toLocaleString('es-AR')
}

// Indicadores del día por persona en Armado y Soldadura: unidades que
// avanzó, cuántas cerró en 100% y kilos (repartidos si había más de uno
// asignado a la misma pieza). "Sin asignar" = avances que nadie tenía
// asignados en ese momento — es justamente lo que hay que controlar.
export function ResumenPersonas({ resumen, modo, cargando }) {
  if (cargando) return null

  const filas = [...resumen].sort((a, b) => {
    if (a.sinAsignar !== b.sinAsignar) return a.sinAsignar ? 1 : -1
    if (a.proceso !== b.proceso) return a.proceso < b.proceso ? -1 : 1
    return b.kg - a.kg
  })
  const totalKg = filas.reduce((s, r) => s + r.kg, 0)

  return (
    <section className="aud-personas">
      <div className="aud-personas-header">
        <h2 className="aud-personas-titulo">Armado y Soldadura por persona</h2>
        {filas.length > 0 && <span className="aud-personas-total">{kg(totalKg)} kg en el día</span>}
      </div>

      {modo === 'estado_actual' && (
        <div className="aud-aviso-modo">
          Kilos aproximados: cimomet-v2 todavía no guarda el historial de avances (falta correr{' '}
          <code>fix_historial_avances_produccion.sql</code>). Por ahora solo se cuentan los kg de las unidades que
          quedaron en 100% este día; un avance parcial (ej. 0→50%) aparece pero sin kg, y si después se volvió a tocar
          otro día, deja de verse acá.
        </div>
      )}

      {filas.length === 0 ? (
        <div className="aud-sector-sin-eventos">No hubo avances de Armado ni Soldadura este día.</div>
      ) : (
        <div className="aud-tabla-wrap">
          <table className="aud-tabla">
            <thead>
              <tr>
                <th>Persona</th>
                <th>Proceso</th>
                <th className="num">Posiciones</th>
                <th className="num">Unidades avanzadas</th>
                <th className="num">Terminadas</th>
                <th className="num">Kg</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((r) => (
                <tr key={r.personalId + '|' + r.proceso} className={r.sinAsignar ? 'sin-asignar' : ''}>
                  <td>{r.nombre}</td>
                  <td>{LABEL.get(r.proceso) || r.proceso}</td>
                  <td className="num">{r.piezas}</td>
                  <td className="num">{r.unidades}</td>
                  <td className="num">{r.terminadas}</td>
                  <td className="num">{kg(r.kg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
