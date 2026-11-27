// Roles con "vista Admin": ven todo Operativos (Citar + Análisis +
// Validación + Destinatarios del listado) y pueden aprobar/rechazar
// citaciones. Todo lo demás (hoy: supervisor_planta) tiene "vista
// Supervisor" — solo puede armar y guardar la citación de Citar.
const ROLES_ADMIN = ['gerente_produccion', 'admin_sistema', 'superadmin']

export function esVistaAdmin(user) {
  return ROLES_ADMIN.includes(user?.rol)
}

// Quién puede aprobar/rechazar una citación en el flujo de validación —
// hoy es el mismo conjunto de roles que la vista Admin.
export function puedeValidar(user) {
  return esVistaAdmin(user)
}

// Reenviar el mail de una citación YA validada (cuando el envío automático
// falló). Exclusivo de rol === 'superadmin' — mismo criterio que el módulo
// Configuración: no se asigna por perfil.
export function puedeReenviarListado(user) {
  return user?.rol === 'superadmin'
}
