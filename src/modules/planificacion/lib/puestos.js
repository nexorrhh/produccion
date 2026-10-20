// Copia propia del módulo (CLAUDE.md §6: no importar lib/ de otro módulo).
// Tango reescribe a veces el mismo puesto con otra capitalización, por eso
// la clasificación se busca normalizada.
export function normPuesto(s) {
  return (s || '').trim().toUpperCase()
}

export function tipoPuesto(descPuesto, mapaClasif) {
  return mapaClasif.get(normPuesto(descPuesto)) || 'sin_asignar'
}

export function clavePersona(empresa, legajo) {
  return empresa + '|' + legajo
}
