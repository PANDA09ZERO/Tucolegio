import ReciboModal from '../../components/recibos/ReciboModal';
import { useReciboAbierto } from '../../components/recibos/recibo';
import { MarcaPestana } from '../../components/ui/KipuCargando';
import { contar, esHoy, fechaLarga, mayuscula } from '../../utils/saludo';
import { KipuDatos, KipuEstados, type Hilo } from '../../components/ui/kipu';
import StatCard from '../../components/ui/StatCard';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina, EsqueletoLineas } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { estudianteApi, notificacionesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import DataTable from '../../components/ui/DataTable';
import ParaMananaCard from '../../components/ui/ParaMananaCard';
import PendientesCard from '../../components/ui/PendientesCard';
import Badge from '../../components/ui/Badge';
import WeeklySchedule, { dayLabel } from '../../components/academics/WeeklySchedule';

type Vista = 'inicio' | 'cursos' | 'calificaciones' | 'asistencia' | 'horarios' | 'pagos';
const dinero = (v: unknown) => `S/ ${Number(v || 0).toFixed(2)}`;
const mensaje = (e: any) => e.response?.data?.message || 'No se pudo conectar con el servidor';
const nombres: Record<Vista, string> = {
  inicio: 'Mi panel',
  cursos: 'Mis cursos',
  calificaciones: 'Mis calificaciones',
  asistencia: 'Mi asistencia',
  horarios: 'Mis horarios',
  pagos: 'Mis pagos'
};
const estado = (value: string) => (
  <Badge
    variant={
      value === 'pagado' || value === 'activa' || value === 'presente'
        ? 'success'
        : value === 'pendiente' || value === 'tardanza'
          ? 'warning'
          : value === 'ausente' || value === 'vencido'
            ? 'danger'
            : 'info'
    }
  >
    {mayuscula(value)}
  </Badge>
);
const fecha = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : 'Sin fecha');
const HILO_ASISTENCIA: Record<string, Hilo> = {
  presente: 'celeste',
  tardanza: 'ocre',
  ausente: 'rojo',
  justificado: 'petroleo'
};
const HILO_PAGO: Record<string, Hilo> = {
  pagado: 'celeste',
  pendiente: 'ocre',
  vencido: 'rojo',
  descuento: 'petroleo'
};
/** La última nota de cada curso. */
function ultimasNotas(notas: any[]) {
  const porCurso = new Map<string, any>();
  for (const n of [...notas].sort((a, b) => String(a.fecha_evaluacion).localeCompare(String(b.fecha_evaluacion))))
    porCurso.set(n.curso, n);
  return [...porCurso.values()].map((n) => ({
    valor: Number(n.nota),
    texto: n.curso,
    nota: n.nota_maxima ? `de ${Number(n.nota_maxima)}` : undefined
  }));
}
/** Las tres últimas semanas con lista: de cada día queda la marca que más atención pide. */
function semanasDe(asistencias: any[]) {
  const orden = ['presente', 'justificado', 'tardanza', 'ausente'];
  const semanas = new Map<string, Array<string | null>>();
  for (const a of asistencias) {
    const dia = new Date(`${a.fecha}T12:00:00`);
    const n = (dia.getDay() + 6) % 7;
    if (n > 4) continue;
    dia.setDate(dia.getDate() - n);
    const lunes = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(dia);
    if (!semanas.has(lunes)) {
      if (semanas.size === 3) break;
      semanas.set(lunes, [null, null, null, null, null]);
    }
    const dias = semanas.get(lunes)!;
    if (orden.indexOf(a.estado) > orden.indexOf(dias[n] || '')) dias[n] = a.estado;
  }
  return [...semanas].reverse().map(([texto, dias]) => ({
    texto,
    nudos: dias.map((e) => (e ? { hilo: HILO_ASISTENCIA[e], texto: e } : null))
  }));
}
export default function EstudiantePage({ vista = 'inicio' }: { vista?: Vista }) {
  const { user } = useAuth();
  const { recibo, abrir, cerrar } = useReciboAbierto();
  const [contexto, setContexto] = useState<any>(null);
  const [periodo, setPeriodo] = useState('');
  const [datos, setDatos] = useState<any>(null);
  const [loadingContexto, setLoadingContexto] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [periodError, setPeriodError] = useState('');
  const [reload, setReload] = useState(0);
  const [tipoPago, setTipoPago] = useState<'matricula' | 'mensualidades'>('matricula');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroMes, setFiltroMes] = useState('');
  const [filtroAño, setFiltroAño] = useState('');
  const [cursoFiltro, setCursoFiltro] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [avisos, setAvisos] = useState<any[]>([]);
  const [avisosLoading, setAvisosLoading] = useState(false);
  const [avisosError, setAvisosError] = useState('');
  const primerContexto = usePrimeraCarga(loadingContexto, !!contexto, String(user?.id));
  const primera = usePrimeraCarga(loading, !!datos, periodo);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoadingContexto(true);
    setError('');
    estudianteApi
      .getContexto()
      .then((r) => {
        if (!active) return;
        const ctx = r.data.data;
        setContexto(ctx);
        setPeriodo((current) =>
          ctx.periodos.some((p: any) => String(p.id) === current)
            ? current
            : String((ctx.periodos.find((p: any) => p.activo) || ctx.periodos[0])?.id || '')
        );
      })
      .catch((e) => {
        if (active) setError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoadingContexto(false);
      });
    return () => {
      active = false;
    };
  }, [reload, user?.id]);
  useEffect(() => {
    let active = true;
    setPeriodError('');
    if (!contexto || !periodo) {
      setDatos(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    estudianteApi
      .getPeriodo(Number(periodo))
      .then((r) => {
        if (active) setDatos(r.data.data);
      })
      .catch((e) => {
        if (active) setPeriodError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contexto, periodo]);
  useEffect(() => {
    setCursoFiltro('');
    setFechaInicio('');
    setFechaFin('');
  }, [periodo]);
  useEffect(() => {
    let active = true;
    if (vista !== 'inicio') return;
    setAvisosLoading(true);
    setAvisosError('');
    notificacionesApi
      .getAll({ page: 1, limit: 5 })
      .then((r) => {
        if (active) setAvisos(r.data.data || []);
      })
      .catch((e) => {
        if (active) setAvisosError(mensaje(e));
      })
      .finally(() => {
        if (active) setAvisosLoading(false);
      });
    return () => {
      active = false;
    };
  }, [vista, reload, user?.id]);
  if (primerContexto) return <EsqueletoPagina texto="Cargando tu información" />;
  if (error)
    return (
      <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
    );
  if (!contexto) return null;
  const alumno = contexto.alumno;
  const selected = contexto.periodos.find((p: any) => String(p.id) === periodo);
  const cursos = datos?.cursos || [];
  const pagoMatricula = datos?.pago_matricula;
  const notas = (datos?.calificaciones || []).filter(
    (n: any) => !cursoFiltro || String(n.curso_id) === cursoFiltro
  );
  const asistencias = (datos?.asistencias || []).filter(
    (a: any) =>
      (!cursoFiltro || String(a.curso_id) === cursoFiltro) &&
      (!fechaInicio || a.fecha >= fechaInicio) &&
      (!fechaFin || a.fecha <= fechaFin)
  );
  const cargos = (
    tipoPago === 'matricula' ? (pagoMatricula ? [pagoMatricula] : []) : datos?.mensualidades || []
  ).filter(
    (p: any) =>
      (!filtroEstado || p.estado === filtroEstado) &&
      (tipoPago === 'matricula' ||
        ((!filtroMes || p.mes === filtroMes) && (!filtroAño || Number(p.año) === Number(filtroAño))))
  );
  const suma = (rows: any[], pred: (r: any) => boolean = () => true) =>
    rows.filter(pred).reduce((n: number, r: any) => n + Number(r.monto), 0);
  const fechaHoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const cursosOptions = [
    ...new Map(
      [...cursos, ...(datos?.calificaciones || []), ...(datos?.asistencias || [])]
        .filter((c: any) => c.curso_id)
        .map((c: any) => [c.curso_id, c])
    ).values()
  ] as any[];
  const filtroCurso = (
    <select
      aria-label="Curso"
      className="input-field"
      value={cursoFiltro}
      onChange={(e) => setCursoFiltro(e.target.value)}
    >
      <option value="">Todos mis cursos</option>
      {cursosOptions.map((c) => (
        <option key={c.curso_id} value={c.curso_id}>
          {c.curso}
        </option>
      ))}
    </select>
  );
  const grados = [...new Set(cursos.map((c: any) => c.grado).filter(Boolean))].join(', ');
  const inscritos = cursos.filter((c: any) => c.curso_id).length;
  const enOrden = (periodo && datos) || !periodo;
  const notasKipu = ultimasNotas(datos?.calificaciones || []);
  const deuda = suma(datos?.mensualidades || [], (r) => ['pendiente', 'vencido'].includes(r.estado));
  const clasesDeHoy = (datos?.horarios || [])
    .filter((h: any) => esHoy(h.dia_semana))
    .sort((a: any, b: any) => String(a.hora_inicio).localeCompare(String(b.hora_inicio)));
  const proximas = (datos?.evaluaciones || []).filter((e: any) => e.fecha_evaluacion >= fechaHoy);
  const semanas = semanasDe(asistencias);
  const descripciones: Record<Vista, string> = {
    inicio: periodo
      ? `${grados || 'Sin matrícula académica'}, ${contar(inscritos, 'curso inscrito', 'cursos inscritos')}.`
      : `Código ${alumno.codigo_alumno}`,
    cursos: 'Entra a un curso para ver sus notas, asistencia y horario.',
    calificaciones: 'La nota se muestra con su escala original.',
    asistencia: 'Lo que tus profesores registraron en cada clase.',
    horarios: 'Tus clases de la semana.',
    pagos: 'Aquí ves tus pagos y sus recibos. Para corregir uno, habla con administración.'
  };
  return (
    <div className="space-y-6">
      <PageHeading
        title={vista === 'inicio' ? `Hola, ${alumno.nombre}` : nombres[vista]}
        description={enOrden ? descripciones[vista] : undefined}
      >
        <select
          aria-label="Periodo académico"
          className="input-field w-auto!"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value)}
          disabled={!contexto.periodos.length}
        >
          <option value="">Sin periodo registrado</option>
          {contexto.periodos.map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
              {p.activo ? ', activo' : ', histórico'}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary" onClick={() => setReload((v) => v + 1)}>
          Actualizar
        </button>
      </PageHeading>
      {vista === 'inicio' && <ParaMananaCard />}
      {primera ? (
        <EsqueletoPagina texto="Cargando el periodo" />
      ) : periodError ? (
        <ErrorCarga detalle={periodError} onReintentar={() => setReload((v) => v + 1)} />
      ) : !periodo ? (
        <p className="aviso-suave">
          Todavía no tienes una matrícula académica registrada. Puedes consultar tu perfil y avisos
          personales.
        </p>
      ) : (
        <>
          {vista === 'inicio' && (
            <div className="con-lado">
              <div className="space-y-6">
                <section className="panel-kipu" aria-labelledby="tus-notas">
                  <h2 id="tus-notas">Tus últimas notas</h2>
                  {notasKipu.length ? (
                    <KipuDatos dibujar datos={notasKipu} />
                  ) : (
                    <p>Cuando un profesor registre una nota, la verás aquí, una cuerda por curso.</p>
                  )}
                </section>
                <section>
                  <h2>Próximas evaluaciones</h2>
                  {proximas.length ? (
                    <ul className="lista mt-2">
                      {proximas.map((e: any) => (
                        <li key={e.id}>
                          <strong className="block">
                            {e.nombre} de {e.curso}
                          </strong>
                          <span className="text-gray-500">{mayuscula(fechaLarga(e.fecha_evaluacion))}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">Sin próximas evaluaciones registradas.</p>
                  )}
                </section>
              </div>
              <aside className="space-y-6">
                <section>
                  <h2>Tus clases de hoy</h2>
                  {clasesDeHoy.length ? (
                    <ul className="lista mt-2">
                      {clasesDeHoy.map((h: any) => (
                        <li key={h.id} className="flex gap-4">
                          <span className="tabular-nums">{String(h.hora_inicio).slice(0, 5)}</span>
                          <span className="min-w-0">
                            <strong className="block">{h.curso}</strong>
                            <span className="text-gray-500">
                              {[h.profesor, h.aula && `aula ${h.aula}`].filter(Boolean).join(', ')}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-gray-500">
                      {datos?.horarios?.length
                        ? 'Hoy no tienes clases.'
                        : 'Sin horarios asociados a tus matrículas.'}
                    </p>
                  )}
                  <Link className="enlace px-0!" to="/estudiante/horarios">
                    Ver mi horario de la semana
                  </Link>
                </section>
                <section className={deuda ? 'aviso-ocre' : 'aviso-suave'}>
                  <div>
                    <h2 className="text-base!">
                      {deuda ? `Mensualidades pendientes: ${dinero(deuda)}` : 'Mensualidades al día'}
                    </h2>
                    <p>
                      {pagoMatricula?.estado === 'pagado'
                        ? 'Matrícula pagada'
                        : pagoMatricula
                          ? `Matrícula pendiente de pago: ${dinero(pagoMatricula.monto)}`
                          : 'Sin cobro de matrícula registrado'}
                    </p>
                  </div>
                </section>
                <div className="grid grid-cols-2 gap-3">
                  <Link className="btn-secondary" to="/estudiante/pagos">
                    Ver mis pagos
                  </Link>
                  <Link className="btn-secondary" to="/alertas">
                    Mis alertas
                  </Link>
                </div>
              </aside>
            </div>
          )}
          {vista === 'cursos' &&
            (!cursos.length ? (
              <p className="py-6 text-gray-500">Sin cursos inscritos en este periodo.</p>
            ) : (
              <div className="filas">
                {cursos.map((c: any) => (
                  <Link key={c.matricula_id} className="fila" to={`/estudiante/cursos/${c.matricula_id}`}>
                    <span className="min-w-0 flex-1 basis-60">
                      <strong className="block text-lg">{c.curso || 'Matrícula sin curso asignado'}</strong>
                      <span className="text-gray-500">
                        {c.grado || 'Sin grado'}.{' '}
                        {c.profesores.map((p: any) => p.nombre).join(', ') || 'Sin profesor asignado'}
                      </span>
                    </span>
                    {estado(c.estado_matricula)}
                    <span className="enlace">Ver curso</span>
                  </Link>
                ))}
              </div>
            ))}
          {vista === 'calificaciones' && (
            <>
              <div className="filtros">{filtroCurso}</div>
              <div className="con-kipu">
                {notasKipu.length > 0 && (
                  <section className="panel-kipu" aria-labelledby="ultima-nota">
                    <h2 id="ultima-nota">La última de cada curso</h2>
                    <KipuDatos dibujar datos={notasKipu} />
                  </section>
                )}
                <DataTable
                  data={notas}
                  columns={[
                    { key: 'curso', label: 'Curso' },
                    {
                      key: 'evaluacion',
                      label: 'Evaluación',
                      render: (r: any) => r.evaluacion || `Registro anterior (${r.tipo_evaluacion})`
                    },
                    { key: 'fecha_evaluacion', label: 'Fecha', render: (r: any) => fecha(r.fecha_evaluacion) },
                    {
                      key: 'nota',
                      label: 'Nota',
                      summary: true,
                      render: (r: any) => (
                        <strong className="text-lg tabular-nums">
                          {Number(r.nota)}
                        </strong>
                      )
                    },
                    {
                      key: 'nota_maxima',
                      label: 'Máximo',
                      render: (r: any) => (r.nota_maxima ? Number(r.nota_maxima) : 'Sin escala')
                    },
                    { key: 'observaciones', label: 'Observaciones' }
                  ]}
                  emptyMessage="Sin notas registradas para estos filtros"
                />
              </div>
            </>
          )}
          {vista === 'asistencia' && (
            <>
              <div className="filtros items-end!">
                <label className="block font-semibold">
                  Curso
                  <div className="mt-1 font-normal">{filtroCurso}</div>
                </label>
                <label className="block font-semibold">
                  Desde
                  <input
                    type="date"
                    className="input-field mt-1"
                    min={selected?.fecha_inicio}
                    max={selected?.fecha_fin}
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                  />
                </label>
                <label className="block font-semibold">
                  Hasta
                  <input
                    type="date"
                    className="input-field mt-1"
                    min={selected?.fecha_inicio}
                    max={selected?.fecha_fin}
                    value={fechaFin}
                    onChange={(e) => setFechaFin(e.target.value)}
                  />
                </label>
              </div>
              {fechaInicio && fechaFin && fechaInicio > fechaFin ? (
                <p role="alert" className="aviso aviso-rojo">
                  La fecha inicial debe ser anterior a la final.
                </p>
              ) : (
                <div className="con-kipu">
                  {semanas.length > 0 && (
                    <section className="panel-kipu" aria-labelledby="tus-semanas">
                      <h2 id="tus-semanas">Tus semanas</h2>
                      <KipuEstados cuerdas={semanas} filas={['L', 'M', 'M', 'J', 'V']} />
                      <ul className="leyenda" aria-label="Colores">
                        <li className="act-clase">Presente</li>
                        <li className="act-feriado">Tardanza</li>
                        <li className="leyenda-ausente">Ausente</li>
                        <li className="act-evento">Justificado</li>
                      </ul>
                    </section>
                  )}
                  <div className="space-y-5">
                    <div>
                      {['presente', 'ausente', 'tardanza', 'justificado'].map((s) => (
                        <StatCard
                          key={s}
                          title={mayuscula(s)}
                          value={asistencias.filter((a: any) => a.estado === s).length}
                        />
                      ))}
                    </div>
                    <DataTable
                      data={asistencias}
                      columns={[
                        { key: 'fecha', label: 'Fecha', render: (r: any) => fecha(r.fecha) },
                        { key: 'curso', label: 'Curso' },
                        { key: 'estado', label: 'Estado', summary: true, render: (r: any) => estado(r.estado) },
                        { key: 'minutos_tardanza', label: 'Minutos tarde' },
                        { key: 'observaciones', label: 'Observaciones' }
                      ]}
                      emptyMessage="Sin asistencia registrada para estos filtros"
                    />
                  </div>
                </div>
              )}
            </>
          )}
          {vista === 'horarios' && (
            <WeeklySchedule
              key={periodo}
              blocks={datos?.horarios || []}
              emptyMessage="Sin horarios asociados a tus matrículas"
            />
          )}
          {vista === 'pagos' && (
            <>
              <div className="filtros">
                <div className="mov-pestanas max-w-none!">
                  <MarcaPestana />
                  {(['matricula', 'mensualidades'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={tipoPago === t}
                      onClick={() => {
                        setTipoPago(t);
                        setFiltroEstado('');
                        setFiltroMes('');
                        setFiltroAño('');
                      }}
                    >
                      {t === 'matricula' ? 'Matrícula' : 'Mensualidades'}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Estado de pago"
                  className="input-field"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="">Todos los estados</option>
                  {(tipoPago === 'matricula'
                    ? ['pendiente', 'pagado']
                    : ['pendiente', 'pagado', 'vencido', 'descuento']
                  ).map((s) => (
                    <option key={s} value={s}>
                      {mayuscula(s)}
                    </option>
                  ))}
                </select>
                {tipoPago === 'mensualidades' && (
                  <>
                    <select
                      aria-label="Mes"
                      className="input-field"
                      value={filtroMes}
                      onChange={(e) => setFiltroMes(e.target.value)}
                    >
                      <option value="">Todos los meses</option>
                      {[...new Set((datos?.mensualidades || []).map((p: any) => p.mes))].map((m) => (
                        <option key={String(m)} value={String(m)}>
                          {String(m)}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Año"
                      placeholder="Todos los años"
                      type="number"
                      min="1901"
                      max="2155"
                      className="input-field sm:w-44!"
                      value={filtroAño}
                      onChange={(e) => setFiltroAño(e.target.value)}
                    />
                  </>
                )}
              </div>
              {tipoPago === 'mensualidades' && cargos.length > 0 && (
                <section className="panel-kipu" aria-label="Tus mensualidades en nudos">
                  <KipuEstados
                    cuerdas={cargos.map((c: any) => ({
                      texto: `${mayuscula(String(c.mes)).slice(0, 3)} ${c.año}`,
                      nota: mayuscula(c.estado),
                      nudos: [{ hilo: HILO_PAGO[c.estado] || 'crema', texto: c.estado }]
                    }))}
                  />
                </section>
              )}
              <div>
                <StatCard title="Registrado" value={dinero(suma(cargos))} />
                <StatCard title="Pagado" value={dinero(suma(cargos, (r) => r.estado === 'pagado'))} tono="bien" />
                <StatCard
                  title="Pendiente o vencido"
                  value={dinero(suma(cargos, (r) => ['pendiente', 'vencido'].includes(r.estado)))}
                  tono={
                    cargos.some((r: any) => ['pendiente', 'vencido'].includes(r.estado)) ? 'alerta' : undefined
                  }
                />
              </div>
              <DataTable
                data={cargos}
                columns={[
                  {
                    key: 'nombre',
                    label: 'Concepto',
                    render: (r: any) =>
                      tipoPago === 'matricula' ? 'Matrícula' : `${mayuscula(String(r.mes))} ${r.año}`
                  },
                  { key: 'monto', label: 'Importe', summary: true, render: (r: any) => dinero(r.monto) },
                  { key: 'estado', label: 'Estado', summary: true, render: (r: any) => estado(r.estado) },
                  {
                    key: 'fecha_pago',
                    label: 'Fecha de pago',
                    render: (r: any) => (r.fecha_pago ? fecha(r.fecha_pago) : 'Sin pagar')
                  },
                  { key: 'recibo_numero', label: 'Número', render: (r: any) => r.recibo_numero || 'Sin recibo' },
                  {
                    key: 'actions',
                    label: '',
                    render: (r: any) =>
                      r.recibo_id && (
                        <button
                          type="button"
                          className="btn-secondary min-h-11! px-3!"
                          aria-label={`Ver recibo de ${tipoPago === 'matricula' ? 'matrícula' : `${r.mes} ${r.año}`}`}
                          onClick={() => abrir(r.recibo_id)}
                        >
                          Ver recibo
                        </button>
                      )
                  }
                ]}
                emptyMessage={
                  tipoPago === 'matricula'
                    ? 'No hay un cobro de matrícula registrado para estos filtros'
                    : 'Sin mensualidades para estos filtros'
                }
              />
              <ReciboModal id={recibo} onClose={cerrar} />
            </>
          )}
        </>
      )}
      {vista === 'inicio' && (
        <>
          <PendientesCard />
          <section className="card">
            <h2>Avisos</h2>
            {avisosLoading && !avisos.length ? (
              <EsqueletoLineas lineas={2} texto="Cargando avisos" />
            ) : avisosError ? (
              <ErrorCarga dentro detalle={avisosError} onReintentar={() => setReload((v) => v + 1)} />
            ) : avisos.length ? (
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
            <Link className="enlace px-0!" to="/estudiante/notificaciones">
              Mis notificaciones
            </Link>
          </section>
        </>
      )}
    </div>
  );
}

export function EstudianteCursoPage() {
  const { matriculaId } = useParams();
  const navigate = useNavigate();
  const [datos, setDatos] = useState<any>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const primera = usePrimeraCarga(loading, !!datos, matriculaId);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    estudianteApi
      .getCurso(Number(matriculaId))
      .then((r) => {
        if (active) setDatos(r.data.data);
      })
      .catch((e) => {
        if (active) setError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matriculaId, reload]);
  if (primera) return <EsqueletoPagina texto="Cargando el curso" />;
  if (error)
    return (
      <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
    );
  if (!datos) return null;
  return (
    <div className="space-y-6">
      <PageHeading
        title={datos.curso.curso || 'Matrícula sin curso'}
        description={`${datos.curso.grado}, ${datos.periodo.nombre}. ${datos.curso.profesores.map((p: any) => p.nombre).join(', ') || 'Sin profesor asignado'}.`}
      >
        <button type="button" className="btn-secondary" onClick={() => navigate('/estudiante/cursos')}>
          Volver a mis cursos
        </button>
      </PageHeading>
      <div className="con-lado">
        <div className="space-y-6">
          <section>
            <h2 className="mb-2">Mis notas</h2>
            <DataTable
              data={datos.calificaciones}
              columns={[
                { key: 'evaluacion', label: 'Evaluación', render: (r: any) => r.evaluacion || 'Registro anterior' },
                { key: 'nota', label: 'Mi nota', summary: true, render: (r: any) => Number(r.nota) },
                { key: 'fecha_evaluacion', label: 'Fecha', render: (r: any) => fecha(r.fecha_evaluacion) }
              ]}
              emptyMessage="Sin calificaciones registradas"
            />
          </section>
          <section>
            <h2 className="mb-2">Mi asistencia en este curso</h2>
            <DataTable
              data={datos.asistencias}
              columns={[
                { key: 'fecha', label: 'Fecha', render: (r: any) => fecha(r.fecha) },
                { key: 'estado', label: 'Estado', summary: true, render: (r: any) => estado(r.estado) },
                { key: 'minutos_tardanza', label: 'Minutos tarde' },
                { key: 'observaciones', label: 'Observaciones' }
              ]}
              emptyMessage="Sin asistencia registrada"
            />
          </section>
        </div>
        <aside className="space-y-6">
          <section>
            <h2>Evaluaciones del curso</h2>
            {datos.evaluaciones.length ? (
              <ul className="lista mt-2">
                {datos.evaluaciones.map((e: any) => (
                  <li key={e.id}>
                    <strong className="block">{e.nombre}</strong>
                    <span className="text-gray-500">
                      {mayuscula(fechaLarga(e.fecha_evaluacion))}, sobre {Number(e.nota_maxima)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-gray-500">Sin evaluaciones registradas.</p>
            )}
          </section>
          <section>
            <h2>Horario del curso</h2>
            {datos.horarios.length ? (
              <ul className="lista mt-2">
                {datos.horarios.map((h: any) => (
                  <li key={h.id}>
                    <strong className="block">{dayLabel(h.dia_semana)}</strong>
                    <span className="tabular-nums text-gray-500">
                      {String(h.hora_inicio).slice(0, 5)} a {String(h.hora_fin).slice(0, 5)}
                      {h.aula ? `, aula ${h.aula}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-gray-500">Sin horarios registrados.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
