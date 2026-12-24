import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Badge from '../../components/ui/Badge';
import { profesoresApi } from '../../api/endpoints';
import type { Profesor } from '../../types';

interface AlumnoProfesor {
  nombre: string;
  apellido: string;
  codigo_alumno: string;
  grado?: string;
}

export default function ProfesorDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profesor, setProfesor] = useState<Profesor | null>(null);
  const [alumnos, setAlumnos] = useState<AlumnoProfesor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''),
    [reload, setReload] = useState(0);

  const primera = usePrimeraCarga(loading, !!profesor, id);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const profesorId = Number(id);
    if (!Number.isSafeInteger(profesorId) || profesorId < 1) {
      setError('Profesor inválido');
      setLoading(false);
      return;
    }
    Promise.all([profesoresApi.getById(profesorId), profesoresApi.getAlumnos(profesorId)])
      .then(([profile, students]) => {
        if (active) {
          setProfesor(profile.data.data || null);
          setAlumnos(students.data.data || []);
        }
      })
      .catch((error) => {
        if (active)
          setError(error.response?.data?.message || 'No se pudo cargar el profesor y sus asignaciones');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reload]);

  if (error)
    return (
      <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} />
    );

  if (primera) {
    return <EsqueletoPagina texto="Cargando al profesor" />;
  }

  if (!profesor) {
    return (
      <div className="space-y-4">
        <PageHeading title="Profesor">
          <button type="button" onClick={() => navigate('/profesores')} className="btn-secondary">
            Volver a profesores
          </button>
        </PageHeading>
        <div className="py-12 text-center text-gray-500">Profesor no encontrado</div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title={`${profesor.nombre} ${profesor.apellido}`}
        description={[profesor.titulo_profesional || 'Profesor', profesor.especialidad].filter(Boolean).join(', ')}
        principal={
          <Link className="btn-primary" to={`/admin/configuracion-academica?profesor_id=${profesor.id}`}>
            Gestionar en Estructura
          </Link>
        }
      >
        <button type="button" onClick={() => navigate('/profesores')} className="btn-secondary">
          Volver a profesores
        </button>
      </PageHeading>

      <section aria-label="Datos del profesor" className="fila gap-x-8! border-b border-(--app-line)">
        <Badge variant={profesor.activo ? 'success' : 'danger'}>{profesor.activo ? 'Activo' : 'Inactivo'}</Badge>
        {(
          [
            ['Correo', profesor.email],
            ['Teléfono', profesor.telefono],
            ['DNI', profesor.dni],
            ['Ingreso', profesor.fecha_ingreso?.split('T')[0].split('-').reverse().join('/')]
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

      <section className="card">
        <h2 className="mb-2">Asignaciones por periodo y grado</h2>
        {!profesor.cursos_asignados?.length ? (
          <p className="text-gray-500">
            Sin asignaciones específicas. Registra periodo, grado y curso desde Estructura académica.
          </p>
        ) : (
          <div className="grid gap-x-8 lg:grid-cols-2">
            {profesor.cursos_asignados.map((curso, index) => (
              <div
                key={`${curso.nombre}-${curso.dia_semana}-${curso.hora_inicio}-${index}`}
                className="fila block!"
              >
                <p className="break-words font-bold">
                  {curso.nombre}
                  {curso.codigo ? ` (${curso.codigo})` : ''}
                </p>
                <p className="text-gray-500">
                  {[
                    curso.grado,
                    curso.periodo,
                    curso.periodo_activo ? 'Activo' : 'Histórico',
                    curso.dia_semana,
                    curso.hora_inicio && curso.hora_fin ? `${curso.hora_inicio} a ${curso.hora_fin}` : ''
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="mb-2">Alumnos</h2>
        {alumnos.length === 0 ? (
          <p className="text-gray-500">Sin alumnos asociados a sus cursos</p>
        ) : (
          <div className="grid gap-x-8 lg:grid-cols-2">
            {alumnos.map((alumno) => (
              <div
                key={`${alumno.codigo_alumno}-${alumno.nombre}-${alumno.apellido}`}
                className="fila justify-between"
              >
                <div>
                  <p className="break-words font-bold">
                    {alumno.nombre} {alumno.apellido}
                  </p>
                  <p className="text-gray-500">{alumno.codigo_alumno}</p>
                </div>
                {alumno.grado && <span className="text-sm text-gray-600">{alumno.grado}</span>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
