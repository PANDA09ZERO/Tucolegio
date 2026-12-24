import { useAuth } from '../../context/AuthContext';
import { KipuDatos } from '../../components/ui/kipu';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar, actualizarPantalla } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { familiaApi } from '../../api/endpoints';
import Badge from '../../components/ui/Badge';
import InstallAppCard from '../../components/ui/InstallAppCard';
import AvisosCelularCard from '../../components/ui/AvisosCelularCard';
import ParaMananaCard from '../../components/ui/ParaMananaCard';
import PendientesCard from '../../components/ui/PendientesCard';
import { ResumenFamilia, vistasFamilia, VistaFamilia } from './familia';
export default function FamilyStudentsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ResumenFamilia[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const primera = usePrimeraCarga(loading, data.length > 0);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    familiaApi
      .getInicio()
      .then((response) => {
        if (!Array.isArray(response.data.data)) throw Error('Respuesta de estudiantes inválida');
        if (active) setData(response.data.data);
      })
      .catch((e) => {
        if (active)
          setError(e.response?.data?.message || e.message || 'No se pudo cargar el inicio familiar');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  return (
    <div className="space-y-6">
      <PageHeading
        title={user?.nombre ? `Hola, ${user.nombre}` : 'Estudiantes a mi cargo'}
        description="Así van tus estudiantes este año."
      >
        <button type="button" className="btn-secondary" disabled={loading} onClick={actualizarPantalla}>
          Actualizar
        </button>
      </PageHeading>
      <InstallAppCard />
      <AvisosCelularCard soloInvitar />
      <ParaMananaCard conNombre />
      {primera ? (
        <EsqueletoPagina texto="Cargando estudiantes y sus resúmenes" />
      ) : error ? (
        <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      ) : !data.length ? (
        <section className="aviso-suave">
          <div>
            <h2>No hay estudiantes vinculados</h2>
            <p className="mt-1">
              Solicita a administración que vincule tu cuenta con el estudiante a tu cargo. Los datos aparecerán
              cuando complete la asignación.
            </p>
          </div>
        </section>
      ) : (
        <div className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
          {data.map((item) => {
            const a = item.alumno;
            const enlace = (vista: VistaFamilia) =>
              `/alumnos/${a.id}?vista=${vista}${item.periodo ? '&periodo_id=' + item.periodo.id : ''}`;
            return (
              <article key={a.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2>
                      {a.nombre} {a.apellido}
                    </h2>
                    <p className="text-gray-500">
                      {item.grado || 'Sin grado matriculado en este periodo'}. Código {a.codigo_alumno}
                    </p>
                    <p className="text-gray-500">Parentesco: {a.parentesco || 'No registrado'}</p>
                  </div>
                  <Badge variant={item.periodo?.activo ? 'success' : 'info'}>
                    {item.periodo
                      ? `${item.periodo.activo ? 'Periodo' : 'Último periodo:'} ${item.periodo.nombre}`
                      : 'Sin periodo registrado'}
                  </Badge>
                </div>
                <div className="panel-kipu">
                  <KipuDatos
                    dibujar
                    datos={[
                      { valor: Number(item.resumen.cursos), texto: 'Cursos', hilo: 'crema' },
                      { valor: Number(item.resumen.calificaciones), texto: 'Calificaciones', hilo: 'celeste' },
                      { valor: Number(item.resumen.ausencias), texto: 'Inasistencias', hilo: 'ocre' }
                    ]}
                  />
                </div>
                <nav aria-label={`Consultar a ${a.nombre} ${a.apellido}`}>
                  <Link className="btn-primary w-full" to={enlace('resumen')}>
                    Ver a {a.nombre} {a.apellido}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-x-5">
                    {(Object.keys(vistasFamilia) as VistaFamilia[])
                      .filter((vista) => vista !== 'resumen')
                      .map((vista) => (
                        <Link className="enlace px-0!" key={vista} to={enlace(vista)}>
                          {vistasFamilia[vista]}
                        </Link>
                      ))}
                  </div>
                </nav>
              </article>
            );
          })}
        </div>
      )}
      {data.length > 0 && <PendientesCard />}
    </div>
  );
}
