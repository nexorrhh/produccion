import { useCallback, useEffect, useState } from 'react'
import { cimometV2 } from '../../../app/cimometV2Client'
import { PROCESOS_PRODUCCION, armarProduccionDelDia, esSinAsignar } from '../lib/produccionPorPersona'
import { useOtsCimometV2 } from './useOtsCimometV2'

// Armado y Soldadura del día, cruzados con quién estaba asignado.
// SOLO LECTURA contra cimomet-v2, igual que el resto del módulo.
//
// Dos modos según lo que exista en la base:
//   'historial'     -> avances_produccion_historial (una fila por cada cambio
//                      de %, con anterior y nuevo). Kilos exactos por tramo.
//   'estado_actual' -> la tabla de historial todavía no existe (PGRST205):
//                      solo se ve el ÚLTIMO % de cada unidad y cuándo se tocó.
//                      Se cuentan los kg de lo que quedó en 100% ese día; los
//                      avances parciales se listan pero sin kg, y si una unidad
//                      se volvió a tocar otro día, este día "pierde" ese dato.

const PAGINA = 1000
const LOTE_IN = 200

function rangoDelDia(fechaISO) {
  const desde = new Date(fechaISO + 'T00:00:00')
  const hasta = new Date(fechaISO + 'T00:00:00')
  hasta.setDate(hasta.getDate() + 1)
  return { desde: desde.toISOString(), hasta: hasta.toISOString() }
}

function enLotes(arr, n) {
  const out = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

// Supabase corta en 1000 filas por request: pagina hasta traer todo.
async function traerTodo(armarQuery) {
  const filas = []
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await armarQuery().range(desde, desde + PAGINA - 1)
    if (error) throw error
    filas.push(...(data || []))
    if (!data || data.length < PAGINA) return filas
  }
}

async function traerPorIds(tabla, columnas, columnaId, ids) {
  const filas = []
  for (const lote of enLotes([...new Set(ids)], LOTE_IN)) {
    const { data, error } = await cimometV2.from(tabla).select(columnas).in(columnaId, lote)
    if (error) throw error
    filas.push(...(data || []))
  }
  return filas
}

async function traerCambios(procesoIds, desde, hasta) {
  const ids = [...procesoIds.keys()]
  try {
    const filas = await traerTodo(() =>
      cimometV2
        .from('avances_produccion_historial')
        .select('id, subpieza_id, proceso_id, porcentaje_anterior, porcentaje_nuevo, registrado_en')
        .in('proceso_id', ids)
        .gte('registrado_en', desde)
        .lt('registrado_en', hasta)
        .order('registrado_en')
    )
    return {
      modo: 'historial',
      cambios: filas.map((r) => ({
        subpiezaId: r.subpieza_id,
        proceso: procesoIds.get(r.proceso_id),
        fecha: r.registrado_en,
        anterior: r.porcentaje_anterior,
        nuevo: r.porcentaje_nuevo,
      })),
    }
  } catch (err) {
    if (err?.code !== 'PGRST205') throw err
  }

  const filas = await traerTodo(() =>
    cimometV2
      .from('avances_produccion')
      .select('id, subpieza_id, proceso_id, porcentaje, actualizado_en')
      .in('proceso_id', ids)
      .gte('actualizado_en', desde)
      .lt('actualizado_en', hasta)
      .order('actualizado_en')
  )
  return {
    modo: 'estado_actual',
    cambios: filas.map((r) => ({
      subpiezaId: r.subpieza_id,
      proceso: procesoIds.get(r.proceso_id),
      fecha: r.actualizado_en,
      anterior: null,
      nuevo: r.porcentaje,
    })),
  }
}

function etiquetaOt(ots, otId) {
  const ot = otId ? ots.get(otId) : null
  return ot || null
}

function kgTexto(kg) {
  return Math.round(kg).toLocaleString('es-AR') + ' kg'
}

