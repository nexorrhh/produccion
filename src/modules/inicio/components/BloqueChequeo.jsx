import { useMemo, useState } from 'react'
import { useConsulta } from '../hooks/useConsulta'
import { cargarChequeos, cargarExentosFichada, cargarFeriados, DIAS_CHEQUEO } from '../hooks/datos'
import { hoyISO, ultimosDiasHabiles, fmtDia, fmtDiaCorto, fmtHora } from '../lib/fechas'

const hora = (h) => (h ? String(h).slice(0, 5) : '')

// Chequeo de fichadas que carga RRHH cada día (Tablero_RRHH → Novedades → Chequeo del día):
// si el de hoy ya está, quién faltó y quién llegó tarde; y el estado de los últimos días hábiles.
export function BloqueChequeo() {
  const chequeos = useConsulta(cargarChequeos, [])
  const feriados = useConsulta(cargarFeriados, [])
  // Si falla, solo se pierde la aclaración de a quién no se cuenta.
  const exentos = useConsulta(cargarExentosFichada, [])

  const porFecha = useMemo(() => {
    const m = new Map()
    chequeos.data.forEach((f) => {
      if (!m.has(f.fecha)) m.set(f.fecha, [])
      m.get(f.fecha).push(f)
    })
    return m
  }, [chequeos.data])

  // Si fallan los feriados se sigue sin ellos: a lo sumo un feriado figura "sin cargar".
  const feriadosSet = useMemo(() => new Set((feriados.data || []).map((f) => f.fecha)), [feriados.data])
  const dias = useMemo(() => ultimosDiasHabiles(DIAS_CHEQUEO, feriadosSet), [feriadosSet])
  const hoy = hoyISO()
  // El día que se muestra en detalle: hoy si ya está cargado; si no, el último cargado.
  const ultimoCargado = dias.find((d) => porFecha.has(d)) || [...porFecha.keys()].sort().pop() || null
  const [elegido, setElegido] = useState(null)
  const diaDetalle = elegido || ultimoCargado

  if (!chequeos.listo || !feriados.listo) return <Bloque><p className="ini-gris">Cargando chequeo del día…</p></Bloque>
  if (chequeos.error) return <Bloque><p className="ini-error">No se pudo leer el chequeo del día: {chequeos.error}</p></Bloque>

  const hoyCargado = porFecha.has(hoy)
  const hoyHabil = dias[0] === hoy

  return (
    <Bloque>
      <div className={'ini-estado ' + (hoyCargado ? 'ini-estado-ok' : hoyHabil ? 'ini-estado-falta' : '')}>
        {hoyCargado ? (
          <>
            <b>El chequeo de hoy ({fmtDia(hoy)}) ya está cargado.</b> <Guardado filas={porFecha.get(hoy)} />
          </>
        ) : hoyHabil ? (
          <b>RRHH todavía no cargó el chequeo de hoy ({fmtDia(hoy)}).</b>
        ) : (
          <b>Hoy no es día hábil.</b>
        )}
      </div>

      <div className="ini-dias" role="group" aria-label="Últimos días hábiles">
        {dias.map((d) => {
          const filas = porFecha.get(d)
          const faltaron = filas ? filas.filter((f) => f.estado === 'falto').length : 0
          return (
            <button
              key={d}
              type="button"
              className={'ini-dia' + (filas ? ' ini-dia-ok' : ' ini-dia-falta') + (d === diaDetalle ? ' ini-dia-activo' : '')}
              onClick={() => filas && setElegido(d)}
              disabled={!filas}
              title={filas ? 'Ver el detalle de ese día' : 'Sin chequeo cargado'}
            >
              <span>{fmtDiaCorto(d)}</span>
              <small>{filas ? (faltaron ? `${faltaron} falt${faltaron === 1 ? 'ó' : 'aron'}` : 'sin faltas') : 'sin cargar'}</small>
            </button>
          )
        })}
      </div>

      {diaDetalle && porFecha.has(diaDetalle) ? (
        <Detalle fecha={diaDetalle} filas={porFecha.get(diaDetalle)} esHoy={diaDetalle === hoy} exentos={exentos.data} />
      ) : (
        <p className="ini-gris">Todavía no hay chequeos cargados en los últimos días.</p>
      )}
    </Bloque>
  )
}

function Bloque({ children }) {
  return (
    <section className="ini-bloque">
      <h2 className="ini-bloque-titulo">Chequeo del día</h2>
      {children}
    </section>
  )
}

function Guardado({ filas }) {
  const ultimo = filas.reduce((a, f) => (!a || (f.actualizado_en || '') > (a.actualizado_en || '') ? f : a), null)
  if (!ultimo?.actualizado_en) return null
  return (
    <span className="ini-gris">
      Guardado a las {fmtHora(ultimo.actualizado_en)}
      {ultimo.revisado_por ? ` por ${ultimo.revisado_por}` : ''}.
    </span>
  )
}

function Detalle({ fecha, filas, esHoy, exentos }) {
  const faltaron = filas.filter((f) => f.estado === 'falto').sort((a, b) => a.apellido_y_nombre.localeCompare(b.apellido_y_nombre))
  const vinieron = filas.filter((f) => f.estado === 'vino')
  const tarde = vinieron.filter((f) => f.tarde).sort((a, b) => hora(b.hora_llegada).localeCompare(hora(a.hora_llegada)))
  const noEsperados = filas.filter((f) => f.estado === 'no_corresponde' || f.estado === 'vacaciones').length
  const motivos = [...new Set(exentos.map((e) => e.motivo).filter(Boolean))].join(', ')

  return (
    <div className="ini-detalle">
      <p className="ini-detalle-titulo">
        {esHoy ? 'Hoy' : fmtDia(fecha)}, de <b>{filas.length}</b> personas: {noEsperados} no se esperaban (vacaciones,
        licencia, etc.) y se esperaban <b>{filas.length - noEsperados}</b> → <b>{vinieron.length}</b> vinieron ·{' '}
        <b className="ini-rojo">{faltaron.length}</b> faltaron · <b>{tarde.length}</b> llegaron tarde
      </p>
      {exentos.length > 0 && (
        <p className="ini-nota">
          No se cuentan {exentos.length} persona{exentos.length === 1 ? '' : 's'} que no fichan
          {motivos ? ` (${motivos})` : ''}: {exentos.map((e) => e.nombre).join(' · ')}.
        </p>
      )}
      <div className="ini-columnas">
        <div>
          <p className="ini-sub">Faltaron</p>
          {faltaron.length ? (
            <ul className="ini-lista">
              {faltaron.map((f) => (
                <li key={f.empresa + f.legajo}>
                  <b>{f.apellido_y_nombre}</b> <span className="ini-gris">· {f.desc_puesto || '—'}</span>
                  {f.motivo && <span className="ini-motivo">{f.motivo}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="ini-gris">Nadie.</p>
          )}
        </div>
        <div>
          <p className="ini-sub">Llegaron tarde</p>
          {tarde.length ? (
            <ul className="ini-lista">
              {tarde.map((f) => (
                <li key={f.empresa + f.legajo}>
                  <b>{f.apellido_y_nombre}</b> <span className="ini-gris">· {f.desc_puesto || '—'}</span>
                  <span className="ini-hora">{hora(f.hora_llegada)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ini-gris">Nadie.</p>
          )}
        </div>
      </div>
    </div>
  )
}
