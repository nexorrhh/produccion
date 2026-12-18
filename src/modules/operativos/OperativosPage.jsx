import { useMemo, useState } from 'react'
import { SetupBar, diaDeFecha, tipoSugerido } from './components/SetupBar'
import { Toolbar } from './components/Toolbar'
import { OperativosTable } from './components/OperativosTable'
import { ActionBar } from './components/ActionBar'
import { NotificacionesModal } from './components/NotificacionesModal'
import { Toast } from '../../app/components/Toast'
import { AnalisisOperativos } from './analisis/AnalisisOperativos'
import { ValidacionOperativos } from './validacion/ValidacionOperativos'
import { AvanceOperativo } from './avance/AvanceOperativo'
import { ResumenAsistenciaModal } from './asistencia/components/ResumenAsistenciaModal'
import { useHistorialAsistencia } from './asistencia/hooks/useHistorialAsistencia'
import { asistenciaDe } from './asistencia/lib/clasificarAsistencia'
import { ESTADOS_ASISTENCIA } from './asistencia/lib/reglasAsistencia'
import { useOperativosData } from './hooks/useOperativosData'
import { useCitacionDeFecha } from './hooks/useCitacionDeFecha'
import { useOt } from './hooks/useOt'
import { useAuth } from '../../app/auth/useAuth'
import { key, tipoPago } from './lib/clasificacion'
import { generarPdfListadoConvocados } from './lib/pdfListadoConvocados'
import { puedeValidar, esVistaAdmin, puedeReenviarListado } from './lib/permisos'
import { supabase } from '../../app/supabaseClient'
import './operativos.css'

function proximoSabado() {
  const hoy = new Date()
  const diasHastaSabado = (6 - hoy.getDay() + 7) % 7 || 7
  const prox = new Date(hoy)
  prox.setDate(hoy.getDate() + diasHastaSabado)
  return prox.toISOString().split('T')[0]
}

