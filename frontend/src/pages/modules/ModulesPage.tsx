import { useComputadora } from '../../hooks/useComputadora';
import PageHeading from '../../components/ui/PageHeading';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePeriodo } from '../../context/PeriodoContext';
import PeriodoSelector from '../../components/layout/PeriodoSelector';
import { useNotifications } from '../../context/NotificationsContext';
import NotificationBadge from '../../components/ui/NotificationBadge';
import InstallAppCard from '../../components/ui/InstallAppCard';
import { getNavigationMenu, type NavigationLink } from '../../components/layout/navigation';

const descriptions: Record<string, string> = {
  '/perfil': 'Datos de tu cuenta y contraseña.',
  '/dashboard': 'Tu panel de inicio y avisos.',
  '/alumnos': 'Datos y consulta académica de alumnos.',
  '/profesores': 'Perfiles y asignaciones docentes.',
  '/admin/apoderados': 'Apoderados y vínculos familiares.',
  '/cursos': 'Cursos y ofertas académicas.',
  '/admin/configuracion-academica': 'Grados, cursos y docentes por periodo.',
  '/horarios': 'Consulta y organización de clases.',
  '/periodos': 'Calendario académico e historial.',
  '/calificaciones': 'Libros y registros de evaluación.',
  '/calendario': 'Eventos del calendario.',
  '/asistencias': 'Registro y consulta de asistencia.',
  '/documentos': 'Archivos, expedientes y libretas de notas.',
  '/alertas': 'Consulta y seguimiento de alertas.',
  '/reportes': 'Consulta de reportes institucionales.',
  '/admin/notificaciones': 'Envía avisos masivos por rol.',
  '/incidencias': 'Registro y seguimiento de incidencias de conducta.',
  '/exalumnos': 'Alumnos anteriores al sistema e importación desde Excel.',
  '/tramites': 'Traslados, certificados de estudios y constancias.',
  '/admin/usuarios': 'Cuentas y datos de acceso.',
  '/admin/matriculas': 'Inscripción de alumnos por periodo.',
  '/admin/pagos': 'Matrícula, mensualidades y sueldos.',
  '/profesor/perfil': 'Datos personales y contraseña.',
  '/profesor/notificaciones': 'Tus notificaciones y avisos.',
  '/profesor/apoderados': 'Apoderados de tus alumnos.',
  '/estudiante/perfil': 'Datos personales y contraseña.',
  '/estudiante/cursos': 'Cursos de tus matrículas.',
  '/estudiante/calificaciones': 'Tus notas y evaluaciones.',
  '/estudiante/asistencia': 'Tu historial de asistencia.',
  '/estudiante/horarios': 'Horarios de tus clases.',
  '/estudiante/pagos': 'Consulta de tus pagos por concepto.',
  '/estudiante/notificaciones': 'Tus notificaciones y avisos.',
  '/familia/perfil': 'Datos de tu cuenta y contraseña.',
  '/familia/alumnos': 'Consulta de los estudiantes vinculados.',
  '/familia/notificaciones': 'Tus notificaciones y avisos del colegio.',
  '/superadministracion': 'Operaciones de control del sistema.'
};
/** Orden de los accesos del administrador: primero lo que se abre a diario. */
const GRUPOS_ADMIN = [
  {
    label: 'Lo de todos los días',
    rutas: ['/dashboard', '/asistencias', '/calificaciones', '/alertas', '/incidencias', '/calendario', '/admin/notificaciones']
  },
  {
    label: 'Personas y trámites',
    rutas: ['/alumnos', '/profesores', '/admin/apoderados', '/exalumnos', '/tramites', '/admin/usuarios']
  },
  {
    label: 'Organización del año',
    rutas: ['/cursos', '/admin/configuracion-academica', '/horarios', '/periodos', '/admin/matriculas']
  },
  { label: 'Administración', rutas: ['/admin/pagos', '/documentos', '/reportes'] }
];
const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export default function ModulesPage() {
  const { user } = useAuth();
  const { countFor } = useNotifications();
  const { aplica, periodo, esHistorico, todos } = usePeriodo();
  const [search, setSearch] = useState('');

  useEffect(() => {
    const scrollToContext = () => {
      if (window.location.hash === '#contexto-academico') {
        document.getElementById('contexto-academico')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    scrollToContext();
    window.addEventListener('hashchange', scrollToContext);
    return () => window.removeEventListener('hashchange', scrollToContext);
  }, []);
  const isDesktop = useComputadora();
  const menu = getNavigationMenu(user?.rol, user?.rolSistema);
  const todosLosAccesos = menu
    .flatMap((item) => ('children' in item ? item.children : [item]))
    .filter((link) => link.to !== '/modulos' && (isDesktop || link.to !== '/dashboard'));
  const groups: Array<{ label: string; links: NavigationLink[] }> = (
    user?.rol === 'administrador'
      ? GRUPOS_ADMIN.map((g) => ({
          label: g.label,
          links: g.rutas.flatMap((ruta) => todosLosAccesos.filter((l) => l.to === ruta))
        }))
      : []
  ).filter((g) => g.links.length);
  // Lo que no está en ningún grupo se muestra igual: una opción nueva del menú no puede perderse.
  const resto = todosLosAccesos.filter((l) => !groups.some((g) => g.links.includes(l)));
  if (resto.length)
    groups.push({
      label:
        user?.rol === 'administrador' ? 'Tu cuenta y el sistema' : user?.rol === 'apoderado' ? 'Mi familia' : 'Mi espacio',
      links: resto
    });
  const query = normalize(search);
  const visible = groups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) =>
        normalize(`${group.label} ${link.label} ${descriptions[link.to] || ''}`).includes(query)
      )
    }))
    .filter((group) => group.links.length);
  const count = visible.reduce((total, group) => total + group.links.length, 0);

  return (
    <div className="space-y-6">
      <PageHeading title="Módulos" description="Todo lo que puedes hacer, en un solo sitio." />
      <div className="relative">
        <label htmlFor="module-search" className="sr-only">
          Buscar módulo
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
          aria-hidden="true"
        />
        <input
          id="module-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar módulo"
          className="input-field pl-12 pr-12 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Limpiar búsqueda de módulos"
            className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-gray-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {aplica && (
        <section id="contexto-academico" className="aviso-suave" aria-labelledby="contexto-titulo">
          <div className="min-w-0">
            <h2 id="contexto-titulo">
              {todos ? 'Estás viendo todos los periodos' : `Estás viendo el periodo ${periodo?.nombre ?? ''}`}
            </h2>
            <p>
              {esHistorico
                ? 'Es un periodo anterior: solo se puede consultar.'
                : 'Se aplica a todo el sistema. Los periodos anteriores son solo de consulta.'}
            </p>
          </div>
          <label className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <span className="font-semibold">Cambiar periodo</span>
            <PeriodoSelector />
          </label>
        </section>
      )}
      <p role="status" className={query ? 'text-gray-500' : 'sr-only'}>
        {count} {count === 1 ? 'acceso disponible' : 'accesos disponibles'}
        {query ? ' para tu búsqueda' : ''}
      </p>
      {!count && (
        <div className="py-6 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-300">No se encontraron módulos.</p>
          <button type="button" className="btn-secondary mt-4" onClick={() => setSearch('')}>
            Mostrar todos
          </button>
        </div>
      )}
      {visible.map((group, index) => (
        <section key={group.label} aria-labelledby={`module-group-${index}`}>
          <h2
            id={`module-group-${index}`}
          >
            {group.label}
          </h2>
          <div className="modulos">
            {group.links.map((link) => {
              const Icon = link.icon;
              const pendientes = countFor(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-label={
                    pendientes
                      ? `${link.label}: ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`
                      : link.label
                  }
                  className="modulo"
                >
                  <Icon className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-300" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-bold">{link.label}</span>
                    <span className="block break-words text-sm text-gray-500">
                      {descriptions[link.to] || 'Consulta este espacio de tu cuenta.'}
                    </span>
                  </span>
                  {pendientes ? <NotificationBadge count={pendientes} /> : null}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      <InstallAppCard />
    </div>
  );
}
