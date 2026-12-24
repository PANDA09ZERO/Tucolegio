import { MarcaPestana } from '../components/ui/KipuCargando';
import PageHeading from '../components/ui/PageHeading';
import { EsqueletoLineas } from '../components/ui/Esqueletos';
import { useActualizar } from '../hooks/useMovimiento';
import { Guardando, ErrorCarga } from '../components/ui/KipuCargando';
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { calendarApi, estudianteApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { usePeriodo } from '../context/PeriodoContext';
import Modal from '../components/ui/Modal';
import type { CalendarEvent, PeriodoAcademico } from '../types';

const WEEK_DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];

type EventFilter = 'todos' | 'clase' | 'evaluacion' | 'evento';
type EventoTipo = 'institucional' | 'feriado' | 'reunion' | 'otro';

const EVENTO_LABELS: Record<EventoTipo, string> = {
  institucional: 'Institucional',
  feriado: 'Feriado',
  reunion: 'Reunión',
  otro: 'Otro'
};

const esEvento = (tipo: string) => ['institucional', 'feriado', 'reunion', 'otro'].includes(tipo);

function tipoEtiqueta(tipo: string): string {
  if (tipo === 'clase') return 'Clase';
  if (tipo === 'evaluacion') return 'Evaluación';
  return EVENTO_LABELS[tipo as EventoTipo] || 'Evento';
}

/** Color de la actividad; siempre se acompaña con su nombre o su tipo escrito. */
const tipoDot = (tipo: string) =>
  ({ clase: 'act-clase', evaluacion: 'act-evaluacion', feriado: 'act-feriado' })[tipo] || 'act-evento';

function localDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || 'No se pudo cargar el calendario';
  }
  return error instanceof Error ? error.message : 'No se pudo cargar el calendario';
}

function formatEventDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export default function CalendarPage() {
  const { user } = useAuth();
  const isStudent = user?.rol === 'alumno';
  // Admin/profesor usan el contexto global de periodo (vigente por defecto);
  // los alumnos conservan su propio filtro derivado de sus matrículas.
  const { periodoId: globalPeriodo, periodos: globalPeriodos } = usePeriodo();
  const [studentPeriodos, setStudentPeriodos] = useState<PeriodoAcademico[]>([]);
  const [studentPeriodo, setStudentPeriodo] = useState('');
  const periodos = isStudent ? studentPeriodos : globalPeriodos;
  const selectedPeriodo = isStudent ? studentPeriodo : globalPeriodo;
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState<'dia' | 'mes'>('mes');
  const [eventFilter, setEventFilter] = useState<EventFilter>('todos');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [periodError, setPeriodError] = useState('');
  const [activeEvent, setActiveEvent] = useState<CalendarEvent | null>(null);
  const [reload, setReload] = useState(0);
  const [showEventForm, setShowEventForm] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventFormError, setEventFormError] = useState('');
  const [eventForm, setEventForm] = useState({
    titulo: '',
    descripcion: '',
    fecha: '',
    hora_inicio: '',
    hora_fin: '',
    tipo: 'institucional' as EventoTipo,
    periodo_academico_id: ''
  });
  const canManageEvents = user?.rol === 'administrador' || user?.rol === 'profesor';

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const today = new Date();

  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    setPeriodError('');
    let active = true;
    if (!isStudent)
      return () => {
        active = false;
      };
    estudianteApi
      .getContexto()
      .then((response) => {
        if (!active) return;
        const items: PeriodoAcademico[] = response.data.data.periodos || [];
        setStudentPeriodos(items);
        const activePeriod = items.find((period) => period.activo);
        if (activePeriod) setStudentPeriodo(String(activePeriod.id));
      })
      .catch((error) => {
        if (active) setPeriodError(apiErrorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [isStudent, user?.id, reload]);

  useEffect(() => {
    let active = true;
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0);
    setLoading(true);
    setLoadError('');
    calendarApi
      .getEvents({
        fecha_inicio: localDateString(start),
        fecha_fin: localDateString(end),
        ...(selectedPeriodo ? { periodo_id: Number(selectedPeriodo) } : {})
      })
      .then((response) => {
        if (active) setEvents(response.data.data || []);
      })
      .catch((error) => {
        if (active) {
          setEvents([]);
          setLoadError(apiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, selectedPeriodo, year, reload]);

  const daysGrid = useMemo(() => {
    const grid: Array<number | null> = [];
    const startDay = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
    for (let index = 0; index < startDay; index++) grid.push(null);
    for (let day = 1; day <= daysInMonth; day++) grid.push(day);
    while (grid.length % 7 !== 0) grid.push(null);
    return grid;
  }, [daysInMonth, firstDayOfMonth]);

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'todos') return events;
    if (eventFilter === 'evento') return events.filter((event) => esEvento(event.tipo));
    return events.filter((event) => event.tipo === eventFilter);
  }, [eventFilter, events]);
  const selectedEvents = filteredEvents.filter((event) => event.fecha === localDateString(selectedDate));

  const getEventsForDay = (day: number) => {
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return filteredEvents.filter((event) => event.fecha === date);
  };

  const navigateMonth = (direction: number) => {
    const nextMonth = new Date(year, month + direction, 1);
    setCurrentDate(nextMonth);
    setSelectedDate(nextMonth);
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  const openEventForm = () => {
    setEventFormError('');
    setEventForm({
      titulo: '',
      descripcion: '',
      fecha: localDateString(selectedDate),
      hora_inicio: '',
      hora_fin: '',
      tipo: 'institucional',
      periodo_academico_id: selectedPeriodo || ''
    });
    setShowEventForm(true);
  };

  const submitEvent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingEvent) return;
    setEventFormError('');
    if (!eventForm.titulo.trim() || !eventForm.fecha) {
      setEventFormError('Indica un título y una fecha para el evento');
      return;
    }
    if (eventForm.hora_fin && !eventForm.hora_inicio) {
      setEventFormError('Indica primero la hora de inicio');
      return;
    }
    if (eventForm.hora_inicio && eventForm.hora_fin && eventForm.hora_fin <= eventForm.hora_inicio) {
      setEventFormError('La hora de fin debe ser posterior a la hora de inicio');
      return;
    }
    setSavingEvent(true);
    try {
      await calendarApi.createEvent({
        titulo: eventForm.titulo.trim(),
        descripcion: eventForm.descripcion.trim() || null,
        fecha: eventForm.fecha,
        hora_inicio: eventForm.hora_inicio || null,
        hora_fin: eventForm.hora_fin || null,
        tipo: eventForm.tipo,
        periodo_academico_id: eventForm.periodo_academico_id ? Number(eventForm.periodo_academico_id) : null
      });
      setShowEventForm(false);
      const created = new Date(`${eventForm.fecha}T12:00:00`);
      if (!Number.isNaN(created.getTime())) {
        setCurrentDate(created);
        setSelectedDate(created);
      }
      setReload((value) => value + 1);
    } catch (error) {
      setEventFormError(apiErrorMessage(error));
    } finally {
      setSavingEvent(false);
    }
  };

  const deleteActiveEvent = async () => {
    if (!activeEvent || !activeEvent.id.startsWith('custom-')) return;
    if (!window.confirm(`¿Eliminar el evento "${activeEvent.titulo}"?`)) return;
    try {
      await calendarApi.deleteEvent(Number(activeEvent.id.replace('custom-', '')));
      setActiveEvent(null);
      setReload((value) => value + 1);
    } catch (error) {
      setLoadError(apiErrorMessage(error));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeading
        title="Calendario"
        description="Clases, evaluaciones y eventos del colegio."
        principal={
          canManageEvents && (
            <button type="button" onClick={openEventForm} className="btn-primary">
              Nuevo evento
            </button>
          )
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="mov-pestanas">
          <MarcaPestana />
          {(
            [
              ['todos', 'Todo'],
              ['clase', 'Clases'],
              ['evaluacion', 'Evaluaciones'],
              ['evento', 'Eventos']
            ] as const
          ).map(([filter, label]) => (
            <button
              key={filter}
              type="button"
              aria-pressed={eventFilter === filter}
              onClick={() => setEventFilter(filter)}
            >
              {label}
            </button>
          ))}
        </div>
        {isStudent && (
          <select
            value={studentPeriodo}
            onChange={(event) => {
              setStudentPeriodo(event.target.value);
              const chosen = periodos.find((p) => String(p.id) === event.target.value);
              if (chosen) {
                const date = new Date(`${chosen.fecha_inicio}T12:00:00`);
                if (!Number.isNaN(date.getTime())) {
                  setCurrentDate(date);
                  setSelectedDate(date);
                }
              }
            }}
            className="input-field sm:w-56"
            aria-label="Filtrar por periodo académico"
          >
            <option value="">Todos los periodos</option>
            {periodos.map((period) => (
              <option key={period.id} value={period.id}>
                {period.nombre}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => navigateMonth(-1)} aria-label="Mes anterior" className="btn-secondary px-3!">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => navigateMonth(1)} aria-label="Mes siguiente" className="btn-secondary px-3!">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 className="mx-2 flex-1 whitespace-nowrap" aria-live="polite">
          {MONTHS[month]} de {year}
        </h2>
        <button type="button" onClick={goToToday} className="btn-secondary">
          Hoy
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setViewMode(viewMode === 'mes' ? 'dia' : 'mes')}
        >
          {viewMode === 'mes' ? 'Ver solo el día' : 'Ver el mes'}
        </button>
      </div>

      {(periodError || loadError) && (
        <ErrorCarga dentro detalle={periodError || loadError} onReintentar={() => setReload((n) => n + 1)} />
      )}
      {viewMode === 'mes' ? (
        <div className="con-lado">
          <div className="calendario">
            {WEEK_DAYS.map((day, index) => (
              <div key={`${day}-${index}`} className="calendario-dia">
                {day}
              </div>
            ))}
            {daysGrid.map((day, index) => {
              if (day === null) return <div key={`empty-${index}`} />;
              const date = new Date(year, month, day);
              const dayEvents = getEventsForDay(day);
              const esHoy =
                day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  aria-pressed={localDateString(date) === localDateString(selectedDate)}
                  aria-current={esHoy ? 'date' : undefined}
                  aria-label={`${day} de ${MONTHS[month]}${dayEvents.length ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'actividad' : 'actividades'}` : ''}`}
                >
                  <span className="numero">{day}</span>
                  {dayEvents.slice(0, 3).map((item) => (
                    <span key={item.id} className={`actividad ${tipoDot(item.tipo)}`}>
                      <span>{item.titulo}</span>
                    </span>
                  ))}
                  {dayEvents.length > 3 && <span className="mas">y {dayEvents.length - 3} más</span>}
                </button>
              );
            })}
          </div>
          <aside>
            <h2>{formatEventDate(localDateString(selectedDate))}</h2>
            <EventList events={selectedEvents} loading={loading} onSelectEvent={setActiveEvent} />
          </aside>
        </div>
      ) : (
        <section className="max-w-3xl">
          <h2>{formatEventDate(localDateString(selectedDate))}</h2>
          <EventList events={selectedEvents} loading={loading} onSelectEvent={setActiveEvent} />
        </section>
      )}

      {activeEvent && (
        <Modal
          isOpen={!!activeEvent}
          onClose={() => setActiveEvent(null)}
          title={activeEvent.tipo === 'evaluacion' ? 'Detalle de Evaluación' : 'Detalle de Clase'}
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold">{activeEvent.titulo}</h3>
              <p className="text-gray-500">{tipoEtiqueta(activeEvent.tipo)}</p>
            </div>
            {activeEvent.descripcion && <p className="whitespace-pre-line">{activeEvent.descripcion}</p>}
            <dl className="lista">
              {(
                [
                  ['Fecha', formatEventDate(activeEvent.fecha)],
                  [
                    'Horario',
                    activeEvent.hora_inicio
                      ? `${activeEvent.hora_inicio.substring(0, 5)}${activeEvent.hora_fin ? ` a ${activeEvent.hora_fin.substring(0, 5)}` : ''}`
                      : 'No especificado'
                  ],
                  ...(esEvento(activeEvent.tipo)
                    ? []
                    : [
                        ['Curso', activeEvent.curso],
                        [
                          'Grado y aula',
                          `${activeEvent.grado}${activeEvent.aula ? `, aula ${activeEvent.aula}` : ''}`
                        ]
                      ])
                ] as Array<[string, string]>
              ).map(([dato, valor]) => (
                <div key={dato} className="fila justify-between py-2.5!">
                  <dt className="text-gray-500">{dato}</dt>
                  <dd className="font-semibold">{valor}</dd>
                </div>
              ))}
            </dl>
            {activeEvent.periodo && (
              <p className="text-gray-500">
                Periodo académico: <span className="font-semibold">{activeEvent.periodo}</span>
              </p>
            )}
            <div className="flex justify-between gap-2 pt-2">
              {canManageEvents && activeEvent.id.startsWith('custom-') ? (
                <button
                  onClick={deleteActiveEvent}
                  className="btn-danger"
                >
                  Eliminar evento
                </button>
              ) : (
                <span />
              )}
              <button onClick={() => setActiveEvent(null)} className="btn-secondary">
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      <Modal
        isOpen={showEventForm}
        onClose={() => {
          if (!savingEvent) setShowEventForm(false);
        }}
        title="Nuevo evento en el calendario"
      >
        <form onSubmit={submitEvent} className="space-y-4">
          {eventFormError && (
            <p role="alert" className="aviso aviso-rojo">
              {eventFormError}
            </p>
          )}
          <div>
            <label className="mb-1 block font-semibold">Título *</label>
            <input
              className="input-field"
              maxLength={150}
              value={eventForm.titulo}
              onChange={(e) => setEventForm({ ...eventForm, titulo: e.target.value })}
              placeholder="Ej. Reunión de padres, feriado, ceremonia..."
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Fecha *</label>
              <input
                type="date"
                className="input-field"
                value={eventForm.fecha}
                onChange={(e) => setEventForm({ ...eventForm, fecha: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Tipo</label>
              <select
                className="input-field"
                value={eventForm.tipo}
                onChange={(e) => setEventForm({ ...eventForm, tipo: e.target.value as EventoTipo })}
              >
                <option value="institucional">Institucional</option>
                <option value="feriado">Feriado</option>
                <option value="reunion">Reunión</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Hora de inicio</label>
              <input
                type="time"
                className="input-field"
                value={eventForm.hora_inicio}
                onChange={(e) => setEventForm({ ...eventForm, hora_inicio: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Hora de fin</label>
              <input
                type="time"
                className="input-field"
                value={eventForm.hora_fin}
                onChange={(e) => setEventForm({ ...eventForm, hora_fin: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Periodo académico</label>
            <select
              className="input-field"
              value={eventForm.periodo_academico_id}
              onChange={(e) => setEventForm({ ...eventForm, periodo_academico_id: e.target.value })}
            >
              <option value="">General (todos los periodos)</option>
              {periodos.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Descripción</label>
            <textarea
              className="input-field min-h-24"
              maxLength={1000}
              value={eventForm.descripcion}
              onChange={(e) => setEventForm({ ...eventForm, descripcion: e.target.value })}
              placeholder="Detalles opcionales del evento"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              className="btn-secondary"
              disabled={savingEvent}
              onClick={() => setShowEventForm(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={savingEvent}>
              {savingEvent ? <Guardando /> : 'Guardar evento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function EventList({
  events,
  loading,
  onSelectEvent
}: {
  events: CalendarEvent[];
  loading: boolean;
  onSelectEvent: (event: CalendarEvent) => void;
}) {
  if (loading) return <EsqueletoLineas lineas={4} texto="Cargando eventos" />;
  if (events.length === 0) return <p className="py-4 text-gray-500">No hay actividades para este día.</p>;
  return (
    <ul className="lista mt-3">
      {events.map((event) => (
        <li key={event.id} className="p-0!">
          <button
            type="button"
            onClick={() => onSelectEvent(event)}
            className="flex w-full items-start gap-3 py-3 text-left hover:bg-(--app-suave)"
          >
            <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${tipoDot(event.tipo)}`} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm tabular-nums text-gray-500">
                {tipoEtiqueta(event.tipo)},{' '}
                {event.hora_inicio
                  ? `${event.hora_inicio.substring(0, 5)}${event.hora_fin ? ` a ${event.hora_fin.substring(0, 5)}` : ''}`
                  : 'sin hora definida'}
              </span>
              <span className="block break-words font-bold">{event.titulo}</span>
              <span className="block break-words text-sm text-gray-500">
                {[event.curso, event.grado, event.aula && `Aula ${event.aula}`, event.periodo].filter(Boolean).join(', ')}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
