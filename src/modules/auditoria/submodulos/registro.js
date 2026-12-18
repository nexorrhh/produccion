import { ResumenDirectorio } from './directorio/ResumenDirectorio'
import { UsoDiario } from './uso-diario/UsoDiario'
import { Confiabilidad } from './confiabilidad/Confiabilidad'
import { Entregas } from './entregas/Entregas'
import { HorasCotizacion } from './horas/HorasCotizacion'
import { RetornoOperativos } from './operativos/RetornoOperativos'
import { Personal } from './personal/Personal'
import { Calidad } from './calidad/Calidad'
import { Talleres } from './talleres/Talleres'

// Submódulos de Auditoría. Agregar o sacar uno es agregar o sacar una
// entrada acá (mismo criterio que src/app/moduleRegistry.jsx).
//   usaIndicadores: true -> recibe { ind, irA } con todos los indicadores ya
//   calculados (useIndicadores). false -> maneja sus propios datos.
export const SUBMODULOS = [
  {
    key: 'directorio',
    label: 'Directorio',
    descripcion: 'Una página con lo que hay que decidir',
    componente: ResumenDirectorio,
    usaIndicadores: true,
  },
  {
    key: 'uso',
    label: 'Uso diario',
    descripcion: 'Qué cargó cada sector en cimomet-v2, día por día',
    componente: UsoDiario,
    usaIndicadores: false,
  },
  {
    key: 'confiabilidad',
    label: 'Confiabilidad',
    descripcion: '¿Cuánto creerle a los datos?',
    componente: Confiabilidad,
    usaIndicadores: true,
  },
  {
    key: 'entregas',
    label: 'Entregas',
    descripcion: 'Pronóstico por OT y cuello de botella',
    componente: Entregas,
    usaIndicadores: true,
  },
  {
    key: 'horas',
    label: 'Horas y cotización',
    descripcion: 'Horas reales vs cotizadas vs avance',
    componente: HorasCotizacion,
    usaIndicadores: true,
  },
  {
    key: 'operativos',
    label: 'Operativos',
    descripcion: '¿Rinden los sábados?',
    componente: RetornoOperativos,
    usaIndicadores: true,
  },
  {
    key: 'personal',
    label: 'Personal',
    descripcion: 'Capacidad, dependencia y ausentismo',
    componente: Personal,
    usaIndicadores: true,
  },
  {
    key: 'calidad',
    label: 'Calidad',
    descripcion: 'Rechazos, retrabajo y soldadores',
    componente: Calidad,
    usaIndicadores: true,
  },
  {
    key: 'talleres',
    label: 'Talleres',
    descripcion: 'Planta propia vs externos',
    componente: Talleres,
    usaIndicadores: true,
  },
]
