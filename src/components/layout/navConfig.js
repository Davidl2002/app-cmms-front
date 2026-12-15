import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { ROLES } from '../../utils/roles';

export const SIDEBAR_NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Resumen Operativo',
    icon: LayoutDashboard,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR],
  },
  {
    to: '/mis-tareas',
    label: 'Mis Tareas',
    icon: CheckSquare,
    roles: [ROLES.TECNICO, ROLES.ADMIN, ROLES.SUPERADMIN],
  },
  {
    to: '/planificacion',
    label: 'Planificación Semanal',
    icon: CalendarDays,
    roles: [ROLES.ADMIN, ROLES.SUPERADMIN],
  },
  {
    to: '/ordenes-trabajo',
    label: 'Órdenes de Trabajo',
    icon: ClipboardList,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO, ROLES.VERIFICADOR],
  },
  {
    to: '/bitacora',
    label: 'Bitácora Mtto',
    icon: BookOpen,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO],
  },
  {
    to: '/activos',
    label: 'Activos y Plan Maestro',
    icon: Cpu,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO, ROLES.VERIFICADOR],
  },
  {
    to: '/reportes',
    label: 'Reportes Oficiales',
    icon: FileSpreadsheet,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.VERIFICADOR],
  },
  {
    to: '/usuarios',
    label: 'Gestión de Usuarios',
    icon: Users,
    roles: [ROLES.SUPERADMIN],
  },
  {
    to: '/notificaciones',
    label: 'Notificaciones',
    icon: Bell,
    roles: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TECNICO, ROLES.VERIFICADOR],
  },
];

/**
 * Los 4 accesos principales para la barra inferior fija móvil (BottomNav)
 * priorizando Mis Tareas, OTs, Bitácora y Notificaciones para técnicos en planta.
 */
export function getMobileBottomItems(rol) {
  if (rol === ROLES.TECNICO) {
    return [
      { to: '/mis-tareas', label: 'Mis Tareas', icon: CheckSquare },
      { to: '/ordenes-trabajo', label: 'OTs', icon: ClipboardList },
      { to: '/bitacora', label: 'Bitácora', icon: BookOpen },
      { to: '/notificaciones', label: 'Alertas', icon: Bell, isNotification: true },
    ];
  }

  if (rol === ROLES.VERIFICADOR) {
    return [
      { to: '/dashboard', label: 'Resumen', icon: LayoutDashboard },
      { to: '/ordenes-trabajo', label: 'Verificar OTs', icon: ClipboardList },
      { to: '/reportes', label: 'Reportes', icon: FileSpreadsheet },
      { to: '/notificaciones', label: 'Alertas', icon: Bell, isNotification: true },
    ];
  }

  return [
    { to: '/dashboard', label: 'Resumen', icon: LayoutDashboard },
    { to: '/planificacion', label: 'Semana', icon: CalendarDays },
    { to: '/ordenes-trabajo', label: 'OTs', icon: ClipboardList },
    { to: '/notificaciones', label: 'Alertas', icon: Bell, isNotification: true },
  ];
}
