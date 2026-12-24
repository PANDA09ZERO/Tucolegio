import StatCard from '../../components/ui/StatCard';
import { mayuscula } from '../../utils/saludo';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, MarcaPestana } from '../../components/ui/KipuCargando';
import FamilyStudentDetailPage from '../guardian/FamilyStudentDetailPage';
import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Badge from '../../components/ui/Badge';
import { alumnosApi } from '../../api/endpoints';
import DataTable from '../../components/ui/DataTable';
import { useAuth } from '../../context/AuthContext';
import IncidenciasAlumno from '../incidencias/IncidenciasAlumno';
import TramitesAlumno from '../tramites/TramitesAlumno';
import HistorialPrevio from './HistorialPrevio';
import { ESTADOS_ALUMNO } from '../tramites/tramites';

function AcademicAlumnoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const periodoContexto = searchParams.get('periodo_id');
  const { user } = useAuth();
  const [section, setSection] = useState('matricula');
  const [alumno, setAlumno] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [matriculas, setMatriculas] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const requestId = useRef(0);
  const esAdmin = user?.rol === 'administrador';

  const primera = usePrimeraCarga(loading, !!alumno, `${id}-${periodoContexto}`);
  useActualizar(() => void loadAlumno(Number(id)));
  useEffect(() => {
    setSection('matricula');
    const alumnoId = Number(id);
    const refresh = () => loadAlumno(alumnoId);
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      requestId.current++;
      window.removeEventListener('focus', refresh);
    };
  }, [id, periodoContexto]);

  const loadAlumno = async (alumnoId: number) => {
    const request = ++requestId.current;
    setLoading(true);
    setLoadError('');
    if (!Number.isInteger(alumnoId) || alumnoId <= 0) {
      setAlumno(null);
      setLoading(false);
      return;
    }
    try {
      const res = await alumnosApi.getById(
        alumnoId,
        periodoContexto ? { periodo_id: periodoContexto } : undefined
      );
      if (request !== requestId.current) return;
      setAlumno(res.data.data);
      setMatriculas((res.data.data as any)?.matriculas_academicas || []);
    } catch (error: any) {
      if (request === requestId.current)
        setLoadError(error.response?.data?.message || 'No se pudo cargar el detalle del alumno');
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  };

  if (primera) {
    return <EsqueletoPagina texto="Cargando al alumno" />;
  }

  if (loadError)
    return (
      <ErrorCarga detalle={loadError} onReintentar={() => loadAlumno(Number(id))} />
    );

  if (!alumno) {
    return <div className="text-center py-12 text-gray-500">Alumno no encontrado</div>;
  }

  const grados =
    user?.rol === 'profesor'
      ? matriculas
      : matriculas.filter((m) => m.periodo_activo && m.inscripciones.some((c: any) => c.estado === 'activa'));
  const asistencia = alumno.resumenAsistencia;
  const porcentaje =
    asistencia && asistencia.total > 0 ? Math.round((asistencia.presentes / asistencia.total) * 100) : 0;
  const gradoContexto = [...new Set(grados.map((m) => m.grado).filter(Boolean))].join(', ');

  return (
    <div className="space-y-5">
      <PageHeading
        title={`${alumno.nombre} ${alumno.apellido}`}
        description={[alumno.codigo_alumno, gradoContexto].filter(Boolean).join('. ')}
        principal={
          esAdmin &&
          alumno.es_historico !== 1 && (
            <button type="button" className="btn-primary" onClick={() => navigate('/admin/matriculas')}>
              Gestionar matrícula
            </button>
          )
        }
      >
        <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
          Volver
        </button>
        <button type="button" className="btn-secondary" onClick={() => loadAlumno(Number(id))}>
          Actualizar
        </button>
      </PageHeading>

      <section aria-label="Datos del alumno" className="fila gap-x-8! border-b border-(--app-line)">
        {alumno.es_historico === 1 ? (
          <Badge variant="default">Exalumno, {ESTADOS_ALUMNO[alumno.estado] || alumno.estado}</Badge>
        ) : (
          <Badge
            variant={
              !matriculas.length
                ? 'info'
                : alumno.estado === 'matriculado'
                  ? 'success'
                  : alumno.estado
                    ? 'danger'
                    : 'info'
            }
          >
            {matriculas.length ? mayuscula(alumno.estado || 'Con matrícula registrada') : 'Sin matrícula'}
          </Badge>
        )}
        {(
          [
            ['Correo', alumno.email],
            ['Teléfono', alumno.telefono],
            [
              'Nacimiento',
              alumno.fecha_nacimiento &&
                String(alumno.fecha_nacimiento).slice(0, 10).split('-').reverse().join('/')
            ]
          ] as Array<[string, string | undefined]>
        ).map(
          ([dato, valor]) =>
            valor && (
              <p key={dato} className="min-w-0 break-all">
                <span className="text-gray-500">{dato}:</span> {valor}
              </p>
            )
        )}
      </section>

      {(alumno.es_historico === 1 ||
        alumno.anio_ultimo_estudio ||
        alumno.ultimo_grado_cursado ||
        alumno.observaciones_historicas) && (
        <HistorialPrevio alumno={alumno} editable={esAdmin} onSaved={() => loadAlumno(Number(id))} />
      )}

      {alumno.es_historico !== 1 && (
        <>
          <nav aria-label="Secciones del alumno" className="lg:hidden">
            <div className="mov-pestanas mov-pestanas-fila">
            <MarcaPestana />
            {[
              ['matricula', 'Matrícula y cursos'],
              ['notas', 'Calificaciones'],
              ['asistencia', 'Asistencia']
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={section === key}
                aria-controls={`student-${key}`}
                onClick={() => setSection(key)}
              >
                {label}
              </button>
            ))}
          </div>
          </nav>
          <section
            id="student-matricula"
            className={`card ${section === 'matricula' ? '' : 'hidden lg:block'}`}
          >
            <h2 className="mb-2">Matrículas y cursos</h2>
            {!matriculas.length ? (
              <p className="py-4 text-gray-500">Sin matrículas académicas registradas</p>
            ) : (
              <div className="filas">
                {matriculas.map((m) => (
                  <div
                    key={m.periodo_academico_id + '-' + m.grado_id}
                    className="fila block!"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold">{m.periodo}</h3>
                        <p className="text-gray-500">Grado: {m.grado || 'Sin grado registrado'}</p>
                      </div>
                      {'pago' in m && (
                        <Badge variant={m.pago?.estado === 'pagado' ? 'success' : 'warning'}>
                          {m.pago?.estado === 'pagado' ? 'Matrícula pagada' : 'Matrícula pendiente de pago'}
                        </Badge>
                      )}
                    </div>
                    {m.pago && (
                      <p className="mt-1 text-gray-500">
                        Pago de matrícula: S/ {Number(m.pago.monto).toFixed(2)}
                        {m.pago.fecha_pago ? ', del ' + m.pago.fecha_pago.slice(0, 10).split('-').reverse().join('/') : ''}. Un pago por
                        alumno y periodo.
                      </p>
                    )}
                    <div className="mt-2 grid gap-x-8 md:grid-cols-2">
                      {m.inscripciones.map((c: any) => (
                        <div
                          key={c.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                        >
                          <span>
                            {c.curso || 'Matrícula sin curso asignado'}
                            {c.codigo ? ' (' + c.codigo + ')' : ''}
                          </span>
                          <Badge
                            variant={
                              c.estado === 'activa' ? 'success' : c.estado === 'cancelada' ? 'danger' : 'info'
                            }
                          >
                            {mayuscula(c.estado)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div
            className={`${section === 'matricula' ? 'hidden lg:grid' : 'grid'} grid-cols-1 lg:grid-cols-3 gap-6`}
          >
            <section
              id="student-notas"
              className={`card lg:col-span-2 ${section === 'notas' ? '' : 'hidden lg:block'}`}
            >
              <h2 className="mb-3">Calificaciones</h2>
              <DataTable
                data={alumno.calificaciones || []}
                columns={[
                  { key: 'curso_nombre', label: 'Curso' },
                  { key: 'periodo', label: 'Periodo' },
                  {
                    key: 'fecha_evaluacion',
                    label: 'Fecha',
                    render: (r: any) => String(r.fecha_evaluacion || '').slice(0, 10).split('-').reverse().join('/')
                  },
                  { key: 'nota', label: 'Nota original', summary: true, render: (r: any) => Number(r.nota) },
                  {
                    key: 'escala_maxima',
                    label: 'Máximo de evaluación',
                    render: (r: any) => (r.escala_maxima ? Number(r.escala_maxima) : 'Histórica sin escala')
                  }
                ]}
                emptyMessage="Sin calificaciones registradas"
              />
            </section>

            <section
              id="student-asistencia"
              className={`card ${section === 'asistencia' ? '' : 'hidden lg:block'}`}
            >
              <h2 className="mb-3">
                Asistencia
              </h2>
              {alumno.resumenAsistencia ? (
                <div className="space-y-4">
                  <p className="text-gray-500">
                    {periodoContexto ? 'Del periodo seleccionado' : 'De todo el año actual'}:{' '}
                    {alumno.resumenAsistencia.total} registros de clase en{' '}
                    {alumno.resumenAsistencia.dias_unicos} días.
                  </p>
                  <div>
                    <p className="font-display text-3xl font-semibold tabular-nums">
                      {porcentaje}%<span className="ml-2 font-sans text-base font-normal">de asistencia</span>
                    </p>
                    <div className="barra mt-2" aria-hidden="true">
                      <span style={{ width: `${porcentaje}%` }} />
                    </div>
                  </div>
                  <div>
                    <StatCard title="Presentes" value={alumno.resumenAsistencia.presentes || 0} />
                    <StatCard
                      title="Ausentes"
                      value={alumno.resumenAsistencia.ausentes || 0}
                      tono={Number(alumno.resumenAsistencia.ausentes) ? 'alerta' : undefined}
                    />
                    <StatCard title="Tardanzas" value={alumno.resumenAsistencia.tardanzas || 0} />
                    <StatCard title="Justificados" value={alumno.resumenAsistencia.justificados || 0} />
                  </div>
                </div>
              ) : (
                <p className="text-gray-500">Sin datos de asistencia</p>
              )}
            </section>
          </div>

          <IncidenciasAlumno
            alumnoId={Number(id)}
            registrarHref={`/incidencias?registrar=${alumno.id}&nombre=${encodeURIComponent(`${alumno.nombre} ${alumno.apellido}, ${alumno.codigo_alumno}`)}`}
          />
        </>
      )}

      {esAdmin && <TramitesAlumno alumnoId={alumno.id} nombre={`${alumno.nombre} ${alumno.apellido}`} />}
    </div>
  );
}

export default function AlumnoDetailPage() {
  const { user } = useAuth();
  return user?.rol === 'apoderado' ? <FamilyStudentDetailPage /> : <AcademicAlumnoDetailPage />;
}
