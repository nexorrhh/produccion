import { useEffect, useState } from 'react'
import { useCitacionesPasadas } from './hooks/useCitacionesPasadas'
import { useAvanceOperativo } from './hooks/useAvanceOperativo'
import { TarjetaOt } from './components/TarjetaOt'
import './avance.css'

function fechaLarga(fechaISO) {
  return new Date(fechaISO + 'T00:00:00').toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

// PRELIMINAR: cruza a quién se citó a cada OT en un operativo con lo que se
// cargó de avance en cimomet-v2 antes y después. No es preciso porque el
// avance no se carga en el día — sirve para ver si "se nota" el operativo.
export function AvanceOperativo() {
  const { citaciones, cargando, error } = useCitacionesPasadas()
  const [citacionId, setCitacionId] = useState(null)

  useEffect(() => {
    if (!citacionId && citaciones.length) setCitacionId(citaciones[0].id)
  }, [citaciones, citacionId])

  const citacion = citaciones.find((c) => c.id === citacionId) || null
  const { cargando: cargandoAvance, error: errorAvance, resultado } = useAvanceOperativo(citacion)

  if (cargando) return <div className="av-vacio">Cargando operativos…</div>
  if (error) return <div className="av-error">{error}</div>
  if (!citaciones.length) return <div className="av-vacio">Todavía no hay operativos realizados.</div>

  return (
    <div className="av-root">
      <div className="av-barra">
        <label className="av-label">
          Operativo
          <select value={citacionId || ''} onChange={(e) => setCitacionId(Number(e.target.value) || e.target.value)}>
            {citaciones.map((c) => (
              <option key={c.id} value={c.id}>
                {fechaLarga(c.fecha)} · {c.tipo} · {c.citacion_detalle?.[0]?.count ?? '?'} citados
              </option>
            ))}
          </select>
        </label>
        <span className="av-preliminar">Preliminar</span>
      </div>

      <div className="av-aviso">
        Cómo leerlo: cimomet-v2 guarda solo el <b>último</b> % cargado de cada unidad y el avance no se carga el mismo
        día en que se hace. Por eso no se compara viernes contra lunes: se toma el ritmo de los 5 días hábiles previos y
        se lo compara con todo lo cargado desde el operativo hasta hoy (máximo 7 días). Si una unidad se volvió a tocar
        después, su avance queda en el último día que se cargó. No contempla feriados.
      </div>

      {cargandoAvance && <div className="av-vacio">Cruzando citación con avances de cimomet-v2…</div>}
      {errorAvance && <div className="av-error">{errorAvance}</div>}

      {resultado && (
        <>
          {resultado.porOt.length === 0 && (
            <div className="av-vacio">En este operativo no se cargó OT para ningún citado — no hay nada que cruzar.</div>
          )}

          {resultado.porOt.map((d) => (
            <TarjetaOt key={d.ot.id} datos={d} />
          ))}

          {resultado.otsNoEncontradas.length > 0 && (
            <div className="av-error">
              OT citadas que no se encontraron en cimomet-v2: {resultado.otsNoEncontradas.join(', ')}
            </div>
          )}

          {resultado.sinOt.length > 0 && (
            <div className="av-sin-ot">
              <b>{resultado.sinOt.length} citados sin OT</b> (no entran en el análisis):{' '}
              {resultado.sinOt.map((c) => `${c.nombre} (${c.puesto})`).join(' · ')}
            </div>
          )}
        </>
      )}
    </div>
  )
}
