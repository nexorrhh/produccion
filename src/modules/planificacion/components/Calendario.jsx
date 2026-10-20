import { useMemo, useState } from 'react'
import { useAuth } from '../../../app/auth/useAuth'
import { MESES, hoyISO, diasHabilesDelMes, fmtFecha, diaSemana } from '../lib/calendario'
import { guardarFeriado, borrarFeriado } from '../hooks/datos'

const FORM_VACIO = { fecha: '', descripcion: '', tipo: 'empresa' }

export function Calendario({ feriados, feriadosSet, recargarFeriados, mostrarToast }) {
  const { user } = useAuth()
  const anioActual = Number(hoyISO().slice(0, 4))
  const [anio, setAnio] = useState(anioActual)
  const [form, setForm] = useState(FORM_VACIO)
  const [guardando, setGuardando] = useState(false)

  const anios = useMemo(() => {
    const set = new Set([anioActual, anioActual + 1, ...feriados.map((f) => Number(f.fecha.slice(0, 4)))])
    return [...set].sort()
  }, [feriados, anioActual])

  const meses = useMemo(
    () =>
      MESES.map((nombre, i) => {
        const periodo = `${anio}-${String(i + 1).padStart(2, '0')}`
        return {
          periodo,
          nombre,
          habiles: diasHabilesDelMes(periodo, feriadosSet).length,
          feriados: feriados.filter((f) => f.fecha.slice(0, 7) === periodo),
        }
      }),
    [anio, feriados, feriadosSet]
  )

  const totalHabiles = meses.reduce((s, m) => s + m.habiles, 0)

  async function handleAgregar(e) {
    e.preventDefault()
    if (!form.fecha || !form.descripcion.trim()) {
      mostrarToast('Completá fecha y descripción', 'error')
      return
    }
    setGuardando(true)
    try {
      await guardarFeriado(form, user)
      await recargarFeriados()
      mostrarToast('Feriado guardado', 'ok')
      setForm(FORM_VACIO)
    } catch (err) {
      mostrarToast(err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  async function handleBorrar(f) {
    if (!confirm(`¿Quitar "${f.descripcion}" (${fmtFecha(f.fecha)})?`)) return
    try {
      await borrarFeriado(f.fecha)
      await recargarFeriados()
      mostrarToast('Feriado quitado', 'ok')
    } catch (err) {
      mostrarToast(err.message, 'error')
    }
  }

  return (
    <div className="pf-calendario">
      <form className="pf-form-feriado" onSubmit={handleAgregar}>
        <input
          type="date"
          className="pf-select"
          value={form.fecha}
          onChange={(e) => setForm({ ...form, fecha: e.target.value })}
        />
        <input
          className="pf-input"
          placeholder="Descripción (ej. Puente turístico)"
          value={form.descripcion}
          onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
        />
        <select className="pf-select" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
          <option value="empresa">No se trabaja (empresa)</option>
          <option value="nacional">Feriado nacional</option>
        </select>
        <button type="submit" className="btn btn-primary" disabled={guardando}>
          {guardando ? 'Guardando…' : '+ Agregar día no laborable'}
        </button>
      </form>

      <div className="pf-filtros">
        <div className="pf-pills">
          {anios.map((a) => (
            <button key={a} className={a === anio ? 'active' : ''} onClick={() => setAnio(a)}>
              {a}
            </button>
          ))}
        </div>
        <span className="pf-gris">
          {totalHabiles} días hábiles (lunes a viernes) en {anio}
        </span>
      </div>

      <div className="pf-meses-grid">
        {meses.map((m) => (
          <div className="pf-mes-card" key={m.periodo}>
            <div className="pf-mes-header">
              <b>{m.nombre}</b>
              <span className="pf-mes-habiles">{m.habiles} hábiles</span>
            </div>
            {m.feriados.length === 0 ? (
              <div className="pf-gris pf-mes-vacio">Sin feriados</div>
            ) : (
              <ul className="pf-mes-feriados">
                {m.feriados.map((f) => {
                  const finde = diaSemana(f.fecha) === 0 || diaSemana(f.fecha) === 6
                  return (
                    <li key={f.fecha} className={finde ? 'pf-feriado-finde' : ''}>
                      <span className="pf-feriado-fecha">{fmtFecha(f.fecha)}</span>
                      <span className="pf-feriado-desc">
                        {f.descripcion}
                        {f.tipo === 'empresa' && <span className="pf-chip-empresa">empresa</span>}
                        {finde && <span className="pf-gris"> · cae fin de semana</span>}
                      </span>
                      <button className="pf-btn-quitar" title="Quitar" onClick={() => handleBorrar(f)}>
                        ✕
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
