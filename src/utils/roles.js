export const ROLES = {
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  TECNICO: 'TECNICO',
  VERIFICADOR: 'VERIFICADOR',
};

export const ROLE_LABELS = {
  SUPERADMIN: 'Superadministrador',
  ADMIN: 'Jefe de Mantenimiento',
  TECNICO: 'Técnico de Mantenimiento',
  VERIFICADOR: 'Verificador de Inocuidad',
};

export const ROLE_BADGE_CLASSES = {
  SUPERADMIN: 'bg-red-50 text-red-700 border-red-200',
  ADMIN: 'bg-amber-50 text-amber-800 border-amber-200',
  TECNICO: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  VERIFICADOR: 'bg-zinc-100 text-zinc-800 border-zinc-300',
};

export const ESPECIALIDADES_SUGERIDAS = [
  'MECANICO',
  'ELECTRICO',
  'OPERATIVO',
  'ELECTROMECANICO',
  'REFRIGERACION',
];

export function getDefaultRouteForRole(rol) {
  if (rol === ROLES.TECNICO) {
    return '/mis-tareas';
  }
  return '/dashboard';
}
