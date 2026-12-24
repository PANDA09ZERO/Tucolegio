import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoTabla } from '../../components/ui/Esqueletos';
import { Lienzo, Nudo, Soga, type Hilo } from '../../components/ui/kipu';
import { ErrorCarga, Guardando, MarcaPestana } from '../../components/ui/KipuCargando';
import ResponsiveRecordTable from '../../components/ui/ResponsiveRecordTable';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { asistenciasApi, configuracionApi } from '../../api/endpoints';
import type { Asistencia, OfertaAcademica } from '../../types';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import TareaCurso from './TareaCurso';

type AttendanceState = Asistencia['estado'];
type AttendanceMark = { estado: AttendanceState; minutos_tardanza: number; observaciones: string };
type AttendanceHistoryRow = Asistencia & { nombre: string; apellido: string; codigo_alumno: string };

function getLocalDate() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function clampDateToPeriod(date: string, start: string, end: string) {
  return date < start ? start : date > end ? end : date;
}

const HILO_DE: Record<AttendanceState, Hilo> = {
  presente: 'celeste',
  tardanza: 'ocre',
  ausente: 'rojo',
  justificado: 'petroleo'
};
const ESTADOS: Array<{ estado: AttendanceState; texto: string; letra: string }> = [
  { estado: 'presente', texto: 'Presente', letra: 'P' },
  { estado: 'tardanza', texto: 'Tarde', letra: 'T' },
  { estado: 'ausente', texto: 'Ausente', letra: 'F' },
  { estado: 'justificado', texto: 'Justif.', letra: 'J' }
];
const VARIANTE = { presente: 'success', tardanza: 'warning', ausente: 'danger', justificado: 'info' } as const;
const NOMBRE_ESTADO = { presente: 'Presente', tardanza: 'Tardanza', ausente: 'Ausente', justificado: 'Justificado' };
const POR_CUERDA = 20;

/** Cada alumno marcado es un nudo. Queda a la vista mientras se pasa lista y no frena al siguiente. */
function KipuDeLista({
  alumnos,
  marcas,
  ultimo,
  guardado,
  cargando
}: {
  alumnos: number[];
  marcas: Record<number, AttendanceMark>;
  ultimo?: number;
  guardado: boolean;
  cargando: boolean;
}) {
  const total = alumnos.filter((id) => marcas[id]).length;
  const cuerdas = Math.ceil(alumnos.length / POR_CUERDA);
  const largo = Math.max(12, Math.min(alumnos.length, POR_CUERDA)) * 30;
  return (
    <div className="panel-kipu lista-kipu">
      <div className="mx-auto max-w-2xl">
        <Lienzo ancho={largo} alto={cuerdas * 34} etiqueta={`${total} de ${alumnos.length} alumnos marcados`}>
          {Array.from({ length: cuerdas }, (_, c) => (
            <Soga key={c} d={`M6 ${17 + c * 34}H${largo - 6}`} g={8} hilo="crema" />
          ))}
          {alumnos.map((id, i) =>
            marcas[id] ? (
              <g
                key={`${id}-${marcas[id].estado}`}
                className={guardado ? 'kipu-ajusta' : ultimo === id ? 'kipu-nudo-nuevo' : undefined}
              >
                <Nudo
                  x={15 + (i % POR_CUERDA) * 30}
                  y={17 + Math.floor(i / POR_CUERDA) * 34}
                  g={9}
                  hilo={HILO_DE[marcas[id].estado]}
                />
              </g>
            ) : null
          )}
        </Lienzo>
      </div>
      <p role="status" className="mt-1 text-center">
        {cargando
          ? 'Cargando asistencia'
          : guardado
            ? 'Asistencia guardada'
            : `${total} de ${alumnos.length} marcados`}
      </p>
    </div>
  );
}

