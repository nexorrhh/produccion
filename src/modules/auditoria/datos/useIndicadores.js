import { useMemo } from 'react'
import { useFotos } from './useFoto'
import { cargarFotoProduccion } from './fotoProduccion'
import { cargarFotoCalidad } from './fotoCalidad'
import { cargarFotoHoras } from './fotoHoras'
import { cargarFotoRrhh } from './fotoRrhh'
import { medirOts } from '../indicadores/avanceOts'
import { pronosticarEntregas } from '../indicadores/entregas'
import { calcularCuellos } from '../indicadores/cuellos'
import { analizarHoras, rendimientoGlobal } from '../indicadores/horas'
import { calcularConfiabilidad } from '../indicadores/confiabilidad'
import { analizarOperativos } from '../indicadores/operativos'
import { ausentismoEnToneladas, calcularDependencia, capacidadVsCartera } from '../indicadores/personal'
import { analizarCalidad } from '../indicadores/calidad'
import { analizarTalleres } from '../indicadores/talleres'
import { armarResumenDirectorio } from '../indicadores/directorio'

const LOADERS = {
  produccion: cargarFotoProduccion,
  calidad: cargarFotoCalidad,
  horas: cargarFotoHoras,
  rrhh: cargarFotoRrhh,
}

// Todos los submódulos de indicadores comparten esta carga (cacheada) y
// estos cálculos, así el resumen del Directorio y el detalle de cada
// pestaña siempre muestran el mismo número.
export function useIndicadores() {
  const { datos, cargando, error, recargar } = useFotos(LOADERS)

  const ind = useMemo(() => {
    if (!datos) return null
    const { produccion: prod, calidad: cal, horas: hor, rrhh } = datos
    const medicion = medirOts(prod, cal)
    const entregas = pronosticarEntregas(prod, medicion)
    const cuellos = calcularCuellos(medicion)
    const horas = analizarHoras(hor, medicion)
    const rendimiento = rendimientoGlobal(horas)
    const confiabilidad = calcularConfiabilidad({ prod, horas: hor, rrhh, medicion })
    const operativos = analizarOperativos({ prod, rrhh, rendimiento })
    const dependencia = calcularDependencia(prod, medicion)
    const ausentismo = ausentismoEnToneladas(rrhh, rendimiento)
    const cartera = capacidadVsCartera({ rrhh, rendimiento, medicion, pipeline: hor.pipeline })
    const calidad = analizarCalidad({ prod, calidad: cal, medicion })
    const talleres = analizarTalleres({ prod, calidad: cal })
    const directorio = armarResumenDirectorio({
      prod,
      medicion,
      entregas,
      cuellos,
      horas,
      rendimiento,
      confiabilidad,
      operativos,
      dependencia,
      cartera,
      calidad,
    })
    return {
      cargadoEn: prod.cargadoEn,
      ultimaCargaHoras: hor.ultimaCarga,
      medicion,
      entregas,
      cuellos,
      horas,
      rendimiento,
      confiabilidad,
      operativos,
      dependencia,
      ausentismo,
      cartera,
      calidad,
      talleres,
      directorio,
    }
  }, [datos])

  return { ind, cargando, error, recargar }
}
