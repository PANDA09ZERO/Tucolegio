import { useLocation, useNavigate } from 'react-router-dom';
import { Home, Menu, Calendar, BarChart3, User, Users, Bell, BookText, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppNavigation } from '../../context/NavigationContext';
import { useNotifications } from '../../context/NotificationsContext';
import NotificationBadge from '../ui/NotificationBadge';

export default function BottomNavigation() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { openModules, openProfile } = useAppNavigation();
  // En celular, Alertas, Incidencias y Trámites se abren desde Módulos: su contador va en ese botón.
  const { sections, pending } = useNotifications();
  const sectionsPending = sections.alertas + sections.incidencias + sections.tramites;
  const guardian = user?.rol === 'apoderado',
    student = user?.rol === 'alumno',
    admin = user?.rol === 'administrador';
  const isSuperAdmin = user?.rolSistema === 'superadministrador';
  const home = guardian ? '/familia/alumnos' : '/dashboard';
  const schedule = student ? '/estudiante/horarios' : '/horarios';
  const notes = student ? '/estudiante/calificaciones' : '/calificaciones';
  const items = [
    {
      id: 'home',
      label: guardian ? 'Mis hijos' : 'Inicio',
      icon: guardian ? Users : Home,
      path: home,
      action: () => navigate(home)
    },
    ...(guardian
      ? [
          {
            id: 'notices',
            label: 'Avisos',
            icon: Bell,
            path: '/familia/notificaciones',
            action: () => navigate('/familia/notificaciones')
          }
        ]
      : []),
    { id: 'modules', label: 'Módulos', icon: Menu, path: '/modulos', action: openModules },
    ...(!guardian
      ? [
          {
            id: 'schedule',
            label: 'Horarios',
            icon: Calendar,
            path: schedule,
            action: () => navigate(schedule)
          },
          {
            id: 'reports',
            label: admin ? 'Reportes' : 'Notas',
            icon: admin ? BarChart3 : BookText,
            path: admin ? '/reportes' : notes,
            action: () => navigate(admin ? '/reportes' : notes)
          }
        ]
      : []),
    ...(isSuperAdmin
      ? [
          {
            id: 'superadmin',
            label: 'Sistema',
            icon: Shield,
            path: '/superadministracion',
            action: () => navigate('/superadministracion')
          }
        ]
      : []),
    {
      id: 'profile',
      label: 'Perfil',
      icon: User,
      path: guardian
        ? '/familia/perfil'
        : student
          ? '/estudiante/perfil'
          : user?.rol === 'profesor'
            ? '/profesor/perfil'
            : '/perfil',
      action: openProfile
    }
  ];
  return (
    <nav
      aria-label="Navegación inferior"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-gray-700 dark:bg-gray-800 lg:hidden"
    >
      <div className="mx-auto grid h-19 max-w-xl auto-cols-fr grid-flow-col px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = Boolean(
            item.path &&
            (pathname === item.path ||
              pathname.startsWith(item.path + '/') ||
              (item.id === 'home' && pathname === '/'))
          );
          return (
            <button
              type="button"
              key={item.id}
              onClick={item.action}
              aria-label={item.label}
              aria-describedby={
                item.id === 'modules' && sectionsPending
                  ? 'modules-pending'
                  : item.id === 'notices' && pending
                    ? 'notices-pending'
                    : undefined
              }
              aria-current={active ? 'page' : undefined}
              className={`nav-abajo relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-[0.84375rem] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${active ? 'font-bold text-(--app-activo-texto)' : 'text-gray-500 dark:text-gray-400'}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === 'notices' && pending > 0 && (
                <NotificationBadge
                  count={pending}
                  describes="notices-pending"
                  className="absolute right-1/2 top-1.5 translate-x-6"
                />
              )}
              {item.id === 'modules' && (
                <NotificationBadge
                  count={sectionsPending}
                  describes="modules-pending"
                  className="absolute right-1/2 top-1.5 translate-x-6"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
