import { useState } from 'react'
import { useEventosAuditoria } from '../../hooks/useEventosAuditoria'
import { useProduccionDia } from '../../hooks/useProduccionDia'
import { VistaDia } from '../../components/VistaDia'
import { ResumenPersonas } from '../../components/ResumenPersonas'
import { ErroresFuentes } from '../../components/ErroresFuentes'

function hoyISO() {
  return new Date().toISOString().slice(0, 10)
}

function sumarDias(fechaISO, n) {
  const d = new Date(fechaISO + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function fechaLarga(fechaISO) {
  return new Date(fechaISO + 'T00:00:00').toLocaleDateString('es-AR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

// Registro diario de uso de cimomet-v2 por sector (la vista original del
// módulo). Un día a la vez, se navega con las flechas.
export function UsoDiario() {
  const [fecha, setFecha] = useState(hoyISO)
  const { eventos, erroresPorFuente, cargando, recargar } = useEventosAuditoria({ fecha })
  const prod = useProduccionDia({ fecha })
  const esHoy = fecha === hoyISO()
  const cargandoTodo = cargando || prod.cargando
  const recargarTodo = () => {
    recargar()
    prod.recargar()
  }

  return (
    <>
      <div className="aud-nav-dia">
        <button type="button" className="btn" onClick={() => setFecha((f) => sumarDias(f, -1))}>
          ← Día anterior
        </button>
        <div className="aud-fecha-actual">
          <input type="date" value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} />
          <span className="aud-fecha-label">
            {fechaLarga(fecha)}
            {esHoy ? ' · Hoy' : ''}
          </span>
        </div>
        <button type="button" className="btn" onClick={() => setFecha((f) => sumarDias(f, 1))} disabled={esHoy}>
          Día siguiente →
        </button>
        {!esHoy && (
          <button type="button" className="btn btn-ghost" onClick={() => setFecha(hoyISO())}>
            Volver a hoy
          </button>
        )}
        <button type="button" className="btn aud-btn-actualizar" onClick={recargarTodo} disabled={cargandoTodo}>
          {cargandoTodo ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>

      <ErroresFuentes errores={[...prod.errores, ...erroresPorFuente]} />

      <VistaDia eventos={[...prod.eventos, ...eventos]} cargando={cargandoTodo} />

      <ResumenPersonas resumen={prod.resumen} modo={prod.modo} cargando={cargandoTodo} />
    </>
  )
}
