import React, { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import FallaDePagina from '../ui/FallaDePagina';
import KipuCargando, { JalarKipu } from '../ui/KipuCargando';
import { actualizarPantalla, animar, hayQueActualizar, useBajando, useJalar } from '../../hooks/useMovimiento';
import { peticionesEnCurso } from '../../api/client';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Moon, Sun } from 'lucide-react';
import { useNotifications } from '../../context/NotificationsContext';
import NotificationBadge from '../ui/NotificationBadge';
import Badge from '../ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { NavigationContext, type Ranuras } from '../../context/NavigationContext';
import { COLEGIO } from '../../colegio';
import Sidebar from './Sidebar';
import BottomNavigation from './BottomNavigation';
import { usePeriodo } from '../../context/PeriodoContext';

interface AppLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function AppLayout({ children, title }: AppLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const openModules = useCallback(() => navigate('/modulos'), [navigate]);
  const openProfile = useCallback(() => {
    if (user?.rol === 'profesor') navigate('/profesor/perfil');
    else if (user?.rol === 'alumno') navigate('/estudiante/perfil');
    else if (user?.rol === 'apoderado') navigate('/familia/perfil');
    else navigate('/perfil');
  }, [user?.rol, navigate]);
  const { aplica, periodo, esHistorico, todos } = usePeriodo();
  const { pending, path: notificationsLink } = useNotifications();
  const isProfile = ['/perfil', '/profesor/perfil', '/estudiante/perfil', '/familia/perfil'].includes(
    pathname
  );
  const main = useRef<HTMLElement>(null);
  const pagina = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    void animar(pagina.current, [{ opacity: 0 }, { opacity: 1 }], '--mov-pagina');
  }, [pathname]);

  const [titulo, setTitulo] = useState<HTMLElement | null>(null);
  const [apoyo, setApoyo] = useState<HTMLElement | null>(null);
  const [principal, setPrincipal] = useState<HTMLElement | null>(null);
  const ranuras = useMemo<Ranuras | null>(
    () => (titulo && apoyo && principal ? { titulo, apoyo, principal } : null),
    [titulo, apoyo, principal]
  );

  // En el celular la cabecera flota sobre el contenido: así puede encogerse sin mover lo que se lee.
  const cabecera = useRef<HTMLElement>(null);
  const [altoCabecera, setAltoCabecera] = useState(0);
  useLayoutEffect(() => {
    const medir = () => setAltoCabecera(cabecera.current?.offsetHeight || 0);
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(cabecera.current!);
    return () => ojo.disconnect();
  }, []);
  const [conFoco, setConFoco] = useState(false);
  const encogida = useBajando(main) && !conFoco;

  const [actualizando, setActualizando] = useState(false);
  const jalado = useJalar(
    main,
    async () => {
      setActualizando(true);
      actualizarPantalla();
      do await new Promise((r) => setTimeout(r, 400));
      while (peticionesEnCurso() > 0);
      setActualizando(false);
    },
    () => !actualizando && hayQueActualizar()
  );

  const oscuro = theme === 'dark';
  const icono =
    'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-900 transition-colors hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-gray-800';
  // Tema y avisos van en la cabecera del celular y junto al título en la computadora; se ve uno solo.
  const tema = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      title={oscuro ? 'Tema claro' : 'Tema oscuro'}
      className={icono}
    >
      {oscuro ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
  const avisos = notificationsLink && (
    <button
      type="button"
      onClick={() => navigate(notificationsLink)}
      aria-label={
        pending
          ? `Notificaciones: ${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`
          : 'Notificaciones'
      }
      title="Notificaciones"
      className={icono}
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      <NotificationBadge count={pending} className="absolute right-0 top-0.5" />
    </button>
  );

  return (
    <NavigationContext.Provider value={{ openModules, openProfile, ranuras }}>
      <div className="flex h-screen h-dvh overflow-hidden bg-white dark:bg-gray-900">
        <Sidebar />
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <header
            ref={cabecera}
            data-encogida={encogida}
            onFocus={() => setConFoco(true)}
            onBlur={() => setConFoco(false)}
            className="app-header app-header-flota z-20 flex min-h-16 items-center gap-1 border-b border-gray-200 bg-white pb-2 pl-5 pr-3 pt-[max(0.5rem,env(safe-area-inset-top))] dark:border-gray-700 dark:bg-gray-900 sm:px-6 lg:hidden"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg dark:bg-white">
              <img src={COLEGIO.logo} alt="" className="h-9 w-9 object-contain" />
            </span>
            <div className="ml-2 min-w-0 flex-1">
              <p className="truncate font-bold leading-tight">{COLEGIO.nombre}</p>
              <p className="truncate text-sm leading-snug text-gray-500 dark:text-gray-400">
                {user?.nombre?.split(' ')[0]}, {user?.rol === 'administrador' ? 'administración' : user?.rol}
              </p>
            </div>
            {tema}
            {avisos}
          </header>
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <main
              ref={main}
              style={{ '--alto-cabecera': `${altoCabecera}px` } as React.CSSProperties}
              className="app-main app-surface min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-white px-5 dark:bg-gray-900 sm:px-6 lg:px-9 lg:pb-12"
            >
              <JalarKipu jalado={jalado} actualizando={actualizando} />
              <div className="app-cabecera">
                <div className="app-titulo">
                  {/* Mientras la página carga se ve el nombre de la ruta; luego lo reemplaza PageHeading. */}
                  {title && <h1 className="app-titulo-ruta">{title}</h1>}
                  <div ref={setTitulo} />
                </div>
                <div className="app-utiles">
                  {/* En Módulos no hace falta: ahí mismo está la lista para cambiarlo. */}
                  {aplica && !isProfile && pathname !== '/modulos' && (
                    <button
                      type="button"
                      onClick={() => navigate('/modulos#contexto-academico')}
                      title="Cambiar periodo en Módulos"
                      className="app-periodo"
                    >
                      <CalendarDays className="h-[1.125rem] w-[1.125rem] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {todos ? 'Todos los periodos' : periodo?.nombre || 'Periodo'}
                      </span>
                      {!todos && (
                        // En el celular solo se avisa cuando no es el vigente: así cabe junto a los botones.
                        <span className={esHistorico ? undefined : 'max-lg:sr-only'}>
                          <Badge variant={esHistorico ? 'warning' : 'success'}>
                            {esHistorico ? 'Histórico' : 'Vigente'}
                          </Badge>
                        </span>
                      )}
                    </button>
                  )}
                  <div className="hidden lg:contents">
                    {tema}
                    {user?.rol !== 'apoderado' && (
                      <button
                        type="button"
                        onClick={() => navigate('/calendario')}
                        aria-label="Abrir calendario"
                        title="Calendario"
                        className={icono}
                      >
                        <CalendarDays className="h-5 w-5" />
                      </button>
                    )}
                    {avisos}
                  </div>
                  <div ref={setApoyo} className="app-apoyo" />
                  <div ref={setPrincipal} className="app-principal" />
                </div>
              </div>
              <div className="app-page" ref={pagina}>
                <FallaDePagina key={pathname}>
                  <Suspense fallback={<KipuCargando onReintentar={() => window.location.reload()} />}>
                    {children}
                  </Suspense>
                </FallaDePagina>
              </div>
            </main>
          </div>
        </div>
        <BottomNavigation />
      </div>
    </NavigationContext.Provider>
  );
}
