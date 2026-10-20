import { useMemo } from 'react'
import { useAuth } from '../../../app/auth/useAuth'
import { pendientesPorOperacion, normOperacion } from '../lib/carga'
import { fmtHs } from '../lib/formato'
import { guardarEquivalencia } from '../hooks/datos'

const EXTERNO = '__externo__'

export function Equivalencias({ equivalencias, recargarEquivalencias, cargaOts, empleados, mostrarToast }) {
  const { user } = useAuth()

  const puestos = useMemo(() => [...new Set(empleados.map((e) => e.desc_puesto).filter(Boolean))].sort(), [empleados])

  const filas = useMemo(() => {
    const pendientePorOp = new Map()
    pendientesPorOperacion(cargaOts).forEach((f) => {
      pendientePorOp.set(f.operacion, (pendientePorOp.get(f.operacion) || 0) + f.pendiente)
    })
    const eqPorOp = new Map(equivalencias.map((e) => [e.operacion, e]))
    const ops = new Set([...pendientePorOp.keys(), ...equivalencias.map((e) => e.operacion)])
    return [...ops]
      .map((operacion) => {
        const eq = eqPorOp.get(operacion)
        return {
          operacion,
          pendiente: pendientePorOp.get(operacion) || 0,
          valor: eq?.externo ? EXTERNO : eq?.puesto || '',
        }
      })
      // Sin asignar primero (es lo que hay que resolver), después por carga.
      .sort((a, b) => (b.valor === '') - (a.valor === '') || b.pendiente - a.pendiente)
  }, [cargaOts, equivalencias])

  async function handleCambiar(operacion, valor) {
    try {
      await guardarEquivalencia(
        { operacion: normOperacion(operacion), puesto: valor === EXTERNO ? null : valor, externo: valor === EXTERNO },
        user
      )
      await recargarEquivalencias()
      mostrarToast('Equivalencia guardada', 'ok')
    } catch (err) {
      mostrarToast(err.message, 'error')
    }
  }

  return (
    <div className="pf-equivalencias">
      <p className="pf-seccion-sub">
        Qué puesto hace cada operación del presupuesto de horas de cimomet-v2. Con esto se cruza la carga de las OTs
        contra la capacidad de cada puesto. Las operaciones externas no consumen capacidad propia.
      </p>
      <table className="pf-tabla">
        <thead>
          <tr>
            <th>Operación</th>
            <th>Pendiente en OTs vigentes</th>
            <th>Lo hace</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.operacion} className={f.valor === '' ? 'pf-fila-sin-asignar' : ''}>
              <td>
                <b>{f.operacion}</b>
              </td>
              <td>{f.pendiente > 0 ? fmtHs(f.pendiente) : <span className="pf-gris">—</span>}</td>
              <td>
                <select className="pf-select" value={f.valor} onChange={(e) => handleCambiar(f.operacion, e.target.value)}>
                  <option value="">Sin asignar</option>
                  <option value={EXTERNO}>Externo (no consume capacidad propia)</option>
                  {f.valor && f.valor !== EXTERNO && !puestos.includes(f.valor) && (
                    <option value={f.valor}>{f.valor} (sin personal activo)</option>
                  )}
                  {puestos.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
