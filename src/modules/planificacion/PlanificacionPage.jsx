import { useState } from 'react'
import { usePlanificacionDatos } from './hooks/usePlanificacionDatos'
import { Capacidad } from './components/Capacidad'
import { Calendario } from './components/Calendario'
import { HorasSinOT } from './components/HorasSinOT'
import { Loader } from '../../app/components/Loader'
import { Toast } from '../../app/components/Toast'
import './planificacion.css'

const TABS = [
  { key: 'capacidad', label: 'Capacidad' },
  { key: 'calendario', label: 'Calendario' },
  { key: 'sin-ot', label: 'Horas sin OT' },
]

// Planificación de horas: capacidad proyectada por puesto y mes (jornada
// real de cada persona según Tango, feriados, ausentismo histórico). Los
// feriados (tabla propia) se editan desde acá. Las pestañas "Carga vs
// capacidad" y "Equivalencias" se sacaron a pedido (dic-2026); su código
// queda en el historial de git.
export function PlanificacionPage() {
  const datos = usePlanificacionDatos()
  const [vista, setVista] = useState('capacidad')
  const [toast, setToast] = useState(null)

  function mostrarToast(msg, tipo = '') {
    setToast({ msg, tipo })
    setTimeout(() => setToast(null), 3000)
  }

  return (
    <div className="wrap">
      <div className="pf-tabs">
        {TABS.map((t) => (
          <button key={t.key} className={vista === t.key ? 'active' : ''} onClick={() => setVista(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {datos.cargandoInicial ? (
        <Loader texto="Calculando capacidad…" />
      ) : datos.errorBloqueante ? (
        <div className="pf-error">No se pudieron cargar los datos: {datos.errorBloqueante}</div>
      ) : (
        <div key={vista} className="app-fade">
          {datos.errorConfig && (
            <div className="pf-error pf-aviso-config">
              No se pudieron leer los feriados ({datos.errorConfig}). ¿Ya se corrió la migración 0018 en Supabase?
              Mientras tanto se calcula sin feriados.
            </div>
          )}
          {vista === 'capacidad' && (
            <Capacidad
              empleados={datos.empleados}
              mapaClasif={datos.mapaClasif}
              resolverJornada={datos.resolverJornada}
              ausentismo={datos.ausentismo}
              real={datos.real}
              ultimaFechaHoras={datos.ultimaFechaHoras}
              feriados={datos.feriados}
              feriadosSet={datos.feriadosSet}
            />
          )}
          {vista === 'calendario' && (
            <Calendario
              feriados={datos.feriados}
              feriadosSet={datos.feriadosSet}
              recargarFeriados={datos.recargarFeriados}
              mostrarToast={mostrarToast}
            />
          )}
          {vista === 'sin-ot' && (
            <HorasSinOT
              empleados={datos.empleados}
              todosEmpleados={datos.todosEmpleados}
              mapaClasif={datos.mapaClasif}
              resolverJornada={datos.resolverJornada}
              ausentismo={datos.ausentismo}
              feriadosSet={datos.feriadosSet}
              mostrarToast={mostrarToast}
            />
          )}
        </div>
      )}

      <Toast toast={toast} />
    </div>
  )
}