export function OperativosPage() {
  const { user } = useAuth()
  const { empleados, cumplimiento, mapaClasif, status, statusText } = useOperativosData()

  const [fecha, setFecha] = useState(proximoSabado)
  const [filtros, setFiltros] = useState({ search: '', empresa: '', puesto: '', tipopago: '' })
  const [vista, setVista] = useState('todos')
  const [guardando, setGuardando] = useState(false)
  const [toast, setToast] = useState(null)
  const [vistaPrincipal, setVistaPrincipal] = useState('citar')
  const [mostrarNotificaciones, setMostrarNotificaciones] = useState(false)
  const [mostrarResumenAsistencia, setMostrarResumenAsistencia] = useState(false)
  // ots ya viene filtrada a "archivada = false" desde cimomet-v2 (useOt.js)
  const { ots: otsDisponibles } = useOt()

  const {
    seleccion,
    citacionId,
    estadoTexto,
    validacion,
    guardar,
    aprobar,
    rechazar,
    moverFecha,
    copiarUltima,
    limpiar,
    toggleCitar,
    setTurno,
    setCampo,
  } = useCitacionDeFecha(fecha, empleados)
  // Asistencia de cada persona en sus citaciones anteriores a esta fecha:
  // se muestra al lado de cada nombre y en el resumen antes de aprobar.
  const asistencia = useHistorialAsistencia(fecha)

  const dia = diaDeFecha(fecha)
  const tipo = tipoSugerido(fecha)
  const vistaAdmin = esVistaAdmin(user)
  // Los supervisores de planta solo tienen Citar — si por algún resto de
  // estado quedaran en otra pestaña, esto los vuelve a Citar sin drama.
  const vistaEfectiva = vistaAdmin ? vistaPrincipal : 'citar'

  function mostrarToast(msg, tipoToast = '') {
    setToast({ msg, tipo: tipoToast })
    setTimeout(() => setToast(null), 3000)
  }

  // Un solo campo de fecha, sin botón aparte: si ya hay una citación
  // guardada bajo la fecha actual (citacionId), cambiarla acá corrige ESA
  // MISMA citación (moverFecha) en vez de crear una nueva y dejar la
  // vieja huérfana. Si todavía no hay nada guardado, es simplemente
  // navegar a ver/crear la citación de otra fecha — ahí sí se avisa antes
  // de perder algo marcado sin guardar.
  async function handleFechaChange(v) {
    if (citacionId) {
      // Bloqueo directo, sin alternativa: no se puede mover la citación
      // cargada a una fecha que ya tiene la suya propia (autorizada o no).
      // Para ver/editar otra citación existente hay que hacerlo desde
      // Validación (o limpiar/guardar la actual primero).
      try {
        await moverFecha(v)
        setFecha(v)
      } catch (err) {
        mostrarToast('No se pudo cambiar la fecha: ' + err.message, 'error')
      }
      return
    }
    if (Object.keys(seleccion).length > 0) {
      const ok = confirm('Vas a cambiar de fecha y se va a perder lo que marcaste sin guardar. ¿Continuar?')
      if (!ok) return
    }
    setFecha(v)
  }

  const puestos = useMemo(
    () => [...new Set(empleados.map((e) => e.desc_puesto).filter(Boolean))].sort(),
    [empleados]
  )

  const counters = useMemo(() => {
    const sels = Object.values(seleccion)
    const keys = Object.keys(seleccion)
    let q = 0,
      m = 0,
      s = 0
    keys.forEach((k) => {
      const e = empleados.find((x) => key(x) === k)
      if (!e) return
      const t = tipoPago(e, mapaClasif)
      if (t === 'mensual') m++
      else if (t === 'quincenal') q++
      else s++
    })
    return {
      citados: sels.length,
      quincenal: q,
      mensual: m,
      sinClasificar: s,
      manana: sels.filter((x) => x.manana).length,
      tarde: sels.filter((x) => x.tarde).length,
    }
  }, [seleccion, empleados, mapaClasif])

  // Guardar deja la citación en "pendiente_validacion" — el mail oficial
  // recién se dispara cuando Javier/Valentín la aprueba (handleAprobar).
  async function handleGuardar() {
    setGuardando(true)
    try {
      const { detalle } = await guardar(tipo, dia, user)
      mostrarToast('Citación guardada: ' + detalle.length + ' personas — pendiente de validación', 'ok')
    } catch (err) {
      mostrarToast('Error: ' + err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  function construirDetalle() {
    return Object.keys(seleccion).map((k) => {
      const e = empleados.find((x) => key(x) === k)
      const s = seleccion[k]
      return {
        legajo: e.legajo,
        empresa: e.empresa,
        apellido_y_nombre: e.apellido_y_nombre,
        desc_puesto: e.desc_puesto,
        turno_manana: !!s.manana,
        turno_tarde: !!s.tarde,
        ot: s.ot || null,
        trabajo: s.trabajo || null,
      }
    })
  }

  function nombrePdf() {
    return `listado-convocados-${fecha}.pdf`
  }

  function handleDescargarPdf() {
    const detalle = construirDetalle()
    if (!detalle.length) {
      mostrarToast('No hay personas citadas para generar el PDF', 'error')
      return
    }
    generarPdfListadoConvocados({ fecha, dia, tipo, detalle, mapaClasif }).save(nombrePdf())
  }

  // Manda el PDF por mail vía la Edge Function. Devuelve cuántos
  // destinatarios recibieron; si falla, tira el error real de la función.
  async function enviarMailListado({ doc, cantidad, aprobadoPor }) {
    const pdfBase64 = doc.output('datauristring').split(',')[1]
    const { data, error } = await supabase.functions.invoke('enviar-listado-convocados', {
      body: { fecha, tipo, diaSemana: dia, cantidad, pdfBase64, aprobadoPor },
    })
    if (error) {
      // supabase-js solo da un mensaje genérico ("Edge Function returned
      // a non-2xx status code") — el detalle real está en el cuerpo de
      // la respuesta, que queda en error.context.
      let detalleErr = error.message
      try {
        const body = await error.context.json()
        if (body?.error) detalleErr = body.error
      } catch {
        // si el cuerpo no es JSON, nos quedamos con error.message
      }
      throw new Error(detalleErr)
    }
    return data?.enviados ?? 0
  }

  // Citados de la selección actual con su asistencia, para el resumen que
  // se muestra antes de aprobar (críticos primero).
  const citadosConAsistencia = useMemo(
    () =>
      Object.keys(seleccion)
        .map((k) => {
          const e = empleados.find((x) => key(x) === k)
          return {
            k,
            nombre: e ? e.apellido_y_nombre : k,
            puesto: e ? e.desc_puesto : null,
            asistencia: asistenciaDe(asistencia.mapa, k),
          }
        })
        .sort(
          (a, b) =>
            ESTADOS_ASISTENCIA[a.asistencia.estado].orden - ESTADOS_ASISTENCIA[b.asistencia.estado].orden ||
            b.asistencia.ausencias - a.asistencia.ausencias ||
            a.nombre.localeCompare(b.nombre)
        ),
    [seleccion, empleados, asistencia.mapa]
  )

  function handleConfirmarAprobacion() {
    setMostrarResumenAsistencia(false)
    handleAprobar()
  }

  // La aprobación (que la citación quede "validada") y el envío del mail
  // son dos pasos independientes: si el mail falla (p. ej. límite de envíos
  // del proveedor SMTP), la citación igual queda aprobada y el PDF se baja
  // automático para poder mandarlo a mano — no se debe bloquear la
  // aprobación por un problema de correo, que está fuera de nuestro control.
  async function handleAprobar() {
    setGuardando(true)
    try {
      const detalle = construirDetalle()
      const doc = generarPdfListadoConvocados({ fecha, dia, tipo, detalle, mapaClasif })

      await aprobar(user)

      try {
        const enviados = await enviarMailListado({ doc, cantidad: detalle.length, aprobadoPor: user.nombre_apellido })
        mostrarToast('Listado aprobado y enviado a ' + enviados + ' destinatario(s)', 'ok')
      } catch (mailErr) {
        doc.save(nombrePdf())
        mostrarToast(
          'Citación aprobada. No se pudo enviar el mail (' + mailErr.message + ') — se descargó el PDF para enviarlo a mano.',
          'error'
        )
      }
    } catch (err) {
      mostrarToast('No se pudo aprobar la citación: ' + err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  // Reenvío del mail de una citación YA validada (solo superadmin, ver
  // permisos.js). Lee el detalle GUARDADO en la base — no la selección en
  // pantalla, que puede tener cambios sin guardar — para mandar exactamente
  // lo que se aprobó. No cambia el estado de la citación.
  async function handleReenviar() {
    if (!puedeReenviarListado(user) || !citacionId || validacion.estado !== 'validada') return
    setGuardando(true)
    try {
      const [{ data: guardado, error: errDet }, { data: dest, error: errDest }] = await Promise.all([
        supabase
          .from('citacion_detalle')
          .select('legajo,empresa,apellido_y_nombre,desc_puesto,turno_manana,turno_tarde,ot,trabajo')
          .eq('citacion_id', citacionId),
        supabase.rpc('produccion_listar_notificaciones_operativos'),
      ])
      if (errDet) throw errDet
      if (errDest) throw errDest
      if (!guardado?.length) throw new Error('La citación guardada no tiene personas')
      const activos = (dest || []).filter((d) => d.activo).length

      const ok = confirm(
        `¿Reenviar el listado del ${tipo} ${fecha.split('-').reverse().join('/')} (${guardado.length} personas) ` +
          `a los ${activos} destinatario(s) activos?`
      )
      if (!ok) return

      const doc = generarPdfListadoConvocados({ fecha, dia, tipo, detalle: guardado, mapaClasif })
      try {
        const enviados = await enviarMailListado({
          doc,
          cantidad: guardado.length,
          aprobadoPor: validacion.validadoPorNombre || user.nombre_apellido,
        })
        mostrarToast('Listado reenviado a ' + enviados + ' destinatario(s)', 'ok')
      } catch (mailErr) {
        doc.save(nombrePdf())
        mostrarToast('No se pudo reenviar el mail (' + mailErr.message + ') — se descargó el PDF para enviarlo a mano.', 'error')
      }
    } catch (err) {
      mostrarToast('No se pudo preparar el reenvío: ' + err.message, 'error')
    } finally {
      setGuardando(false)
    }
  }

  async function handleRechazar() {
    const comentario = window.prompt('¿Por qué se rechaza esta citación? (se lo va a ver quien la cargó)')
    if (comentario === null) return
    if (!comentario.trim()) {
      mostrarToast('El comentario de rechazo no puede estar vacío', 'error')
      return
    }
    try {
      await rechazar(user.id, comentario.trim())
      mostrarToast('Citación rechazada', 'ok')
    } catch (err) {
      mostrarToast('Error: ' + err.message, 'error')
    }
  }

  function handleAbrirValidacion(fechaElegida) {
    setFecha(fechaElegida)
    setVistaPrincipal('citar')
  }

  function handleLimpiar() {
    if (!Object.keys(seleccion).length) {
      mostrarToast('El listado ya está vacío')
      return
    }
    if (!confirm('¿Quitar a todas las personas del listado? Se perderán los cambios no guardados.')) return
    limpiar()
    mostrarToast('Listado limpiado')
  }

  async function handleCopiarUltima() {
    try {
      const haySeleccion = Object.keys(seleccion).length > 0
      const previa = confirm(
        '¿Cargar la citación anterior guardada?' + (haySeleccion ? '\n⚠ Se reemplazará la selección actual.' : '')
      )
      if (!previa) return
      const { anterior, cargados, omitidos } = await copiarUltima(fecha)
      let msg = `${cargados} personas cargadas desde ${anterior.fecha}`
      if (omitidos) msg += ` · ${omitidos} ya no están activos`
      mostrarToast(msg, 'ok')
    } catch (err) {
      mostrarToast(err.message, 'error')
    }
  }

  return (
    <div className="wrap">
      {vistaAdmin && (
        <div className="op-tabs">
          <button className={vistaEfectiva === 'citar' ? 'active' : ''} onClick={() => setVistaPrincipal('citar')}>
            Citar
          </button>
          <button className={vistaEfectiva === 'analisis' ? 'active' : ''} onClick={() => setVistaPrincipal('analisis')}>
            Análisis
          </button>
          <button className={vistaEfectiva === 'validacion' ? 'active' : ''} onClick={() => setVistaPrincipal('validacion')}>
            Validación
          </button>
          <button className={vistaEfectiva === 'avance' ? 'active' : ''} onClick={() => setVistaPrincipal('avance')}>
            Avance de OT
          </button>
          <div className="op-tabs-spacer">
            <button className="btn btn-ghost" onClick={() => setMostrarNotificaciones(true)}>
              Destinatarios del listado
            </button>
          </div>
        </div>
      )}

      {mostrarNotificaciones && <NotificacionesModal onCerrar={() => setMostrarNotificaciones(false)} />}

      {mostrarResumenAsistencia && (
        <ResumenAsistenciaModal
          fechaTexto={tipo + ' ' + fecha.split('-').reverse().join('/')}
          personas={citadosConAsistencia}
          cargando={asistencia.cargando}
          error={asistencia.error}
          onCancelar={() => setMostrarResumenAsistencia(false)}
          onAprobar={handleConfirmarAprobacion}
        />
      )}

      {vistaEfectiva === 'analisis' ? (
        <AnalisisOperativos />
      ) : vistaEfectiva === 'validacion' ? (
        <ValidacionOperativos onAbrir={handleAbrirValidacion} />
      ) : vistaEfectiva === 'avance' ? (
        <AvanceOperativo />
      ) : (
        <div className="op-citar-vista">
          <div className="op-status-line">
            <span className={'op-status-dot ' + status} />
            {statusText}
          </div>

          {validacion.estado && (
            <div
              className={
                'op-estado-banner ' +
                (validacion.estado === 'validada'
                  ? 'validada'
                  : validacion.estado === 'rechazada'
                    ? 'rechazada'
                    : 'pendiente')
              }
            >
              {validacion.estado === 'validada' && '✓ Validada y enviada'}
              {validacion.estado === 'pendiente_validacion' && '⏳ Pendiente de validación'}
              {validacion.estado === 'rechazada' &&
                '✕ Rechazada' + (validacion.comentarioRechazo ? ': ' + validacion.comentarioRechazo : '')}
            </div>
          )}

          <SetupBar fecha={fecha} onFechaChange={handleFechaChange} tipo={tipo} dia={dia} counters={counters} />

          <Toolbar filtros={filtros} onFiltrosChange={setFiltros} puestos={puestos} vista={vista} onVistaChange={setVista} />

          <OperativosTable
            empleados={empleados}
            mapaClasif={mapaClasif}
            cumplimiento={cumplimiento}
            asistencia={asistencia}
            seleccion={seleccion}
            filtros={filtros}
            vista={vista}
            otsDisponibles={otsDisponibles}
            onToggleCitar={toggleCitar}
            onSetTurno={setTurno}
            onSetCampo={setCampo}
          />

          <ActionBar
            estadoTexto={estadoTexto}
            citadosCount={Object.keys(seleccion).length}
            onLimpiar={handleLimpiar}
            onCopiarUltima={handleCopiarUltima}
            onGuardar={handleGuardar}
            onDescargarPdf={handleDescargarPdf}
            guardando={guardando}
            puedeValidar={puedeValidar(user)}
            estadoValidacion={validacion.estado}
            citacionId={citacionId}
            onAprobar={() => setMostrarResumenAsistencia(true)}
            puedeReenviar={puedeReenviarListado(user)}
            onReenviar={handleReenviar}
            onRechazar={handleRechazar}
          />

          <Toast toast={toast} />
        </div>
      )}
    </div>
  )
}
