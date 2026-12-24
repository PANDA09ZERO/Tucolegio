import DataTable from '../../components/ui/DataTable';
import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoTabla } from '../../components/ui/Esqueletos';
import { ErrorCarga, Guardando } from '../../components/ui/KipuCargando';
import ResponsiveRecordTable from '../../components/ui/ResponsiveRecordTable';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { calificacionesApi, configuracionApi, evaluacionesApi } from '../../api/endpoints';
import type { Calificacion, EvaluacionAcademica, OfertaAcademica } from '../../types';
import Modal from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

function getLocalDate() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function clampDateToPeriod(date: string, start: string, end: string) {
  return date < start ? start : date > end ? end : date;
}

function displayDate(date?: string) {
  return date ? date.split('-').reverse().join('/') : 'Sin definir';
}

export default function OfertaCalificacionesPage() {
  const { ofertaId } = useParams<{ ofertaId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const submitting = useRef(false);
  const loadRequest = useRef(0);
  const [oferta, setOferta] = useState<OfertaAcademica | null>(null);
  const [evaluaciones, setEvaluaciones] = useState<EvaluacionAcademica[]>([]);
  const [calificaciones, setCalificaciones] = useState<
    Array<
      Calificacion & {
        evaluacion_id: number | null;
        evaluacion_nombre?: string;
        nombre: string;
        apellido: string;
        codigo_alumno: string;
      }
    >
  >([]);
  const [evaluacionId, setEvaluacionId] = useState('');
  const [notas, setNotas] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    nombre: '',
    tipo: 'practica',
    fecha_evaluacion: getLocalDate(),
    nota_maxima: '20'
  });

  const loadLibro = useCallback(async () => {
    if (!ofertaId) return;
    const request = ++loadRequest.current;
    const responses = await Promise.all([
      configuracionApi.getOferta(Number(ofertaId)),
      calificacionesApi.getLibroOferta(Number(ofertaId)),
      evaluacionesApi.getByOferta(Number(ofertaId))
    ]).catch((error) => {
      if (request === loadRequest.current) throw error;
      return null;
    });
    if (!responses || request !== loadRequest.current) return;
    const [offerResponse, bookResponse, evaluationResponse] = responses;
    const loadedOffer = offerResponse.data.data || null;
    setOferta(loadedOffer);
    if (loadedOffer?.fecha_inicio && loadedOffer.fecha_fin) {
      setForm((current) => ({
        ...current,
        fecha_evaluacion: clampDateToPeriod(
          current.fecha_evaluacion,
          loadedOffer.fecha_inicio!,
          loadedOffer.fecha_fin!
        )
      }));
    }
    const book = bookResponse.data.data;
    setCalificaciones(book?.calificaciones || []);
    const list = evaluationResponse.data.data || book?.evaluaciones || [];
    setEvaluaciones(list);
    setEvaluacionId((current) =>
      current && list.some((item) => String(item.id) === current)
        ? current
        : list[0]
          ? String(list[0].id)
          : ''
    );
  }, [ofertaId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setOferta(null);
    setCalificaciones([]);
    loadLibro()
      .catch((error: any) => {
        if (active)
          setLoadError(error.response?.data?.message || 'No se pudo cargar el libro de calificaciones');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      loadRequest.current++;
    };
  }, [loadLibro, reload]);

  const soloLectura = user?.rol === 'profesor' && !oferta?.periodo_activo;
  const evaluacionActual = evaluaciones.find((item) => String(item.id) === evaluacionId);
  useEffect(() => {
    if (!evaluacionActual) {
      setNotas({});
      return;
    }
    const currentNotes: Record<number, string> = {};
    calificaciones
      .filter((item) => item.evaluacion_id === evaluacionActual.id)
      .forEach((item) => {
        currentNotes[item.alumno_id] = String(item.nota);
      });
    setNotas(currentNotes);
  }, [evaluacionActual, calificaciones]);

  const guardarEvaluacion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !oferta ||
      !evaluacionActual ||
      soloLectura ||
      saving ||
      submitting.current ||
      evaluacionActual.estado !== 'activa'
    )
      return;
    const grades = Object.entries(notas)
      .filter(
        ([id, value]) =>
          value.trim() !== '' && (oferta.alumnos || []).some((alumno) => alumno.alumno_id === Number(id))
      )
      .map(([alumnoId, value]) => ({ alumno_id: Number(alumnoId), nota: Number(value) }));
    if (!grades.length) {
      toast.error('Ingresa al menos una calificación');
      return;
    }
    if (
      grades.some(
        (item) =>
          !Number.isFinite(item.nota) ||
          item.nota < 0 ||
          item.nota > evaluacionActual.nota_maxima ||
          item.nota > 20
      )
    ) {
      toast.error(`Las notas deben estar entre 0 y ${evaluacionActual.nota_maxima}`);
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await calificacionesApi.registerOfertaBulk(oferta.periodo_grado_curso_id, evaluacionActual.id, grades);
      toast.success(`${grades.length} calificaciones guardadas`);
      await loadLibro().catch((error: any) =>
        setLoadError(
          error.response?.data?.message || 'Las notas se guardaron, pero no se pudo actualizar el libro'
        )
      );
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudieron guardar las calificaciones');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const crearEvaluacion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!oferta || soloLectura || saving || submitting.current) return;
    const maximum = Number(form.nota_maxima);
    if (
      !form.nombre.trim() ||
      !form.fecha_evaluacion ||
      !Number.isFinite(maximum) ||
      maximum <= 0 ||
      maximum > 20 ||
      form.fecha_evaluacion < oferta.fecha_inicio! ||
      form.fecha_evaluacion > oferta.fecha_fin!
    ) {
      toast.error('Revisa el nombre, la fecha y la nota máxima de la evaluación');
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      const response = await evaluacionesApi.create(oferta.periodo_grado_curso_id, {
        nombre: form.nombre.trim(),
        tipo: form.tipo,
        fecha_evaluacion: form.fecha_evaluacion,
        nota_maxima: Number(form.nota_maxima)
      });
      const newId = response.data.data?.id;
      if (newId) setEvaluacionId(String(newId));
      setShowCreate(false);
      setForm({
        nombre: '',
        tipo: 'practica',
        fecha_evaluacion: clampDateToPeriod(getLocalDate(), oferta.fecha_inicio!, oferta.fecha_fin!),
        nota_maxima: '20'
      });
      toast.success('Evaluación creada');
      await loadLibro().catch((error: any) =>
        setLoadError(
          error.response?.data?.message || 'La evaluación se creó, pero no se pudo actualizar el libro'
        )
      );
      if (newId) setEvaluacionId(String(newId));
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudo crear la evaluación');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  if (loading) return <EsqueletoTabla texto="Cargando el libro de calificaciones" />;
  if (loadError)
    return (
      <ErrorCarga detalle={loadError} onReintentar={() => setReload((value) => value + 1)} />
    );
  if (!oferta)
    return <div className="card py-10 text-center text-gray-500">Oferta académica no encontrada.</div>;

  const periodRange = `${displayDate(oferta.fecha_inicio)} al ${displayDate(oferta.fecha_fin)}`;
  const today = getLocalDate();
  const todayOutsidePeriod = Boolean(
    oferta.fecha_inicio && oferta.fecha_fin && (today < oferta.fecha_inicio || today > oferta.fecha_fin)
  );
  const legacyGrades = calificaciones.filter((item) => item.evaluacion_id === null);

  return (
    <div className="space-y-5">
      <PageHeading
        title={`Libro de calificaciones: ${oferta.curso}`}
        description={`${oferta.grado}, ${oferta.nivel}. Periodo ${oferta.periodo}, del ${periodRange}.${soloLectura ? ' Periodo histórico: solo consulta.' : ''}`}
        principal={
          evaluacionActual && (
            <button
              type="submit"
              form="notas"
              disabled={soloLectura || saving || evaluacionActual.estado !== 'activa'}
              className="btn-primary"
            >
              {saving ? <Guardando /> : 'Guardar notas'}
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
        <button
          type="button"
          disabled={soloLectura || saving}
          onClick={() => setShowCreate(true)}
          className="btn-secondary"
        >
          Nueva evaluación
        </button>
      </PageHeading>

      {todayOutsidePeriod && (
        <div className="aviso-ocre" role="alert">
          Hoy ({displayDate(today)}) está fuera de las fechas del periodo {oferta.periodo}: {periodRange}. Las
          evaluaciones de este libro deben pertenecer a ese rango.
          {user?.rol === 'administrador' ? (
            <p className="mt-2">
              Si el calendario institucional cambió,{' '}
              <Link to="/periodos" className="font-medium underline">
                revisar fechas en Periodos académicos
              </Link>
              . Si la evaluación corresponde a otro periodo, abre su libro.
            </p>
          ) : (
            <p className="mt-2">
              Solicita a administración que revise el calendario o la asignación al periodo correcto.
            </p>
          )}
        </div>
      )}
      {!evaluaciones.length ? (
        <p className="py-6 text-gray-500">
          Todavía no hay evaluaciones para esta oferta. Crea la primera con «Nueva evaluación».
        </p>
      ) : (
        <div className="con-indice">
          <nav className="indice" aria-label="Evaluaciones">
            {evaluaciones.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={String(item.id) === evaluacionId}
                disabled={saving}
                onClick={() => setEvaluacionId(String(item.id))}
              >
                {item.nombre}{' '}
                <small>
                  {displayDate(item.fecha_evaluacion)}, sobre {Number(item.nota_maxima)}
                </small>
              </button>
            ))}
          </nav>
          {evaluacionActual && (
            <form id="notas" onSubmit={guardarEvaluacion} className="min-w-0">
              <h2>{evaluacionActual.nombre}</h2>
              <p className="mt-1 text-gray-500">
                <span className="capitalize">{evaluacionActual.tipo}</span> del{' '}
                {displayDate(evaluacionActual.fecha_evaluacion)}, escala de 0 a {Number(evaluacionActual.nota_maxima)}.
                El promedio es la media simple de las notas en esta misma escala, no la nota final.
              </p>
              {!(oferta.alumnos || []).length && (
                <p className="py-6 text-gray-500">No hay alumnos activos en esta oferta.</p>
              )}
              <ul className="filas mt-4" aria-label="Calificaciones">
                {(oferta.alumnos || []).map((alumno) => {
                  const saved = calificaciones.filter(
                    (item) =>
                      item.alumno_id === alumno.alumno_id &&
                      evaluaciones.some(
                        (evaluation) =>
                          evaluation.id === item.evaluacion_id &&
                          Number(evaluation.nota_maxima) === Number(evaluacionActual.nota_maxima)
                      )
                  );
                  const average = saved.length
                    ? saved.reduce((total, item) => total + Number(item.nota), 0) / saved.length
                    : null;
                  return (
                    <li key={alumno.alumno_id} className="fila fila-nota">
                      <div className="min-w-0">
                        <p className="break-words font-bold">
                          {alumno.apellido}, {alumno.nombre}
                        </p>
                        <p className="text-sm text-gray-500">{alumno.codigo_alumno}</p>
                      </div>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max={evaluacionActual.nota_maxima}
                        step="0.01"
                        value={notas[alumno.alumno_id] || ''}
                        onChange={(event) =>
                          setNotas((current) => ({ ...current, [alumno.alumno_id]: event.target.value }))
                        }
                        className="input-field text-center font-bold tabular-nums"
                        aria-label={`Nota de ${alumno.nombre} ${alumno.apellido}`}
                        disabled={saving || soloLectura || evaluacionActual.estado !== 'activa'}
                      />
                      <div className="promedio">
                        {average !== null && (
                          <span className="barra" aria-hidden="true">
                            <span
                              style={{ width: `${(average / Number(evaluacionActual.nota_maxima)) * 100}%` }}
                            />
                          </span>
                        )}
                        <p className="text-sm tabular-nums text-gray-500">
                          {average === null
                            ? 'Sin nota'
                            : `Promedio ${average.toFixed(2)} de ${Number(evaluacionActual.nota_maxima)}`}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </form>
          )}
        </div>
      )}

      {legacyGrades.length > 0 && (
        <section className="space-y-3">
          <h2>Notas históricas sin evaluación vinculada</h2>
          <p className="text-gray-500">
            Se conservan como registros heredados y no se convierten en evaluaciones nuevas.
          </p>
          <DataTable
            data={legacyGrades}
            columns={[
              { key: 'alumno', label: 'Alumno', render: (n) => `${n.apellido}, ${n.nombre} (${n.codigo_alumno})` },
              {
                key: 'tipo',
                label: 'Tipo',
                render: (n) => <span className="capitalize">{n.tipo_evaluacion || 'general'}</span>
              },
              { key: 'fecha_evaluacion', label: 'Fecha', render: (n) => n.fecha_evaluacion || 'Sin fecha' },
              { key: 'nota', label: 'Nota', summary: true, render: (n) => <strong>{n.nota}</strong> }
            ]}
          />
        </section>
      )}

      <Modal
        isOpen={showCreate}
        onClose={() => {
          if (!saving) setShowCreate(false);
        }}
        title="Nueva evaluación"
        size="md"
      >
        <form onSubmit={crearEvaluacion} className="space-y-4">
          <p className="text-gray-500">
            Periodo {oferta.periodo}: {periodRange}. Para una evaluación fuera de este rango, revisa el
            periodo académico correspondiente.
          </p>
          <label className="block font-semibold">
            Nombre
            <input
              value={form.nombre}
              onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))}
              className="input-field mt-1"
              maxLength={150}
              required
            />
          </label>
          <label className="block font-semibold">
            Tipo
            <select
              value={form.tipo}
              onChange={(event) => setForm((current) => ({ ...current, tipo: event.target.value }))}
              className="input-field mt-1"
            >
              <option value="practica">Práctica</option>
              <option value="parcial">Parcial</option>
              <option value="final">Final</option>
              <option value="tarea">Tarea</option>
            </select>
          </label>
          <label className="block font-semibold">
            Fecha
            <input
              aria-describedby="evaluation-date-range"
              type="date"
              value={form.fecha_evaluacion}
              min={oferta.fecha_inicio}
              max={oferta.fecha_fin}
              onChange={(event) =>
                setForm((current) => ({ ...current, fecha_evaluacion: event.target.value }))
              }
              className="input-field mt-1"
              required
            />
          </label>
          <p id="evaluation-date-range" className="text-sm text-gray-500">
            Fecha permitida: {periodRange}.
          </p>
          <label className="block font-semibold">
            Nota máxima
            <input
              type="number"
              min="0.01"
              max="20"
              step="0.01"
              value={form.nota_maxima}
              onChange={(event) => setForm((current) => ({ ...current, nota_maxima: event.target.value }))}
              className="input-field mt-1"
              required
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowCreate(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving || soloLectura} className="btn-primary">
              {saving ? <Guardando texto="Creando…" /> : 'Crear evaluación'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