export default function OfertaAsistenciasPage() {
  const { ofertaId } = useParams<{ ofertaId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [sessionError, setSessionError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [historyRetry, setHistoryRetry] = useState(0);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const sessionRequest = useRef(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const esHistorial = searchParams.get('vista') === 'historial';
  const [oferta, setOferta] = useState<OfertaAcademica | null>(null);
  const soloLectura = user?.rol === 'profesor' && !oferta?.periodo_activo;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fecha, setFecha] = useState(getLocalDate());
  const [fechaInicio, setFechaInicio] = useState(getLocalDate());
  const [fechaFin, setFechaFin] = useState(getLocalDate());
  const [marcas, setMarcas] = useState<Record<number, AttendanceMark>>({});
  const fechaMostrada = useRef('');
  const [conNota, setConNota] = useState<number[]>([]);
  const [ultimo, setUltimo] = useState<number>();
  const [guardado, setGuardado] = useState(false);
  const [historial, setHistorial] = useState<AttendanceHistoryRow[]>([]);
  const [resumen, setResumen] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!ofertaId) return;
    let active = true;
    setLoading(true);
    setLoadError('');
    setOferta(null);
    configuracionApi
      .getOferta(Number(ofertaId))
      .then((response) => {
        if (!active) return;
        const loadedOffer = response.data.data || null;
        setOferta(loadedOffer);
        if (loadedOffer?.fecha_inicio && loadedOffer.fecha_fin) {
          const inPeriod = clampDateToPeriod(getLocalDate(), loadedOffer.fecha_inicio, loadedOffer.fecha_fin);
          setFecha(inPeriod);
          setFechaInicio(inPeriod);
          setFechaFin(inPeriod);
        }
      })
      .catch((error: any) => {
        if (!active) return;
        setOferta(null);
        setLoadError(error.response?.data?.message || 'No se pudo cargar la oferta');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      sessionRequest.current++;
    };
  }, [ofertaId, reload]);

  const loadSession = useCallback(async () => {
    if (!ofertaId || !oferta || esHistorial) {
      setLoadingSession(false);
      return;
    }
    if (
      oferta.fecha_inicio &&
      oferta.fecha_fin &&
      (!fecha || fecha < oferta.fecha_inicio || fecha > oferta.fecha_fin)
    ) {
      setMarcas({});
      setSessionError('Selecciona una fecha dentro del periodo');
      setLoadingSession(false);
      return;
    }
    const request = ++sessionRequest.current;
    setLoadingSession(true);
    setSessionError('');
    // Al guardar se vuelve a pedir la misma fecha: lo marcado se queda a la vista.
    if (fechaMostrada.current !== fecha) setMarcas({});
    setGuardado(false);
    try {
      const response = await asistenciasApi.getByOferta(Number(ofertaId), fecha);
      if (request !== sessionRequest.current) return;
      const initialMarks: Record<number, AttendanceMark> = {};
      (response.data.data?.asistencias || []).forEach((record) => {
        initialMarks[record.alumno_id] = {
          estado: record.estado,
          minutos_tardanza: record.minutos_tardanza || 0,
          observaciones: record.observaciones || ''
        };
      });
      setMarcas(initialMarks);
      fechaMostrada.current = fecha;
    } catch (error: any) {
      if (request === sessionRequest.current) {
        setMarcas({});
        fechaMostrada.current = '';
        setSessionError(error.response?.data?.message || 'No se pudo cargar la asistencia de la fecha');
      }
    } finally {
      if (request === sessionRequest.current) setLoadingSession(false);
    }
  }, [ofertaId, oferta, fecha, esHistorial]);

  useEffect(() => {
    loadSession();
    return () => {
      sessionRequest.current++;
    };
  }, [loadSession]);

  useEffect(() => {
    if (!ofertaId || !oferta || !esHistorial) {
      setLoadingHistory(false);
      return;
    }
    let active = true;
    setHistoryError('');
    if (
      fechaInicio > fechaFin ||
      (oferta.fecha_inicio &&
        oferta.fecha_fin &&
        (fechaInicio < oferta.fecha_inicio || fechaFin > oferta.fecha_fin))
    ) {
      setHistoryError('Seleccione un rango válido dentro del periodo');
      setLoadingHistory(false);
      return;
    }
    setLoadingHistory(true);
    asistenciasApi
      .getHistorialByOferta(Number(ofertaId), { fecha_inicio: fechaInicio, fecha_fin: fechaFin })
      .then((response) => {
        if (active) {
          setHistorial(response.data.data?.asistencias || []);
          setResumen(response.data.data?.resumen || {});
        }
      })
      .catch((error: any) => {
        if (active) {
          setHistorial([]);
          setResumen({});
        }
        if (active) setHistoryError(error.response?.data?.message || 'No se pudo cargar el historial');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [ofertaId, oferta, esHistorial, fechaInicio, fechaFin, historyRetry]);

  const updateMark = (alumnoId: number, update: Partial<AttendanceMark>) => {
    setUltimo(alumnoId);
    setGuardado(false);
    setMarcas((current) => ({
      ...current,
      [alumnoId]: {
        estado: current[alumnoId]?.estado || 'presente',
        minutos_tardanza: current[alumnoId]?.minutos_tardanza || 0,
        observaciones: current[alumnoId]?.observaciones || '',
        ...update
      }
    }));
  };

  const marcarTodosPresentes = () => {
    const defaults: Record<number, AttendanceMark> = {};
    (oferta?.alumnos || []).forEach((alumno) => {
      defaults[alumno.alumno_id] = { estado: 'presente', minutos_tardanza: 0, observaciones: '' };
    });
    setUltimo(undefined);
    setGuardado(false);
    setMarcas(defaults);
  };

  const guardar = async () => {
    if (!ofertaId || !oferta || soloLectura || saving || loadingSession || sessionError) return;
    const asistencias = Object.entries(marcas)
      .filter(([id]) => (oferta.alumnos || []).some((alumno) => alumno.alumno_id === Number(id)))
      .map(([alumnoId, mark]) => ({
        alumno_id: Number(alumnoId),
        estado: mark.estado,
        minutos_tardanza: mark.estado === 'tardanza' ? mark.minutos_tardanza : 0,
        observaciones: mark.observaciones || undefined
      }));
    if (!asistencias.length) {
      toast.error('Marca al menos un estado de asistencia');
      return;
    }
    if (
      asistencias.some(
        (record) =>
          record.estado === 'tardanza' && (record.minutos_tardanza < 1 || record.minutos_tardanza > 120)
      )
    ) {
      toast.error('La tardanza debe tener entre 1 y 120 minutos');
      return;
    }
    setSaving(true);
    try {
      await asistenciasApi.registerOfertaBulk(Number(ofertaId), fecha, asistencias);
      toast.success(`${asistencias.length} asistencias guardadas`);
      await loadSession();
      setGuardado(true);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudieron guardar las asistencias');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <EsqueletoTabla texto="Cargando la lista" />;
  if (loadError)
    return (
      <ErrorCarga detalle={loadError} onReintentar={() => setReload((value) => value + 1)} />
    );
  if (!oferta)
    return <div className="card py-10 text-center text-gray-500">Oferta académica no encontrada.</div>;
  const roster = oferta.alumnos || [];
  const bloqueada = saving || soloLectura || loadingSession || !!sessionError;
  const setView = (history: boolean) => {
    if (history) setSearchParams({ vista: 'historial' });
    else setSearchParams({});
  };

  return (
    <div className="space-y-5">
      {historyError && (
        <ErrorCarga dentro detalle={historyError} onReintentar={() => setHistoryRetry((value) => value + 1)} boton="Reintentar historial" />
      )}
      {sessionError && (
        <ErrorCarga dentro detalle={sessionError} onReintentar={loadSession} />
      )}
      <PageHeading
        title={`Asistencia: ${oferta.curso}`}
        description={`${oferta.grado}, ${oferta.nivel}. Periodo ${oferta.periodo}.${soloLectura ? ' Periodo histórico: solo consulta.' : ''}`}
        principal={
          !esHistorial && (
            <button
              type="button"
              onClick={guardar}
              disabled={bloqueada || Object.keys(marcas).length === 0}
              className="btn-primary"
            >
              {saving ? <Guardando /> : `Guardar lista (${Object.keys(marcas).length})`}
            </button>
          )
        }
      >
        <button
          type="button"
          onClick={() => navigate(`/cursos/oferta/${oferta.periodo_grado_curso_id}`)}
          className="btn-secondary"
        >
          Ver curso
        </button>
      </PageHeading>

      <div className="mov-pestanas">
        <MarcaPestana />
        <button
          disabled={saving}
          onClick={() => setView(false)}
          aria-pressed={!esHistorial}
        >
          Registrar
        </button>
        <button
          disabled={saving}
          onClick={() => setView(true)}
          aria-pressed={esHistorial}
        >
          Historial
        </button>
      </div>

      {!esHistorial ? (
        <>
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label htmlFor="attendance-date" className="mb-1 block font-semibold">
                Fecha
              </label>
              <input
                id="attendance-date"
                type="date"
                disabled={saving}
                value={fecha}
                min={oferta.fecha_inicio}
                max={oferta.fecha_fin}
                onChange={(event) => setFecha(event.target.value)}
                className="input-field w-auto"
              />
            </div>
            <button
              type="button"
              onClick={marcarTodosPresentes}
              disabled={bloqueada || roster.length === 0}
              className="btn-secondary"
            >
              Todos presentes
            </button>
          </div>
          {roster.length === 0 ? (
            <p className="py-6 text-gray-500">No hay alumnos activos en esta oferta.</p>
          ) : (
            <ul className="filas" aria-label="Registro de asistencia">
              {roster.map((alumno) => {
                const id = alumno.alumno_id;
                const mark = marcas[id];
                const verNota = !!mark?.observaciones || conNota.includes(id);
                return (
                  <li key={id} className="fila fila-lista">
                    <div className="min-w-0">
                      <p className="break-words font-bold">
                        {alumno.apellido}, {alumno.nombre}
                      </p>
                      <p className="text-sm text-gray-500">{alumno.codigo_alumno}</p>
                    </div>
                    <div role="group" aria-label={`Asistencia de ${alumno.nombre} ${alumno.apellido}`} className="estados">
                      {ESTADOS.map(({ estado, texto, letra }) => (
                        <button
                          key={estado}
                          type="button"
                          data-estado={estado}
                          aria-label={NOMBRE_ESTADO[estado]}
                          aria-pressed={mark?.estado === estado}
                          disabled={bloqueada}
                          onClick={() =>
                            updateMark(id, {
                              estado,
                              minutos_tardanza: estado === 'tardanza' ? mark?.minutos_tardanza || 1 : 0
                            })
                          }
                        >
                          <span className="sm:hidden">{letra}</span>
                          <span className="hidden sm:inline">{texto}</span>
                        </button>
                      ))}
                    </div>
                    {mark && (
                      <div className="fila-detalle">
                        {mark.estado === 'tardanza' && (
                          <label className="flex items-center gap-2">
                            Minutos
                            <input
                              disabled={bloqueada}
                              type="number"
                              min="1"
                              max="120"
                              value={mark.minutos_tardanza || 1}
                              onChange={(event) => updateMark(id, { minutos_tardanza: Number(event.target.value) })}
                              className="input-field w-20"
                              aria-label={`Minutos tarde de ${alumno.nombre}`}
                            />
                          </label>
                        )}
                        {verNota ? (
                          <input
                            disabled={bloqueada}
                            value={mark.observaciones || ''}
                            placeholder="Observación"
                            onChange={(event) => updateMark(id, { observaciones: event.target.value })}
                            className="input-field min-w-0 flex-1"
                            aria-label={`Observación de ${alumno.nombre}`}
                          />
                        ) : (
                          <button
                            type="button"
                            className="enlace"
                            disabled={bloqueada}
                            aria-label={`Agregar observación de ${alumno.nombre} ${alumno.apellido}`}
                            onClick={() => setConNota((lista) => [...lista, id])}
                          >
                            Agregar observación
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {roster.length > 0 && (
            <KipuDeLista
              alumnos={roster.map((a) => a.alumno_id)}
              marcas={marcas}
              ultimo={ultimo}
              guardado={guardado}
              cargando={loadingSession && !saving}
            />
          )}
        </section>
        <TareaCurso ofertaId={Number(ofertaId)} fin={oferta.fecha_fin} soloLectura={soloLectura} />
        </>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="font-semibold">
              Desde
              <input
                type="date"
                value={fechaInicio}
                min={oferta.fecha_inicio}
                max={oferta.fecha_fin}
                onChange={(event) => setFechaInicio(event.target.value)}
                className="input-field mt-1 block w-auto"
              />
            </label>
            <label className="font-semibold">
              Hasta
              <input
                type="date"
                value={fechaFin}
                min={oferta.fecha_inicio}
                max={oferta.fecha_fin}
                onChange={(event) => setFechaFin(event.target.value)}
                className="input-field mt-1 block w-auto"
              />
            </label>
          </div>
          <div>
            <StatCard title="Presentes" value={resumen.presente || 0} tono="bien" />
            <StatCard title="Tardanzas" value={resumen.tardanza || 0} />
            <StatCard title="Ausentes" value={resumen.ausente || 0} tono={resumen.ausente ? 'alerta' : undefined} />
            <StatCard title="Justificados" value={resumen.justificado || 0} />
          </div>
          <DataTable
            data={historial}
            isLoading={loadingHistory}
            emptyMessage="Sin asistencias en el rango seleccionado."
            columns={[
              { key: 'alumno', label: 'Alumno', render: (r) => `${r.apellido}, ${r.nombre}` },
              { key: 'fecha', label: 'Fecha', summary: true },
              {
                key: 'estado',
                label: 'Estado',
                render: (r) => (
                  <Badge variant={VARIANTE[r.estado]}>{NOMBRE_ESTADO[r.estado]}</Badge>
                )
              },
              {
                key: 'minutos',
                label: 'Minutos tarde',
                render: (r) => (r.estado === 'tardanza' ? r.minutos_tardanza : 'No aplica')
              }
            ]}
          />
        </section>
      )}
    </div>
  );
}
