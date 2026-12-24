import { fechaLarga, mayuscula } from '../../utils/saludo';
import { dayLabel } from '../../components/academics/WeeklySchedule';
import { KipuDatos } from '../../components/ui/kipu';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar, actualizarPantalla, useDeslizar, animar } from '../../hooks/useMovimiento';
import { ErrorCarga, MarcaPestana } from '../../components/ui/KipuCargando';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apoderadosApi, familiaApi } from '../../api/endpoints';
import DataTable from '../../components/ui/DataTable';
import Badge from '../../components/ui/Badge';
import IncidenciasAlumno from '../incidencias/IncidenciasAlumno';
import PagosFamilia from './PagosFamilia';
import LibretaFamilia from './LibretaFamilia';
import { DetalleFamilia, VistaFamilia, vistasFamilia, fechaFamilia } from './familia';

export default function FamilyStudentDetailPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const periodo = params.get('periodo_id');
  const vista = (params.get('vista') || 'resumen') as VistaFamilia;
  const tab = Object.prototype.hasOwnProperty.call(vistasFamilia, vista) ? vista : 'resumen';
  const [data, setData] = useState<DetalleFamilia | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const primera = usePrimeraCarga(loading, !!data, `${id}-${periodo}`);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    familiaApi
      .getDetalle(Number(id), periodo === null ? undefined : periodo)
      .then((response) => {
        if (!response.data.data?.alumno) throw Error('Respuesta del estudiante inválida');
        if (active) setData(response.data.data);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || e.message || 'No se pudo cargar el estudiante');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, periodo, reload]);
  // En el celular las pestañas no entran completas: se acerca la elegida.
  const secciones = useRef<HTMLElement>(null);
  useEffect(() => {
    secciones.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [tab, data]);
  // Con varios hijos se pasa de uno a otro con los botones o deslizando.
  const navigate = useNavigate();
  const [hijos, setHijos] = useState<Array<{ id: number; nombre: string }>>([]);
  useEffect(() => {
    let active = true;
    apoderadosApi
      .getMisAlumnos()
      .then((r) => active && setHijos(r.data.data || []))
      .catch(() => {
        /* Sin la lista queda el enlace para volver a todos los estudiantes. */
      });
    return () => {
      active = false;
    };
  }, []);
  const caja = useRef<HTMLDivElement>(null);
  const verHijo = (i: number) => {
    const desde = hijos.findIndex((h) => String(h.id) === id);
    if (!hijos[i] || i === desde) return;
    navigate(`/alumnos/${hijos[i].id}?vista=${tab}`);
    void animar(
      caja.current,
      [{ transform: `translateX(${i > desde ? 36 : -36}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      '--mov-pestana'
    );
  };
  const gestos = useDeslizar((paso) => verHijo(hijos.findIndex((h) => String(h.id) === id) + paso));
  function select(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next);
  }
  const ultima = [...(data?.calificaciones || [])].sort((a, b) =>
    String(b.fecha || '').localeCompare(String(a.fecha || ''))
  )[0];
  return (
    <div className="space-y-5">
      <PageHeading
        title={data ? `${data.alumno.nombre} ${data.alumno.apellido}` : 'Estudiante'}
        description={
          data &&
          `${data.grado || 'Sin grado matriculado en este periodo'}. Código ${data.alumno.codigo_alumno}. Parentesco: ${data.alumno.parentesco || 'No registrado'}`
        }
      >
        {data && (
          <select
            aria-label="Periodo académico"
            className="input-field w-auto!"
            value={data.periodo?.id || ''}
            disabled={!data.periodos.length}
            onChange={(e) => select('periodo_id', e.target.value)}
          >
            {!data.periodos.length && <option value="">Sin periodos registrados</option>}
            {data.periodos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}, {p.activo ? 'activo' : 'histórico'}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="btn-secondary" onClick={actualizarPantalla}>
          Actualizar
        </button>
      </PageHeading>
      <Link className="enlace px-0!" to="/familia/alumnos">
        Volver a estudiantes a mi cargo
      </Link>
      {hijos.length > 1 && (
        <nav className="mov-pestanas mov-pestanas-fila" aria-label="Cambiar de estudiante">
          <MarcaPestana />
          {hijos.map((h, i) => (
            <button
              key={h.id}
              type="button"
              aria-current={String(h.id) === id ? 'page' : undefined}
              onClick={() => verHijo(i)}
            >
              {h.nombre}
            </button>
          ))}
        </nav>
      )}
      <div ref={caja} {...gestos} className="space-y-4" style={{ touchAction: 'pan-y' }}>
      {primera ? (
        <EsqueletoPagina texto="Cargando información del estudiante" />
      ) : error ? (
        <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      ) : (
        data && (
          <>
            <nav
              ref={secciones}
              className="mov-pestanas mov-pestanas-fila"
              aria-label="Secciones del estudiante"
            >
              <MarcaPestana />
              {(Object.keys(vistasFamilia) as VistaFamilia[]).map((v) => (
                <button
                  key={v}
                  aria-current={tab === v ? 'page' : undefined}
                  onClick={() => select('vista', v)}
                >
                  {vistasFamilia[v]}
                </button>
              ))}
            </nav>
            {data.resumen.asistencias_sin_periodo > 0 && (
              <p className="aviso-suave">
                Hay {data.resumen.asistencias_sin_periodo} registros antiguos de asistencia sin un periodo
                inequívoco. No se incluyen en los totales del periodo; solicita revisión a administración.
              </p>
            )}
            {tab === 'resumen' && (
                <div className="con-lado">
                  <section className="panel-kipu" aria-labelledby="resumen-periodo">
                    <h2 id="resumen-periodo">
                      Resumen de {data.periodo?.nombre || 'información académica'}, en nudos
                    </h2>
                    <KipuDatos
                      dibujar
                      datos={[
                        { valor: Number(data.resumen.cursos), texto: 'Cursos', hilo: 'crema' },
                        { valor: Number(data.resumen.calificaciones), texto: 'Calificaciones', hilo: 'celeste' },
                        {
                          valor: Number(data.resumen.registros_asistencia),
                          texto: 'Registros de clase',
                          hilo: 'ocre'
                        },
                        { valor: Number(data.resumen.dias_asistencia), texto: 'Días con registro', hilo: 'petroleo' }
                      ]}
                    />
                  </section>
                  <aside className="space-y-6">
                    <section>
                      <h2>Inasistencias del periodo</h2>
                      {data.pendientes.inasistencias.length ? (
                        <ul className="lista mt-2">
                          {data.pendientes.inasistencias.map((a) => (
                            <li key={a.id}>
                              <strong className="block">{mayuscula(fechaLarga(a.fecha))}</strong>
                              <span className="text-gray-500">{a.curso || 'Sin curso registrado'}, ausente</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-gray-500">Sin inasistencias registradas en este periodo.</p>
                      )}
                      <button type="button" className="enlace px-0!" onClick={() => select('vista', 'asistencia')}>
                        Ver toda la asistencia
                      </button>
                    </section>
                    <section>
                      <h2>Última nota</h2>
                      {ultima ? (
                        <p className="mt-2">
                          <strong className="block">
                            {Number(ultima.nota)} en {ultima.curso}
                          </strong>
                          <span className="text-gray-500">
                            {ultima.fecha ? mayuscula(fechaLarga(ultima.fecha)) : 'Sin fecha registrada'}
                            {ultima.escala_maxima ? `, sobre ${Number(ultima.escala_maxima)}` : ''}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-2 text-gray-500">Sin calificaciones registradas en este periodo.</p>
                      )}
                      <button
                        type="button"
                        className="enlace px-0!"
                        onClick={() => select('vista', 'calificaciones')}
                      >
                        Ver calificaciones
                      </button>
                    </section>
                  </aside>
                </div>
            )}
            {tab === 'cursos' && (
              <>
                <section>
                  <h2 className="mb-2">Cursos de la matrícula</h2>
                  {!data.matriculas.length ? (
                    <p>Sin matrícula registrada en este periodo.</p>
                  ) : (
                    data.matriculas.map((m) => (
                      <div key={m.id} className="mb-4">
                        <h3 className="text-gray-500">{m.grado || 'Sin grado registrado'}</h3>
                        {m.inscripciones.map((c) => (
                          <div
                            key={c.id}
                            className="fila justify-between"
                          >
                            <span className="font-semibold">
                              {c.curso || 'Matrícula sin curso asignado'}
                              {c.codigo ? ', ' + c.codigo : ''}
                            </span>
                            <Badge variant={c.estado === 'activa' ? 'success' : 'info'}>{mayuscula(c.estado)}</Badge>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </section>
                <section className="space-y-3">
                  <h2>Horarios del periodo</h2>
                  <DataTable
                    data={data.horarios}
                    columns={[
                      { key: 'curso', label: 'Curso' },
                      { key: 'grado', label: 'Grado' },
                      { key: 'profesor', label: 'Profesor' },
                      { key: 'dia_semana', label: 'Día', summary: true, render: (r) => dayLabel(r.dia_semana) },
                      { key: 'hora_inicio', label: 'Inicio' },
                      { key: 'hora_fin', label: 'Fin' },
                      { key: 'aula', label: 'Aula' }
                    ]}
                    emptyMessage="Sin horarios registrados para sus cursos matriculados en este periodo"
                  />
                </section>
              </>
            )}
            {tab === 'calificaciones' && (
              <section className="space-y-3">
                <h2>Calificaciones del periodo</h2>
                <p className="text-gray-500">
                  Se conserva la nota y su escala original. No se asigna aprobación ni promedio a registros
                  sin escala.
                </p>
                <DataTable
                  data={data.calificaciones}
                  columns={[
                    { key: 'curso', label: 'Curso' },
                    { key: 'fecha', label: 'Fecha', render: (r) => fechaFamilia(r.fecha) },
                    { key: 'nota', label: 'Nota', summary: true, render: (r) => Number(r.nota) },
                    {
                      key: 'escala_maxima',
                      label: 'Escala máxima',
                      render: (r) => (r.escala_maxima ? Number(r.escala_maxima) : 'Histórica sin escala')
                    }
                  ]}
                  emptyMessage="Sin calificaciones registradas en este periodo"
                />
              </section>
            )}
            {tab === 'asistencia' && (
              <section className="space-y-3">
                <h2>Asistencia del periodo</h2>
                <p className="text-gray-500">
                  {data.resumen.registros_asistencia} registros de clase en {data.resumen.dias_asistencia} días. Una fecha puede tener registros de varios cursos.
                </p>
                <DataTable
                  data={data.asistencias}
                  columns={[
                    { key: 'fecha', label: 'Fecha', render: (r) => fechaFamilia(r.fecha) },
                    { key: 'curso', label: 'Curso', render: (r) => r.curso || 'Sin curso registrado' },
                    {
                      key: 'estado',
                      label: 'Estado',
                      summary: true,
                      render: (r) => (
                        <Badge
                          variant={
                            ({ presente: 'success', tardanza: 'warning', ausente: 'danger' } as const)[r.estado as 'presente'] ||
                            'info'
                          }
                        >
                          {mayuscula(r.estado)}
                        </Badge>
                      )
                    },
                    { key: 'minutos_tardanza', label: 'Minutos de tardanza' }
                  ]}
                  emptyMessage="Sin asistencia registrada en este periodo"
                />
              </section>
            )}
            {tab === 'pagos' && <PagosFamilia data={data} />}
            {tab === 'libreta' && <LibretaFamilia data={data} />}
            {tab === 'incidencias' && <IncidenciasAlumno alumnoId={Number(id)} vistaFamilia />}
          </>
        )
      )}
      </div>
    </div>
  );
}
