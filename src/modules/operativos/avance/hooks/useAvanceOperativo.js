import { useEffect, useState } from 'react'
import { supabase } from '../../../../app/supabaseClient'
import { cimometV2 } from '../../../../app/cimometV2Client'
import {
  PROCESOS,
  analizarOt,
  buscarPersonal,
  diaLocal,
  numeroDeOt,
  ventanaDelOperativo,
} from '../lib/calculoAvance'

// Lee la citación (este panel) y el avance de sus OT (cimomet-v2). Las dos
// conexiones son SOLO LECTURA acá: este hook no escribe en ningún lado.

const PAGINA = 1000
const LOTE_IN = 200

async function traerTodo(armarQuery) {
  const filas = []
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await armarQuery().range(desde, desde + PAGINA - 1)
    if (error) throw error
    filas.push(...(data || []))
    if (!data || data.length < PAGINA) return filas
  }
}

function enLotes(arr, n) {
  const out = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

async function cargarOt(ot, procesoPorId, asignaciones, citados, ventana) {
  const piezas = await traerTodo(() =>
    cimometV2.from('piezas').select('id, peso_unit, subpiezas(id)').eq('ot_id', ot.id).eq('es_borrador', false).order('id')
  )
  const unidades = new Map()
  piezas.forEach((p) => p.subpiezas.forEach((s) => unidades.set(s.id, { piezaId: p.id, peso: Number(p.peso_unit) || 0 })))

  const lotes = await Promise.all(
    enLotes([...unidades.keys()], LOTE_IN).map(async (ids) => {
      const { data, error } = await cimometV2
        .from('avances_produccion')
        .select('subpieza_id, proceso_id, porcentaje, actualizado_en')
        .in('subpieza_id', ids)
        .in('proceso_id', [...procesoPorId.keys()])
      if (error) throw error
      return data || []
    })
  )
  const avances = lotes.flat().map((a) => ({
    subpiezaId: a.subpieza_id,
    proceso: procesoPorId.get(a.proceso_id),
    porcentaje: a.porcentaje,
    fecha: a.actualizado_en,
  }))

  return {
    ot,
    citados,
    unidadesTotal: unidades.size,
    ...analizarOt({
      unidades,
      avances,
      asignaciones: asignaciones.filter((a) => a.ot_id === ot.id),
      citados,
      ventana,
    }),
  }
}

export function useAvanceOperativo(citacion) {
  const [estado, setEstado] = useState({ cargando: false, error: '', resultado: null })

  useEffect(() => {
    if (!citacion) return
    let cancelado = false

    async function cargar() {
      setEstado({ cargando: true, error: '', resultado: null })
      try {
        if (!cimometV2) throw new Error('Falta configurar la conexión a cimomet-v2.')
        const ventana = ventanaDelOperativo(citacion.fecha, diaLocal(new Date()))

        const { data: detalle, error: errDet } = await supabase
          .from('citacion_detalle')
          .select('legajo, apellido_y_nombre, desc_puesto, ot, situacion')
          .eq('citacion_id', citacion.id)
        if (errDet) throw errDet

        const [{ data: personal, error: errPers }, { data: procesos, error: errProc }] = await Promise.all([
          cimometV2.from('personal').select('id, legajo, nombre'),
          cimometV2.from('procesos').select('id, codigo').in('codigo', PROCESOS.map((p) => p.codigo)),
        ])
        if (errPers) throw errPers
        if (errProc) throw errProc
        const personalPorLegajo = new Map()
        personal.forEach((p) => {
          const k = String(p.legajo)
          if (!personalPorLegajo.has(k)) personalPorLegajo.set(k, [])
          personalPorLegajo.get(k).push(p)
        })
        const procesoPorId = new Map(procesos.map((p) => [p.id, p.codigo]))

        const citados = detalle.map((d) => ({
          nombre: d.apellido_y_nombre,
          puesto: d.desc_puesto,
          situacion: d.situacion,
          otTexto: d.ot,
          numeroOt: d.ot ? numeroDeOt(d.ot) : null,
          personal: buscarPersonal(personalPorLegajo, d.legajo, d.apellido_y_nombre),
        }))
        const numeros = [...new Set(citados.map((c) => c.numeroOt).filter(Boolean))]

        const { data: ots, error: errOts } = numeros.length
          ? await cimometV2
              .from('ots')
              .select('id, numero, proyecto:proyectos(nombre, cliente:clientes(nombre))')
              .in('numero', numeros)
          : { data: [], error: null }
        if (errOts) throw errOts

        const { data: asignaciones, error: errAsig } = ots.length
          ? await cimometV2
              .from('asignaciones')
              .select('ot_id, pieza_id, proceso, personal_id, asignado_en, quitado_en')
              .in('ot_id', ots.map((o) => o.id))
          : { data: [], error: null }
        if (errAsig) throw errAsig

        const porOt = []
        for (const o of ots) {
          const ot = { id: o.id, numero: o.numero, cliente: o.proyecto?.cliente?.nombre || null }
          porOt.push(await cargarOt(ot, procesoPorId, asignaciones, citados.filter((c) => c.numeroOt === o.numero), ventana))
        }
        porOt.sort((a, b) => b.citados.length - a.citados.length)

        const encontradas = new Set(ots.map((o) => o.numero))
        const otsNoEncontradas = numeros.filter((n) => !encontradas.has(n))

        if (!cancelado) {
          setEstado({
            cargando: false,
            error: '',
            resultado: {
              ventana,
              porOt,
              otsNoEncontradas,
              sinOt: citados.filter((c) => !c.numeroOt),
              totalCitados: citados.length,
            },
          })
        }
      } catch (e) {
        if (!cancelado) setEstado({ cargando: false, error: e.message, resultado: null })
      }
    }

    cargar()
    return () => {
      cancelado = true
    }
  }, [citacion])

  return estado
}
