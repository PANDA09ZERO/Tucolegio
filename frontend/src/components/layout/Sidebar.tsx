import { COLEGIO } from '../../colegio';
import React, { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ChevronDown, LogOut } from 'lucide-react';
import { getNavigationMenu } from './navigation';
import { useNotifications } from '../../context/NotificationsContext';
import { useAppNavigation } from '../../context/NavigationContext';
import NotificationBadge from '../ui/NotificationBadge';
import FuncionaConAulakipu from '../ui/Aulakipu';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { openProfile } = useAppNavigation();
  const { countFor } = useNotifications();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [openSections, setOpenSections] = React.useState<string[]>([]);
  const toggleSection = (label: string) => {
    setOpenSections((prev) => (prev.includes(label) ? prev.filter((s) => s !== label) : [...prev, label]));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const menu = getNavigationMenu(user?.rol, user?.rolSistema);

  useEffect(() => {
    const activeSection = menu.find(
      (item) =>
        'children' in item &&
        item.children?.some((child) => pathname === child.to || pathname.startsWith(`${child.to}/`))
    );
    if (activeSection) {
      setOpenSections((current) =>
        current.includes(activeSection.label) ? current : [...current, activeSection.label]
      );
    }
  }, [pathname, user?.rol]);

  const fila = 'flex min-h-10 items-center gap-3 rounded-lg px-3 py-1.5 transition-colors';
  const activa = 'bg-(--app-activo) font-bold text-(--app-activo-texto)';
  const inactiva = 'hover:bg-gray-50 dark:hover:bg-gray-800';

  return (
    <aside
      id="app-sidebar"
      aria-label="Navegación principal"
      className="hidden h-dvh w-[16.375rem] shrink-0 flex-col border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:flex"
    >
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg dark:bg-white">
          <img src={COLEGIO.logo} alt="" className="h-10 w-10 object-contain" />
        </span>
        <p className="font-(family-name:--font-display) text-[1.0625rem] font-bold leading-tight">
          {COLEGIO.nombre}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 pb-4">
        {menu.map((item) =>
          'children' in item ? (
            <div key={item.label}>
              <button
                type="button"
                onClick={() => toggleSection(item.label)}
                className={`w-full ${fila} ${inactiva}`}
                aria-expanded={openSections.includes(item.label)}
              >
                <item.icon className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
                <span className="flex-1 text-left">{item.label}</span>
                {!openSections.includes(item.label) && (
                  <NotificationBadge count={item.children.reduce((sum, child) => sum + countFor(child.to), 0)} />
                )}
                <ChevronDown className="mov-flecha h-4 w-4 text-gray-500 dark:text-gray-400" />
              </button>
              <div className="mov-despliega" data-abierto={openSections.includes(item.label)}>
                {/* El submenú cuelga de una cuerda: cada opción es un nudo. */}
                <div className="mb-1 ml-[1.375rem] border-l-[3px] border-gray-200 dark:border-gray-700">
                  {item.children.map((child) => (
                    <NavLink
                      key={child.to}
                      to={child.to}
                      className={({ isActive }) =>
                        `menu-nudo relative ml-1 flex min-h-9 items-center rounded-lg px-3 py-1 text-[0.96875rem] transition-colors ${
                          isActive
                            ? 'font-bold text-(--app-activo-texto)'
                            : `text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 ${inactiva}`
                        }`
                      }
                    >
                      <span className="flex-1">{child.label}</span>
                      <NotificationBadge count={countFor(child.to)} />
                    </NavLink>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `${fila} ${isActive ? activa : inactiva}`}
            >
              <item.icon className="h-5 w-5 shrink-0 opacity-75" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              <NotificationBadge count={countFor(item.to)} />
            </NavLink>
          )
        )}
      </nav>

      <div className="px-5 pb-4 pt-2">
        <div className="flex items-end justify-between gap-2">
          <button
            type="button"
            onClick={openProfile}
            className="-ml-2 min-w-0 rounded-lg px-2 py-1 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <span className="block truncate font-bold leading-snug">
              {user?.nombre} {user?.apellido}
            </span>
            <span className="block truncate text-[0.9375rem] capitalize leading-snug text-gray-500 dark:text-gray-400">
              {user?.rolSistema || user?.rol}
            </span>
            <span className="sr-only">Ver mi perfil</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[0.9375rem] font-bold text-(--app-enlace) transition-colors hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <LogOut className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
            Salir
          </button>
        </div>
        <FuncionaConAulakipu className="mt-3" />
      </div>
    </aside>
  );
}
