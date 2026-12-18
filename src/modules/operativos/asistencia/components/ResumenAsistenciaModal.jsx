import { useEffect } from 'react'
import { ChipAsistencia, MarcasAsistencia } from './IndicadorAsistencia'
import { REGLAS_ASISTENCIA } from '../lib/reglasAsistencia'
import '../asistencia.css'

function Grupo({ explicacion, estado, personas }) {
  if (!personas.length) return null
  return (
    <div className={'asis-grupo asis-grupo-' + estado}>
      <div className="asis-grupo-titulo">
        <ChipAsistencia estado={estado} />
        <span>
          {personas.length} {personas.length === 1 ? 'persona' : 'personas'} — {explicacion}
        </span>
      </div>
      <div className="asis-grupo-lista">
        {personas.map((p) => (
          <div className="asis-fila" key={p.k}>
            <div className="asis-fila-info">
              <div className="asis-fila-nombre">{p.nombre}</div>
              <div className="asis-fila-puesto">{p.puesto || '—'}</div>
            </div>
            <MarcasAsistencia historial={p.asistencia.historial} conFechas />
          </div>
        ))}
      </div>
    </div>
  )
}

// Resumen de asistencia de los citados, antes de aprobar. Solo avisa: no
// saca a nadie del listado. "Volver" cierra sin aprobar para poder
// corregir la citación; "Aprobar y enviar" sigue con la aprobación normal.
export function ResumenAsistenciaModal({ fechaTexto, personas, cargando, error, onCancelar, onAprobar }) {
  useEffect(() => {
    function alTeclear(ev) {
      if (ev.key === 'Escape') onCancelar()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onCancelar])

  const r = REGLAS_ASISTENCIA
  const de = (estado) => personas.filter((p) => p.asistencia.estado === estado)
  const criticos = de('critico')
  const regulares = de('regular')
  const ok = de('ok')
  const sinHistorial = de('sin_historial')

  return (
    <div className="asis-overlay" onClick={onCancelar}>
      <div className="asis-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="asis-header">
          <div className="asis-titulo">Antes de aprobar · {fechaTexto}</div>
          <div className="asis-sub">
            Asistencia de cada citado en sus últimas {r.ultimasCitaciones} citaciones, de la más vieja a la más
            reciente (✓ vino · ✕ faltó). Solo es un aviso: no saca a nadie del listado.
          </div>
        </div>

        {cargando ? (
          <div className="asis-vacio">Cargando historial de asistencia…</div>
        ) : error ? (
          <div className="asis-error">No se pudo leer el historial de asistencia ({error}). Podés aprobar igual.</div>
        ) : (
          <>
            <div className="asis-resumen">
              <b>{personas.length}</b> citados · <span className="asis-n-critico">{criticos.length} críticos</span> ·{' '}
              <span className="asis-n-regular">{regulares.length} regulares</span> · {ok.length} sin problemas
              {sinHistorial.length > 0 && <> · {sinHistorial.length} sin historial</>}
            </div>

            <div className="asis-cuerpo">
              <Grupo
                estado="critico"
                explicacion={`faltaron ${r.faltasCritico} o más veces`}
                personas={criticos}
              />
              <Grupo
                estado="regular"
                explicacion={`faltaron ${r.faltasRegular === 1 ? '1 vez' : r.faltasRegular + ' veces'}`}
                personas={regulares}
              />
              {!criticos.length && !regulares.length && (
                <div className="asis-todo-bien">Ninguno de los citados faltó en sus últimas citaciones.</div>
              )}
              {sinHistorial.length > 0 && (
                <div className="asis-sin-historial">
                  <b>Sin historial</b> (primera vez que se los cita, o sin asistencia marcada):{' '}
                  {sinHistorial.map((p) => p.nombre).join(' · ')}
                </div>
              )}
            </div>
          </>
        )}

        <div className="asis-acciones">
          <button type="button" className="btn" onClick={onCancelar}>
            Volver y revisar el listado
          </button>
          <button type="button" className="btn btn-green" onClick={onAprobar}>
            Aprobar y enviar
          </button>
        </div>
      </div>
    </div>
  )
}
