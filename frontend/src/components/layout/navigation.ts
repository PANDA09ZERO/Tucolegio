import {
  Home,
  Users,
  GraduationCap,
  BookOpen,
  ListChecks,
  BookText,
  CalendarClock,
  CalendarRange,
  UserRound,
  FileText,
  AlertTriangle,
  BarChart3,
  Calendar,
  School,
  DollarSign,
  Layers,
  Shield,
  ShieldAlert,
  Bell,
  Archive,
  FileCheck
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

export interface NavigationLink {
  to: string;
  icon: LucideIcon;
  label: string;
}
export interface NavigationGroup {
  label: string;
  icon: LucideIcon;
  children: NavigationLink[];
}
export type NavigationItem = NavigationLink | NavigationGroup;

// Menú lateral de cada rol. Para agregar una opción se añade aquí y su ruta en App.tsx.
const adminMenu: NavigationItem[] = [
  { to: '/dashboard', icon: Home, label: 'Dashboard' },
  {
    label: 'Institución',
    icon: School,
    children: [
      { to: '/alumnos', icon: Users, label: 'Alumnos' },
      { to: '/profesores', icon: Users, label: 'Profesores' },
      { to: '/admin/apoderados', icon: Users, label: 'Apoderados' },
      { to: '/exalumnos', icon: Archive, label: 'Exalumnos' },
      { to: '/tramites', icon: FileCheck, label: 'Trámites y certificados' }
    ]
  },
  {
    label: 'Académico',
    icon: GraduationCap,
    children: [
      { to: '/cursos', icon: BookOpen, label: 'Cursos' },
      { to: '/admin/configuracion-academica', icon: Layers, label: 'Estructura Académica' },
      { to: '/horarios', icon: CalendarClock, label: 'Horarios' },
      { to: '/periodos', icon: CalendarRange, label: 'Periodos' }
    ]
  },
  { to: '/calificaciones', icon: BookText, label: 'Calificaciones' },
  { to: '/asistencias', icon: ListChecks, label: 'Asistencia' },
  { to: '/calendario', icon: Calendar, label: 'Calendario' },
  { to: '/documentos', icon: FileText, label: 'Documentos' },
  { to: '/alertas', icon: AlertTriangle, label: 'Alertas' },
  { to: '/incidencias', icon: ShieldAlert, label: 'Incidencias' },
  { to: '/reportes', icon: BarChart3, label: 'Reportes' },
  { to: '/admin/notificaciones', icon: Bell, label: 'Notificaciones' },
  { to: '/admin/usuarios', icon: UserRound, label: 'Usuarios' },
  { to: '/admin/matriculas', icon: FileText, label: 'Matrículas' },
  { to: '/admin/pagos', icon: DollarSign, label: 'Pagos' },
  { to: '/perfil', icon: UserRound, label: 'Mi perfil' }
];

const profesorMenu: NavigationLink[] = [
  { to: '/dashboard', icon: Home, label: 'Dashboard' },
  { to: '/cursos', icon: BookOpen, label: 'Mis Cursos' },
  { to: '/asistencias', icon: ListChecks, label: 'Asistencia' },
  { to: '/calificaciones', icon: BookText, label: 'Calificaciones' },
  { to: '/alumnos', icon: Users, label: 'Mis Alumnos' },
  { to: '/profesor/apoderados', icon: Users, label: 'Apoderados' },
  { to: '/horarios', icon: CalendarClock, label: 'Mis horarios' },
  { to: '/calendario', icon: Calendar, label: 'Calendario' },
  { to: '/periodos', icon: CalendarRange, label: 'Mis periodos' },
  { to: '/profesor/pagos', icon: DollarSign, label: 'Mis pagos' },
  { to: '/alertas', icon: AlertTriangle, label: 'Alertas' },
  { to: '/incidencias', icon: ShieldAlert, label: 'Incidencias' },
  { to: '/profesor/notificaciones', icon: Bell, label: 'Mis notificaciones' },
  { to: '/profesor/perfil', icon: UserRound, label: 'Mi perfil' }
];

const alumnoMenu: NavigationLink[] = [
  { to: '/dashboard', icon: Home, label: 'Mi panel' },
  { to: '/estudiante/cursos', icon: BookOpen, label: 'Mis cursos' },
  { to: '/estudiante/calificaciones', icon: BookText, label: 'Mis calificaciones' },
  { to: '/estudiante/asistencia', icon: ListChecks, label: 'Mi asistencia' },
  { to: '/estudiante/horarios', icon: CalendarClock, label: 'Mis horarios' },
  { to: '/calendario', icon: Calendar, label: 'Calendario' },
  { to: '/estudiante/pagos', icon: DollarSign, label: 'Mis pagos' },
  { to: '/alertas', icon: AlertTriangle, label: 'Mis alertas' },
  { to: '/estudiante/notificaciones', icon: Bell, label: 'Mis notificaciones' },
  { to: '/estudiante/perfil', icon: UserRound, label: 'Mi perfil' }
];

const apoderadoMenu: NavigationLink[] = [
  { to: '/familia/alumnos', icon: Users, label: 'Estudiantes a mi cargo' },
  { to: '/familia/notificaciones', icon: Bell, label: 'Mis notificaciones' },
  { to: '/familia/perfil', icon: UserRound, label: 'Mi perfil' }
];

// El menú lateral y la página de módulos usan esta lista; los permisos reales los decide el servidor.
export function getNavigationMenu(role?: string, systemRole?: string): NavigationItem[] {
  const base: NavigationItem[] =
    role === 'administrador'
      ? adminMenu
      : role === 'profesor'
        ? profesorMenu
        : role === 'alumno'
          ? alumnoMenu
          : role === 'apoderado'
            ? apoderadoMenu
            : [];
  if (!base.length) return [];
  const result = [...base];
  return role === 'administrador' && systemRole === 'superadministrador'
    ? [{ to: '/superadministracion', icon: Shield, label: 'Control del sistema' }, ...result]
    : result;
}