export function useProduccionDia({ fecha }) {
  const { ots } = useOtsCimometV2()
  const [estado, setEstado] = useState({ eventos: [], resumen: [], modo: null, errores: [], cargando: true })

  const cargar = useCallback(async () => {
    if (!cimometV2) {
      setEstado((s) => ({ ...s, cargando: false }))
      return
    }
    setEstado((s) => ({ ...s, cargando: true }))
    const { desde, hasta } = rangoDelDia(fecha)

    try {
      const { data: procesos, error: errProc } = await cimometV2
        .from('procesos')
        .select('id, codigo')
        .in('codigo', PROCESOS_PRODUCCION)
      if (errProc) throw errProc
      const procesoIds = new Map(procesos.map((p) => [p.id, p.codigo]))

      const { modo, cambios } = await traerCambios(procesoIds, desde, hasta)

      const subpiezas = await traerPorIds(
        'subpiezas',
        'id, pieza:piezas(id, ot_id, pos, denom, peso_unit)',
        'id',
        cambios.map((c) => c.subpiezaId)
      )
      const piezaDeSub = new Map(subpiezas.map((s) => [s.id, s.pieza]))
      cambios.forEach((c) => (c.pieza = piezaDeSub.get(c.subpiezaId) || null))

      // Asignaciones: todas las de las piezas que se movieron (para atribuir)
      // + las que se dieron o quitaron este día (para listarlas como evento).
      const colsAsig = 'id, ot_id, pieza_id, pos, proceso, personal_id, asignado_por, asignado_en, quitado_en, quitado_por'
      const porPieza = await traerPorIds(
        'asignaciones',
        colsAsig,
        'pieza_id',
        cambios.filter((c) => c.pieza).map((c) => c.pieza.id)
      )
      const [dadas, quitadas] = await Promise.all([
        traerTodo(() => cimometV2.from('asignaciones').select(colsAsig).gte('asignado_en', desde).lt('asignado_en', hasta)),
        traerTodo(() => cimometV2.from('asignaciones').select(colsAsig).gte('quitado_en', desde).lt('quitado_en', hasta)),
      ])
      const asignaciones = [...new Map([...porPieza, ...dadas, ...quitadas].map((a) => [a.id, a])).values()]

      const { data: personal, error: errPers } = await cimometV2.from('personal').select('id, nombre, puesto')
      if (errPers) throw errPers
      const persona = new Map(personal.map((p) => [p.id, p]))
      const nombre = (id) => (esSinAsignar(id) ? 'Sin asignar' : persona.get(id)?.nombre || `Persona #${id}`)

      const { grupos, resumen } = armarProduccionDelDia({ cambios, asignaciones, finDia: hasta })

      const eventosAvance = grupos.map((g) => {
        const finales = [...g.unidades.values()]
        const prom = Math.round(finales.reduce((a, b) => a + b, 0) / finales.length)
        const partes = [
          `${g.pieza.pos}${g.pieza.denom ? ' ' + g.pieza.denom : ''}`,
          `${g.unidades.size} u. → ${prom}%`,
          g.terminadas ? `${g.terminadas} terminada${g.terminadas > 1 ? 's' : ''}` : null,
          g.kg ? kgTexto(g.kg) : null,
        ]
        return {
          id: `avance-${g.proceso}-${g.pieza.id}`,
          tabla: 'avances_produccion',
          sector: g.proceso,
          fecha: g.ultimaFecha,
          autorNombre: [...g.personas].map(nombre).join(', '),
          sinAsignar: [...g.personas].some(esSinAsignar),
          ot: etiquetaOt(ots, g.pieza.ot_id),
          descripcion: partes.filter(Boolean).join(' · '),
        }
      })

      const t0 = new Date(desde).getTime()
      const t1 = new Date(hasta).getTime()
      const enElDia = (f) => {
        if (!f) return false
        const t = new Date(f).getTime()
        return t >= t0 && t < t1
      }
      const eventosAsignacion = []
      for (const a of asignaciones) {
        if (!PROCESOS_PRODUCCION.includes(a.proceso)) continue
        if (enElDia(a.asignado_en)) {
          eventosAsignacion.push({
            id: `asig-${a.id}`,
            tabla: 'asignaciones',
            sector: a.proceso,
            fecha: a.asignado_en,
            autorNombre: a.asignado_por || null,
            ot: etiquetaOt(ots, a.ot_id),
            descripcion: `asignó ${a.pos} a ${nombre(a.personal_id)}`,
          })
        }
        if (enElDia(a.quitado_en)) {
          eventosAsignacion.push({
            id: `asig-q-${a.id}`,
            tabla: 'asignaciones',
            sector: a.proceso,
            fecha: a.quitado_en,
            autorNombre: a.quitado_por || null,
            ot: etiquetaOt(ots, a.ot_id),
            descripcion: `quitó a ${nombre(a.personal_id)} de ${a.pos}`,
          })
        }
      }

      setEstado({
        eventos: [...eventosAvance, ...eventosAsignacion],
        resumen: resumen.map((r) => ({
          ...r,
          nombre: nombre(r.personalId),
          sinAsignar: esSinAsignar(r.personalId),
          unidades: r.unidades.size,
          piezas: r.piezas.size,
        })),
        modo,
        errores: [],
        cargando: false,
      })
    } catch (err) {
      setEstado({
        eventos: [],
        resumen: [],
        modo: null,
        errores: [{ tabla: 'avances_produccion / asignaciones', sector: 'armado y soldadura', mensaje: err.message }],
        cargando: false,
      })
    }
  }, [fecha, ots])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { ...estado, recargar: cargar }
}
