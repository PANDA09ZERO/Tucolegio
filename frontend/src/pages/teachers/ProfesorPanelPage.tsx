import { contar, esHoy, fechaLarga, mayuscula, saludo } from '../../utils/saludo';
import { KipuDatos } from '../../components/ui/kipu';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar, actualizarPantalla } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { profesorPersonalApi, configuracionApi, horariosApi, notificacionesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge';
import PendientesCard from '../../components/ui/PendientesCard';
export default function ProfesorPanelPage() {
  const { user } = useAuth();
  const [resumen, setResumen] = useState<any>(null),
    [periodo, setPeriodo] = useState('');
  const [ofertas, setOfertas] = useState<any[]>([]),
    [horarios, setHorarios] = useState<any[]>([]),
    [avisos, setAvisos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const primera = usePrimeraCarga(loading, !!resumen, periodo);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    async function load() {
      try {
        const response = await profesorPersonalApi.getResumen(periodo ? Number(periodo) : undefined);
        const summary = response.data.data;
        const p = summary.periodo?.id;
        const [offers, schedules, notifications] = await Promise.all([
          p ? configuracionApi.getOfertas({ periodo_id: p }) : Promise.resolve(null),
          p ? horariosApi.getAll({ periodo_id: p }) : Promise.resolve(null),
          notificacionesApi.getAll({ page: 1, limit: 5 })
        ]);
        if (!active) return;
        setResumen(summary);
        setOfertas(offers?.data.data || []);
        setHorarios(schedules?.data.data || []);
        setAvisos(notifications.data.data || []);
      } catch (e: any) {
        if (active) setError(e.response?.data?.message || 'No se pudo cargar tu panel');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [periodo, reload, user?.id]);
  if (error)
    return (
      <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
    );
  const clasesDeHoy = horarios
    .filter((h) => esHoy(h.dia_semana))
    .sort((a, b) => String(a.hora_inicio).localeCompare(String(b.hora_inicio)));
  return (
    <div className="space-y-6">
      <PageHeading
        title={`${saludo()}, ${user?.nombre}`}
        description={
          resumen?.periodo &&
          `${contar(resumen.totalAlumnos, 'alumno', 'alumnos')} en ${contar(resumen.totalCursos, 'grupo', 'grupos')}. Periodo ${resumen.periodo.nombre}, ${resumen.periodo.activo ? 'activo' : 'histórico, solo consulta'}.`
        }
      >
        {resumen && (
          <select
            aria-label="Periodo académico"
            className="input-field w-auto!"
            value={periodo || String(resumen.periodo?.id || '')}
            onChange={(e) => setPeriodo(e.target.value)}
            disabled={!resumen.periodos.length}
          >
            {!resumen.periodos.length && <option value="">Sin periodo asignado</option>}
            {resumen.periodos.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
                {p.activo ? ', activo' : ', histórico'}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="btn-secondary" disabled={loading} onClick={actualizarPantalla}>
          Actualizar
        </button>
      </PageHeading>
      {primera ? (
        <EsqueletoPagina texto="Cargando tu panel" />
      ) : (
        resumen && (
          <>
            {!resumen.periodo && (
              <p className="aviso-suave">
                No tienes ofertas académicas asignadas. Tu perfil y tus notificaciones personales siguen
                disponibles.
              </p>
            )}
            <div className="con-lado">
              <div className="space-y-6">
                <section className="panel-kipu" aria-labelledby="tus-grupos">
                  <h2 id="tus-grupos">Tus grupos</h2>
                  {ofertas.length ? (
                    <>
                      <p className="mb-4">Alumnos en cada uno</p>
                      <KipuDatos
                        dibujar
                        datos={ofertas.map((o) => ({
                          valor: Number(o.alumnos_count || 0),
                          texto: o.curso,
                          nota: o.grado
                        }))}
                      />
                    </>
                  ) : (
                    <p>Sin grupos asignados en este periodo.</p>
                  )}
                </section>
                {ofertas.length > 0 && (
                  <nav aria-label="Mis cursos y grupos" className="filas">
                    {ofertas.map((o) => (
                      <Link
                        key={o.periodo_grado_curso_id}
                        className="fila justify-between"
                        to={`/cursos/oferta/${o.periodo_grado_curso_id}`}
                      >
                        <span>
                          <strong className="block">{o.curso}</strong>
                          <span className="text-gray-500">
                            {o.grado}, {contar(Number(o.alumnos_count || 0), 'alumno', 'alumnos')}
                          </span>
                        </span>
                        <span className="enlace">Ver curso</span>
                      </Link>
                    ))}
                  </nav>
                )}
                <PendientesCard />
                <section className="card">
                  <h2>Avisos</h2>
                  {avisos.length ? (
                    <ul className="lista mt-2">
                      {avisos.map((a) => (
                        <li key={a.id}>
                          <p className="font-semibold">
                            {a.titulo} {!a.leida && <Badge variant="info">Sin leer</Badge>}
                          </p>
                          <p className="text-gray-500">{a.mensaje}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">Sin notificaciones personales.</p>
                  )}
                  <Link className="enlace px-0!" to="/profesor/notificaciones">
                    Ver mis notificaciones
                  </Link>
                </section>
              </div>
              <aside className="space-y-6">
                <section>
                  <h2>Tus clases de hoy</h2>
                  {clasesDeHoy.length ? (
                    <ul className="lista mt-2">
                      {clasesDeHoy.map((h, i) => (
                        <li key={h.id} className="flex items-center gap-4">
                          <span className="tabular-nums">{String(h.hora_inicio).slice(0, 5)}</span>
                          <span className="min-w-0 flex-1">
                            <strong className="block">{h.grado}</strong>
                            <span className="text-gray-500">
                              {h.curso_nombre}
                              {h.aula ? `, aula ${h.aula}` : ''}
                            </span>
                          </span>
                          {h.periodo_grado_curso_id && !!resumen.periodo?.activo && (
                            <Link
                              className={i ? 'btn-secondary' : 'btn-primary'}
                              to={`/asistencias/oferta/${h.periodo_grado_curso_id}`}
                              aria-label={`Pasar lista de ${h.curso_nombre}, ${h.grado}`}
                            >
                              Pasar lista
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">
                      {horarios.length ? 'Hoy no tienes clases.' : 'Sin horarios asignados en este periodo.'}
                    </p>
                  )}
                  <Link className="enlace px-0!" to="/horarios">
                    Ver mi horario de la semana
                  </Link>
                </section>
                <section>
                  <h2>Próximas evaluaciones</h2>
                  {resumen.evaluaciones.length ? (
                    <ul className="lista mt-2">
                      {resumen.evaluaciones.map((e: any) => (
                        <li key={e.id} className="p-0!">
                          <Link className="block py-3" to={`/calificaciones/oferta/${e.oferta_id}`}>
                            <strong className="block">
                              {e.nombre}, {e.grado}
                            </strong>
                            <span className="text-gray-500">
                              {e.curso}. {mayuscula(fechaLarga(e.fecha_evaluacion))}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">Sin próximas evaluaciones registradas.</p>
                  )}
                </section>
                {Number(resumen.alertasActivas) > 0 && (
                  <Link to="/alertas" className="aviso-ocre">
                    <strong>{contar(resumen.alertasActivas, 'alerta', 'alertas')}</strong> de tus alumnos por
                    revisar
                  </Link>
                )}
              </aside>
            </div>
          </>
        )
      )}
    </div>
  );
}
