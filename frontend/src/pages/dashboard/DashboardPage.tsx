import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, BookText, CalendarClock, CalendarRange, Layers, ListChecks } from 'lucide-react';
import { EsqueletoTarjetas } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { KipuDatos } from '../../components/ui/kipu';
import PageHeading from '../../components/ui/PageHeading';
import PendientesCard from '../../components/ui/PendientesCard';
import StatCard from '../../components/ui/StatCard';
import ProfesorPanelPage from '../teachers/ProfesorPanelPage';
import {
  alertasApi,
  dashboardApi,
  matriculasApi,
  periodosApi,
  type AsistenciaGrado
} from '../../api/endpoints';
import type { DashboardStats } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { usePeriodo } from '../../context/PeriodoContext';
import { fechaLarga, saludo } from '../../utils/saludo';

function fechaActividad(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) return 'Fecha no registrada';
  return (
    value.slice(0, 10).split('-').reverse().join('/') + (value.length >= 16 ? `, ${value.slice(11, 16)}` : '')
  );
}

/** Asistencia del último día con lista: una cuerda por grado y un nudo por alumno que vino. */
function KipuAsistencia({ grados }: { grados: AsistenciaGrado[] }) {
  const suma = (k: 'vinieron' | 'total') => grados.reduce((n, g) => n + Number(g[k]), 0);
  return (
    <section className="panel-kipu" aria-labelledby="kipu-asistencia">
      <h2 id="kipu-asistencia">
        {!grados.length
          ? 'Asistencia por grado'
          : grados[0].es_hoy
            ? 'Asistencia de hoy, un nudo por alumno'
            : `Asistencia del ${fechaLarga(grados[0].fecha)}`}
      </h2>
      {grados.length ? (
        <>
          <p className="mb-4">
            Vinieron <strong>{suma('vinieron')}</strong> de {suma('total')} alumnos con lista pasada.
          </p>
          <KipuDatos
            dibujar
            datos={grados.map((g) => ({
              valor: Number(g.vinieron),
              texto: g.grado,
              nota: `de ${g.total}`,
              hilo: Number(g.vinieron) === Number(g.total) ? 'celeste' : 'ocre'
            }))}
          />
        </>
      ) : (
        <p>Todavía no se ha pasado lista. Cuando un profesor la guarde, cada grado aparecerá aquí.</p>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { periodoId, periodo, esHistorico, listo } = usePeriodo();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [cifras, setCifras] = useState({ alumnos: 0, profesores: 0, matriculas: 0, cursos: 0 });
  const [rendimiento, setRendimiento] = useState<any[]>([]);
  const [riesgo, setRiesgo] = useState<any>(null);
  const [asistencia, setAsistencia] = useState<AsistenciaGrado[]>([]);
  const [actividad, setActividad] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const loadRequest = useRef(0);

  const loadData = useCallback(async () => {
    if (user?.rol !== 'administrador' || !listo) return;
    const request = ++loadRequest.current;
    setLoading(true);
    setError('');
    try {
      const [statsRes, rendRes, alertRes, actRes, asisRes, scopeRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getRendimiento(periodoId ? { periodo_id: Number(periodoId) } : undefined),
        alertasApi.getEstadisticas(),
        dashboardApi.getActividadReciente(),
        dashboardApi.getAsistenciaPorGrado(),
        periodoId ? periodosApi.getById(Number(periodoId)) : matriculasApi.getEstadisticas()
      ]);
      if (request !== loadRequest.current) return;
      const loadedStats = statsRes.data.data;
      if (!loadedStats) throw new Error('El servidor no devolvió las estadísticas del panel');
      const scoped = scopeRes.data.data as any;
      if (periodoId) {
        if (!scoped?.resumen || !scoped.periodo) throw new Error('No se pudo obtener el resumen del periodo');
        setCifras({
          alumnos: Number(scoped.resumen.alumnos_activos),
          profesores: Number(scoped.resumen.profesores),
          matriculas: Number(scoped.resumen.inscripciones),
          cursos: Number(scoped.resumen.cursos)
        });
      } else {
        if (!scoped?.general) throw new Error('No se pudo obtener el resumen de matrículas');
        setCifras({
          alumnos: Number(loadedStats.totalAlumnos),
          profesores: Number(loadedStats.totalProfesores),
          matriculas: Number(scoped.general.total_matriculas),
          cursos: Number(loadedStats.totalCursos)
        });
      }
      setStats(loadedStats);
      setRendimiento(rendRes.data.data || []);
      setRiesgo(alertRes.data.data || null);
      setActividad(actRes.data.data || []);
      setAsistencia(asisRes.data.data || []);
    } catch (error: any) {
      if (request === loadRequest.current)
        setError(error.response?.data?.message || error.message || 'No se pudo cargar el panel');
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }, [user?.id, user?.rol, periodoId, listo]);
  useEffect(() => {
    void loadData();
    return () => {
      loadRequest.current++;
    };
  }, [loadData]);

  const primera = usePrimeraCarga(loading, !!stats, `${user?.id}-${periodoId}`);
  useActualizar(() => void loadData());

  if (user?.rol === 'profesor') return <ProfesorPanelPage />;

  const accesos = [
    {
      label: 'Grados',
      icon: Layers,
      to: `/admin/configuracion-academica${periodoId ? `?periodo_id=${periodoId}` : ''}`
    },
    { label: 'Cursos', icon: BookOpen, to: '/cursos' },
    { label: 'Horarios', icon: CalendarClock, to: '/horarios' },
    { label: 'Asistencia', icon: ListChecks, to: '/asistencias' },
    { label: 'Calificaciones', icon: BookText, to: '/calificaciones' },
    { label: 'Periodos', icon: CalendarRange, to: '/periodos' }
  ];
  const alcance = periodo ? `Periodo ${periodo.nombre}, ${esHistorico ? 'histórico' : 'vigente'}.` : 'Todos los periodos.';

  return (
    <>
      <PageHeading title={`${saludo()}, ${user?.nombre?.split(' ')[0]}`} description={`${fechaLarga()}. ${alcance}`} />
      {error ? (
        <ErrorCarga detalle={error} onReintentar={loadData} />
      ) : primera ? (
        <EsqueletoTarjetas cantidad={6} texto="Cargando el panel" />
      ) : (
        <div className="space-y-7">
          <section aria-label="Estadísticas del panel">
            <StatCard title="Alumnos" value={cifras.alumnos} to="/alumnos" />
            <StatCard title="Profesores" value={cifras.profesores} to="/profesores" />
            <StatCard title="Cursos" value={cifras.cursos} to="/cursos" />
            <StatCard title="Matrículas" value={cifras.matriculas} to="/admin/matriculas" />
            <StatCard title="Documentos pendientes" value={stats?.documentosPendientes || 0} to="/documentos" />
            <StatCard
              title="Asistencia del mes"
              value={`${Number(stats?.asistenciaPromedio || 0)} %`}
              tono="bien"
              to="/asistencias"
            />
            <StatCard
              title="Alertas"
              value={stats?.alertasActivas || 0}
              tono={stats?.alertasActivas ? 'alerta' : undefined}
              to="/alertas"
            />
          </section>
          <div className="con-lado">
            <div className="space-y-7">
              <KipuAsistencia grados={asistencia} />
              <PendientesCard />
              <div className="grid gap-7 md:grid-cols-2">
                <section aria-labelledby="promedio-grado">
                  <h2 id="promedio-grado">Promedio por grado</h2>
                  {rendimiento.length ? (
                    <ul className="mt-3 space-y-2.5">
                      {rendimiento.map((r, i) => (
                        <li key={i} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3">
                          <span className="break-words font-semibold">{r.grado || 'Sin grado'}</span>
                          {r.escala_maxima ? (
                            <>
                              <span className="barra" aria-hidden="true">
                                <span
                                  style={{ width: `${Math.min(100, (r.promedio_nota / r.escala_maxima) * 100)}%` }}
                                />
                              </span>
                              <span className="tabular-nums">
                                {Number(r.promedio_nota)} de {Number(r.escala_maxima)}
                              </span>
                            </>
                          ) : (
                            <span className="col-span-2 text-gray-500">Notas antiguas sin escala</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">Todavía no hay notas en este periodo.</p>
                  )}
                </section>
                <section aria-labelledby="alertas-riesgo">
                  <h2 id="alertas-riesgo">Alertas por riesgo</h2>
                  <ul className="lista mt-3">
                    {(
                      [
                        ['Alto', riesgo?.alto_riesgo],
                        ['Medio', riesgo?.medio_riesgo],
                        ['Bajo', riesgo?.bajo_riesgo]
                      ] as const
                    ).map(([nivel, n]) => (
                      <li key={nivel} className="flex justify-between">
                        <span className="text-gray-500">{nivel}</span>
                        <strong className="tabular-nums">{Number(n || 0)}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
            <div className="space-y-7">
              <section aria-labelledby="accesos">
                <h2 id="accesos">Accesos rápidos</h2>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {accesos.map(({ label, icon: Icon, to }) => (
                    <Link key={label} to={to} className="btn-secondary justify-start! gap-2.5 px-3.5!">
                      <Icon className="h-[1.125rem] w-[1.125rem] shrink-0" aria-hidden="true" /> {label}
                    </Link>
                  ))}
                </div>
              </section>
              <section aria-labelledby="actividad">
                <h2 id="actividad">Actividad reciente</h2>
                {actividad.length ? (
                  <ul className="lista mt-3">
                    {actividad.slice(0, 5).map((item, i) => (
                      <li key={item.id || i}>
                        <p className="break-words font-semibold">
                          {item.accion || item.descripcion || 'Actividad registrada'}
                        </p>
                        <p className="break-words text-sm text-gray-500">
                          {[
                            item.accion && item.descripcion,
                            [item.nombre, item.apellido].filter(Boolean).join(' '),
                            fechaActividad(item.created_at)
                          ]
                            .filter(Boolean)
                            .join('. ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-gray-500">Sin actividad registrada.</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
